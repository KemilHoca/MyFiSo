/**
 * MyFiSo design tokens (PRD §2). Brand fonts (Manrope for headings, Inter for body) will be
 * loaded in a later phase; until then the platform system font is used.
 */
export const brand = {
  anthracite: '#252D32',
  turquoise: '#35C6B2',
  darkAnthracite: '#171D21',
  lightGray: '#F2F6F5',
  lightTurquoise: '#B9EDE5',
} as const;

export const colors = {
  light: {
    background: brand.lightGray,
    surface: '#FFFFFF',
    text: brand.anthracite,
    textSecondary: '#4F5B61',
    accent: '#1E8C7D',
    accentContrast: '#FFFFFF',
    border: '#D5DEDC',
    danger: '#B3261E',
  },
  dark: {
    background: brand.darkAnthracite,
    surface: brand.anthracite,
    text: brand.lightGray,
    textSecondary: '#AEBBB8',
    accent: brand.turquoise,
    accentContrast: brand.darkAnthracite,
    border: '#3A464D',
    danger: '#F2B8B5',
  },
} as const;

export type ColorScheme = keyof typeof colors;
export type ThemeColors = (typeof colors)[ColorScheme];

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 64 } as const;
export const radius = { sm: 6, md: 12, lg: 20 } as const;
export const typography = {
  title: { fontSize: 32, lineHeight: 40, fontWeight: '700' },
  subtitle: { fontSize: 18, lineHeight: 26, fontWeight: '500' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;
