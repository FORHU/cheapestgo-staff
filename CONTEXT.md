# CONTEXT

The language this repository uses. A glossary, not a specification.

---

## Admin Host

The hostname Admins work from: `admin.cheapestgo.com`. Its own origin, and therefore its own
session — a **Customer** session on the storefront confers nothing here, and neither does a
**Support Agent** session on the support host. Someone who is both signs in twice.

_Avoid_: calling it the staff host. Staff is both populations, and they no longer share a
hostname.

## Support Host

Where **Support Agents** work: `staff.cheapestgo.com`, served from `cheapestgo-support`. This
console reads what happens there and never writes to it.

## Admin

A member of staff who oversees every system: the storefront, the mobile app, branding,
suppliers, payments and the people. Reads support work for reference; does not answer it.

_Avoid_: treating Admin as "Support Agent with more buttons". The two do different jobs, and
the one who answers a customer is answerable for what was said.

## Oversight

Reading something this console does not run. Support conversations are the clearest case:
visible here, changed only on the **Support Host**.

_Avoid_: adding a write to an oversight screen because the API happens to allow it. Two places
that can move a conversation is two places a customer can be answered twice.

## Section

One area of the back office — Payments, Suppliers, Staff. Named in exactly one place, so the
sidebar, the page and the stub for an unbuilt one cannot disagree about what exists.

## Brand

A storefront identity: CheapestGo, or AirangGo. One platform, one support team, one back
office — a brand changes what a visitor is shown, never who administers it.

_Avoid_: reading a brand as a tenant. Nothing here is partitioned by it.
