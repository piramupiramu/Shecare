import { Pool } from 'pg';
import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import { config } from '../config';

export interface QueryResult<T = any> {
  rows: T[];
  rowCount: number;
}

let pgPool: Pool | null = null;
let sqliteDb: sqlite3.Database | null = null;
let isPostgres = false;

export async function initDb(): Promise<void> {
  if (config.databaseUrl) {
    try {
      console.log('Attempting PostgreSQL connection...');
      const pool = new Pool({ connectionString: config.databaseUrl });
      await pool.query('SELECT 1');
      pgPool = pool;
      isPostgres = true;
      console.log('Connected to PostgreSQL successfully.');
      await runMigrations();
      return;
    } catch (err) {
      console.warn('PostgreSQL connection failed, falling back to embedded database:', err);
    }
  }

  // SQLite Embedded PostgreSQL-compatible DB
  console.log('Initializing embedded database engine...');
  const dbDir = path.join(__dirname, '../../../database');
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
  const dbPath = path.join(dbDir, 'shecare.sqlite');

  await new Promise<void>((resolve, reject) => {
    sqliteDb = new sqlite3.Database(dbPath, (err) => {
      if (err) return reject(err);
      sqliteDb!.run('PRAGMA journal_mode = WAL;');
      sqliteDb!.run('PRAGMA busy_timeout = 5000;');
      console.log(`Embedded database initialized at: ${dbPath}`);
      resolve();
    });
  });

  await runMigrations();
}

export async function query<T = any>(sqlText: string, params: any[] = []): Promise<QueryResult<T>> {
  if (isPostgres && pgPool) {
    const res = await pgPool.query(sqlText, params);
    return {
      rows: res.rows as T[],
      rowCount: res.rowCount || 0
    };
  }

  if (!sqliteDb) {
    throw new Error('Database not initialized');
  }

  // Convert PostgreSQL $1, $2 syntax to SQLite ? syntax
  let sqliteSql = sqlText.replace(/\$(\d+)/g, '?');
  // Handle PostgreSQL specific syntax variations if any
  sqliteSql = sqliteSql.replace(/CURRENT_TIMESTAMP/gi, "datetime('now')");
  sqliteSql = sqliteSql.replace(/TIMESTAMP WITH TIME ZONE/gi, 'TEXT');
  sqliteSql = sqliteSql.replace(/DOUBLE PRECISION/gi, 'REAL');
  sqliteSql = sqliteSql.replace(/SERIAL PRIMARY KEY/gi, 'INTEGER PRIMARY KEY AUTOINCREMENT');
  sqliteSql = sqliteSql.replace(/BOOLEAN/gi, 'INTEGER');

  const trimmed = sqliteSql.trim().toUpperCase();
  const isSelect = trimmed.startsWith('SELECT') || trimmed.startsWith('WITH') || trimmed.startsWith('PRAGMA');

  return new Promise<QueryResult<T>>((resolve, reject) => {
    if (isSelect) {
      sqliteDb!.all(sqliteSql, params, (err, rows: any[]) => {
        if (err) return reject(err);
        resolve({
          rows: (rows || []) as T[],
          rowCount: (rows || []).length
        });
      });
    } else {
      sqliteDb!.run(sqliteSql, params, function (this: sqlite3.RunResult, err) {
        if (err) return reject(err);
        // If query has RETURNING id or similar, handle if needed
        resolve({
          rows: [{ id: this.lastID }] as any as T[],
          rowCount: this.changes || 0
        });
      });
    }
  });
}

async function runMigrations(): Promise<void> {
  const schemaStatements = [
    `CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      role_id INTEGER NOT NULL REFERENCES roles(id),
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );`,
    `CREATE TABLE IF NOT EXISTS facility_categories (
      id INTEGER PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      description TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      icon TEXT NOT NULL,
      description TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS facilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER REFERENCES users(id),
      name TEXT NOT NULL,
      description TEXT,
      category_id INTEGER NOT NULL REFERENCES facility_categories(id),
      city TEXT NOT NULL,
      full_address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      contact_number TEXT,
      operating_hours TEXT DEFAULT '24/7',
      status TEXT DEFAULT 'PENDING',
      rejection_reason TEXT,
      is_demo INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );`,
    `CREATE INDEX IF NOT EXISTS idx_facilities_coords ON facilities(latitude, longitude);`,
    `CREATE INDEX IF NOT EXISTS idx_facilities_status ON facilities(status);`,
    `CREATE INDEX IF NOT EXISTS idx_facilities_city ON facilities(city);`,
    `CREATE TABLE IF NOT EXISTS facility_services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      service_id INTEGER NOT NULL REFERENCES services(id),
      status TEXT DEFAULT 'Available',
      last_updated TEXT DEFAULT (datetime('now')),
      UNIQUE(facility_id, service_id)
    );`,
    `CREATE TABLE IF NOT EXISTS availability_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      service_id INTEGER NOT NULL REFERENCES services(id),
      previous_status TEXT,
      new_status TEXT NOT NULL,
      updated_by INTEGER REFERENCES users(id),
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );`,
    `CREATE TABLE IF NOT EXISTS facility_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      photo_url TEXT NOT NULL,
      is_primary INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );`,
    `CREATE TABLE IF NOT EXISTS facility_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      owner_id INTEGER NOT NULL REFERENCES users(id),
      submitted_at TEXT DEFAULT (datetime('now')),
      reviewed_at TEXT,
      reviewed_by INTEGER REFERENCES users(id),
      status TEXT DEFAULT 'PENDING',
      review_notes TEXT
    );`,
    `CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      rating INTEGER NOT NULL,
      cleanliness_rating INTEGER,
      privacy_rating INTEGER,
      comment TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );`,
    `CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      issue_type TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT DEFAULT 'PENDING',
      created_at TEXT DEFAULT (datetime('now'))
    );`,
    `CREATE TABLE IF NOT EXISTS saved_facilities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      facility_id INTEGER NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
      saved_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, facility_id)
    );`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'INFO',
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );`,
    `CREATE TABLE IF NOT EXISTS admin_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL REFERENCES users(id),
      action_type TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      details TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );`
  ];

  for (const stmt of schemaStatements) {
    await query(stmt);
  }
  console.log('Database schema and tables verified.');
}
