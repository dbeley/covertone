import { writable } from "svelte/store";

export type Theme = "system" | "light" | "dark" | "amoled";
export type AppliedTheme = "light" | "dark" | "amoled";

export interface SettingsState {
  theme: Theme;
  appliedTheme: AppliedTheme;
  serverUrl: string;
  username: string;
  password: string;
  isConfigured: boolean;
  scrobbleEnabled: boolean;
  autoDJ: boolean;
  aiEndpoint: string;
  aiKey: string;
  aiModel: string;
  accentColor: string;
  fullscreen: boolean;
  offlineCacheEnabled: boolean;
  playbackRate: number;
}

const STORAGE_KEY = "covertone-settings";

export const MIN_PLAYBACK_RATE = 0.25;
export const MAX_PLAYBACK_RATE = 2;

export function clampPlaybackRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1;
  return Math.min(MAX_PLAYBACK_RATE, Math.max(MIN_PLAYBACK_RATE, rate));
}

function resolveAppliedTheme(theme: Theme): AppliedTheme {
  if (theme === "system") {
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches
    ) {
      return "dark";
    }
    return "light";
  }
  return theme as AppliedTheme;
}

interface RuntimeConfig {
  server?: string;
  username?: string;
  password?: string;
  aiEndpoint?: string;
  aiKey?: string;
  aiModel?: string;
}

declare global {
  interface Window {
    __COVERTONE_CONFIG__?: RuntimeConfig;
  }
}

function loadRuntimeConfig(): Partial<SettingsState> {
  const cfg =
    typeof window !== "undefined" ? window.__COVERTONE_CONFIG__ : undefined;
  const result: Partial<SettingsState> = {};
  if (cfg?.server && cfg?.username) {
    result.serverUrl = cfg.server;
    result.username = cfg.username;
    result.password = cfg.password ?? "";
  }
  if (cfg?.aiEndpoint) result.aiEndpoint = cfg.aiEndpoint;
  if (cfg?.aiKey) result.aiKey = cfg.aiKey;
  if (cfg?.aiModel) result.aiModel = cfg.aiModel;
  return result;
}

function loadPersisted(): Partial<SettingsState> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return JSON.parse(stored);
  } catch {
    /* ignore */
  }
  return loadRuntimeConfig();
}

function persist(state: Partial<SettingsState>): void {
  try {
    const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...existing, ...state }),
    );
  } catch {
    /* ignore */
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function applyAccentColor(hex: string): void {
  if (
    typeof document === "undefined" ||
    !hex ||
    !/^#[0-9a-fA-F]{6}$/.test(hex)
  ) {
    if (typeof document !== "undefined") {
      document.documentElement.style.removeProperty("--accent");
      document.documentElement.style.removeProperty("--ring");
    }
    return;
  }
  document.documentElement.style.setProperty("--accent", hex);
  document.documentElement.style.setProperty("--ring", hexToRgba(hex, 0.2));
}

function createSettings() {
  const persisted = loadPersisted();
  const theme = (persisted.theme as Theme) ?? "system";

  const { subscribe, set, update } = writable<SettingsState>({
    theme,
    appliedTheme: resolveAppliedTheme(theme),
    serverUrl: persisted.serverUrl ?? "",
    username: persisted.username ?? "",
    password: persisted.password ?? "",
    isConfigured: !!(persisted.serverUrl && persisted.username),
    scrobbleEnabled: persisted.scrobbleEnabled ?? true,
    autoDJ: persisted.autoDJ ?? true,
    aiEndpoint: persisted.aiEndpoint ?? "https://api.deepseek.com",
    aiKey: persisted.aiKey ?? "",
    aiModel: persisted.aiModel ?? "deepseek-v4-flash",
    accentColor: persisted.accentColor ?? "",
    fullscreen: persisted.fullscreen ?? false,
    offlineCacheEnabled: persisted.offlineCacheEnabled ?? false,
    playbackRate: clampPlaybackRate(persisted.playbackRate ?? 1),
  });

  if (persisted.accentColor) {
    applyAccentColor(persisted.accentColor);
  }

  return {
    subscribe,
    setTheme(theme: Theme) {
      update((state) => {
        const next = {
          ...state,
          theme,
          appliedTheme: resolveAppliedTheme(theme),
        };
        persist({ theme });
        return next;
      });
    },
    setFullscreen(fullscreen: boolean) {
      update((state) => {
        const next = { ...state, fullscreen };
        persist({ fullscreen });
        return next;
      });
    },
    setPlaybackRate(rate: number) {
      update((state) => {
        const next = { ...state, playbackRate: clampPlaybackRate(rate) };
        persist({ playbackRate: next.playbackRate });
        return next;
      });
    },
    setOfflineCacheEnabled(enabled: boolean) {
      update((state) => {
        const next = { ...state, offlineCacheEnabled: enabled };
        persist({ offlineCacheEnabled: enabled });
        return next;
      });
    },
    setScrobbleEnabled(enabled: boolean) {
      update((state) => {
        const next = { ...state, scrobbleEnabled: enabled };
        persist({ scrobbleEnabled: enabled });
        return next;
      });
    },
    setAutoDJ(enabled: boolean) {
      update((state) => {
        const next = { ...state, autoDJ: enabled };
        persist({ autoDJ: enabled });
        return next;
      });
    },
    setServerConfig(config: {
      server: string;
      username: string;
      password: string;
    }) {
      update((state) => {
        const next = {
          ...state,
          serverUrl: config.server,
          username: config.username,
          password: config.password,
          isConfigured: !!(config.server && config.username),
        };
        persist({
          serverUrl: config.server,
          username: config.username,
          password: config.password,
        });
        return next;
      });
    },
    setAiConfig(config: { endpoint: string; key: string; model: string }) {
      update((state) => {
        const next = {
          ...state,
          aiEndpoint: config.endpoint,
          aiKey: config.key,
          aiModel: config.model,
        };
        persist({
          aiEndpoint: config.endpoint,
          aiKey: config.key,
          aiModel: config.model,
        });
        return next;
      });
    },
    setAccentColor(color: string) {
      update((state) => {
        const next = { ...state, accentColor: color };
        persist({ accentColor: color });
        applyAccentColor(color);
        return next;
      });
    },
    reset() {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
      applyAccentColor("");
      set({
        theme: "system",
        appliedTheme: resolveAppliedTheme("system"),
        serverUrl: "",
        username: "",
        password: "",
        isConfigured: false,
        scrobbleEnabled: true,
        autoDJ: true,
        aiEndpoint: "https://api.deepseek.com",
        aiKey: "",
        aiModel: "deepseek-v4-flash",
        accentColor: "",
        fullscreen: false,
        offlineCacheEnabled: false,
        playbackRate: 1,
      });
    },
    reload() {
      const persisted = loadPersisted();
      const theme = (persisted.theme as Theme) ?? "system";
      set({
        theme,
        appliedTheme: resolveAppliedTheme(theme),
        serverUrl: persisted.serverUrl ?? "",
        username: persisted.username ?? "",
        password: persisted.password ?? "",
        isConfigured: !!(persisted.serverUrl && persisted.username),
        scrobbleEnabled: persisted.scrobbleEnabled ?? true,
        autoDJ: persisted.autoDJ ?? true,
        aiEndpoint: persisted.aiEndpoint ?? "https://api.deepseek.com",
        aiKey: persisted.aiKey ?? "",
        aiModel: persisted.aiModel ?? "deepseek-v4-flash",
        accentColor: persisted.accentColor ?? "",
        fullscreen: persisted.fullscreen ?? false,
        offlineCacheEnabled: persisted.offlineCacheEnabled ?? false,
        playbackRate: clampPlaybackRate(persisted.playbackRate ?? 1),
      });
    },
  };
}

export const settings = createSettings();
