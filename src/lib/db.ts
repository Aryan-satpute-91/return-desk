import { Pool } from "pg";

const globalForDb = globalThis as typeof globalThis & { returnDeskPool?: Pool };

export const pool =
  globalForDb.returnDeskPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
    allowExitOnIdle: true,
  });

if (process.env.NODE_ENV !== "production") globalForDb.returnDeskPool = pool;
