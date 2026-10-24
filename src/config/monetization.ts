/**
 * Monetization is opt-in: every third-party script stays inert until its ID/URL is filled in here.
 *   - Saweria card: works as soon as saweriaUrl is set (no script).
 *   - Adsterra: paste the full `invoke.js` URL from your Adsterra dashboard into adsterra.scriptUrl.
 *   - Monetag: paste the full tag script URL (or verification-free zone tag) into monetag.tagUrl.
 *   - AdSense: paste your ca-pub-… client into adsense.client after the site is approved, and the
 *     numeric ad unit id into adsense.slot. Leave slot empty for Auto ads.
 *     It only loads when the page is served from adsense.domain (rizperdana.github.io).
 */
export const MONETIZATION = {
  saweriaUrl: 'https://saweria.co/rizperdana',
  supportEvery: { min: 8, max: 10 },
  adsterra: { scriptUrl: '' },
  monetag: { tagUrl: '' },
  adsense: { client: '', slot: '', domain: 'rizperdana.github.io' },
} as const;
