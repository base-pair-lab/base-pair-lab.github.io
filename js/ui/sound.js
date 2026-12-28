// Short, quiet sounds made in code, so there are no audio files to download.
// Each base has its own note. Without audio support the game is simply silent.

const NOTES = { A: 523.25, T: 587.33, G: 659.25, C: 783.99, U: 587.33 }; // T and U share a note
const VOLUME = 0.07;

const newContext = () => {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  return Context ? new Context() : null;
};

export function createSound({ isOn, makeContext = newContext }) {
  let context;

  function getContext() {
    if (context !== undefined) return context;
    try {
      context = makeContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone({ from, to = from, start = 0, length, type = 'triangle', volume = VOLUME }) {
    const begin = context.currentTime + start;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, begin);
    oscillator.frequency.exponentialRampToValueAtTime(to, begin + length);
    gain.gain.setValueAtTime(0.0001, begin);
    gain.gain.exponentialRampToValueAtTime(volume, begin + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, begin + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(begin);
    oscillator.stop(begin + length + 0.02);
  }

  const sounds = {
    correct: (base) => tone({ from: NOTES[base] ?? NOTES.A, length: 0.11 }),
    wrong: () => tone({ from: 196, to: 131, length: 0.2, type: 'sine', volume: VOLUME * 1.6 }),
    finished: () => [523.25, 659.25, 783.99, 1046.5].forEach((from, i) => tone({ from, start: 0.08 + i * 0.09, length: 0.22 })),
    timeup: () => [392, 293.66].forEach((from, i) => tone({ from, start: i * 0.17, length: 0.26, type: 'sine', volume: VOLUME * 1.6 })),
  };

  return {
    // Phones allow sound only after a tap or key press, so this is called on each one.
    unlock() {
      if (isOn() && getContext()?.state === 'suspended') context.resume().catch(() => {});
    },
    play(name, base) {
      if (!isOn() || !getContext()) return;
      try {
        sounds[name](base);
      } catch {
        // A sound that fails must never stop the game.
      }
    },
  };
}
