"""Run the 15-second Chromecast watchdog."""

from __future__ import annotations

import logging
import socket
import sys
import time
from datetime import datetime, timezone

from tv_agent.cast_client import load, observe, play_hls
from tv_agent.config import Config, read_config
from tv_agent.decide import AGENT_VERSION, MEDIA_APP_ID, Command, Memory, Sight, should_look
from tv_agent.http_client import request_json, scrub
from tv_agent.loop import LoopInput, RestartRequested, run_once

log = logging.getLogger("tv_agent")


def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    args = list(sys.argv[1:] if argv is None else argv)
    path = args[0] if args else "/etc/tv-agent.toml"
    try:
        config = read_config(path)
    except OSError:
        log.error("cannot read %s", path)
        return 1
    issues = config.problems()
    if issues:
        log.error("config is incomplete: %s", ", ".join(issues))
        return 1
    return serve(config)


def serve(config: Config) -> int:
    memory = Memory()
    started = time.monotonic()
    while True:
        began = time.monotonic()
        try:
            cycle(config, memory, started)
        except RestartRequested:
            log.info("restart")
            return 0
        except Exception as exc:
            log.error("%s", scrub(str(exc)))
        delay = config.loop_seconds - (time.monotonic() - began)
        if delay > 0:
            time.sleep(delay)


def cycle(config: Config, memory: Memory, started: float) -> None:
    now = time.monotonic()
    try:
        commands = fetch_commands(config)
    except Exception:
        commands = []
        log.error("commands failed")
    if should_look(memory, now, commands):
        try:
            sight = observe(config)
        except Exception:
            sight = Sight(looked=True, found=False)
            log.error("discovery failed")
    elif memory.media_hands_off and now < memory.hands_off_until:
        # Trust the held cast_hls session — do not open a competing Cast socket.
        sight = Sight(
            looked=True,
            found=True,
            app_id=MEDIA_APP_ID,
            app_name="Default Media Receiver",
        )
    else:
        sight = Sight(looked=False, found=False)

    def do_cast() -> None:
        load(config)

    def do_cast_recover() -> None:
        load(config, relaunch=True)

    def do_play_hls(
        url: str | None = None,
        title: str | None = None,
        proxy: bool = False,
    ) -> None:
        kwargs: dict[str, object] = {"lan_ip": local_ip()}
        if isinstance(url, str) and url.startswith("https://"):
            kwargs["url"] = url
        if isinstance(title, str) and title.strip():
            kwargs["title"] = title.strip()[:80]
        if proxy:
            kwargs["proxy"] = True
        play_hls(config, **kwargs)  # type: ignore[arg-type]

    def do_heartbeat(payload: dict[str, object]) -> None:
        request_json("POST", f"{config.server_url.rstrip('/')}/api/pi/heartbeat", config.pi_token, payload)

    run_once(
        LoopInput(
            settings=config.settings(),
            memory=memory,
            now=now,
            expected_url=config.tv_url(),
            commands=commands,
            sight=sight,
            cast=do_cast,
            cast_recover=do_cast_recover,
            play_hls=do_play_hls,
            heartbeat=do_heartbeat,
            wall_iso=datetime.now(timezone.utc).isoformat(),
            uptime_seconds=max(0, int(now - started)),
            local_ip=local_ip(),
            version=AGENT_VERSION,
        )
    )


def fetch_commands(config: Config) -> list[Command]:
    body = request_json("GET", f"{config.server_url.rstrip('/')}/api/pi/commands", config.pi_token)
    found: list[Command] = []
    raw = body.get("commands")
    if not isinstance(raw, list):
        return found
    for item in raw:
        if not isinstance(item, dict):
            continue
        kind = item.get("kind")
        if kind not in {"cast_now", "release", "restart_service", "cast_hls"}:
            continue
        minutes = item.get("minutes")
        raw_url = item.get("url")
        raw_title = item.get("title")
        url = raw_url.strip() if isinstance(raw_url, str) and raw_url.strip().startswith("https://") else None
        title = raw_title.strip()[:80] if isinstance(raw_title, str) and raw_title.strip() else None
        proxy = item.get("proxy") is True
        found.append(
            Command(
                id=str(item.get("id") or ""),
                kind=str(kind),
                minutes=minutes if isinstance(minutes, int) else None,
                url=url,
                title=title,
                proxy=proxy,
            )
        )
    return found


def local_ip() -> str | None:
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


if __name__ == "__main__":
    raise SystemExit(main())
