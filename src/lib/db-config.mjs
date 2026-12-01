import { SUPABASE_CA } from "./supabase-ca.mjs";

function stripConnectionStringSslOptions(connectionString) {
  const queryIndex = connectionString.indexOf("?");
  if (queryIndex === -1) return connectionString;

  const base = connectionString.slice(0, queryIndex);
  const query = connectionString
    .slice(queryIndex + 1)
    .split("&")
    .filter(Boolean)
    .filter((part) => !["sslmode", "sslrootcert"].includes(part.split("=")[0].toLowerCase()));

  return query.length ? `${base}?${query.join("&")}` : base;
}

export function databasePoolConfig(connectionString, options = {}) {
  const isSupabase = typeof connectionString === "string" &&
    (connectionString.includes(".pooler.supabase.com") || connectionString.includes(".supabase.co"));

  return {
    ...options,
    connectionString: isSupabase ? stripConnectionStringSslOptions(connectionString) : connectionString,
    ...(isSupabase ? { ssl: { ca: SUPABASE_CA, rejectUnauthorized: true } } : {}),
  };
}
