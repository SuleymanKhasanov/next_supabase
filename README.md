# Next.js + Supabase + AG-Grid Views

Next.js 16 (App Router) app where authenticated users can persist AG-Grid table
configurations ("views") per table. Views are user-scoped via Supabase RLS.
Grid data is fetched via server-side API with sort/filter/pagination — no
client-side data processing.

## Stack

- Next.js 16 (App Router, React 19)
- Supabase Auth + Postgres + RLS
- AG-Grid Community 35 (Infinite Row Model)
- Tailwind v4 + shadcn/ui
- TypeScript, Zod, React Hook Form

## Pages

- `/login`, `/signup` — Supabase email + password (with email confirmation)
- `/auth/callback` — exchanges confirmation code
- `/dashboard` — saved views grouped by table
- `/invoices`, `/orders` — server-rendered grid + view selector

## Local setup (against a fresh Supabase project)

1. **Create a Supabase project** at [supabase.com](https://supabase.com/dashboard).
2. In the project's **Authentication → URL Configuration**, set the
   redirect URL to `http://localhost:3000/auth/callback`. For production add
   your deployed origin.
3. Copy credentials into `.env.local`:

   ```bash
   cp .env.local.example .env.local
   # then edit with your project URL, anon key, and service-role key
   ```

4. **Apply migrations** via the SQL editor (paste each file in order) or
   the Supabase CLI:

   ```bash
   pnpm supabase link --project-ref <your-ref>
   pnpm supabase db push
   ```

   Files: `supabase/migrations/0001_init.sql`, `supabase/migrations/0002_rls.sql`.

5. **Seed data**. By default a faker fallback inserts ~2000 rows per table.
   To use real data instead, drop `invoices.json` and `orders.json` into
   `supabase/data/` (arrays of row objects).

   ```bash
   pnpm db:seed
   ```

6. **Run the app**:

   ```bash
   pnpm dev
   ```

## Architecture notes

- **Generic grid component** (`components/grid/AGGridTable.tsx`) accepts
  column defs, default state, and a `fetchRows` callback. Used by both
  `/invoices` and `/orders`.
- **Server-side everything**: filters/sorts go to `/api/grid/[table]`, which
  translates AG-Grid's filter/sort model to Supabase queries with a per-table
  column allowlist (`lib/grid/columns.ts`, `lib/grid/supabase-query.ts`).
- **Views are persisted as JSONB** (`{columnState, filterModel}`). RLS
  policies (`auth.uid() = user_id`) enforce per-user scoping; the API uses
  the user's session via `@supabase/ssr`.
- **Dirty detection** canonicalizes the grid state (keeps only relevant
  column fields, sorts filter model keys) and deep-equals against the saved
  view's state. Debounced 150 ms.
- **`getUser()` everywhere on the server**, never `getSession()` — see
  `@supabase/ssr` guidance.

## Scripts

| Command            | Purpose                                  |
| ------------------ | ---------------------------------------- |
| `pnpm dev`         | Next.js dev server                       |
| `pnpm build`       | Production build                         |
| `pnpm typecheck`   | `tsc --noEmit`                            |
| `pnpm db:seed`     | Seed invoices + orders (JSON or faker)   |
| `pnpm db:types`    | Regenerate `lib/db/types.ts` (linked CLI) |

## Known limitations

- AG-Grid Community lacks a proper Set Filter; status columns currently use
  text equality. To upgrade, swap `agTextColumnFilter` → `agSetColumnFilter`
  in `lib/grid/column-defs.ts` after switching to Enterprise.
- Total row count is fetched only on the first block to keep large tables
  fast. Subsequent scrolls report `lastRow: null` until the dataset runs
  out, at which point the Infinite Row Model stops fetching.
