# admin/: the admin panel (plan/44)

A private website for the founder and staff: the dashboard, staff, the activity log (phase 0), customers and payments (phase 1), the exercises' text (phase 2), their videos (phase 3), the other text and the owner's training data (phase 4); settings come in a later phase. Georgian is its main language, English the second. Next.js (App Router), TypeScript, Tailwind 4. It talks only to our `api` function's `/v1/admin/*` routes, and only from its own server.

```bash
cp .env.example .env.local   # API_URL: the api function's base URL (not a secret)
npm install
npm run dev                  # http://localhost:3200
npm run check                # typecheck + tests + lint; `npm run build` before handing over
```

## Structure

```
src/app/(auth)/sign-in/   the only public page: email, then the emailed code
src/app/(panel)/          everything behind sign-in: layout (menu), dashboard, customers, payments, exercises, media, content, staff, activity
                          (customers/[id]/export and payments/export are downloads: route handlers that pass the api's answer on as a file)
src/i18n/                 ka (main) and en: every word the panel shows; index.test.ts keeps them in step
src/server/               server-only: api client, session cookie, page reads, Server Actions
src/features/             the screens' client parts (forms, menu, row controls)
src/components/           the form kit (ui.tsx) and page furniture (layout.tsx)
src/lib/                  pure rules: schemas, wording, formats; lib/api/types.ts = the contract copy
```

## Rules

- **No database keys here.** The panel knows one value, `API_URL`. The session is the api's `gba_` token in an httpOnly `__Host-` cookie that only the panel's server reads.
- **The api decides who may do what.** `ROLE_PERMISSIONS` (in the contract) hides menu items and controls; every route checks again.
- **Every screen:** `requireMe()` first (redirects without a session), a `loading.tsx` shaped like the page, reads through `server/data.ts` (an ended session redirects, any other failure reaches `(panel)/error.tsx`).
- **Every form:** a Server Action with `useActionState`, one zod schema used in the browser and in the action, `SubmitButton` for the busy state. A finished change is a toast; an error stays by its form.
- **`lib/api/types.ts`** is a verbatim copy of `backend/supabase/functions/_shared/admin-api.ts` after its three header lines (`types.test.ts` checks). Change the source, then copy it again.
- **Words** live in `src/i18n/`, never in a component. A page reads `getI18n()` (the `gsa_lang` cookie, Georgian without one) and hands client parts the piece of the dictionary they need. Georgian is written as Georgian, not translated word for word.
- **Customers:** the api never sends a backup's contents or a card; don't add either to a screen. A change to a customer needs a reason (`note`), which the activity log keeps. Lists that can grow (customers, orders) are searched and paged on the server with a GET form and links.
- **Videos** go from the browser straight to storage: `lib/video.ts` reads the file (frame, length, a poster frame), the api gives two one-time links, the browser PUTs, the api checks and records. The shape always comes from the picture (`shapeOf`), never from the file name; the name only says which exercise (`matchExercise`). A video never plays by itself, and its frame keeps the clip's proportions.
- **Dates and numbers are worded on the server.** A browser may not know Georgian formats, so a client component gets finished text, not a date to format.
- **Exercise text** is checked by `parseExerciseText` (in the contract copy): in the browser before sending, in the action, and in the api.
- Design: the app's dark tokens, Iris for the main action, no red, teal or green. Content is edited in ka, en and ru.
