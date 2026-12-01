# ReturnDesk

ReturnDesk is a small returns workspace for a support team. Agents can log a request, find it by customer/order/item/reference, move it through the allowed review flow, record an outcome, and leave notes for the next person.

**Status:** deployed on Vercel and connected to the seeded Supabase PostgreSQL database.

## Live links

- **Live application:** https://return-desk-jade.vercel.app/
- **Public source repository:** https://github.com/Aryan-satpute-91/return-desk

## Stack

- Next.js App Router, React, JavaScript (JS/JSX), and Tailwind CSS.
- Hand-written Next.js Route Handlers for the Node.js API.
- Supabase-hosted PostgreSQL through the `pg` driver. SQL stays in the API and in versioned migrations; Supabase is used for the database, not its CRUD SDK.
- Docker Compose is available as an optional local PostgreSQL alternative. The deployed app uses Supabase's transaction pooler.

## Features

- Request Desk at `/requests`, a dedicated intake form at `/requests/new`, and full request details at `/requests/[id]`.
- Create and edit request details before a decision is made.
- Find requests by reference, customer name or email, order number, or item name.
- Filter by status and return reason, sort by an allow-listed field, and paginate in PostgreSQL.
- Open a request from the desk to see its customer/item details, resolution, and notes in chronological order.
- Add notes in any request status. Notes are append-only in both the API and database.
- Approve with a refund, replacement, or store credit. Refunds require a positive amount.
- Show loading, empty, validation, and server error states; the queue and request pages adapt to 375px screens.
- Seed 30 fictional requests across all five statuses and all five return reasons, with notes on some records.

## Business rules

1. Legal status transitions are `Open → In Review → Approved → Completed` and `In Review → Rejected`. Rejected and Completed are final.
2. Approval requires Refund, Replacement, or Store Credit. A refund requires an amount greater than zero; other outcomes cannot include a refund amount.
3. An order/item pair can have only one live request. A request remains live until it reaches Rejected or Completed. A PostgreSQL partial unique index enforces this under concurrent creates, and the API translates duplicate conflicts into a clear 409 response.
4. Customer and item details can be changed while Open or In Review. They are locked in Approved, Rejected, and Completed.
5. Only Open or Rejected requests can be removed from the desk. Removal is a soft removal: the record remains in PostgreSQL, disappears from list/search, and its detail endpoint returns 404.

The API returns consistent JSON errors (`error.code`, `error.message`, and optional field details) with an HTTP status that reflects the failure. SQL values are parameterized; sort columns are selected from a fixed allow-list.

## Pages and workflow

- `/requests` is the searchable, filterable Request Desk. Search, filters, sorting, and pagination are combined in the server query.
- `/requests/new` collects the customer, order, item, quantity, and one of the five return reasons. Saving creates an Open request with a database-generated reference and navigates to its detail page.
- `/requests/[id]` displays the case, resolution, and chronological notes. It exposes only actions allowed for the current status, including editing, note creation, review, approval, rejection, completion, and soft removal as applicable.
- `/` redirects to `/requests`.

## Data model and decisions

`return_requests` stores a snapshot of the customer's contact details and the order item for one request. This keeps an old request's details stable without a customer table that could change historical cases. A database trigger assigns references in the form `RD-2026-000001`; an identity key remains the internal identifier. A partial unique expression index on lowercased order and item names enforces the one-live-request rule while allowing a new case after rejection or completion; the API translates database conflicts into a specific response.

`request_notes` is a separate one-to-many table. A database trigger refuses note updates and deletions, and the API exposes only note creation. Both list filtering and pagination happen in SQL. The seed data and interface assume INR for refund amounts because the brief doesn't define a currency.

The brief does not ask for sign-in, so the demo has no authentication. Seed data is fictional (`example.test` addresses); do not enter real customer data in a public deployment.

## Prerequisites

- Node.js 20.9 or newer (Node 22 LTS recommended).
- pnpm 11.25.0 (the version recorded in `package.json`).
- A Supabase project, or Docker Desktop if you choose the optional local PostgreSQL route.

## Run from a clean checkout

```powershell
corepack enable
corepack prepare pnpm@11.25.0 --activate
pnpm install
Copy-Item .env.example .env.local
# Replace DATABASE_URL in .env.local with the exact Supabase Transaction Pooler URI.
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open `http://localhost:3000`. In Supabase, open **Connect**, choose **Transaction pooler**, and copy its URI into `.env.local` as `DATABASE_URL`. Use the exact host and username Supabase provides. The app verifies Supabase's server certificate using its bundled public CA; `.env.local` is ignored by Git. For offline/local work, run `docker compose up -d` and change `DATABASE_URL` in `.env.local` to `postgresql://postgres:postgres@localhost:5432/returndesk` before running the migration and seed commands.

`pnpm db:migrate` applies ordered `.sql` files once and records them in `schema_migrations`. `pnpm db:seed` inserts its 30 records and notes in one transaction only when `return_requests` is empty; later runs leave existing data alone. The seed never deletes customer requests.

## API

All endpoints are implemented in `src/app/api` and use PostgreSQL at request time.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/requests?q=&status=&reason=&sort=&direction=&page=&pageSize=` | Search, filter, sort, paginate, and return queue totals. |
| `POST` | `/api/requests` | Create a request; the reference and initial Open status are assigned by the server/database. |
| `GET` | `/api/requests/:id` | Fetch an active request and every note, oldest first. |
| `PATCH` | `/api/requests/:id` | Edit unlocked details or make a legal status/resolution change. |
| `DELETE` | `/api/requests/:id` | Soft-remove an Open or Rejected request from the desk. |
| `POST` | `/api/requests/:id/notes` | Append a note to an active request. |

Useful conflict codes include `LIVE_REQUEST_EXISTS`, `INVALID_STATUS_TRANSITION`, `REQUEST_LOCKED`, `RESOLUTION_REQUIRED`, and `REMOVAL_NOT_ALLOWED`.

## Deploy

Deployment: public GitHub repository → Vercel for Next.js → Supabase PostgreSQL. Vercel deploys automatically from `main`; its Node.js route handlers use Supabase's shared transaction pooler.

1. Create a Supabase project and copy the **Transaction pooler** URI from **Connect**. Keep the database password private.
2. Set that exact URI as `DATABASE_URL` locally, then run `pnpm db:migrate` and `pnpm db:seed` once against the Supabase project.
3. In Vercel → project **Settings → Environment Variables**, add the same URI as `DATABASE_URL` for Production, then redeploy. The pool is capped at one connection for the serverless app.
4. Open the live URL and confirm the seeded queue appears.

- **Live app:** https://return-desk-jade.vercel.app/
- **Public repository:** https://github.com/Aryan-satpute-91/return-desk

Do not commit `.env.local`, the database password, or any secret connection string. The app is configured for Supabase's transaction pooler (port 6543) and verifies its TLS certificate; copy the URI from the dashboard rather than constructing it yourself. The CA certificate in `src/lib/supabase-ca.mjs` is public and contains no credentials.

## Assumptions and scope

- A request starts Open; an agent moves it into review. Only a review can be approved or rejected.
- An Approved request can only move to Completed, and its decision stays recorded.
- `order_number + item_name` identify a single requested item for the duplicate check; the comparison ignores letter case and whitespace at the ends.
- Removing an Open request does not close it, so it continues to block another live request for that order/item until an agent closes it.
- This is an assignment demo, not a production customer support system: authentication and real customer-data handling are outside the brief.

## Unfinished work

- No required item from the supplied assignment checklist is intentionally left unfinished. Authentication is outside the stated scope.

## Time spent

Approximately 2–3 hours, as estimated by the author.
