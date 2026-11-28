/** Light, dark or the device's own (founder, 28 Nov): shared by the server (the cookie) and the switch. */
export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const isTheme = (v: unknown): v is Theme => (THEMES as readonly unknown[]).includes(v);
