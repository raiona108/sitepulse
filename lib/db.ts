import { Pool } from 'pg';

// Reuse the connection pool across Next.js hot-reloads in development
const globalForPg = global as unknown as { pgPool: Pool };

export const pool =
  globalForPg.pgPool ||
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10, // Keep up to 10 active connections ready
    idleTimeoutMillis: 30000,
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPg.pgPool = pool;
}


// Opening and closing a database connection for every single button click is slow—like starting a truck engine from cold every time you move two metres. A connection pool keeps a few connections warmed up and ready so the app responds fast when a whole shift logs in at 6:00 AM."