import { Pool } from "pg";
import { SCHEMA } from "../db/schema";
import { seedSampleData } from "../db/seed";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Add your Neon connection string to the app settings.");
}

export const pool = new Pool({ connectionString });

// Creates any missing tables and loads the sample data once, when the teams table is empty.
// The advisory lock stops two server processes from seeding at the same time.
export const ready: Promise<void> = (async () => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(4242)");
    await client.query(SCHEMA);
    const { rows } = await client.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM teams");
    if (rows[0].n === 0) await seedSampleData(client);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
})();
ready.catch(() => {});

export async function query<T>(text: string, params: unknown[] = []): Promise<T[]> {
  await ready;
  const { rows } = await pool.query(text, params);
  return rows as T[];
}
