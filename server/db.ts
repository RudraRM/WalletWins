import { PGlite } from "@electric-sql/pglite";
import { drizzle as embeddedDrizzle } from "drizzle-orm/pglite";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const connectionString = process.env.DATABASE_URL;
const local = connectionString ? undefined : new PGlite(".walletwins-data");
export const db = local
  ? embeddedDrizzle(local, { schema })
  : drizzle(new pg.Pool({ connectionString }), { schema });

export async function initializeDatabase() {
  if (local) {
    await local.exec(`BEGIN;
CREATE TABLE IF NOT EXISTS credit_cards (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  issuer text NOT NULL,
  last_four text NOT NULL,
  card_type text NOT NULL,
  color text NOT NULL,
  total_rewards real NOT NULL DEFAULT 0,
  reward_unit text NOT NULL DEFAULT 'cashback',
  annual_fee real NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS reward_categories (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id varchar NOT NULL REFERENCES credit_cards(id),
  category text NOT NULL,
  reward_rate real NOT NULL,
  max_monthly_spend real
);

CREATE TABLE IF NOT EXISTS transactions (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id varchar NOT NULL REFERENCES credit_cards(id),
  merchant text NOT NULL,
  category text NOT NULL,
  amount real NOT NULL,
  rewards_earned real NOT NULL,
  optimal_card_id varchar REFERENCES credit_cards(id),
  optimal_rewards real,
  payment_mode text NOT NULL DEFAULT 'physical',
  date timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rewards (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  card_id varchar NOT NULL REFERENCES credit_cards(id),
  type text NOT NULL,
  amount real NOT NULL,
  expiry_date timestamp,
  is_expiring_soon boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS insights (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  potential_value real,
  icon text NOT NULL DEFAULT 'lightbulb',
  priority integer NOT NULL DEFAULT 0
);
COMMIT;`);
  }
}
