import type { DatabaseSync } from "node:sqlite";

import { hashPassword } from "../utils/password";

export const SAMPLE_PASSWORD = "Welcome-LeaveLens1";

const TEAMS = ["Engineering", "Design"];

const PEOPLE = [
  { team: "Engineering", name: "Priya Shah", email: "priya.shah@leavelens.example", role: "manager" },
  { team: "Engineering", name: "Marcus Lee", email: "marcus.lee@leavelens.example", role: "member" },
  { team: "Engineering", name: "Hannah Brooks", email: "hannah.brooks@leavelens.example", role: "member" },
  { team: "Engineering", name: "Omar Haddad", email: "omar.haddad@leavelens.example", role: "member" },
  { team: "Engineering", name: "Lena Fischer", email: "lena.fischer@leavelens.example", role: "member" },
  { team: "Design", name: "Daniel Okafor", email: "daniel.okafor@leavelens.example", role: "manager" },
  { team: "Design", name: "Sofia Alvarez", email: "sofia.alvarez@leavelens.example", role: "member" },
  { team: "Design", name: "Ben Turner", email: "ben.turner@leavelens.example", role: "member" },
  { team: "Design", name: "Aiko Tanaka", email: "aiko.tanaka@leavelens.example", role: "member" },
  { team: "Design", name: "Chloe Dubois", email: "chloe.dubois@leavelens.example", role: "member" },
];

const ENTITLEMENTS = { annual: 20, sick: 10, personal: 3 } as const;

type LeaveType = keyof typeof ENTITLEMENTS;
type Status = "pending" | "approved" | "declined" | "cancelled";

const REQUESTS: {
  email: string;
  type: LeaveType;
  start: string;
  end: string;
  note: string;
  status: Status;
  reason?: string;
}[] = [
  { email: "marcus.lee@leavelens.example", type: "annual", start: "02-10", end: "02-14", note: "Family visit", status: "approved" },
  { email: "marcus.lee@leavelens.example", type: "sick", start: "04-02", end: "04-03", note: "Flu", status: "approved" },
  { email: "marcus.lee@leavelens.example", type: "annual", start: "08-18", end: "08-29", note: "Summer trip", status: "pending" },
  { email: "hannah.brooks@leavelens.example", type: "annual", start: "03-17", end: "03-21", note: "Spring break", status: "approved" },
  { email: "hannah.brooks@leavelens.example", type: "personal", start: "05-05", end: "05-05", note: "Moving day", status: "approved" },
  { email: "omar.haddad@leavelens.example", type: "annual", start: "06-23", end: "07-04", note: "Wedding abroad", status: "pending" },
  { email: "omar.haddad@leavelens.example", type: "sick", start: "01-20", end: "01-20", note: "", status: "declined", reason: "Overlaps the release freeze" },
  { email: "lena.fischer@leavelens.example", type: "annual", start: "08-11", end: "08-15", note: "", status: "pending" },
  { email: "lena.fischer@leavelens.example", type: "sick", start: "02-12", end: "02-13", note: "Dental surgery", status: "approved" },
  { email: "sofia.alvarez@leavelens.example", type: "annual", start: "02-24", end: "02-28", note: "Ski week", status: "approved" },
  { email: "sofia.alvarez@leavelens.example", type: "personal", start: "10-13", end: "10-13", note: "", status: "pending" },
  { email: "ben.turner@leavelens.example", type: "annual", start: "04-14", end: "04-18", note: "Visiting family", status: "approved" },
  { email: "ben.turner@leavelens.example", type: "sick", start: "09-01", end: "09-01", note: "", status: "cancelled" },
  { email: "aiko.tanaka@leavelens.example", type: "personal", start: "03-03", end: "03-04", note: "Conference", status: "approved" },
  { email: "chloe.dubois@leavelens.example", type: "annual", start: "07-07", end: "07-09", note: "Long weekend", status: "pending" },
];

function workingDays(start: string, end: string): number {
  let count = 0;
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  for (; cursor <= last; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
  }
  return count;
}

export function seedSampleData(db: DatabaseSync): void {
  const year = new Date().getFullYear();
  const passwordHash = hashPassword(SAMPLE_PASSWORD);

  const insertTeam = db.prepare("INSERT INTO teams (name) VALUES (?)");
  const teamIds = new Map<string, number>();
  for (const name of TEAMS) {
    teamIds.set(name, Number(insertTeam.run(name).lastInsertRowid));
  }

  const insertUser = db.prepare(
    "INSERT INTO users (team_id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)",
  );
  const userIds = new Map<string, number>();
  for (const person of PEOPLE) {
    const result = insertUser.run(
      teamIds.get(person.team)!,
      person.name,
      person.email,
      passwordHash,
      person.role,
    );
    userIds.set(person.email, Number(result.lastInsertRowid));
  }

  const usedDays = new Map<string, number>();
  const insertRequest = db.prepare(
    `INSERT INTO leave_requests
      (user_id, leave_type, start_date, end_date, days, note, status, decision_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const request of REQUESTS) {
    const userId = userIds.get(request.email)!;
    const start = `${year}-${request.start}`;
    const end = `${year}-${request.end}`;
    const days = workingDays(start, end);
    insertRequest.run(
      userId,
      request.type,
      start,
      end,
      days,
      request.note,
      request.status,
      request.reason ?? "",
    );
    if (request.status === "approved") {
      const key = `${userId}:${request.type}`;
      usedDays.set(key, (usedDays.get(key) ?? 0) + days);
    }
  }

  const insertBalance = db.prepare(
    "INSERT INTO balances (user_id, leave_type, year, entitlement, used) VALUES (?, ?, ?, ?, ?)",
  );
  for (const userId of userIds.values()) {
    for (const type of Object.keys(ENTITLEMENTS) as LeaveType[]) {
      insertBalance.run(
        userId,
        type,
        year,
        ENTITLEMENTS[type],
        usedDays.get(`${userId}:${type}`) ?? 0,
      );
    }
  }
}
