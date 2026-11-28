import { Barlow_Condensed } from 'next/font/google';
import localFont from 'next/font/local';

/*
 * The app's faces (frontend/src/theme/tokens.ts, face.ts), self-hosted by next/font: FiraGO for text, Barlow
 * Condensed for numbers, and BPG Nino Mtavruli for Georgian (globals.css, every role but paragraphs).
 */

// The app's number weights: numMedium 600, num 700, numHeavy 800.
export const barlow = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-barlow', display: 'swap' });

// The website's subsets (Latin and Georgian, every OpenType feature kept). The app's roles: body and para 400,
// caption, meta and callout 500, heading and buttons 600, title and headline 700, display 800.
export const firago = localFont({
  src: [
    { path: './fonts/FiraGO-Regular.woff2', weight: '400' },
    { path: './fonts/FiraGO-Medium.woff2', weight: '500' },
    { path: './fonts/FiraGO-SemiBold.woff2', weight: '600' },
    { path: './fonts/FiraGO-Bold.woff2', weight: '700' },
    { path: './fonts/FiraGO-ExtraBold.woff2', weight: '800' },
  ],
  variable: '--font-firago',
  display: 'swap',
});

export const fontVariables = `${barlow.variable} ${firago.variable}`;
