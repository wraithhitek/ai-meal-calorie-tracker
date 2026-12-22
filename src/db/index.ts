import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl && process.env.NEXT_PHASE !== "phase-production-build") {
  throw new Error("DATABASE_URL is required");
}

function buildPoolConfig(urlString: string): PoolConfig {
  const parsed = new URL(urlString);
  const isSupabase =
    parsed.hostname.endsWith(".supabase.co") ||
    parsed.hostname.endsWith(".supabase.com");
  const config: PoolConfig = {
    max: process.env.VERCEL ? 3 : 10,
  };

  if (isSupabase) {
    const sslmode = parsed.searchParams.get("sslmode");
    if (sslmode !== "disable" && sslmode !== "verify-full") {
      // Prevent pg-connection-string from treating sslmode=require as verify-full against Supavisor's cert chain.
      parsed.searchParams.delete("sslmode");
      config.ssl = { rejectUnauthorized: false };
    }
  }

  config.connectionString = parsed.toString();
  return config;
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool(databaseUrl ? buildPoolConfig(databaseUrl) : { max: 0 });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
