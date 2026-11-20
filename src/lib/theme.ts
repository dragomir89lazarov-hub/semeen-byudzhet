import { useColorScheme } from 'react-native';

export interface Theme {
  dark: boolean;
  bg: string; surface: string; sunk: string; ink: string; ink2: string; line: string;
  accent: string; accentInk: string; accentSoft: string;
  good: string; goodSoft: string; warn: string; warnSoft: string; bad: string; badSoft: string;
  cats: string[];
}

export const light: Theme = {
  dark: false,
  bg: '#F1F3F7', surface: '#FFFFFF', sunk: '#E7EAF0', ink: '#151B26', ink2: '#5A6475', line: '#DADFE7',
  accent: '#5B3A9E', accentInk: '#FFFFFF', accentSoft: '#ECE5F8',
  good: '#1D7A4C', goodSoft: '#E1F2E8', warn: '#9A5B00', warnSoft: '#FAEFD9', bad: '#B42318', badSoft: '#FBE5E2',
  // 36 colours: the first 12 are the originals (indexes are stored in the database, so never reorder);
  // 12–35 were picked to be as far as possible from all the others, in both themes.
  cats: [
    '#2F6FD0', '#D9822B', '#C2417A', '#6C7A89', '#2E9C8A', '#8E6AD8', '#A8921A', '#E25C4B', '#3F8F3A', '#8A5A2B', '#4F5FC0', '#D9648F',
    '#8B1698', '#279CB9', '#AE192F', '#1F1FDB', '#C62CCE', '#7E9816', '#7E3F30', '#981664', '#30667E', '#AE4D19', '#30537E', '#6A7E30',
    '#90374D', '#23A46A', '#B58845', '#7D1FDB', '#1F90DB', '#7E6630', '#B54556', '#169198', '#57A423', '#B56645', '#987116', '#DB1F32',
  ],
};

export const dark: Theme = {
  dark: true,
  bg: '#0E1218', surface: '#161B24', sunk: '#1F2632', ink: '#E8ECF2', ink2: '#9AA4B4', line: '#2A3240',
  accent: '#AE93EE', accentInk: '#160F24', accentSoft: '#2A2240',
  good: '#52C68E', goodSoft: '#15291F', warn: '#E8AA45', warnSoft: '#2D2210', bad: '#F27B70', badSoft: '#331816',
  cats: [
    '#6A9DEB', '#EEA25A', '#E072A3', '#98A5B3', '#4FC2AE', '#AE93EE', '#CDB743', '#F28474', '#6CC067', '#C9925E', '#8C9AF0', '#F29AB8',
    '#CE29E0', '#5FC4DD', '#E43F58', '#6C6CEA', '#DC74E2', '#BCE029', '#BC644E', '#E02997', '#4E9BBC', '#E4793F', '#4E7FBC', '#A0BC4E',
    '#C36079', '#4AD998', '#D1B285', '#AB6CEA', '#6CB7EA', '#BC9B4E', '#D18590', '#29D7E0', '#83D94A', '#D19C85', '#E0A929', '#EA6C78',
  ],
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Colour for a stored index. Past the palette, a new colour is generated (golden-angle hues), so indexes never repeat a colour. */
export const catColor = (t: Theme, i: number | null | undefined) => {
  const k = Math.max(0, Math.floor(i ?? 0));
  if (k < t.cats.length) return t.cats[k];
  const h = Math.round((k * 137.508) % 360), l = t.dark ? 64 + (k % 3) * 4 : 36 + (k % 3) * 6;
  return `hsl(${h}, ${t.dark ? 62 : 58}%, ${l}%)`;
};

/** Hue (0–360) of a palette colour, used to show the palette as a rainbow; greys go first. */
export function hueOf(c: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(c);
  if (!m) { const h = /^hsl\((\d+)/.exec(c); return h ? Number(h[1]) : 0; }
  const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.12) return -1;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** Lowest colour index not in `used` (past the palette the colours are generated, so there is always one). */
export function firstFreeColor(used: Iterable<number>): number {
  const set = new Set(used); let n = 0;
  while (set.has(n)) n++;
  return n;
}
