import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';

const { Pool } = pg;

const SQLITE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL COLLATE NOCASE UNIQUE,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    avatar_data_url TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS password_reset_expiry ON password_reset_tokens(expires_at);
  CREATE TABLE IF NOT EXISTS itinerary_shares (
    id TEXT PRIMARY KEY,
    snapshot_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS itinerary_shares_created_at ON itinerary_shares(created_at);
`;

const POSTGRES_SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    avatar_data_url TEXT,
    created_at BIGINT NOT NULL
  );
  CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique ON users (LOWER(username));
  CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_unique ON users (LOWER(email));
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS password_reset_expiry ON password_reset_tokens(expires_at);
  CREATE TABLE IF NOT EXISTS itinerary_shares (
    id TEXT PRIMARY KEY,
    snapshot_json TEXT NOT NULL,
    created_at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS itinerary_shares_created_at ON itinerary_shares(created_at);
`;

function toPostgresSql(sql) {
  let parameterIndex = 0;
  return sql.replace(/\?/g, () => `$${++parameterIndex}`);
}

function createSqliteAdapter(database) {
  return {
    async query(sql, parameters = []) {
      const statement = database.prepare(sql);
      if (statement.reader) {
        const rows = statement.all(...parameters);
        return { rows, rowCount: rows.length };
      }
      const result = statement.run(...parameters);
      return { rows: [], rowCount: result.changes };
    },
    async transaction(statements) {
      database.transaction(() => {
        statements.forEach(({ sql, parameters = [] }) => {
          database.prepare(sql).run(...parameters);
        });
      })();
    },
    close() {
      database.close();
    },
  };
}

function createPostgresAdapter(pool) {
  return {
    async query(sql, parameters = []) {
      return pool.query(toPostgresSql(sql), parameters);
    },
    async transaction(statements) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        for (const { sql, parameters = [] } of statements) {
          await client.query(toPostgresSql(sql), parameters);
        }
        await client.query('COMMIT');
      } catch (error) {
        try {
          await client.query('ROLLBACK');
        } catch (rollbackError) {
          console.error('Failed to roll back a PostgreSQL transaction:', rollbackError);
        }
        throw error;
      } finally {
        client.release();
      }
    },
    close() {
      return pool.end();
    },
  };
}

export async function createAppDatabase(rootDirectory) {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString && process.env.RENDER) {
    throw new Error('DATABASE_URL is required on Render so hosted account and share data is persistent.');
  }
  if (connectionString) {
    const pool = new Pool({
      connectionString,
      max: 5,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      ...(process.env.DATABASE_SSL === 'true'
        ? { ssl: { rejectUnauthorized: true } }
        : {}),
    });
    const database = createPostgresAdapter(pool);
    try {
      await database.query('SELECT 1');
      await pool.query(POSTGRES_SCHEMA);
      await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_data_url TEXT');
    } catch (error) {
      await pool.end();
      throw new Error('Could not connect to or initialize the configured PostgreSQL database.', { cause: error });
    }
    return database;
  }

  const databasePath = process.env.HALALPATH_DB_PATH
    ? path.resolve(process.env.HALALPATH_DB_PATH)
    : path.join(rootDirectory, 'data', 'halalpath.sqlite');
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const { default: Database } = await import('better-sqlite3');
  const sqlite = new Database(databasePath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.exec(SQLITE_SCHEMA);
  const userColumns = sqlite.pragma('table_info(users)');
  if (!userColumns.some((column) => column.name === 'avatar_data_url')) {
    sqlite.exec('ALTER TABLE users ADD COLUMN avatar_data_url TEXT');
  }
  return createSqliteAdapter(sqlite);
}
