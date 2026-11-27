const attempts = new Map<string, { count: number; reset: number }>();
// In-memory fallback is per process; deploy behind a single app instance or add a shared limiter.
export function allowAttempt(key: string, limit = 8, windowMs = 15 * 60_000) {
  const now = Date.now();
  const old = attempts.get(key);
  if (!old || old.reset <= now) { attempts.set(key, { count: 1, reset: now + windowMs }); return true; }
  if (old.count >= limit) return false;
  old.count += 1; return true;
}
