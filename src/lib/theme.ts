import { FONT_PAIRINGS } from '../data/defaults.ts';
import type { PortfolioConfig } from '../types/portfolio.ts';

export function applyPortfolioTheme(config: PortfolioConfig): void {
  const root = document.documentElement;
  const { colors, fontPairing, radiusPreset, mode } = config.theme;

  if (mode === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--pt-bg', colors.background);
  root.style.setProperty('--pt-surface', colors.surface);
  root.style.setProperty('--pt-text', colors.text);
  root.style.setProperty('--pt-muted', colors.muted);
  root.style.setProperty('--pt-border', colors.border);
  root.style.setProperty('--pt-accent', colors.accent);
  root.style.setProperty('--pt-accent-text', colors.accentText);
  root.style.setProperty('--pt-accent-2', colors.secondaryAccent || '#8b5cf6');

  const font = FONT_PAIRINGS.find((f) => f.id === fontPairing) ?? FONT_PAIRINGS[0];
  root.style.setProperty('--pt-font-display', font.display);
  root.style.setProperty('--pt-font-body', font.body);

  const radiusMap = {
    sharp: { card: '2px', btn: '2px' },
    balanced: { card: '14px', btn: '9px' },
    soft: { card: '22px', btn: '14px' },
  };
  const rad = radiusMap[radiusPreset] ?? radiusMap.balanced;
  root.style.setProperty('--pt-radius-card', rad.card);
  root.style.setProperty('--pt-radius-btn', rad.btn);

  root.style.setProperty('--pt-marquee-duration', `${config.motion.marqueeSpeed || 28}s`);

  document.title = `${config.identity.brandName} — ${config.identity.fullName}`;
}

export function safeHref(raw: string, allowContact = false): string {
  const value = raw.trim();
  if (!value) return '#';
  if (value.startsWith('#')) return value;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    if (allowContact && (parsed.protocol === 'mailto:' || parsed.protocol === 'tel:')) {
      return parsed.toString();
    }
    return '#';
  } catch {
    return '#';
  }
}

export function buildContactHref(type: string, value: string, explicitUrl: string): string {
  const custom = explicitUrl.trim();
  if (custom) return safeHref(custom, true);
  const v = value.trim();
  if (!v) return '#';
  if (type === 'email') return `mailto:${v}`;
  if (type === 'phone') return `tel:${v.replace(/[^+\d]/g, '')}`;
  if (type === 'whatsapp') {
    const digits = v.replace(/[^\d]/g, '');
    return digits ? `https://wa.me/${digits}` : '#';
  }
  if (type === 'telegram') {
    const handle = v.replace(/^@/, '');
    return handle ? `https://t.me/${encodeURIComponent(handle)}` : '#';
  }
  return safeHref(v, true);
}

export function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}
