# cheapestgo-admin

The back office. Serves `admin.cheapestgo.com`.

The agent desk lives in [`cheapestgo-support`](https://github.com/FORHU/cheapestgo-support);
the storefront and the customer chat widget stay in `cheapestgo-app-v2`. All three read the
same api-v2.

See [CONTEXT.md](./CONTEXT.md) for the language this repo uses.

## Running it

```bash
pnpm install
cp .env.example .env.local   # point API_ORIGIN at your api-v2
pnpm dev                     # http://localhost:3100
```

## How it is put together

Same base as `cheapestgo-support` — **Next 15 App Router, shadcn (new-york), Tailwind 4,
TanStack Query**, a host-scoped `__Host-access_token`, and `/api/v2` proxied same-origin so a
`sameSite: 'strict'` cookie is actually carried. If you have worked in that repo, this one will
not surprise you.

Two deliberate differences:

**No stream.** The support desk holds an open `EventSource` because an Agent waits on a queue.
An Admin looking something up is not waiting, and a stream per signed-in Admin costs the API
real connections to keep numbers current that nobody is watching. Queries here are stale after
thirty seconds and refetch on focus. Anything that genuinely needs to be live can open a stream
scoped to its own screen.

**Support is read-only.** `oversight.api.ts` has no `reply`, `assign` or `resolve`, and that
absence is the design rather than an omission. The API refuses those writes from here anyway;
the client is shaped to make the intent obvious.

## Sections

`src/shared/nav/sections.ts` is the information architecture — the sidebar, the titles and the
stub for anything unbuilt all read from it. Two of the sections are marked `built: true` — the dashboard and support;
the rest render a stub saying so.

To build one, add `src/app/(console)/<slug>/page.tsx` and flip `built` to `true`. A static
route takes precedence over the `[section]` catch-all, so nothing else needs editing.

A slug the navigation has never heard of is a 404, not a stub — a mistyped URL and an unwritten
screen are different answers.
