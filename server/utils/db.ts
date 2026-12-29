import { DatabaseSync } from "node:sqlite";
import { SCHEMA } from "../db/schema";
import { seedSampleData } from "../db/seed";

// Bump the number in the PRAGMA lines below whenever SCHEMA or the seed data changes.
// The database is then rebuilt, and the data in it is replaced by the sample data.

// Keep this line exactly: tests run against a separate file, data.test.db,
// which Bolt names in BOLT_DATABASE_FILE. Without it they would change data.db.
export const db = new DatabaseSync(process.env.BOLT_DATABASE_FILE ?? "./data.db");

const { user_version } = db.prepare("PRAGMA user_version").get() as {
  user_version: number;
};
if (user_version !== 1) {
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec(
    "DROP TABLE IF EXISTS sessions; DROP TABLE IF EXISTS leave_requests; DROP TABLE IF EXISTS balances; DROP TABLE IF EXISTS users; DROP TABLE IF EXISTS teams;",
  );
  db.exec(SCHEMA);
  seedSampleData(db);
  db.exec("PRAGMA user_version = 1");
}
db.exec("PRAGMA foreign_keys = ON");
