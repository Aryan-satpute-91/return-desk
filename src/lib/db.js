import { Pool } from "pg";
import { databasePoolConfig } from "./db-config.mjs";

const globalForDb = globalThis;
export const pool = globalForDb.returnDeskPool ?? new Pool(databasePoolConfig(process.env.DATABASE_URL, {
  // Keep the serverless function within Supabase's transaction-pooler limits.
  max: 1,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 8_000,
  allowExitOnIdle: true,
}));

if (process.env.NODE_ENV !== "production") globalForDb.returnDeskPool = pool;
