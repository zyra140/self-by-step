import pg from 'pg'

// Single shared connection pool; configured via DATABASE_URL.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })

// A cloud database closes idle connections. The pool then opens a new one by itself,
// but without this listener the error would stop the whole server.
pool.on('error', (err) => console.error('Idle database connection closed:', err.message))
