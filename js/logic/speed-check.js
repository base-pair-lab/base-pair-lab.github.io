// Notices when a device draws too slowly. Give it the time between frames; it
// answers true once, when at least half of a run of frames were slower than the limit.

export function createSpeedCheck({ frames = 60, limitMs = 34, ignoreAboveMs = 250 } = {}) {
  let gaps = [];
  let isDone = false;

  return function add(gapMs) {
    // Very long gaps come from switching apps or tabs, not from slow drawing.
    if (isDone || gapMs > ignoreAboveMs) return false;
    gaps.push(gapMs);
    if (gaps.length < frames) return false;
    const slow = gaps.filter((gap) => gap > limitMs).length;
    gaps = [];
    isDone = slow >= frames / 2;
    return isDone;
  };
}
