# WalletWins

WalletWins imports posted credit card purchases from CSV and OFX statement exports, lets the user review transactions and category reward rates, and compares estimated rewards across tracked cards.

## Development

Use Node.js 22.12 or newer. From the repository root, run

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5173. WalletWins creates a persistent embedded PostgreSQL database in `.walletwins-data/`. Set `PORT` to use another port. `npm run check` runs TypeScript checking and `npm run build` creates the production client and server in `dist/`.

## Importing statements

Copy `.env.example` to `.env.local`, set `NVIDIA_API_KEY`, and restart the server. The key is used only by the server. Analysis uses `nvidia/nemotron-3.5-lightning-30b-a3b`.

Open `/onboard` and select a PDF, JPEG, PNG, CSV, OFX, or QFX statement up to 10 MB. PDFs can contain up to 25 pages. WalletWins extracts text in the browser, using OCR for images and scanned pages, then sends that text to NVIDIA. The extracted text may include sensitive statement details. Review the detected purchases and set your card’s category reward rates before saving. WalletWins calculates estimated rewards from those rates.

## Data and deployment

The app no longer creates example cards or transactions on startup. To use a separate PostgreSQL server, set `DATABASE_URL` and run `npm run db:push` before starting the app. Existing records from earlier demo versions are left in place; back up and remove any unwanted sample rows manually.

There is no sign-in or per-user data isolation yet. API endpoints are unauthenticated and all records in one database are visible to the deployment's users. Only use real statement data on an instance you control until authentication and user-level data isolation are added.

## Application routes

- `/` — Product overview
- `/onboard` — Statement upload, review, and import
- `/dashboard` — Spending and estimated reward comparisons
- `/statements` — Spending breakdown by card and category

The dashboard estimates rewards from category rates the user enters. It does not provide financial advice or guarantee rewards from a card issuer.
