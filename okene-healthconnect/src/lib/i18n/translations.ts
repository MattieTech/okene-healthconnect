/**
 * Extensible multilingual UI dictionary for Okene HealthConnect.
 * English ("en") is the default language.
 * Additional Nigerian languages (e.g., "ebira", "igala", "yoruba") can be added here.
 * Clinical/patient-facing Ebira translations are only surfaced when `verified: true`
 * (validated by a qualified native Ebira speaker / health educator).
 */

export type SupportedLanguage = "en" | "ebira";

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: "English",
  ebira: "Ebira",
};

type TranslationEntry = {
  en: string;
  ebira?: string;
  verified?: boolean;
};

const DICTIONARY: Record<string, TranslationEntry> = {
  "nav.notifications": { en: "Notifications" },
  "nav.signOut": { en: "Sign out" },
  "nav.education": { en: "Health Education" },
  "empty.patients": { en: "No patient records available yet." },
  "empty.notifications": { en: "No notifications yet." },
};

export function translateUi(key: string, lang: SupportedLanguage = "en"): string {
  const entry = DICTIONARY[key];
  if (!entry) return key;
  if (lang === "ebira" && entry.verified && entry.ebira) {
    return entry.ebira;
  }
  return entry.en;
}
