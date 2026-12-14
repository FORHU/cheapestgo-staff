# cheapestgo-staff

Back office and support desk in one application, with permissions deciding who sees what. An
admin sees every section; a support agent signs in to the same build and lands on the inbox.

The storefront and the customer chat widget stay in `cheapestgo-app-v2`. Both read the same
api-v2.

See [CONTEXT.md](./CONTEXT.md) for the language this repo uses.

## Running it

```bash
pnpm install
cp .env.example .env.local   # point API_ORIGIN at your api-v2
pnpm dev                     # http://localhost:3100
```

You need api-v2 running. The console is an empty shell without it, and the sidebar will be
empty until `/auth/me` answers with a staff role.

Staff sign-in requires an authenticator after password or Google sign-in. During first-time
setup, enter the code sent to the staff mailbox, scan the QR code or enter the setup key in
an authenticator app, then confirm with its current code.

Run `pnpm test` for unit tests. For the browser sign-in checks, run `pnpm build`,
`pnpm exec playwright install chromium`, and `pnpm test:e2e`. These Chromium tests exercise
the console with fixture responses for the API.

For issue #123, see the [staging rehearsal and storefront cutover](docs/staff-cutover.md).

## How it is put together

**Next 15 App Router, shadcn (new-york), Tailwind 4, TanStack Query.** Tailwind 4 has no config
file — the theme is in `src/app/globals.css`, which is why `components.json` leaves
`tailwind.config` empty. `pnpm dlx shadcn@latest add <component>` lands things in
`src/shared/components/ui`.

**The API is same-origin.** The production staff host routes `/api/v2/*` to CheapestGo. AirangGo
monitoring, supplier activity and other instance-specific reads use `/staff/api/v2/*` so the
staff middleware can forward the session cookie to the runtime `AIRANGGO_API_ORIGIN`. Shared
bookings and incident history use the primary API for every brand selection.

**Permissions decide what is drawn.** `src/shared/auth/permissions.ts` maps a role to the
permission strings the API also checks; `useSession` reads the role from `/auth/me` — never
from the token, which predates `support_agent` and would report an Agent as `user`.

This is not enforcement. It decides which rows appear and whether a reply box is rendered. The
API decides what may actually happen. The reason it exists at all is that a Support Agent shown
a Payments tab that 403s on arrival learns the app is broken rather than that the screen is not
theirs.

**Realtime is an invalidation, not a cache write.** api-v2's stream sends
`{ conversationId, messageId }` and no content — a late reader sees current rows rather than a
replayed buffer, and a long message never crosses the wire twice. `useDeskStream` turns each
event into `invalidateQueries`, and a reconnect invalidates everything, because an
`EventSource` says nothing about what it missed.

That hook is the load-bearing piece, and it is opened once in the console layout, only for
people who can reply. Read it before changing how anything updates.

## Sections

`src/shared/nav/sections.ts` is the information architecture — the sidebar, the titles, the
stubs and the permission gate all read from it.

To build one, add `src/app/(console)/<slug>/page.tsx` and flip `built` to `true`. A static
route takes precedence over the `[section]` catch-all, so nothing else needs editing.

A slug the navigation has never heard of returns 404 rather than a stub. A mistyped URL and an
unwritten screen are different answers.

## What is deliberately not here

- **Attachments and internal notes.** These still need desk screens.
- **Anything AI.** `SenderType` has room for a turn nobody typed and `Thread` renders one
  distinctly. Nothing produces one.
