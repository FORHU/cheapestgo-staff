# CONTEXT

The language this repository uses. A glossary, not a specification.

---

## Staff Console

This application: one build, serving every member of staff. What someone may do is decided by
their **Permissions**, not by which application they opened — there is no second console.

_Avoid_: calling it the admin console. **Support Agents** work here too, and the name sets the
wrong expectation about who signs in.

## Staff Host

The single hostname the **Staff Console** is served from. Its own origin, and therefore its own
session: a **Customer** session on the storefront confers nothing here, and staff sign in
separately. It is the thing a network rule can sit in front of, which a path on the public
storefront can never be.

_Avoid_: relying on it for authority. It controls who can *reach* the console; **Permissions**
decide what they may do inside it.

## Permission

One thing a member of staff may do, named as a string the API also knows —
`payments.refund`, `support.conversations.reply`. The unit of authority.

Permissions decide; **Roles** only bundle them. Nothing in this console asks "is this an
admin": it asks whether the signed-in person holds the permission the screen needs, so moving
a permission between roles never means editing a component.

_Avoid_: treating a permission check in this console as enforcement. It decides what is
*drawn*. The API decides what may happen, per request, and is the only thing standing between
an Agent and a refund — a hidden button is still a URL.

## Role

A named bundle of **Permissions**: Admin, Finance Manager, Support Agent, Auditor. A
convenience for assigning authority, never a thing the code branches on.

_Avoid_: reading a role from the session token. The token carries `user | admin` and predates
`support_agent` existing, so an Agent's token says `user`. The role comes from `/auth/me`,
which reads the database.

## Support Agent

A member of staff who answers customer conversations. Reaches the inbox and the bookings a
question is about, and sees no Payments row at all — not a greyed one.

Distinct from an **Admin**, who oversees every system and may read support work but does not
answer it. Distinct again from a **Customer**, who may hold a session on the storefront and
none of this authority.

## Conversation

One continuous exchange between a **Customer** and whoever answers them. Survives being
assigned, returned to the queue and resolved — those change its state, never its identity.

Rendered identically for everyone entitled to read it. An **Admin** reading one for reference
sees exactly what the Agent answering it sees; two renderings of one thread is how they come
to disagree about what was said.

## Section

One area of the console — Payments, Suppliers, Inbox. Named in exactly one place, carrying the
**Permission** that makes it visible, so the sidebar, the page and the stub for an unbuilt one
cannot disagree about what exists or about who may see it.

## Brand

A storefront identity: CheapestGo, or AirangGo. One platform, one support team, one console —
a brand changes what a visitor is shown, never who administers it.

_Avoid_: reading a brand as a tenant. Nothing here is partitioned by it.
