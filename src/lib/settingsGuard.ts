/*
 * Which setting changes are asked once more in place before they save. A weighty switch changes the app
 * for every customer; a weighty value makes everyone act (update the app, accept the terms again), so
 * one typo there reaches every phone.
 */

/** Switches that change what every customer gets. */
const WEIGHTY_SWITCHES = new Set(['PAYWALL_ENABLED', 'WEB_PAYMENTS_ENABLED', 'ACCOUNTS_ENABLED', 'COACH_ENABLED', 'ALLOW_DEV_MEDIA']);

const MIN_VERSIONS = new Set(['MIN_APP_VERSION_IOS', 'MIN_APP_VERSION_ANDROID']);

/** The newest-version setting shown beside each oldest-allowed one, so a typo stands out. */
export const LATEST_FOR: Record<string, string> = {
  MIN_APP_VERSION_IOS: 'LATEST_APP_VERSION_IOS',
  MIN_APP_VERSION_ANDROID: 'LATEST_APP_VERSION_ANDROID',
};

export const isWeightySwitch = (name: string) => WEIGHTY_SWITCHES.has(name);

export type Question =
  | 'on' // a weighty switch turns on
  | 'off' // a weighty switch turns off
  | 'devOn' // unlicensed sample clips turn on
  | 'resetSwitch' // a weighty switch goes back to the server's value, which the panel can't see
  | 'resetValue' // a weighty value goes back to the server's value
  | 'minVersion' // every older phone must update
  | 'terms'; // everyone accepts the terms again

/** The question to ask before `next` saves (null: back to the server's value), or null to save at once. */
export function questionFor(name: string, next: string | null): Question | null {
  const switchy = WEIGHTY_SWITCHES.has(name);
  const valued = MIN_VERSIONS.has(name) || name === 'TERMS_VERSION';
  if (next === null) return switchy ? 'resetSwitch' : valued ? 'resetValue' : null;
  if (name === 'ALLOW_DEV_MEDIA') return next === 'true' ? 'devOn' : null;
  if (switchy) return next === 'true' ? 'on' : 'off';
  if (MIN_VERSIONS.has(name)) return 'minVersion';
  if (name === 'TERMS_VERSION') return 'terms';
  return null;
}
