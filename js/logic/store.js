// Best scores and settings, kept in this browser only. Nothing is sent anywhere.
// If the browser blocks storage, everything still works until the page is closed.

const KEY = 'base-pair-lab';

export const GRAPHICS = ['full', 'low', '2d'];

const isTime = (x) => Number.isFinite(x) && x >= 0;
const isShare = (x) => Number.isFinite(x) && x >= 0 && x <= 1;

// Speed is about time, then accuracy. Learn has no clock, so only accuracy counts.
export function isBetter(style, result, best) {
  if (!best) return true;
  if (style === 'speed' && result.timeMs !== best.timeMs) return result.timeMs < best.timeMs;
  return result.accuracy > best.accuracy;
}

// Uses only what looks right, so old or damaged data cannot break the game.
function clean(raw) {
  const data = {
    settings: { sound: true, graphics: 'full', graphicsChosen: false },
    choice: { mode: 'replicate', style: 'learn' },
    best: {},
  };
  const { settings, choice, best } = raw ?? {};
  if (typeof settings?.sound === 'boolean') data.settings.sound = settings.sound;
  if (GRAPHICS.includes(settings?.graphics)) data.settings.graphics = settings.graphics;
  if (settings?.graphicsChosen === true) data.settings.graphicsChosen = true;
  if (['replicate', 'transcribe'].includes(choice?.mode)) data.choice.mode = choice.mode;
  if (['learn', 'speed'].includes(choice?.style)) data.choice.style = choice.style;
  for (const [id, entry] of Object.entries(best ?? {})) {
    if (isTime(entry?.timeMs) && isShare(entry?.accuracy)) data.best[id] = { timeMs: entry.timeMs, accuracy: entry.accuracy };
  }
  return data;
}

// `getBackend` is a function because even reading window.localStorage can throw.
export function createStore(getBackend = () => window.localStorage) {
  let canSave = true;
  let data;

  try {
    data = clean(JSON.parse(getBackend().getItem(KEY)));
  } catch (error) {
    data = clean(null);
    if (!(error instanceof SyntaxError)) canSave = false;
  }

  function save() {
    try {
      getBackend().setItem(KEY, JSON.stringify(data));
      canSave = true;
    } catch {
      canSave = false;
    }
  }

  const scoreId = (mode, style, levelId) => `${mode}/${style}/${levelId}`;

  return {
    canSave: () => canSave,
    settings: () => ({ ...data.settings }),
    choice: () => ({ ...data.choice }),
    setSetting(name, value) {
      data.settings[name] = value;
      save();
    },
    setChoice(name, value) {
      data.choice[name] = value;
      save();
    },
    best: (mode, style, levelId) => data.best[scoreId(mode, style, levelId)] ?? null,
    // Records a finished level. Returns the earlier best and whether this beats it.
    record(mode, style, levelId, { timeMs, accuracy }) {
      const id = scoreId(mode, style, levelId);
      const previous = data.best[id] ?? null;
      const isBest = isBetter(style, { timeMs, accuracy }, previous);
      if (isBest) {
        data.best[id] = { timeMs, accuracy };
        save();
      }
      return { previous, isBest };
    },
    hasScores: () => Object.keys(data.best).length > 0,
    clearScores() {
      data.best = {};
      save();
    },
  };
}
