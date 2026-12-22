import AsyncStorage from '@react-native-async-storage/async-storage';

// Everything is stored on the phone only. Nothing goes to a server.

export type RuleSettings = Record<string, boolean>; // ruleId -> on/off
export type AllSettings = Record<string, RuleSettings>; // platformId -> rules

// Which screen is showing. Saved so reopening the app lands you back where you were.
export type Screen = { name: 'home' } | { name: 'settings' } | { name: 'platform'; id: string };

const SETTINGS_KEY = 'rf:settings';
const SCREEN_KEY = 'rf:screen';
const urlKey = (platformId: string) => `rf:url:${platformId}`;

// Local date (not UTC), so "today" resets at your midnight.
function localDate() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const todayKey = () => `rf:time:${localDate()}`;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function loadSettings(): Promise<AllSettings> {
  return readJson(SETTINGS_KEY, {});
}

export async function saveSettings(s: AllSettings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

export function loadScreen(): Promise<Screen | null> {
  return readJson(SCREEN_KEY, null);
}

export async function saveScreen(s: Screen) {
  await AsyncStorage.setItem(SCREEN_KEY, JSON.stringify(s)).catch(() => {});
}

// The last page you were on inside each platform, e.g. a specific DM thread.
export async function loadLastUrls(platformIds: string[]): Promise<Record<string, string>> {
  try {
    const pairs = await AsyncStorage.multiGet(platformIds.map(urlKey));
    const out: Record<string, string> = {};
    pairs.forEach(([, url], i) => {
      if (url) out[platformIds[i]] = url;
    });
    return out;
  } catch {
    return {};
  }
}

export async function saveLastUrl(platformId: string, url: string) {
  await AsyncStorage.setItem(urlKey(platformId), url).catch(() => {});
}

// Seconds spent per platform today.
export function loadTodayTime(): Promise<Record<string, number>> {
  return readJson(todayKey(), {});
}

export async function addTime(platformId: string, seconds: number) {
  const t = await loadTodayTime();
  t[platformId] = (t[platformId] ?? 0) + seconds;
  await AsyncStorage.setItem(todayKey(), JSON.stringify(t));
}

// Count of blocked attempts today (reels you tried to scroll to, etc.).
const blockedKey = () => `rf:blocked:${localDate()}`;

export function loadBlockedCount(): Promise<number> {
  return readJson(blockedKey(), 0);
}

export async function addBlocked() {
  const n = await loadBlockedCount();
  await AsyncStorage.setItem(blockedKey(), String(n + 1));
}

export function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  if (m < 1) return `${seconds}s`;
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

// One-time flags, like "already showed the swipe hint".
export async function loadFlag(name: string) {
  return (await readJson<boolean>(`rf:flag:${name}`, false)) === true;
}

export async function setFlag(name: string) {
  await AsyncStorage.setItem(`rf:flag:${name}`, 'true').catch(() => {});
}
