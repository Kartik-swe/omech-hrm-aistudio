/**
 * Color helpers for dynamic COLOR_HEX values returned by the HRM backend.
 */

export function normalizeHex(hex?: string | null, fallback = '#78716c'): string {
  if (!hex) return fallback;
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return fallback;
}

export function hexToRgba(hex?: string | null, alpha = 0.16, fallback = '#78716c'): string {
  const full = normalizeHex(hex, fallback);
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function badgeStyleFromHex(hex?: string | null) {
  const safeHex = normalizeHex(hex);
  return {
    backgroundColor: hexToRgba(safeHex, 0.16),
    borderColor: hexToRgba(safeHex, 0.45),
    color: safeHex,
  };
}

export function cellStyleFromHex(hex?: string | null) {
  const safeHex = normalizeHex(hex);
  return {
    backgroundColor: hexToRgba(safeHex, 0.14),
    color: safeHex,
  };
}
