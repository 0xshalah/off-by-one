"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import {
  MASCOT_IDLE_POSTER,
  MASCOT_IDLE_VIDEO,
  MASCOT_PLATE_16X9,
  MASCOT_PLATE_1X1,
} from "./mascot-assets";
import type { MascotMotion, MascotVariant } from "./mascot-playback";
import {
  getSessionStorage,
  isMotionEligible,
  nextAmbientAction,
  nextClickAction,
  readPausedFlag,
  resolveMascotState,
  shouldShowMotionControl,
  writePausedFlag,
} from "./mascot-playback";

export type { MascotMotion, MascotVariant } from "./mascot-playback";

export interface MisdialMascotStageProps {
  variant?: MascotVariant;
  caption?: string | null;
  motion?: MascotMotion;
  enabled?: boolean;
  className?: string;
}

const DEFAULT_CAPTION: Record<MascotVariant, string> = {
  plate: "SERIES INSTRUMENT // ROTARY-04",
  colophon: "ROTARY-04",
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

interface SaveDataConnection {
  readonly saveData?: boolean;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
}

function getSaveDataConnection(): SaveDataConnection | null {
  if (typeof navigator === "undefined") {
    return null;
  }

  const connection = (
    navigator as Navigator & { connection?: SaveDataConnection }
  ).connection;

  return connection ?? null;
}

function subscribeReducedMotion(onChange: () => void): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => undefined;
  }

  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);

  return () => query.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return true;
  }

  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/** Server snapshot blocks motion so SSR never renders a video or autoplay. */
function getReducedMotionServerSnapshot(): boolean {
  return true;
}

function subscribeSaveData(onChange: () => void): () => void {
  const connection = getSaveDataConnection();

  if (!connection?.addEventListener) {
    return () => undefined;
  }

  connection.addEventListener("change", onChange);

  return () => connection.removeEventListener?.("change", onChange);
}

function getSaveDataSnapshot(): boolean {
  return getSaveDataConnection()?.saveData === true;
}

/** Server snapshot blocks motion until the connection can be inspected. */
function getSaveDataServerSnapshot(): boolean {
  return true;
}

/**
 * ROTARY-04 (MISDIAL) stage.
 *
 * SSR and the first client render always emit the still image. The video is
 * mounted only after an explicit Play click and only when reduced motion and
 * data saver are both off. The still stays underneath at all times, so a
 * pause, an error, or a slow network never produces a blank frame.
 */
export function MisdialMascotStage({
  variant = "plate",
  caption,
  motion = "none",
  enabled = true,
  className,
}: MisdialMascotStageProps) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
  const saveData = useSyncExternalStore(
    subscribeSaveData,
    getSaveDataSnapshot,
    getSaveDataServerSnapshot,
  );

  const mediaRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [canPlay, setCanPlay] = useState(false);
  const [playbackRejected, setPlaybackRejected] = useState(false);
  const [visible, setVisible] = useState(true);
  const [documentHidden, setDocumentHidden] = useState(false);

  const eligible = isMotionEligible({
    variant,
    motion,
    enabled,
    reducedMotion,
    saveData,
  });

  // Restore an explicit pause from this browser session. This runs after
  // hydration, so it cannot change the SSR markup.
  useEffect(() => {
    if (readPausedFlag(getSessionStorage())) {
      setUserPaused(true);
    }
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => {
      setDocumentHidden(document.visibilityState === "hidden");
    };

    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  // Track whether the stage is on screen. Without IntersectionObserver the
  // stage stays "visible" and normal playback rules apply.
  useEffect(() => {
    const node = mediaRef.current;

    if (!node || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];

        if (entry) {
          setVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.2 },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, []);

  // If motion becomes unavailable (preference changes or the loop failed),
  // drop back to the still and hide the control.
  useEffect(() => {
    if (mounted && !eligible) {
      videoRef.current?.pause();
      setMounted(false);
      setPlaying(false);
      setCanPlay(false);
    }
  }, [eligible, mounted]);

  const attemptPlay = useCallback(() => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    // Optimistic so an offscreen observer can pause a loop that is still
    // loading instead of letting it start in the background.
    setPlaying(true);

    const attempt = video.play();

    if (attempt && typeof attempt.then === "function") {
      attempt
        .then(() => setPlaying(!video.paused))
        .catch(() => {
          // A rejected play() must not turn into an ambient retry loop. The
          // still stays visible and the control remains available for an
          // explicit click.
          setPlaying(false);
          setPlaybackRejected(true);
        });
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;

    if (!mounted || !video || videoFailed) {
      return;
    }

    const action = nextAmbientAction({
      eligible,
      failed: videoFailed,
      mounted,
      playing,
      userPaused,
      visible,
      documentHidden,
    });

    if (action === "pause") {
      video.pause();
      setPlaying(false);
      return;
    }

    if (action === "resume" && !playbackRejected) {
      attemptPlay();
    }
  }, [
    attemptPlay,
    documentHidden,
    eligible,
    mounted,
    playbackRejected,
    playing,
    userPaused,
    videoFailed,
    visible,
  ]);

  const handleToggle = () => {
    if (!eligible) {
      return;
    }

    // Re-check at click time so a preference or save-data change between
    // renders can never mount the loop.
    if (getReducedMotionSnapshot() || getSaveDataSnapshot()) {
      return;
    }

    const action = nextClickAction({
      eligible,
      failed: videoFailed,
      mounted,
      playing,
    });

    if (action === "pause") {
      videoRef.current?.pause();
      setPlaying(false);
      setUserPaused(true);
      writePausedFlag(getSessionStorage(), true);
      return;
    }

    if (action === "start" || action === "resume") {
      setUserPaused(false);
      setPlaybackRejected(false);
      writePausedFlag(getSessionStorage(), false);

      if (action === "start") {
        setMounted(true);
        return;
      }

      attemptPlay();
    }
  };

  const handleVideoError = () => {
    videoRef.current?.pause();
    setPlaying(false);
    setPlaybackRejected(false);
    setCanPlay(false);
    setMounted(false);
    setVideoFailed(true);
  };

  if (!enabled) {
    return null;
  }

  const still = variant === "plate" ? MASCOT_PLATE_16X9 : MASCOT_PLATE_1X1;
  const aspectClass = variant === "plate" ? "aspect-[16/9]" : "aspect-square";
  const resolvedCaption =
    caption === null ? null : caption ?? DEFAULT_CAPTION[variant];
  const showControl = shouldShowMotionControl({
    variant,
    motion,
    enabled,
    reducedMotion,
    saveData,
    failed: videoFailed,
  });
  const stageState = resolveMascotState({
    variant,
    motion,
    enabled,
    reducedMotion,
    saveData,
    failed: videoFailed,
    paused: userPaused,
  });

  return (
    <figure
      data-mascot-variant={variant}
      data-mascot-state={stageState}
      className={`relative overflow-hidden rounded-none border border-obo-hairline bg-obo-obsidian${
        className ? ` ${className}` : ""
      }`}
    >
      <div className="relative">
        <div
          ref={mediaRef}
          aria-hidden="true"
          data-mascot-media={mounted ? "video" : "still"}
          className={`relative w-full overflow-hidden bg-obo-obsidian ${aspectClass}`}
        >
          <img
            src={still.path}
            alt=""
            width={still.width}
            height={still.height}
            className="absolute inset-0 h-full w-full object-cover"
          />

          {mounted ? (
            <video
              ref={videoRef}
              src={MASCOT_IDLE_VIDEO.path}
              poster={MASCOT_IDLE_POSTER.path}
              preload="none"
              muted
              loop
              playsInline
              aria-hidden="true"
              tabIndex={-1}
              onCanPlay={() => setCanPlay(true)}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onError={handleVideoError}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
                canPlay ? "opacity-100" : "opacity-0"
              }`}
            />
          ) : null}

          <div
            aria-hidden="true"
            className="obo-mascot-vignette pointer-events-none absolute inset-0"
          />
        </div>

        {showControl ? (
          <button
            type="button"
            onClick={handleToggle}
            aria-label={playing ? "Pause ROTARY-04 motion" : "Play ROTARY-04 motion"}
            className="absolute bottom-2 right-2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-none border border-obo-hairline-strong bg-obo-surface-6 font-mono text-[10px] uppercase tracking-[0.08em] text-obo-paper transition-colors hover:border-obo-terracotta focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-obo-terracotta"
          >
            {playing ? "PAUSE" : "PLAY"}
          </button>
        ) : null}
      </div>

      {resolvedCaption ? (
        <figcaption className="break-words border-t border-obo-hairline bg-obo-obsidian px-3 py-2 font-mono text-[10.5px] uppercase leading-[1.45] tracking-[0.14em] text-obo-paper">
          {resolvedCaption}
        </figcaption>
      ) : null}
    </figure>
  );
}

export default MisdialMascotStage;
