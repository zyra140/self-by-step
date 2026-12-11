import { readFile } from 'node:fs/promises'
import { pool } from './pool.js'

// Usage: npm run db:init  (creates tables if they do not exist)
const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8')
await pool.query(sql)
console.log('Database schema is ready.')
await pool.end()
