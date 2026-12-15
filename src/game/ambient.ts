import type { Ambience, Season } from '../domain/types';

export type AmbientSettings = {
  seasonalTheme: boolean;
};

/**
 * Lookup tables, keyed by date, loaded from `content/ambient/` (ADR-0003). Empty today: the
 * shape is fixed now so that adding solar terms and lunar festivals at M3 is a data change.
 */
export type AmbientContent = {
  /** `YYYY-MM-DD` -> solar term. Astronomical moments, so the key is locale-independent. */
  solarTerms?: Record<string, string>;
  /** `zh-CN:YYYY-MM-DD` -> festival. Lunar festivals are culture-specific, so the key is not. */
  festivals?: Record<string, string>;
};

export const emptyContent: AmbientContent = {};

/** Meteorological seasons: whole months, so the boundary is legible to the user. */
const SEASON_BY_MONTH: Season[] = [
  'winter',
  'winter',
  'spring',
  'spring',
  'spring',
  'summer',
  'summer',
  'summer',
  'autumn',
  'autumn',
  'autumn',
  'winter',
];

const ornaments: Record<Season, Ambience['ornament']> = {
  spring: 'blossom-vase',
  summer: 'shell',
  autumn: 'acorn',
  winter: 'snow-globe',
};

const MOTIFS: Record<Season, string[]> = {
  spring: ['petal'],
  summer: ['cicada'],
  autumn: ['leaf'],
  winter: ['frost'],
};

const neutralPalette: Ambience['palette'] = {
  deskEdgeTint: 'transparent',
  motifPrimary: 'transparent',
  motifSecondary: 'transparent',
  motifDetail: 'transparent',
};

const SEASONAL_PALETTES: Record<Season, Ambience['palette']> = {
  spring: {
    deskEdgeTint: '#efb1b49c',
    motifPrimary: '#cc798a',
    motifSecondary: '#d88c98',
    motifDetail: '#d68f99',
  },
  summer: {
    deskEdgeTint: '#a4b072ae',
    motifPrimary: '#52613a99',
    motifSecondary: '#52613a82',
    motifDetail: '#52613a69',
  },
  autumn: {
    deskEdgeTint: '#d98e46a6',
    motifPrimary: '#a4562d',
    motifSecondary: '#dc9d45',
    motifDetail: '#8e4e2a',
  },
  winter: {
    ...neutralPalette,
    deskEdgeTint: '#abcdddcc',
    motifPrimary: '#fffdfa',
  },
};

/**
 * The single source of seasonal look. Everything downstream — palettes, motifs, the tree's
 * outfit — consumes this value instead of reading a date, which is what makes the feature
 * testable and switchable. Precedence: festival > solar term > season.
 */
export function deriveAmbience(
  dateKey: string,
  locale = 'zh-CN',
  settings: AmbientSettings,
  content: AmbientContent = emptyContent,
): Ambience {
  if (!settings.seasonalTheme) {
    return {
      season: 'spring',
      term: null,
      festival: null,
      motifs: [],
      ornament: null,
      palette: neutralPalette,
    };
  }
  const month = Number(dateKey.slice(5, 7));
  const season = SEASON_BY_MONTH[month - 1] ?? 'spring';
  const festival = content.festivals?.[`${locale}:${dateKey}`] ?? null;
  const term = festival === null ? (content.solarTerms?.[dateKey] ?? null) : null;
  const motifs = festival !== null ? [...(MOTIFS[season] ?? []), festival] : (MOTIFS[season] ?? []);
  return {
    season,
    term,
    festival,
    motifs,
    ornament: ornaments[season],
    palette: SEASONAL_PALETTES[season],
  };
}
