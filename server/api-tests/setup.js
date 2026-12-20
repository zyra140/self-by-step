// Prepares the test database before the API tests: creates the tables and removes all old test data.
import { readFile } from 'node:fs/promises'
import { pool } from './helpers.js'

await pool.query(await readFile(new URL('../src/db/schema.sql', import.meta.url), 'utf8'))
await pool.query('TRUNCATE users CASCADE')
await pool.end()
