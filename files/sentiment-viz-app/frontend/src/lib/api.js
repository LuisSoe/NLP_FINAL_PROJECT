const API_BASE = 'https://kurtos123-backend.hf.space'

export async function predictSentiment(text, model = 'all') {
  const res = await fetch(`${API_BASE}/predict`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ text, model }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(err || `HTTP ${res.status}`)
  }
  return res.json()
}

export async function listModels() {
  const res = await fetch(`${API_BASE}/models`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/**
 * Wakes up a sleeping HF Space and waits until it responds.
 * HF free-tier Spaces auto-sleep after inactivity; the first request
 * triggers a cold start that can take 30-60s. This function pings
 * repeatedly with backoff until the Space is awake, calling onStatus
 * after each attempt so the UI can show progress (e.g. "waking up...").
 *
 * @param {(state: { attempt: number, maxAttempts: number, waking: boolean }) => void} onStatus
 * @param {{ maxAttempts?: number, intervalMs?: number, timeoutMs?: number }} opts
 */
export async function wakeBackend(onStatus = () => {}, opts = {}) {
  const maxAttempts = opts.maxAttempts ?? 10
  const intervalMs  = opts.intervalMs  ?? 6000
  const timeoutMs   = opts.timeoutMs   ?? 5000

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    onStatus({ attempt, maxAttempts, waking: attempt > 1 })
    try {
      const controller = new AbortController()
      const t = setTimeout(() => controller.abort(), timeoutMs)
      const res = await fetch(`${API_BASE}/`, { signal: controller.signal })
      clearTimeout(t)
      if (res.ok) {
        const data = await res.json()
        return { ok: true, data, attempts: attempt }
      }
    } catch (_) {
      // timed out or network error while Space is cold-starting — retry
    }
    if (attempt < maxAttempts) {
      await new Promise(r => setTimeout(r, intervalMs))
    }
  }
  return { ok: false, attempts: maxAttempts }
}
