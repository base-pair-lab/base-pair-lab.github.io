// Stopwatch with an optional limit. `now` returns milliseconds and is passed in
// so tests can control time.

export function createTimer({ limitMs = null, now }) {
  let startedAt = null;
  let banked = 0;
  let penalty = 0;

  const elapsedMs = () => banked + (startedAt === null ? 0 : now() - startedAt);
  const usedMs = () => {
    const used = elapsedMs() + penalty;
    return limitMs === null ? used : Math.min(used, limitMs);
  };

  return {
    start() {
      if (startedAt === null) startedAt = now();
    },
    pause() {
      if (startedAt === null) return;
      banked += now() - startedAt;
      startedAt = null;
    },
    addPenalty(ms) {
      penalty += ms;
    },
    isRunning: () => startedAt !== null,
    penaltyMs: () => penalty,
    usedMs,
    remainingMs: () => (limitMs === null ? null : limitMs - usedMs()),
    isExpired: () => limitMs !== null && usedMs() >= limitMs,
  };
}

// 65000 -> "1:05". A countdown rounds up so it only shows 0:00 when time is over.
export function formatTime(ms, { roundUp = false } = {}) {
  const seconds = Math.max(0, roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
