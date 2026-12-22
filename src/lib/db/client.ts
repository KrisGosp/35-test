import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";

let db: NeonHttpDatabase | undefined;

// Connects on first use, so the app can be built without the database password.
export function getDb() {
  if (!db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    db = drizzle(url);
  }
  return db;
}
