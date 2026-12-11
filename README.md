# WalletWins

WalletWins imports posted credit card purchases from digital PDFs, plain text, CSV and OFX/QFX exports, lets the user review transactions and category reward rates, and compares estimated rewards across tracked cards.

## Development

Use Node.js 22.12 or newer. From the repository root, run

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5173. WalletWins creates a persistent embedded PostgreSQL database in `.walletwins-data/`. Set `PORT` to use another port. `npm run check` runs TypeScript checking and `npm run build` creates the production client and server in `dist/`.

## Importing statements

Statement analysis runs entirely in the browser without an API key, AI service or network connection. Once dependencies are installed, run the app locally with the embedded database for offline use. Saving still requires the WalletWins server.

Open `/onboard` and select a file up to 10 MB with at most 5,000 purchases.

- CSV supports quoted fields, comma, tab or semicolon delimiters, Bank of America summary rows, Citi Costco debit/credit columns and Bilt Mastercard signed amounts. Explicit debit and transaction types take priority. For unlabelled amounts, payment signs, BofA headers or the majority sign determine the purchase direction. Ambiguous exports can misclassify refunds.
- OFX/QFX reads negative posted purchases using NAME or MEMO.
- Digital PDF (25 pages maximum) uses the bundled PDF.js worker. TXT uses the same line parser. Use one purchase per line with a US date, merchant and final dollar amount. For MM/DD dates, include the statement period with year or check the default UTC year. Scans and images are unsupported. Wrapped or multi-column rows may be missed.

Compare the review list with the statement before saving. Correct categories and reward rates, or re-export as CSV if rows are missing. Only confirmed purchases, card details and rates are submitted. Run `npm test` for synthetic parser fixtures.

## Data and deployment

The app no longer creates example cards or transactions on startup. To use a separate PostgreSQL server, set `DATABASE_URL` and run `npm run db:push` before starting the app. Existing records from earlier demo versions are left in place; back up and remove any unwanted sample rows manually.

There is no sign-in or per-user data isolation yet. API endpoints are unauthenticated and all records in one database are visible to the deployment's users. Only use real statement data on an instance you control until authentication and user-level data isolation are added.

## Application routes

- `/` — Product overview
- `/onboard` — Statement upload, review, and import
- `/dashboard` — Spending and estimated reward comparisons
- `/statements` — Spending breakdown by card and category

The dashboard estimates rewards from category rates the user enters. It does not provide financial advice or guarantee rewards from a card issuer.
