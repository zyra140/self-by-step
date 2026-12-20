import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../api/client.js'
import { jarLevel } from '../utils/jarLevels.js'

// Money jar data and actions (step 10b), shared by the small card on Today (JarCard) and the /jar page.
// Penalties are calculated by the server from the logs (GET /api/jar); the user confirms putting money
// into the real jar (POST /api/jar/deposits) and can delete a deposit (DELETE /api/jar/deposits/:id).
//   today - the user's date ('YYYY-MM-DD'), the jar is settled up to this day
//   peek  - whether the balance is visible (users.jar_hidden = false); a level-up is announced only then,
//           otherwise the message would reveal the hidden balance
//   refreshKey - the jar is loaded again when it changes (Today passes the habit list: marking a habit as
//                not done changes the amount at once)
// A custom hook is a plain function whose name starts with "use": it keeps state with useState like a
// component, so two screens can share the same logic without copying it.
export function useJar(today, peek, refreshKey) {
  const [jar, setJar] = useState(null)
  const [dropKey, setDropKey] = useState(0) // changes after every deposit: a coin falls into the box
  const [levelUp, setLevelUp] = useState(null) // message after a deposit reached a new level
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')

  // Returns the new data too, so a deposit can compare the levels before and after.
  const loadJar = useCallback(
    () =>
      apiFetch(`/jar?date=${today}`).then((data) => {
        setJar(data)
        return data
      }),
    [today],
  )

  useEffect(() => {
    loadJar().catch((err) => setError(err.message))
  }, [loadJar, refreshKey])

  // The level-up message disappears after a few seconds.
  useEffect(() => {
    if (!levelUp) return
    const timer = setTimeout(() => setLevelUp(null), 6000)
    return () => clearTimeout(timer) // cleanup: a new message restarts the timer
  }, [levelUp])

  // Runs a change (deposit / delete), then reloads the jar. Resolves to true on success.
  async function change(request, afterSave) {
    setError('')
    setIsBusy(true)
    try {
      await request()
      const newJar = await loadJar()
      afterSave?.(newJar)
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setIsBusy(false)
    }
  }

  function deposit(amount) {
    const before = jarLevel(jar.deposited)
    return change(
      () => apiFetch('/jar/deposits', { method: 'POST', body: { amount, date: today } }),
      (newJar) => {
        setDropKey((key) => key + 1)
        // The wording is neutral on purpose: the money comes from penalties, so failures are not praised.
        const after = jarLevel(newJar.deposited)
        if (peek && after.level > before.level) {
          // id: every level-up is a new event, so MoneyJar plays the animation again;
          // fromAmount: the box before the deposit.
          const event = { id: Date.now(), fromAmount: jar.deposited }
          setLevelUp(
            after.skinIndex > before.skinIndex
              ? { ...event, big: true, text: `Skarbonka urosła! Teraz: ${after.skin.name}.` }
              : { ...event, big: false, text: `Nowy poziom: ${after.skin.name} ${'★'.repeat(after.stage)}` },
          )
        }
      },
    )
  }

  function deleteDeposit(item) {
    setLevelUp(null) // the level reached by this deposit no longer holds
    return change(() => apiFetch(`/jar/deposits/${item.id}`, { method: 'DELETE' }))
  }

  return { jar, dropKey, levelUp, isBusy, error, deposit, deleteDeposit }
}
