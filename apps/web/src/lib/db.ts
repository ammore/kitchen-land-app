import { Pool, type QueryResultRow } from 'pg';

const globalForPg = globalThis as unknown as {
  kitchenLandPool?: Pool;
};

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is not set.');
  }

  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
  });
}

export function getPool(): Pool {
  if (!globalForPg.kitchenLandPool) {
    globalForPg.kitchenLandPool = createPool();
  }
  return globalForPg.kitchenLandPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
) {
  return getPool().query<T>(text, params);
}
