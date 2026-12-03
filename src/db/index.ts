import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema.ts';

export class DatabaseConfigError extends Error {
  statusCode: number;
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConfigError';
    this.statusCode = 503;
  }
}

declare global {
  var _postgresPool: Pool | undefined;
  var _schemaInitPromise: Promise<void> | undefined;
}

function getConnectionUrl(): string | undefined {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL_NON_POOLING,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return undefined;
}

export function isDatabaseConfigured(): boolean {
  const hasSqlHost =
    typeof process.env.SQL_HOST === 'string' &&
    process.env.SQL_HOST.trim().length > 0;
  return hasSqlHost || Boolean(getConnectionUrl());
}

function shouldUseSslForUrl(url: string): boolean {
  const lower = url.toLowerCase();
  if (lower.includes('sslmode=disable')) return false;
  if (
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('::1')
  ) {
    return false;
  }
  return true;
}

function buildPoolConfig(): PoolConfig {
  const sqlHost = process.env.SQL_HOST?.trim();
  if (sqlHost) {
    const port = process.env.SQL_PORT ? Number(process.env.SQL_PORT) : undefined;
    return {
      host: sqlHost,
      port: port && Number.isFinite(port) ? port : undefined,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      ssl:
        process.env.SQL_SSL === 'true'
          ? { rejectUnauthorized: false }
          : undefined,
      max: process.env.VERCEL ? 5 : 10,
      connectionTimeoutMillis: 15000,
    };
  }

  const connectionString = getConnectionUrl();
  if (connectionString) {
    return {
      connectionString,
      ssl: shouldUseSslForUrl(connectionString)
        ? { rejectUnauthorized: false }
        : undefined,
      max: process.env.VERCEL ? 5 : 10,
      connectionTimeoutMillis: 15000,
    };
  }

  // Fallback placeholder config; queries are guarded by ensureDatabaseSchema()
  return {
    max: 1,
    connectionTimeoutMillis: 2000,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });

export async function ensureDatabaseSchema(): Promise<void> {
  if (!isDatabaseConfigured()) {
    throw new DatabaseConfigError(
      'Database PostgreSQL belum terhubung. Tambahkan variabel DATABASE_URL pada pengaturan Environment Variables di Vercel, lalu redeploy aplikasi.'
    );
  }

  if (!global._schemaInitPromise) {
    global._schemaInitPromise = (async () => {
      const existing = await pool.query<{ table_name: string }>(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = 'public'
           AND table_name IN ('users', 'admin_sessions', 'trips', 'trip_agendas')`
      );
      if (existing.rows.length >= 4) {
        return;
      }

      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id SERIAL PRIMARY KEY,
          uid TEXT NOT NULL UNIQUE,
          username TEXT UNIQUE,
          email TEXT NOT NULL,
          name TEXT,
          password_hash TEXT,
          role TEXT NOT NULL DEFAULT 'viewer',
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS admin_sessions (
          id SERIAL PRIMARY KEY,
          token_hash TEXT NOT NULL UNIQUE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TIMESTAMP NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS admin_sessions_token_hash_idx ON admin_sessions (token_hash);
        CREATE INDEX IF NOT EXISTS admin_sessions_user_id_idx ON admin_sessions (user_id);

        CREATE TABLE IF NOT EXISTS trips (
          id SERIAL PRIMARY KEY,
          trip_code TEXT NOT NULL UNIQUE,
          trip_name TEXT NOT NULL,
          customer_name TEXT NOT NULL,
          group_name TEXT NOT NULL,
          start_date TEXT NOT NULL,
          end_date TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'draft',
          public_slug TEXT NOT NULL UNIQUE,
          created_by_uid TEXT REFERENCES users(uid) ON DELETE SET NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS trips_public_slug_idx ON trips (public_slug);
        CREATE INDEX IF NOT EXISTS trips_status_idx ON trips (status);

        CREATE TABLE IF NOT EXISTS trip_agendas (
          id SERIAL PRIMARY KEY,
          trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
          activity_date TEXT NOT NULL,
          start_time TEXT NOT NULL,
          end_time TEXT,
          activity_name TEXT NOT NULL,
          activity_description TEXT,
          activity_note TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS trip_agendas_trip_id_idx ON trip_agendas (trip_id);
        CREATE INDEX IF NOT EXISTS trip_agendas_date_time_idx ON trip_agendas (trip_id, activity_date, start_time, sort_order);
      `);
    })().catch((err) => {
      global._schemaInitPromise = undefined;
      console.error('Failed to ensure database schema:', err);
      throw new DatabaseConfigError(
        'Gagal terhubung ke database PostgreSQL. Periksa kembali nilai DATABASE_URL pada Environment Variables.'
      );
    });
  }

  await global._schemaInitPromise;
}
