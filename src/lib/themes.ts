export type ThemeMode = 'dark' | 'light';
export type Contrast = 'standard' | 'high';

export interface ThemePreset {
  id: string;
  name: string;
  mode: ThemeMode;
  /** For the picker preview + <meta name="theme-color"> */
  bg: string;
  card: string;
  primary: string;
  fg: string;
}

/** Fixed presets (defined in styles/themes.css). Users pick one; they can't edit raw colours. */
export const THEMES: ThemePreset[] = [
  { id: 'midnight', name: 'Midnight Green', mode: 'dark', bg: '#111111', card: '#1E1E1E', primary: '#22C55E', fg: '#FFFFFF' },
  { id: 'oled', name: 'OLED Black', mode: 'dark', bg: '#000000', card: '#121212', primary: '#4ADE80', fg: '#FFFFFF' },
  { id: 'teal', name: 'Deep Teal', mode: 'dark', bg: '#0B1717', card: '#132626', primary: '#5EEAD4', fg: '#ECFEFF' },
  { id: 'violet', name: 'Violet Dusk', mode: 'dark', bg: '#141418', card: '#1F1F26', primary: '#A78BFA', fg: '#FFFFFF' },
  { id: 'daylight', name: 'Daylight', mode: 'light', bg: '#F2F2F7', card: '#FFFFFF', primary: '#16A34A', fg: '#0A0A0A' },
  { id: 'mint', name: 'Mint', mode: 'light', bg: '#E8F8EF', card: '#FFFFFF', primary: '#059669', fg: '#052E1C' },
  { id: 'paper', name: 'Paper', mode: 'light', bg: '#F7F5F0', card: '#FFFFFF', primary: '#0F766E', fg: '#1C1917' },
];

export const DEFAULT_THEME = 'midnight';
const LS_KEY = 'myhisab-theme';

export function getTheme(id: string): ThemePreset {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

/** Applies a preset. The choice is also mirrored to localStorage only so the first paint has the right colours. */
export function applyTheme(id: string, contrast: Contrast) {
  const t = getTheme(id);
  const root = document.documentElement;
  root.dataset.theme = t.id;
  root.dataset.mode = t.mode;
  root.dataset.contrast = contrast;
  root.style.colorScheme = t.mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ id: t.id, mode: t.mode, contrast }));
  } catch {
    /* private mode */
  }
}
