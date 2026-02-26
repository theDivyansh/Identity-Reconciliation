import Database from "better-sqlite3";
import path from "path";

const db = new Database(path.join(__dirname, "../database.sqlite"));

db.exec(`
  CREATE TABLE IF NOT EXISTS Contact (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phoneNumber TEXT,
    email TEXT,
    linkedId INTEGER,
    linkPrecedence TEXT CHECK(linkPrecedence IN ('primary', 'secondary')) NOT NULL,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL,
    deletedAt TEXT,
    FOREIGN KEY (linkedId) REFERENCES Contact(id)
  )
`);

export interface Contact {
  id: number;
  phoneNumber: string | null;
  email: string | null;
  linkedId: number | null;
  linkPrecedence: "primary" | "secondary";
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export function findContactsByEmailOrPhone(
  email: string | null,
  phoneNumber: string | null,
): Contact[] {
  if (!email && !phoneNumber) return [];

  let query = "SELECT * FROM Contact WHERE deletedAt IS NULL AND (";
  const conditions: string[] = [];
  const params: (string | null)[] = [];

  if (email) {
    conditions.push("email = ?");
    params.push(email);
  }
  if (phoneNumber) {
    conditions.push("phoneNumber = ?");
    params.push(phoneNumber);
  }

  query += conditions.join(" OR ") + ")";
  return db.prepare(query).all(...params) as Contact[];
}

export function findContactById(id: number): Contact | undefined {
  return db
    .prepare("SELECT * FROM Contact WHERE id = ? AND deletedAt IS NULL")
    .get(id) as Contact | undefined;
}

export function findAllLinkedContacts(primaryId: number): Contact[] {
  return db
    .prepare(
      "SELECT * FROM Contact WHERE (id = ? OR linkedId = ?) AND deletedAt IS NULL ORDER BY createdAt ASC",
    )
    .all(primaryId, primaryId) as Contact[];
}

export function createContact(
  email: string | null,
  phoneNumber: string | null,
  linkedId: number | null,
  linkPrecedence: "primary" | "secondary",
): Contact {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO Contact (phoneNumber, email, linkedId, linkPrecedence, createdAt, updatedAt, deletedAt)
    VALUES (?, ?, ?, ?, ?, ?, NULL)
  `);
  const result = stmt.run(
    phoneNumber,
    email,
    linkedId,
    linkPrecedence,
    now,
    now,
  );
  return findContactById(result.lastInsertRowid as number)!;
}

export function updateContactToSecondary(id: number, linkedId: number): void {
  const now = new Date().toISOString();
  db.prepare(
    "UPDATE Contact SET linkedId = ?, linkPrecedence = ?, updatedAt = ? WHERE id = ?",
  ).run(linkedId, "secondary", now, id);
}

export function updateSecondaryContacts(
  oldPrimaryId: number,
  newPrimaryId: number,
): void {
  const now = new Date().toISOString();
  db.prepare(
    "UPDATE Contact SET linkedId = ?, updatedAt = ? WHERE linkedId = ?",
  ).run(newPrimaryId, now, oldPrimaryId);
}

export default db;
