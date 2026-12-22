export const theme = {
  bg: '#0B0C0F',
  card: '#16181D',
  cardHigh: '#1E2128',
  line: '#272A32',
  text: '#F2F3F5',
  muted: '#8A8F98',
  faint: '#5A5F69',
  accent: '#7CE0B5',
  accentSoft: 'rgba(124, 224, 181, 0.14)',
  danger: '#FF6B6B',
};

export const radius = { sm: 10, md: 14, lg: 20, pill: 999 };

// Adds transparency to a #RRGGBB color, e.g. withAlpha('#FF0000', 0.15).
export function withAlpha(hex: string, alpha: number) {
  const a = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex}${a}`;
}
