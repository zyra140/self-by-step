import pg from 'pg'

// Single shared connection pool; configured via DATABASE_URL.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
