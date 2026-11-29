export const SUPPORTED_LANGUAGES = ['tr', 'en'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/** PRD §17: the device language is used when supported; otherwise Turkish. */
export const FALLBACK_LANGUAGE: SupportedLanguage = 'tr';

export function isSupportedLanguage(value: string): value is SupportedLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/**
 * Picks the first supported language from the device's preferred locales (most preferred first).
 * Accepts BCP 47 tags such as "en-GB" or "tr-TR"; matching is on the language subtag.
 */
export function resolveLanguage(preferredLanguageTags: readonly string[]): SupportedLanguage {
  for (const tag of preferredLanguageTags) {
    const language = tag.split(/[-_]/)[0]?.toLowerCase() ?? '';
    if (isSupportedLanguage(language)) {
      return language;
    }
  }
  return FALLBACK_LANGUAGE;
}
