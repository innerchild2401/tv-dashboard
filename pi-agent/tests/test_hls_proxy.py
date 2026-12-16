import sys
import unittest
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from tv_agent.hls_proxy import (
    allowed_upstream,
    is_playlist_uri,
    proxy_playlist_url,
    rewrite_playlist,
)


class HlsProxyTest(unittest.TestCase):
    def test_allowed_upstream_https_only(self):
        self.assertTrue(allowed_upstream("https://stream.realitatea.net/a.m3u8"))
        self.assertFalse(allowed_upstream("http://stream.realitatea.net/a.m3u8"))
        self.assertFalse(allowed_upstream("https://localhost/a.m3u8"))
        self.assertFalse(allowed_upstream("https://127.0.0.1/a.m3u8"))
        self.assertFalse(allowed_upstream("ftp://example/a.m3u8"))

    def test_proxy_playlist_url_encodes_upstream(self):
        upstream = "https://stream.realitatea.net/realitatea/plus_md/ts:playlist.m3u8"
        out = proxy_playlist_url("192.168.177.177", upstream, 8765)
        self.assertTrue(out.startswith("http://192.168.177.177:8765/hls?u="))
        encoded = out.split("u=", 1)[1]
        self.assertEqual(unquote(encoded), upstream)

    def test_rewrite_playlist_rewrites_relative_and_absolute(self):
        body = (
            "#EXTM3U\n"
            "#EXT-X-STREAM-INF:BANDWIDTH=800000\n"
            "plus_md/index.m3u8\n"
            "#EXTINF:4,\n"
            "https://cdn.example/seg001.ts\n"
            '#EXT-X-KEY:METHOD=AES-128,URI="keys/1.key"\n'
        )
        base = "https://stream.realitatea.net/realitatea/"
        origin = "http://192.168.177.177:8765"
        out = rewrite_playlist(body, base, origin)
        self.assertIn(f"{origin}/hls?u=", out)
        self.assertIn(f"{origin}/seg?u=", out)
        self.assertTrue(is_playlist_uri("https://cdn.example/index.m3u8"))
        self.assertFalse(is_playlist_uri("https://cdn.example/seg001.ts"))

        playlist_line = next(line for line in out.splitlines() if "index.m3u8" in line)
        self.assertTrue(playlist_line.startswith(f"{origin}/hls?u="))
        playlist_up = unquote(parse_qs(urlsplit(playlist_line).query)["u"][0])
        self.assertEqual(playlist_up, "https://stream.realitatea.net/realitatea/plus_md/index.m3u8")

        seg_line = next(line for line in out.splitlines() if "seg001.ts" in line)
        self.assertTrue(seg_line.startswith(f"{origin}/seg?u="))
        self.assertEqual(unquote(parse_qs(urlsplit(seg_line).query)["u"][0]), "https://cdn.example/seg001.ts")

        self.assertIn(f'{origin}/seg?u=', out)
        self.assertIn("1.key", out)


if __name__ == "__main__":
    unittest.main()
