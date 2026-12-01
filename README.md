# ReturnDesk

ReturnDesk is a small returns workspace for a support team. Agents can log a request, find it by customer/order/item/reference, move it through the allowed review flow, record an outcome, and leave notes for the next person.

**Status:** implementation complete; deployment links are added here once the public repository and production URL are created.

## Stack

- Next.js App Router, React, TypeScript, and Tailwind CSS.
- Hand-written Next.js Route Handlers for the Node.js API.
- PostgreSQL through the `pg` driver. SQL stays in the API and in versioned migrations.
- Docker Compose with a persistent local volume for development. For deployment, use a managed PostgreSQL service such as Neon and a pooled connection string.

## Features

- Create and edit request details before a decision is made.
- Find requests by reference, customer name or email, order number, or item name.
- Filter by status and return reason, sort by an allow-listed field, and paginate in PostgreSQL.
- Open a request to see its customer/item details and notes in chronological order.
- Add notes in any request status. Notes are append-only in both the API and database.
- Approve with a refund, replacement, or store credit. Refunds require a positive amount.
- Show loading, empty, validation, and server error states; the queue and request drawer adapt to 375px screens.
- Seed 30 fictional requests across all five statuses and all five return reasons, with notes on some records.

## Business rules

1. Legal status transitions are `Open → In Review → Approved → Completed` and `In Review → Rejected`. Rejected and Completed are final.
2. Approval requires Refund, Replacement, or Store Credit. A refund requires an amount greater than zero; other outcomes cannot include a refund amount.
3. An order/item pair can have only one live request. A request remains live until it reaches Rejected or Completed. A PostgreSQL partial unique index handles concurrent creates as well as an API precondition.
4. Customer and item details can be changed while Open or In Review. They are locked in Approved, Rejected, and Completed.
5. Only Open or Rejected requests can be removed from the desk. Removal is a soft removal: the record remains in PostgreSQL, disappears from list/search, and its detail endpoint returns 404.

The API returns consistent JSON errors (`error.code`, `error.message`, and optional field details) with an HTTP status that reflects the failure. SQL values are parameterized; sort columns are selected from a fixed allow-list.

## Data model and decisions

`return_requests` stores a snapshot of the customer's contact details and the order item for one request. This keeps an old request's details stable without a customer table that could change historical cases. A database trigger assigns references in the form `RD-2026-000001`; an identity key remains the internal identifier. A partial unique expression index on lowercased order and item names enforces the one-live-request rule while allowing a new case after rejection or completion; the API translates a concurrent duplicate into a specific conflict response.

`request_notes` is a separate one-to-many table. A database trigger refuses note updates and deletions, and the API exposes only note creation. Both list filtering and pagination happen in SQL. The seed data and interface assume INR for refund amounts because the brief doesn't define a currency.

The brief does not ask for sign-in, so the demo has no authentication. Seed data is fictional (`example.test` addresses); do not enter real customer data in a public deployment.

## Prerequisites

- Node.js 20.9 or newer (Node 22 LTS recommended).
- pnpm 11.25.0 (the version recorded in `package.json`).
- Docker Desktop for the included local PostgreSQL option, or another PostgreSQL 14+ database.

## Run from a clean checkout

```powershell
corepack enable
corepack prepare pnpm@11.25.0 --activate
pnpm install
Copy-Item .env.example .env.local
docker compose up -d
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open `http://localhost:3000`. The local database uses a named Docker volume, so its data survives a container restart. `.env.local` is ignored by Git. For a non-Docker Postgres server, set `DATABASE_URL` in `.env.local` and skip `docker compose up -d`.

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

Recommended path: public GitHub repository → Vercel for Next.js → Neon PostgreSQL. Vercel can connect to the repository for deploys on pushes; the app needs its persistent PostgreSQL connection available to its route handlers.

1. Create a Neon PostgreSQL project and copy its pooled connection string. Set it as `DATABASE_URL` locally, run `pnpm db:migrate` and `pnpm db:seed` against that database.
2. Push this repository to GitHub as a **public** repository.
3. Import the repository into Vercel. Set `DATABASE_URL` in the Vercel project's Production environment, then deploy.
4. After deployment, open the live URL and confirm the seeded queue appears. Add both that URL and the repository URL below and in the repository description.

- **Live app:** pending deployment.
- **Public repository:** pending publication.

For the connection string, use Neon's pooled host for the serverless web app and keep the password out of Git, the README, and browser/client code.

## Assumptions and scope

- A request starts Open; an agent moves it into review. Only a review can be approved or rejected.
- An Approved request can only move to Completed, and its decision stays recorded.
- `order_number + item_name` identify a single requested item for the duplicate check; the comparison ignores letter case and whitespace at the ends.
- Removing an Open request does not close it, so it continues to block another live request for that order/item until an agent closes it.
- This is an assignment demo, not a production customer support system: authentication and real customer-data handling are outside the brief.

## Time spent

Approximately 2–3 hours, as estimated by the author.
