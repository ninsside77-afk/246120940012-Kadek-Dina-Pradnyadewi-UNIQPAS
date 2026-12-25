import type { Config } from "drizzle-kit";

// Muat DATABASE_URL dari .env tanpa mencetak nilainya.
process.loadEnvFile();

export default {
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
} satisfies Config;
