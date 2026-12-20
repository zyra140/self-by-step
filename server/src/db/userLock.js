import { pool } from './pool.js'

// Runs `work` in a transaction in which only one request of a given user can be at a time.
// Needed when a request first checks something and then saves it (e.g. "is this much still due?"):
// without the lock two requests sent at the same moment could both pass the check.
// FOR UPDATE locks the user's row: a second request waits here until the first one ends.
// `work` gets the connection of the transaction and must use it for all its queries.
export async function withUserLock(userId, work) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release() // gives the connection back to the pool
  }
}
