import { Barlow_Condensed } from 'next/font/google';
import localFont from 'next/font/local';

/*
 * The app's faces (frontend/src/theme/tokens.ts, face.ts), self-hosted by next/font: Google Sans for all text in ka,
 * ru and en since 3 Dec (spec 67 §2.1), Georgian in ordinary letters, and Barlow Condensed for numbers (V-370).
 */

// The app's number weights: numMedium 600, num 700, numHeavy 800.
export const barlow = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-barlow', display: 'swap' });

// The app's own files, already cut to Latin and Georgian (GoogleSans-OFL.txt beside them): body 500, small text 600,
// titles 700.
export const googleSans = localFont({
  src: [
    { path: './fonts/GoogleSans_500Medium.ttf', weight: '500' },
    { path: './fonts/GoogleSans_600SemiBold.ttf', weight: '600' },
    { path: './fonts/GoogleSans_700Bold.ttf', weight: '700' },
  ],
  variable: '--font-google-sans',
  display: 'swap',
});

export const fontVariables = `${barlow.variable} ${googleSans.variable}`;
