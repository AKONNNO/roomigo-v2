# AI_RULES.md — RoomiGoo

Project guidance for working on this codebase. Follow these rules unless the user's request explicitly overrides them.

## Tech Stack

- **React 19** application built with **JavaScript/JSX** (this project does NOT use TypeScript — write new code in `.jsx`/`.js`, never `.tsx`/`.ts`).
- **Vite** as the build tool and dev server (`npm run dev`, `npm run build`). Configured via `vite.config.js`.
- **React Router DOM v7** for routing. **KEEP all routes in `src/App.jsx`** — wrap pages in `ProtectedRoute` for auth-gated screens.
- **lucide-react** is the icon library — use its icons instead of inline SVGs or icon images.
- **Context API** for all global state: `AuthContext` (users/session), `BookingContext` (enquiries/bookings), `PropertyContext` (hostels/properties). **No Redux, Zustand, or other state libraries.**
- **Plain CSS files** for styling — a global `src/index.css` plus one co-located `.css` file per page/component (e.g. `src/pages/Home.css`, `src/components/Navbar.css`). **No Tailwind, no CSS-in-JS, no CSS frameworks.**
- **No backend / no database** — data persists through `localStorage`; static catalogue data lives in `src/data/` (e.g. `properties.js`).
- **Paystack** is the only payment integration; mobile-money provider config lives in `src/utils/payment.js`.
- **oxlint** is the linter (`npm run lint`).

## Conventions

- Put **pages** in `src/pages/` and **components** in `src/components/`.
- A feature's data provider wraps high in the tree: `AuthProvider > BookingProvider > PropertyProvider > Router` in `src/App.jsx`.
- Keep commented “Developed by: …” header notes in files you touch.

## Library Usage Rules

- **React Router** → all navigation, routes, `Link`/`useNavigate`, and `ProtectedRoute`.
- **lucide-react** → all UI icons and icon buttons.
- **Context API (React built-in)** → shared state (auth, bookings, properties). Use the existing contexts via their hooks (`useAuth`, `useBooking`, `useProperty`) rather than creating new state stores.
- **Paystack (via `src/pages/PaystackCheckout.jsx`, `src/utils/payment.js`)** → all payments, payment deadlines, and mobile-money (MTN MoMo / Telecel / AirtelTigo) logic.
- **Vite** → imports, asset handling, and env-only config. Don't add bundlers or build tooling.
- **localStorage** → persistence of sessions and records. Don't introduce a DB or server layer unless the user explicitly asks.
- **Plain CSS class names** → styling; co-locate a `.css` file next to each page/component and import it there.
- **Do not add new dependencies** without the user asking — the above libraries already cover routing, icons, state, styling, and payments.
