import { defineConfig } from "prisma/config";

// Prisma 7 reads the connection string here (not in schema.prisma). The Prisma CLI loads this
// file in its own Node process, which does not read .env the way Bun does, so load it here.
if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env");
  } catch {
    // No .env file (CI or production): the variable must come from the environment.
  }
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
