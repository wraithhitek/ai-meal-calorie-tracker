import type { Config } from "drizzle-kit";

// Reads the database URL from the environment so the same config works
// locally and on any host. Falls back to the sandbox default.
const url =
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

export default {
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  dbCredentials: { url },
  strict: false,
  verbose: true,
} satisfies Config;
