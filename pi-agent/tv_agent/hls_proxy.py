"""LAN HLS reverse proxy with CORS * for Chromecast Default Media Receiver.

Cast-only channels (Digi 24, Realitatea Plus) advertise
``Access-Control-Allow-Origin`` limited to their own sites. Chromecast's
Default Media Receiver fetches the master like a browser, so the raw CDN URL
fails (IDLE/ERROR). This proxy fetches upstream server-side, rewrites playlist
URIs through itself, and always sends ``Access-Control-Allow-Origin: *``.

Listen on the LAN (default ``0.0.0.0:8765``) so Chromecast can reach the Pi.
Survives reboot via ``tv-hls-proxy.service`` (installed by ``install.sh``).
"""

from __future__ import annotations

import argparse
import logging
import re
import socket
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, quote, unquote, urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen

log = logging.getLogger("tv_hls_proxy")

DEFAULT_PORT = 8765
FETCH_TIMEOUT_SECONDS = 20.0
MAX_UPSTREAM_BYTES = 8 * 1024 * 1024
USER_AGENT = "tv-dashboard-hls-proxy/10"

_URI_LINE = re.compile(r"URI=\"([^\"]+)\"")


def allowed_upstream(url: str) -> bool:
    """Only proxy public https masters/segments (no localhost SSRF)."""
    try:
        parts = urlsplit(url.strip())
    except Exception:
        return False
    if parts.scheme != "https" or not parts.netloc:
        return False
    host = (parts.hostname or "").casefold()
    if not host or host in {"localhost", "127.0.0.1", "::1"} or host.endswith(".local"):
        return False
    return True


def proxy_playlist_url(lan_ip: str, upstream: str, port: int = DEFAULT_PORT) -> str:
    """Chromecast-facing master URL on the Pi LAN."""
    return f"http://{lan_ip}:{int(port)}/hls?u={quote(upstream.strip(), safe='')}"


def is_playlist_uri(uri: str) -> bool:
    path = urlsplit(uri).path.casefold()
    return path.endswith(".m3u8") or "playlist" in path or path.endswith(".m3u")


def rewrite_playlist(body: str, base_url: str, proxy_origin: str) -> str:
    """Rewrite absolute/relative playlist URIs so Chromecast stays on this proxy."""
    lines: list[str] = []
    for raw in body.splitlines():
        line = raw.strip()
        if not line:
            lines.append(raw)
            continue
        if line.startswith("#"):
            lines.append(_rewrite_tag_uris(raw, base_url, proxy_origin))
            continue
        absolute = urljoin(base_url, line)
        lines.append(_proxied(absolute, proxy_origin))
    # Preserve trailing newline when the source had one.
    ending = "\n" if body.endswith("\n") else ""
    return "\n".join(lines) + ending


def _rewrite_tag_uris(line: str, base_url: str, proxy_origin: str) -> str:
    def replace(match: re.Match[str]) -> str:
        absolute = urljoin(base_url, match.group(1))
        return f'URI="{_proxied(absolute, proxy_origin)}"'

    return _URI_LINE.sub(replace, line)


def _proxied(absolute: str, proxy_origin: str) -> str:
    path = "/hls" if is_playlist_uri(absolute) else "/seg"
    return f"{proxy_origin.rstrip('/')}{path}?u={quote(absolute, safe='')}"


def fetch_upstream(url: str) -> tuple[bytes, str]:
    req = Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "*/*",
        },
        method="GET",
    )
    with urlopen(req, timeout=FETCH_TIMEOUT_SECONDS) as response:
        raw = response.read(MAX_UPSTREAM_BYTES + 1)
        if len(raw) > MAX_UPSTREAM_BYTES:
            raise ValueError("upstream too large")
        content_type = (response.headers.get("Content-Type") or "").split(";")[0].strip()
        return raw, content_type


class HlsProxyHandler(BaseHTTPRequestHandler):
    server_version = "TvHlsProxy/10"

    def log_message(self, format: str, *args) -> None:  # noqa: A003 — stdlib API
        log.info("%s - %s", self.address_string(), format % args)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        if self.path in {"/", "/health"}:
            self._write(200, b"ok\n", "text/plain; charset=utf-8")
            return
        parts = urlsplit(self.path)
        if parts.path not in {"/hls", "/seg", "/master.m3u8"}:
            self._write(404, b"not found\n", "text/plain; charset=utf-8")
            return
        query = parse_qs(parts.query)
        upstream = (query.get("u") or [None])[0]
        if not upstream:
            self._write(400, b"missing u\n", "text/plain; charset=utf-8")
            return
        upstream = unquote(upstream).strip()
        if not allowed_upstream(upstream):
            self._write(400, b"bad upstream\n", "text/plain; charset=utf-8")
            return
        try:
            raw, content_type = fetch_upstream(upstream)
        except HTTPError as exc:
            self._write(502, f"upstream {exc.code}\n".encode(), "text/plain; charset=utf-8")
            return
        except (URLError, TimeoutError, ValueError, OSError) as exc:
            log.warning("upstream fetch failed: %s", exc)
            self._write(502, b"upstream failed\n", "text/plain; charset=utf-8")
            return

        if parts.path in {"/hls", "/master.m3u8"} or _looks_like_playlist(raw, content_type, upstream):
            text = raw.decode("utf-8", errors="replace")
            origin = self._proxy_origin()
            rewritten = rewrite_playlist(text, _playlist_base(upstream), origin)
            self._write(
                200,
                rewritten.encode("utf-8"),
                "application/vnd.apple.mpegurl; charset=utf-8",
            )
            return

        media_type = content_type or "application/octet-stream"
        self._write(200, raw, media_type)

    def _proxy_origin(self) -> str:
        host = self.headers.get("Host")
        if host:
            return f"http://{host}"
        port = getattr(self.server, "server_port", DEFAULT_PORT)
        return f"http://127.0.0.1:{port}"

    def _cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Expose-Headers", "*")

    def _write(self, status: int, body: bytes, content_type: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(body)


def _looks_like_playlist(raw: bytes, content_type: str, url: str) -> bool:
    lowered = content_type.casefold()
    if "mpegurl" in lowered or "m3u" in lowered:
        return True
    if is_playlist_uri(url):
        return True
    start = raw.lstrip()[:16]
    return start.startswith(b"#EXTM3U")


def _playlist_base(url: str) -> str:
    parts = urlsplit(url)
    path = parts.path
    if "/" in path:
        path = path.rsplit("/", 1)[0] + "/"
    else:
        path = "/"
    return urlunsplit((parts.scheme, parts.netloc, path, "", ""))


def serve(host: str = "0.0.0.0", port: int = DEFAULT_PORT) -> None:
    httpd = ThreadingHTTPServer((host, port), HlsProxyHandler)
    log.info("hls proxy listening on %s:%s", host, port)
    try:
        httpd.serve_forever()
    finally:
        httpd.server_close()


def lan_ip() -> str | None:
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(("192.0.2.1", 9))
        address = sock.getsockname()[0]
    except OSError:
        return None
    else:
        return address if isinstance(address, str) else None
    finally:
        sock.close()


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description="TV dashboard LAN HLS CORS proxy")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    args = parser.parse_args(argv)
    try:
        serve(args.host, args.port)
    except KeyboardInterrupt:
        return 0
    except OSError as exc:
        log.error("cannot bind %s:%s: %s", args.host, args.port, exc)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
