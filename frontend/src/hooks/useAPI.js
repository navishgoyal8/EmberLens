import { useState, useEffect, useCallback, useRef } from 'react'
import api from '../api/client'

/**
 * useAPI — tries the real API first, falls back to mock data if it fails.
 *
 * @param {Function} apiFn    — one of api.getForecast / api.getMapData / etc.
 * @param {*}        mockData — fallback data to use when API is unavailable
 * @param {Array}    deps     — extra deps that re-trigger the fetch (optional)
 *
 * Returns: { data, loading, error, isLive, refetch }
 *   isLive  true  → data came from the real backend
 *   isLive  false → data came from mock fallback
 */
export function useAPI(apiFn, mockData, deps = []) {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)
  const [isLive,  setIsLive]  = useState(false)
  const abortRef = useRef(null)

  const run = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const res = await apiFn()
      setData(res.data ?? mockData)
      setIsLive(true)
    } catch (err) {
      setData(mockData)
      setIsLive(false)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => { run() }, [run])

  return { data: data ?? mockData, loading, error, isLive, refetch: run }
}

// ── Singleton live-status probe ───────────────────────────────────────────────
// Checks /api/forecast once and publishes result via a small event system.
// All useBackendStatus() calls share this single probe.

let _probePromise = null
let _listeners    = []
let _result       = null   // null = not yet known

function notifyListeners(live) {
  _result = live
  _listeners.forEach(fn => fn(live))
}

function probe() {
  if (_probePromise) return _probePromise
  _probePromise = api.getHealth()
    .then(() => notifyListeners(true))
    .catch(() => notifyListeners(false))
  return _probePromise
}

/**
 * useBackendStatus — returns { isLive } for the connection status indicator.
 * Re-probes every 30 s.
 */
export function useBackendStatus() {
  const [isLive, setIsLive] = useState(_result)   // use cached value instantly

  useEffect(() => {
    _listeners.push(setIsLive)

    // If we already know, apply immediately; otherwise probe
    if (_result !== null) setIsLive(_result)
    else probe()

    // Re-probe every 30 s
    const interval = setInterval(() => {
      _probePromise = null   // reset so probe() fires a fresh request
      probe()
    }, 30_000)

    return () => {
      _listeners = _listeners.filter(fn => fn !== setIsLive)
      clearInterval(interval)
    }
  }, [])

  return { isLive }
}
