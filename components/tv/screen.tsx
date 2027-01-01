"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { HomeView } from "@/components/views/home-view";
import { LiveView } from "@/components/views/live-view";
import { MomenteView } from "@/components/views/momente-view";
import { PageView } from "@/components/views/page-view";
import { TodayView } from "@/components/views/today-view";
import { VisionView } from "@/components/views/vision-view";
import { WeekView } from "@/components/views/week-view";
import { isLiveOverlayId, ro } from "@/i18n/ro";
import { isOverlayView } from "@/lib/remote/hold";
import type { TvState } from "@/lib/state/types";
import type { ResolutionPersonId } from "@/lib/resolutions/family";
import { tvFitScale } from "@/lib/tv/fit";
import {
  LIVE_EXIT_POLL_MS,
  isLiveOverlay,
  liveAbandonPath,
  serverLeftLive,
  shouldAbandonStuckLive,
} from "@/lib/tv/live-exit";
import {
  NIGHTLY_RELOAD_KEY,
  nightlyReloadKey,
  shouldNightlyReload,
  shouldReloadForBuild,
} from "@/lib/tv/reload";
import {
  TV_POLL_MS,
  nextTvState,
  readIncomingBuildId,
  tvStatePath,
  withLiveClock,
} from "@/lib/tv/session";
import { CLOCK_MS, delayUntil, onTvWake, scheduleEvery } from "@/lib/tv/timers";
import { Chrome } from "@/components/tv/chrome";

export function TvScreen({
  initial,
  token,
  realtime,
  homePerson = null,
}: {
  initial: TvState;
  token: string;
  realtime: { url: string; anonKey: string; channel: string } | null;
  homePerson?: ResolutionPersonId | null;
}) {
  const [state, setState] = useState(initial);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [live, setLive] = useState(false);
  const [livePlaying, setLivePlaying] = useState(false);
  const refetchRef = useRef<(opts?: { rotate?: boolean }) => void>(() => {});
  const rootRef = useRef<HTMLElement | null>(null);
  const stateRef = useRef(state);
  const rotatingRef = useRef(false);
  const loadedBuildIdRef = useRef(initial.buildId || "");
  const reloadingRef = useRef(false);
  const liveStartedAtRef = useRef<number | null>(isLiveOverlay(initial) ? Date.now() : null);
  const abandoningRef = useRef(false);
  stateRef.current = state;

  const applyIncoming = useCallback((current: TvState, body: unknown): boolean => {
    const next = nextTvState(current, body);
    // Always leave a stale Antena 3 overlay when the server says rotation is back.
    if (isLiveOverlay(current) && serverLeftLive(next)) {
      liveStartedAtRef.current = null;
      setLivePlaying(false);
      setState(next);
      return true;
    }
    setState(next);
    if (isLiveOverlay(next) && !isLiveOverlay(current)) {
      liveStartedAtRef.current = Date.now();
      setLivePlaying(false);
    }
    if (!isLiveOverlay(next)) {
      liveStartedAtRef.current = null;
      setLivePlaying(false);
    }
    return true;
  }, []);

  const abandonLive = useCallback(
    async (_reason: string) => {
      if (abandoningRef.current) return;
      abandoningRef.current = true;
      try {
        const headers = new Headers({ "Content-Type": "application/json" });
        if (token) headers.set("Authorization", `Bearer ${token}`);
        await fetch(liveAbandonPath(), { method: "POST", headers, cache: "no-store" }).catch(() => null);
        const pullHeaders = new Headers();
        if (token) pullHeaders.set("Authorization", `Bearer ${token}`);
        const response = await fetch(tvStatePath(), { headers: pullHeaders, cache: "no-store" });
        if (response.ok) {
          const body: unknown = await response.json();
          applyIncoming(stateRef.current, body);
        }
      } finally {
        abandoningRef.current = false;
      }
    },
    [token, applyIncoming],
  );

  useEffect(() => {
    const maybeReloadForBuild = (body: unknown) => {
      const incoming = readIncomingBuildId(body);
      if (!shouldReloadForBuild(loadedBuildIdRef.current, incoming)) return false;
      if (reloadingRef.current) return true;
      reloadingRef.current = true;
      try {
        window.location.reload();
      } catch {
        reloadingRef.current = false;
      }
      return true;
    };

    const softFallback = async (current: TvState, headers: Headers) => {
      try {
        const response = await fetch(tvStatePath(), { headers, cache: "no-store" });
        if (!response.ok) return;
        const body: unknown = await response.json();
        if (maybeReloadForBuild(body)) return;
        const next = nextTvState(current, body);
        if (
          next.currentView !== current.currentView ||
          next.until !== current.until ||
          (isLiveOverlay(current) && serverLeftLive(next))
        ) {
          applyIncoming(current, body);
        }
      } catch {
        // Still stuck — classic tv-tick may full-nav; Pi ignores ?view= so no splash.
      }
    };

    const pull = async (opts?: { rotate?: boolean }) => {
      const current = stateRef.current;
      if (opts?.rotate && (current.hold === "paused" || current.hold === "locked")) return;
      if (opts?.rotate && rotatingRef.current) return;
      if (opts?.rotate) rotatingRef.current = true;
      try {
        const headers = new Headers();
        if (token) headers.set("Authorization", `Bearer ${token}`);
        // Soft advance: ask /api/state for the successor. Never change window.location
        // for rotation — that churns the Cast URL and (with force=true) relaunches DashCast.
        // Do not force nextView while an overlay pin (Antena 3) is already showing — the
        // server also prefers the pin, but skipping ?view= avoids a needless override race.
        const overlayPinned = isOverlayView(current.currentView) && current.hold === "pinned";
        const path =
          opts?.rotate && !overlayPinned ? tvStatePath(current.nextView) : tvStatePath();
        const response = await fetch(path, { headers, cache: "no-store" });
        if (!response.ok) {
          if (opts?.rotate) await softFallback(current, headers);
          return;
        }
        const body: unknown = await response.json();
        if (maybeReloadForBuild(body)) return;
        const next = nextTvState(current, body);
        if (
          opts?.rotate &&
          next.currentView === current.currentView &&
          next.until === current.until &&
          !(isLiveOverlay(current) && serverLeftLive(next))
        ) {
          await softFallback(current, headers);
          return;
        }
        applyIncoming(current, body);
      } catch {
        // Leave the last good frame up; poll / dwell / tv-tick will retry.
      } finally {
        if (opts?.rotate) rotatingRef.current = false;
      }
    };

    refetchRef.current = (opts) => {
      void pull(opts);
    };
  }, [token, applyIncoming]);

  useEffect(() => {
    const fit = () => {
      // Uniform letterbox of the 1280×720 design into the Cast/TV safe viewport.
      const scale = tvFitScale(window.innerWidth, window.innerHeight);
      document.documentElement.style.setProperty("--tv-scale", scale.toFixed(4));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const stop = scheduleEvery(() => {
      setNowMs(Date.now());
      setLive(true);
      const node = rootRef.current;
      if (node) node.setAttribute("data-tv-live", "1");
    }, CLOCK_MS);
    return stop;
  }, []);

  useEffect(() => {
    // While live TV is up, poll faster so stop_live_channel / pin_view apply in ~1–2s.
    const ms = isLiveOverlay(state) ? LIVE_EXIT_POLL_MS : TV_POLL_MS;
    const stop = scheduleEvery(() => refetchRef.current(), ms);
    return stop;
  }, [state.currentView, state.hold, state.live]);

  useEffect(() => {
    if (state.hold === "paused" || state.hold === "locked") return;
    return delayUntil(new Date(state.until).getTime(), () => refetchRef.current({ rotate: true }));
  }, [state.until, state.hold]);

  useEffect(() => {
    return onTvWake(() => {
      setNowMs(Date.now());
      setLive(true);
      refetchRef.current();
    });
  }, []);

  useEffect(() => {
    // Classic tv-tick asks React to soft-rotate when dwell is overdue (stuck screen).
    const onRotate = () => refetchRef.current({ rotate: true });
    document.addEventListener("tv-rotate", onRotate);
    return () => document.removeEventListener("tv-rotate", onRotate);
  }, []);

  useEffect(() => {
    const check = () => {
      let stamp: string | null = null;
      try {
        stamp = window.localStorage.getItem(NIGHTLY_RELOAD_KEY);
      } catch {
        return;
      }
      if (!shouldNightlyReload(new Date(), stamp)) return;
      const key = nightlyReloadKey(new Date());
      if (!key) return;
      try {
        window.localStorage.setItem(NIGHTLY_RELOAD_KEY, key);
      } catch {
        return;
      }
      window.location.reload();
    };
    check();
    const stop = scheduleEvery(check, TV_POLL_MS);
    return stop;
  }, []);

  useEffect(() => {
    if (!realtime) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void import("@supabase/realtime-js")
      .then(({ RealtimeClient }) => {
        if (cancelled) return;
        const client = new RealtimeClient(`${realtime.url}/realtime/v1`, {
          params: { apikey: realtime.anonKey },
          logger: () => {},
        });
        const channel = client.channel(realtime.channel, {
          config: { broadcast: { self: false } },
        });
        channel.on("broadcast", { event: "changed" }, () => {
          refetchRef.current();
        });
        channel.subscribe();
        cleanup = () => {
          void client.removeChannel(channel);
          void client.disconnect();
        };
      })
      .catch(() => {
        // Realtime is a nudge only; poll + dwell timers keep the TV moving.
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [realtime]);

  // Wall-clock abandon: Cast often throttles setTimeout inside the player effect.
  // Cast-only channels (Digi 24 / Realitatea) must never abandon — Pi owns playback.
  useEffect(() => {
    if (!isLiveOverlay(state)) return;
    if (
      shouldAbandonStuckLive({
        onLive: true,
        playing: livePlaying,
        startedAtMs: liveStartedAtRef.current ?? nowMs,
        nowMs,
        inPageOk: state.live?.inPageOk !== false,
      })
    ) {
      void abandonLive("wallclock-12s");
    }
  }, [state, livePlaying, nowMs, abandonLive]);

  const shown = withLiveClock(state, nowMs, live);
  const holdFixed = shown.hold === "paused" || shown.hold === "locked";
  const dwellLabel = shown.hold === "paused" ? ro.paused : shown.hold === "locked" ? ro.lockedView : `${shown.dwellRemaining}s`;
  const showLive = isLiveOverlayId(shown.currentView) && shown.live != null;

  return (
    <main
      ref={rootRef}
      className={["tv-frame", shown.dimmed ? "is-dim" : "", shown.quiet ? "is-quiet" : ""].filter(Boolean).join(" ")}
      data-theme={shown.chrome.theme}
      data-tv-root=""
      data-view={shown.currentView}
      data-next-view={shown.nextView}
      data-until={shown.until}
      data-tv-live={live ? "1" : "0"}
      data-build-id={shown.buildId}
      style={{ "--accent": shown.chrome.accent } as CSSProperties}
    >
      <div className="tv-slot">
        <div className="tv-stage">
          {showLive ? (
            <LiveView
              view={shown.live!}
              buildId={shown.buildId}
              onPlayingChange={setLivePlaying}
              onStuck={(reason) => {
                // Never abandon cast-only pins — that would fight the Pi MediaController path.
                if (shown.live?.inPageOk === false) return;
                void abandonLive(reason);
              }}
            />
          ) : shown.currentView === "home" && shown.home && !shown.quiet ? (
            <div className="tv-canvas tv-canvas-bare">
              <HomeView view={shown.home} forcedPerson={homePerson} />
            </div>
          ) : (
            <Chrome chrome={shown.chrome} dwellLabel={dwellLabel} holdFixed={holdFixed}>
              <ViewBody state={shown} />
            </Chrome>
          )}
        </div>
      </div>
    </main>
  );
}

function ViewBody({ state }: { state: TvState }) {
  if (state.quiet) return null;
  if (state.currentView === "today" && state.today) return <TodayView view={state.today} />;
  if (state.currentView === "week" && state.week) return <WeekView view={state.week} />;
  if (state.currentView === "momente" && state.momente) return <MomenteView view={state.momente} />;
  if (state.currentView === "vision" && state.vision) return <VisionView view={state.vision} />;
  if (state.currentView === "home" && state.home) return <HomeView view={state.home} />;
  if (state.page) return <PageView view={state.page} />;
  return null;
}
