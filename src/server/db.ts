import 'server-only';
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';
import { MIGRATIONS } from './migrations';

type Conn = Pool | PoolConnection;

declare global {
  // eslint-disable-next-line no-var
  var __polyamourPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __polyamourMigrated: Promise<void> | undefined;
}

function config() {
  const url = process.env.DATABASE_URL;
  if (url) return { uri: url };
  if (!process.env.DB_NAME || !process.env.DB_USER) {
    throw new Error('Base de données non configurée : renseigne DB_HOST, DB_NAME, DB_USER et DB_PASSWORD (voir README).');
  }
  return {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 3306),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD ?? '',
    socketPath: process.env.DB_SOCKET || undefined,
  };
}

export function pool(): Pool {
  if (!globalThis.__polyamourPool) {
    const p = mysql.createPool({
      ...config(),
      connectionLimit: Number(process.env.DB_POOL ?? 5),
      timezone: 'Z',
      dateStrings: ['DATE'],
      charset: 'utf8mb4_unicode_ci',
      supportBigNumbers: true,
      multipleStatements: false,
    });
    p.on('connection', (c) => {
      c.query("SET time_zone = '+00:00'");
    });
    globalThis.__polyamourPool = p;
  }
  return globalThis.__polyamourPool;
}

/** Applique les migrations manquantes (une seule fois par processus, verrou MySQL entre processus). */
export function ensureMigrated(): Promise<void> {
  if (!globalThis.__polyamourMigrated) {
    globalThis.__polyamourMigrated = migrate().catch((e) => {
      globalThis.__polyamourMigrated = undefined;
      throw e;
    });
  }
  return globalThis.__polyamourMigrated;
}

async function migrate() {
  const c = await pool().getConnection();
  try {
    await c.query("SET time_zone = '+00:00'");
    const [lock] = await c.query<RowDataPacket[]>("SELECT GET_LOCK('polyamour_migrations', 60) AS l");
    if (!lock[0]?.l) throw new Error('Impossible d’obtenir le verrou de migration.');
    await c.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (id VARCHAR(100) PRIMARY KEY, applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3))
       ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
    const [done] = await c.query<RowDataPacket[]>('SELECT id FROM schema_migrations');
    const applied = new Set(done.map((r) => r.id as string));
    for (const m of MIGRATIONS) {
      if (applied.has(m.id)) continue;
      for (const stmt of m.sql) await c.query(stmt);
      await c.query('INSERT INTO schema_migrations (id) VALUES (?)', [m.id]);
      console.log(`[polyamour] migration ${m.id} appliquée`);
    }
    await c.query("SELECT RELEASE_LOCK('polyamour_migrations')");
  } finally {
    c.release();
  }
}

export async function q<T = RowDataPacket>(sql: string, params: unknown[] = [], conn: Conn = pool()): Promise<T[]> {
  const [rows] = await conn.query<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

export async function one<T = RowDataPacket>(sql: string, params: unknown[] = [], conn: Conn = pool()): Promise<T | null> {
  const rows = await q<T>(sql, params, conn);
  return rows[0] ?? null;
}

export async function exec(sql: string, params: unknown[] = [], conn: Conn = pool()): Promise<ResultSetHeader> {
  const [res] = await conn.query<ResultSetHeader>(sql, params);
  return res;
}

export async function tx<T>(fn: (c: PoolConnection) => Promise<T>): Promise<T> {
  const c = await pool().getConnection();
  try {
    await c.beginTransaction();
    const r = await fn(c);
    await c.commit();
    return r;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

export const uuid = () => crypto.randomUUID();
