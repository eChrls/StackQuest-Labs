import pg from 'pg';

export function createPool(connectionString: string, options: pg.PoolConfig = {}): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 10, connectionTimeoutMillis: 3000, ...options });
  // Without a listener, a dropped idle connection would take the process down.
  pool.on('error', (error) => console.error('Idle database connection failed:', error.message));
  return pool;
}
