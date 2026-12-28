import { LEVEL_FACTS, MODE_FACTS } from '../content/facts.js';
import { explainWrong, MODES } from '../logic/bases.js';
import { groupMistakes } from '../logic/scoring.js';
import { formatTime } from '../logic/timer.js';
import { h } from './dom.js';
import { createProteinMap } from './figures.js';

const MAX_MISTAKE_ROWS = 4;

const times = (n) => (n === 1 ? 'once' : `${n} times`);

// `record` is { previous, isBest } for a finished level, or null.
function bestText(style, results, record) {
  if (!record) return null;
  const { previous, isBest } = record;
  const show = ({ timeMs, accuracy }) => (style === 'speed' ? formatTime(timeMs) : `${Math.floor(accuracy * 100)}%`);
  const what = style === 'speed' ? 'time' : 'accuracy';
  if (isBest && previous) return `New best ${what}: ${show(results)}. It was ${show(previous)}.`;
  if (isBest) return `Your best ${what} so far: ${show(results)}.`;
  return `Your best ${what} is ${show(previous)}.`;
}

export function createResults({ mode, style, level, run, results, record, next, onRetry, onAgain, onNext, onExit }) {
  const { completed, placed, total, accuracy, wrong, timeMs, penaltyMs, mostConfused, mistakes } = results;
  const strand = MODES[mode].to === 'mRNA' ? 'mRNA' : 'a new DNA strand';

  let title = 'Strand complete';
  let lead = `You built ${total} bases of ${strand}.`;
  if (!completed) {
    title = 'Time is up';
    lead = `You placed ${placed} of ${total} bases. Practise in Learn first, or play again.`;
  } else if (run.isRetry) {
    title = wrong === 0 ? 'Mistakes fixed' : 'Practice complete';
    lead = wrong === 0 ? 'You got every base right this time.' : 'Some bases still need practice. You can repeat just those.';
  }

  const showsFacts = completed && !run.isRetry;
  const highlight = level.id === 'boss' ? null : level.id;

  const stat = (label, value, detail, cls = '') =>
    h('div', { class: `stat ${cls}` }, h('dt', {}, label), h('dd', {}, value, detail && h('small', {}, detail)));

  const groups = groupMistakes(mistakes);
  const hiddenGroups = groups.length - MAX_MISTAKE_ROWS;

  const button = (label, onclick, isPrimary) =>
    h('button', { class: `button ${isPrimary ? 'primary' : ''}`, type: 'button', onclick }, label);
  const canGoNext = completed && next;

  const el = h(
    'div',
    { class: 'screen results' },
    h(
      'header',
      { class: `results-head ${completed ? 'is-done' : 'is-over'}` },
      h('h1', { tabindex: '-1' }, title),
      h('p', { class: 'results-lead' }, lead),
      record && h('p', { class: `best ${record.isBest ? 'is-new' : ''}` }, bestText(style, results, record)),
    ),
    showsFacts &&
      h(
        'div',
        { class: 'meaning' },
        run.isGene && createProteinMap(highlight),
        h('p', {}, LEVEL_FACTS[level.id]),
        h('p', {}, MODE_FACTS[mode]),
      ),
    h(
      'dl',
      { class: 'stats' },
      stat('Accuracy', accuracy === null ? '–' : `${Math.floor(accuracy * 100)}%`, wrong === 0 ? 'no wrong keys' : `${wrong} wrong ${wrong === 1 ? 'key' : 'keys'}`),
      stat('Time', formatTime(timeMs), penaltyMs > 0 ? `includes ${penaltyMs / 1000} s of penalties` : style === 'learn' ? 'no limit in Learn' : null),
      stat(
        'Most confused pair',
        mostConfused ? `${mostConfused.template}–${mostConfused.expected}` : 'None',
        mostConfused && `You pressed ${mostConfused.pressed} for template ${mostConfused.template} ${times(mostConfused.count)}.`,
        'stat-wide',
      ),
    ),
    groups.length > 0 && [
      h('h2', {}, 'Your wrong keys'),
      h(
        'ul',
        { class: 'mistakes' },
        groups.slice(0, MAX_MISTAKE_ROWS).map(({ template, pressed, count }) =>
          h(
            'li',
            {},
            h('span', { class: `chip base-${template}` }, template),
            h('span', { class: `chip chip-wrong base-${pressed}` }, pressed),
            h('span', { class: 'mistake-count' }, `× ${count}`),
            h('span', { class: 'mistake-reason' }, explainWrong(mode, template, pressed)),
          ),
        ),
      ),
      hiddenGroups > 0 && h('p', { class: 'note' }, `And ${hiddenGroups} more ${hiddenGroups === 1 ? 'kind' : 'kinds'} of mistake.`),
    ],
    h(
      'div',
      { class: 'actions' },
      groups.length > 0 && button('Retry my mistakes', onRetry, true),
      canGoNext && button(`Next: ${next.title}`, onNext, groups.length === 0),
      button(run.isRetry ? 'Play the level again' : 'Play again', onAgain, groups.length === 0 && !canGoNext),
      button('All levels', onExit),
    ),
  );

  return { el, onShow: () => el.querySelector('h1').focus({ preventScroll: true }) };
}
