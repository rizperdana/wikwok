import { LANGUAGES, DEFAULT_LANG } from '../config/site';

export function pickLang(navigatorLangs: readonly string[] | undefined): string {
  for (const raw of navigatorLangs ?? []) {
    const code = raw.toLowerCase().split('-')[0];
    if (LANGUAGES.some((l) => l.code === code)) return code;
  }
  return DEFAULT_LANG;
}

export function isSupported(code: string): boolean {
  return LANGUAGES.some((l) => l.code === code);
}
