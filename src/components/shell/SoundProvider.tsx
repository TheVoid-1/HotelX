"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";

interface SoundContextValue {
  enabled: boolean;
  volume: number;
  toggleSound: () => void;
  setSoundEnabled: (next: boolean) => void;
  playTap: () => void;
  playSwitch: (isOn?: boolean) => void;
  playModal: (isOpen?: boolean) => void;
  playConfirm: () => void;
}

type SoundKey =
  | "tap"
  | "switch-on"
  | "switch-off"
  | "modal-open"
  | "modal-close"
  | "confirm";

const SOUND_FILES: Record<SoundKey, string> = {
  tap: "/sounds/tap.wav",
  "switch-on": "/sounds/switch-on.wav",
  "switch-off": "/sounds/switch-off.wav",
  "modal-open": "/sounds/modal-open.wav",
  "modal-close": "/sounds/modal-close.wav",
  confirm: "/sounds/confirm.wav",
};

const DEFAULT_VOLUME = 0.45;
const STORAGE_KEY = "hotelx-sound-enabled";

const APP_SOUND_PREFIXES = [
  "/pms",
  "/taqvim",
  "/bronlar",
  "/xonalar",
  "/mehmonlar",
  "/tozalash",
  "/kassa",
  "/xizmatlar",
  "/maoshlar",
  "/bildirishnomalar",
  "/profil",
  "/tarix",
  "/hisobotlar",
  "/arxiv",
  "/sozlamalar",
  "/kabinet",
  "/login",
];

function shouldLoadSound(pathname: string | null): boolean {
  if (!pathname) return false;
  return APP_SOUND_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

const SoundContext = createContext<SoundContextValue>({
  enabled: true,
  volume: DEFAULT_VOLUME,
  toggleSound: () => {},
  setSoundEnabled: () => {},
  playTap: () => {},
  playSwitch: () => {},
  playModal: () => {},
  playConfirm: () => {},
});

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const audioCtxRef = useRef<AudioContext | null>(null);
  const buffersRef = useRef<Partial<Record<SoundKey, AudioBuffer>>>({});
  const loadingRef = useRef<Partial<Record<SoundKey, Promise<AudioBuffer | null>>>>({});
  const lastPlayedRef = useRef<Partial<Record<SoundKey, number>>>({});
  const preloadedRef = useRef<boolean>(false);
  const [enabled, setEnabled] = useState<boolean>(true);
  const enabledRef = useRef<boolean>(true);

  useEffect(() => {
    let initialEnabled = true;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "false") {
        initialEnabled = false;
      }
    } catch {
      initialEnabled = true;
    }
    enabledRef.current = initialEnabled;
    setEnabled(initialEnabled);
  }, []);

  const getAudioContext = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      return audioCtxRef.current;
    }
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    audioCtxRef.current = ctx;
    return ctx;
  }, []);

  const loadBuffer = useCallback(
    async (key: SoundKey): Promise<AudioBuffer | null> => {
      const cached = buffersRef.current[key];
      if (cached) return cached;

      const existingPromise = loadingRef.current[key];
      if (existingPromise) return existingPromise;

      const ctx = getAudioContext();
      if (!ctx) return null;

      const p = fetch(SOUND_FILES[key], { cache: "force-cache" })
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((arr) => (arr ? ctx.decodeAudioData(arr) : null))
        .then((decoded) => {
          if (decoded) {
            buffersRef.current[key] = decoded;
          }
          return decoded;
        })
        .catch(() => null);

      loadingRef.current[key] = p;
      return p;
    },
    [getAudioContext]
  );

  const playSound = useCallback(
    (key: SoundKey, gainScale = 1.0, cooldownMs = 50) => {
      if (!enabledRef.current) return;
      const now = performance.now();
      const prev = lastPlayedRef.current[key] ?? 0;
      if (now - prev < cooldownMs) return;
      lastPlayedRef.current[key] = now;

      const ctx = getAudioContext();
      if (!ctx) return;

      const startPlayback = (buffer: AudioBuffer | null) => {
        if (!buffer || !enabledRef.current || ctx.state === "closed") return;
        try {
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          const gain = ctx.createGain();
          gain.gain.value = Math.min(1, DEFAULT_VOLUME * gainScale);
          source.connect(gain);
          gain.connect(ctx.destination);
          source.start(0);
        } catch {
          // Ignore playback errors when context is restricted
        }
      };

      const run = () => {
        const cached = buffersRef.current[key];
        if (cached) {
          startPlayback(cached);
        } else {
          void loadBuffer(key).then(startPlayback);
        }
      };

      if (ctx.state === "suspended") {
        void ctx.resume().then(run).catch(() => {});
      } else {
        run();
      }
    },
    [getAudioContext, loadBuffer]
  );

  useEffect(() => {
    if (!shouldLoadSound(pathname)) return;
    let cancelled = false;

    const handleUnlock = () => {
      if (cancelled || preloadedRef.current) return;
      const ctx = getAudioContext();
      if (!ctx) return;
      preloadedRef.current = true;
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);

      const preloadAll = () => {
        if (cancelled) return;
        (Object.keys(SOUND_FILES) as SoundKey[]).forEach((k) => {
          void loadBuffer(k);
        });
      };

      if (ctx.state === "suspended") {
        void ctx.resume().then(preloadAll).catch(() => {
          preloadedRef.current = false;
        });
      } else {
        preloadAll();
      }
    };

    window.addEventListener("pointerdown", handleUnlock, { passive: true });
    window.addEventListener("keydown", handleUnlock, { passive: true });

    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, [pathname, getAudioContext, loadBuffer]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => {});
      }
      audioCtxRef.current = null;
      buffersRef.current = {};
      loadingRef.current = {};
      preloadedRef.current = false;
    };
  }, []);

  const setSoundEnabled = useCallback(
    (next: boolean) => {
      enabledRef.current = next;
      setEnabled(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
      if (next) {
        playSound("switch-on", 0.9, 40);
      }
    },
    [playSound]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled(!enabledRef.current);
  }, [setSoundEnabled]);

  const playTap = useCallback(() => {
    playSound("tap", 0.78, 45);
  }, [playSound]);

  const playSwitch = useCallback(
    (isOn = true) => {
      playSound(isOn ? "switch-on" : "switch-off", 0.85, 50);
    },
    [playSound]
  );

  const playModal = useCallback(
    (isOpen = true) => {
      playSound(isOpen ? "modal-open" : "modal-close", 0.75, 80);
    },
    [playSound]
  );

  const playConfirm = useCallback(() => {
    playSound("confirm", 0.95, 120);
  }, [playSound]);

  const value = useMemo(
    () => ({
      enabled,
      volume: DEFAULT_VOLUME,
      toggleSound,
      setSoundEnabled,
      playTap,
      playSwitch,
      playModal,
      playConfirm,
    }),
    [
      enabled,
      toggleSound,
      setSoundEnabled,
      playTap,
      playSwitch,
      playModal,
      playConfirm,
    ]
  );

  return (
    <SoundContext.Provider value={value}>{children}</SoundContext.Provider>
  );
}

export function useSound() {
  return useContext(SoundContext);
}
