// Counts correct and wrong keys. Accuracy = correct keys / all keys pressed.

export function createScore() {
  let correct = 0;
  const mistakes = []; // { index, template, pressed, expected }

  return {
    addCorrect() {
      correct += 1;
    },
    addMistake(mistake) {
      mistakes.push(mistake);
    },
    summary() {
      const total = correct + mistakes.length;
      return {
        correct,
        wrong: mistakes.length,
        accuracy: total === 0 ? null : correct / total,
        mostConfused: mostConfused(mistakes),
        mistakes: mistakes.map((m) => ({ ...m })),
      };
    },
  };
}

// Mistakes with the same template base and the same wrong key, counted together.
// Most frequent first; if two are tied, the one that happened first leads.
export function groupMistakes(mistakes) {
  const groups = new Map();
  for (const { template, pressed, expected } of mistakes) {
    const id = template + pressed;
    const group = groups.get(id) ?? { template, pressed, expected, count: 0 };
    group.count += 1;
    groups.set(id, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}

export const mostConfused = (mistakes) => groupMistakes(mistakes)[0] ?? null;
