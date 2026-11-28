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
import type { UISFXPlayer } from "uisfx";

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

const DEFAULT_VOLUME = 0.58;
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
  const playerRef = useRef<UISFXPlayer | null>(null);
  const createFnRef = useRef<typeof import("uisfx")["createUISFX"] | null>(null);
  const initPromiseRef = useRef<Promise<UISFXPlayer | null> | null>(null);
  const unlockedRef = useRef<boolean>(false);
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

  const getOrCreatePlayerSync = useCallback((): UISFXPlayer | null => {
    if (playerRef.current) return playerRef.current;
    if (!createFnRef.current) return null;
    const player = createFnRef.current({
      pack: "glass",
      volume: DEFAULT_VOLUME,
      enabled: enabledRef.current,
    });
    playerRef.current = player;
    return player;
  }, []);

  const ensurePlayer = useCallback(async (): Promise<UISFXPlayer | null> => {
    if (playerRef.current) return playerRef.current;
    if (createFnRef.current) return getOrCreatePlayerSync();
    if (initPromiseRef.current) return initPromiseRef.current;

    initPromiseRef.current = import("uisfx")
      .then(({ createUISFX }) => {
        createFnRef.current = createUISFX;
        return null;
      })
      .catch(() => null);

    return initPromiseRef.current;
  }, [getOrCreatePlayerSync]);

  useEffect(() => {
    if (!shouldLoadSound(pathname)) return;

    let cancelled = false;

    if (!createFnRef.current && !initPromiseRef.current) {
      initPromiseRef.current = import("uisfx")
        .then(({ createUISFX }) => {
          if (!cancelled) {
            createFnRef.current = createUISFX;
          }
          return null;
        })
        .catch(() => null);
    }

    const handleUnlock = () => {
      if (cancelled || unlockedRef.current) return;
      const player = getOrCreatePlayerSync();
      if (!player) return;

      unlockedRef.current = true;
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);

      void player.unlock().then((ok) => {
        if (!ok || cancelled) {
          unlockedRef.current = false;
          return;
        }
        void player.preload([
          "select",
          "toggle-on",
          "toggle-off",
          "open",
          "close",
          "success",
        ]);
      });
    };

    window.addEventListener("pointerdown", handleUnlock, { passive: true });
    window.addEventListener("keydown", handleUnlock, { passive: true });

    return () => {
      cancelled = true;
      window.removeEventListener("pointerdown", handleUnlock);
      window.removeEventListener("keydown", handleUnlock);
    };
  }, [pathname, getOrCreatePlayerSync]);

  useEffect(() => {
    return () => {
      void playerRef.current?.destroy();
      playerRef.current = null;
      initPromiseRef.current = null;
      unlockedRef.current = false;
    };
  }, []);

  const setSoundEnabled = useCallback(
    (next: boolean) => {
      enabledRef.current = next;
      setEnabled(next);
      playerRef.current?.setEnabled(next);
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
      if (next) {
        const syncPlayer = getOrCreatePlayerSync();
        if (syncPlayer) {
          void syncPlayer.unlock().then(() => {
            syncPlayer.play("toggle-on", { volume: 0.9 });
          });
        } else {
          void ensurePlayer();
        }
      }
    },
    [ensurePlayer, getOrCreatePlayerSync]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled(!enabledRef.current);
  }, [setSoundEnabled]);

  const playTap = useCallback(() => {
    if (!enabledRef.current) return;
    const player = getOrCreatePlayerSync();
    if (!player) return;
    void player.unlock();
    player.play("select", { volume: 0.85, cooldownMs: 45 });
  }, [getOrCreatePlayerSync]);

  const playSwitch = useCallback(
    (isOn = true) => {
      if (!enabledRef.current) return;
      const player = getOrCreatePlayerSync();
      if (!player) return;
      void player.unlock();
      player.play(isOn ? "toggle-on" : "toggle-off", {
        volume: 0.9,
        cooldownMs: 50,
      });
    },
    [getOrCreatePlayerSync]
  );

  const playModal = useCallback(
    (isOpen = true) => {
      if (!enabledRef.current) return;
      const player = getOrCreatePlayerSync();
      if (!player) return;
      void player.unlock();
      player.play(isOpen ? "open" : "close", {
        volume: 0.95,
        cooldownMs: 80,
      });
    },
    [getOrCreatePlayerSync]
  );

  const playConfirm = useCallback(() => {
    if (!enabledRef.current) return;
    const player = getOrCreatePlayerSync();
    if (!player) return;
    void player.unlock();
    player.play("success", { volume: 1.0, cooldownMs: 120 });
  }, [getOrCreatePlayerSync]);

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
