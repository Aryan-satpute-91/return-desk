import { Pool } from "pg";
const globalForDb = globalThis;
export const pool = globalForDb.returnDeskPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    // Keep the serverless function within Supabase's transaction-pooler limits.
    max: 1,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 8000,
    allowExitOnIdle: true,
  });
if (process.env.NODE_ENV !== "production")
  globalForDb.returnDeskPool = pool;
