import { useColorScheme } from 'react-native';

import { colors, type ColorScheme, type ThemeColors } from '@/theme/tokens';

/** Theme follows the device setting; it is not synced across devices or accounts (PRD §17). */
export function useColorSchemeName(): ColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

export function useThemeColors(): ThemeColors {
  return colors[useColorSchemeName()];
}
