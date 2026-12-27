# AI_RULES.md — RoomiGoo

Project guidance for working on this codebase. Follow these rules unless the user's request explicitly overrides them.

## Tech Stack

- **React 19** application built with **JavaScript/JSX** (this project does NOT use TypeScript — write new code in `.jsx`/`.js`, never `.tsx`/`.ts`; the only `.ts` files in the repo are the pre-existing Supabase Edge Functions under `supabase/functions/`).
- **Vite** as the build tool and dev server (`npm run dev`, `npm run build`). Configured via `vite.config.js`.
- **React Router DOM v7** for routing. **KEEP all routes in `src/App.jsx`** — wrap pages in `ProtectedRoute` for auth-gated screens. `/auth/callback` handles Supabase email-confirmation redirects.
- **lucide-react** is the icon library — use its icons instead of inline SVGs or icon images.
- **Context API** for all global state: `AuthContext` (users/session), `BookingContext` (enquiries/bookings), `PropertyContext` (hostels/properties), `FavoritesContext`, `NotificationsContext`. **No Redux, Zustand, or other state libraries.**
- **Plain CSS files** for styling — a global `src/index.css` plus one co-located `.css` file per page/component (e.g. `src/pages/Home.css`, `src/components/Navbar.css`). **No Tailwind, no CSS-in-JS, no CSS frameworks.**
- **Supabase is the durable backend** — auth, profiles, bookings/enquiries, properties, reviews, favorites and notification state all live in Postgres (project `jjojzlvshkfwxgtwwpmt`). The client is `src/integrations/supabase/client.js`. All tables use **Row Level Security**; students can only touch their own rows (payments are recorded by the server-side `paystack-verify` Edge Function, not by direct client writes).
- **No localStorage** as a data store. Static catalogue data in `src/data/` is only the offline/seed fallback for the property catalogue.
- **Paystack** is the only payment integration; mobile-money provider config lives in `src/utils/payment.js`. Payment verification + recording happens in `supabase/functions/paystack-verify/index.ts` (supports a `demo` path when no live Paystack key is configured).
- **oxlint** is the linter (`npm run lint`).

## Conventions

- Put **pages** in `src/pages/` and **components** in `src/components/`.
- A feature's data provider wraps high in the tree: `AuthProvider > BookingProvider > PropertyProvider > FavoritesProvider > NotificationsProvider > Router` in `src/App.jsx`.
- Keep commented "Developed by: …" header notes in files you touch.

## Library Usage Rules

- **React Router** → all navigation, routes, `Link`/`useNavigate`, and `ProtectedRoute`.
- **lucide-react** → all UI icons and icon buttons.
- **Context API (React built-in)** → shared state (auth, bookings, properties, favorites, notifications). Use the existing contexts via their hooks (`useAuth`, `useBooking`, `useProperty`, `useFavorites`, `useNotifications`) rather than creating new state stores.
- **Supabase (via `src/integrations/supabase/client.js`)** → all auth (`supabase.auth`), row-level data access on the `public` tables, and edge function calls (`supabase.functions.invoke` or full URL). Add/alter schema with the SQL tool — never write migration files.
- **Paystack (via `src/pages/PaystackCheckout.jsx`, `src/utils/payment.js`, `supabase/functions/paystack-verify/index.ts`)** → all payments, payment deadlines, and mobile-money (MTN MoMo / Telecel / AirtelTigo) logic.
- **Vite** → imports, asset handling, and env-only config. `.env` may hold `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PAYSTACK_PUBLIC_KEY`. Don't add bundlers or build tooling.
- **Edge Functions** → anything privileged (e.g. verifying payments with the service-role client). Keep `verify_jwt: false` defenses in the function code (verify the caller JWT).
- **Plain CSS class names** → styling; co-locate a `.css` file next to each page/component and import it there.
- **Do not add new dependencies** without the user asking — the above libraries already cover routing, icons, state, styling, payments, and the database client.

## Database notes

- Demo accounts are seeded in the DB: `student@roomigo.gh` / `student123`, `admin@roomigo.gh` / `admin123`, `manager@roomigo.gh` / `manager123`.
- New `public` tables must be created with the SQL tool and include: explicit `GRANT`s to `authenticated`/`service_role`, `ENABLE ROW LEVEL SECURITY`, and own-row RLS policies (see the Supabase security checklist).
- `handle_new_user()` (a `SECURITY DEFINER` trigger) creates a `profiles` row from sign-up metadata (`name`, `role`, `student_id`, `phone`, `gender`).
