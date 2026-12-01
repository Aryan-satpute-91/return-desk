# ReturnDesk

ReturnDesk is a web app for tracking customer return requests. Support agents can add a request, review it, choose an outcome, and leave notes.

AI tools helped me build and check this project.

## Links

- **Live app:** https://return-desk-jade.vercel.app/
- **GitHub:** https://github.com/Aryan-satpute-91/return-desk

## Tools used

- Next.js, React, JavaScript, and Tailwind CSS for the website.
- A Node.js API to read and update requests.
- Supabase PostgreSQL to save requests and notes.
- Docker Compose as an optional way to run PostgreSQL on your computer.

## What the app can do

- Show requests at `/requests`, add a request at `/requests/new`, and view one at `/requests/[id]`.
- Search by customer, order, item, or reference.
- Filter by status or reason, sort the list, and move through pages.
- Edit a request while it is Open or In Review.
- Add notes at any status. Notes stay in date order and cannot be changed or removed.
- Approve a request for Refund, Replacement, or Store Credit. Refunds need an amount greater than zero.
- Show loading, empty, and error messages. The pages also fit small phone screens, including 375 px wide screens.
- Add 30 sample requests across every status and reason. Some have notes.

## Request rules

- Open requests can move to In Review.
- In Review requests can be Approved or Rejected.
- Approved requests can move to Completed. Rejected and Completed requests are final.
- The same order and item cannot have another active request until the first one is Rejected or Completed.
- Only Open or Rejected requests can be removed from the desk. Removal hides the request but keeps it in the database.
- The API checks these rules and returns a clear error when an action is not allowed.

## Pages

- `/requests` shows the list. Search, filters, sorting, and page changes run with the database.
- `/requests/new` collects customer details, order, item, quantity, and reason. Saving makes an Open request and sends the agent to its details.
- `/requests/[id]` shows the request, its outcome, notes, and actions allowed for its current status.
- `/` sends the agent to `/requests`.

## Database choices

The `return_requests` table holds each return and a copy of its customer and item details. PostgreSQL makes a readable reference such as `RD-2026-000001` for each request. It also prevents two active requests for the same order and item, even if they are created at the same time.

The `request_notes` table holds notes separately. The database stops notes from being changed or removed. The app uses INR for refund amounts because the assignment does not name a currency.

The assignment does not ask for sign-in, so this demo has no sign-in page. The sample customer details are fake. Do not add real customer details to this public demo.

## Set up the app

You need Node.js 20.9 or newer and pnpm 11.25.0. You also need a Supabase project. Docker Desktop is only needed if you want to run a local database instead.

From a new copy of this repo, run:

```powershell
corepack enable
corepack prepare pnpm@11.25.0 --activate
pnpm install
Copy-Item .env.example .env.local
```

Open Supabase **Connect**, choose **Transaction pooler**, and copy its database URL into `.env.local` as `DATABASE_URL`. Keep the password private. Then build the database and add the sample requests:

```powershell
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open http://localhost:3000. The migration makes the database tables from scratch. The seed command adds 30 sample requests and notes only if the request table is empty. It does not delete existing requests.

For a local database, run `docker compose up -d` and set `DATABASE_URL` in `.env.local` to:

```text
postgresql://postgres:postgres@localhost:5432/returndesk
```

The app checks Supabase's server certificate when it connects. The local environment file is ignored by Git. Never commit it or share a database password.

## API

The API code is in `src/app/api`. It uses PostgreSQL when a request comes in.

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/requests` | Search, filter, sort, and page through requests. |
| POST | `/api/requests` | Create a request. |
| GET | `/api/requests/:id` | Show one active request and its notes. |
| PATCH | `/api/requests/:id` | Edit a request or change its status. |
| DELETE | `/api/requests/:id` | Hide an Open or Rejected request from the desk. |
| POST | `/api/requests/:id/notes` | Add a note. |

## Deploy

The live app uses Vercel for the website and Supabase for the database. Vercel deploys new changes from the `main` branch.

1. Make a Supabase project and copy the **Transaction pooler** URL from **Connect**.
2. Add that URL in Vercel under **Settings → Environment Variables**. Name it `DATABASE_URL` and enable it for Production.
3. Run `pnpm db:migrate` and `pnpm db:seed` once for the Supabase database.
4. Push the project to GitHub and open the Vercel app link to check it.

- **Live app:** https://return-desk-jade.vercel.app/
- **GitHub:** https://github.com/Aryan-satpute-91/return-desk

## Assumptions

- A request starts Open. Only a request in review can be approved or rejected.
- An Approved request can only move to Completed.
- Order number and item name together identify the item. Capital letters and extra spaces do not change the match.
- Removing an Open request hides it, but it still blocks a second active request until it is Rejected or Completed.
- The assignment does not ask for sign-in.

## Unfinished work

- No required item from the assignment list was intentionally left unfinished.

## Time spent

About 5–6 hours.
