import { runAll } from './harness.js';
import './sequence.test.js';
import './logic.test.js';
import './learning.test.js';
import './view.test.js';
import './store.test.js';

const results = await runAll();
const failed = results.filter((r) => !r.passed).length;

const summary = document.getElementById('summary');
summary.textContent = failed
  ? `${failed} of ${results.length} tests failed`
  : `All ${results.length} tests passed`;
summary.className = failed ? 'fail' : 'pass';
document.title = summary.textContent;

const list = document.getElementById('results');
let group = null;
for (const result of results) {
  if (result.group !== group) {
    group = result.group;
    const heading = document.createElement('h2');
    heading.textContent = group;
    list.append(heading);
  }
  const line = document.createElement('p');
  line.className = result.passed ? 'pass' : 'fail';
  line.textContent = `${result.passed ? '✓' : '✗'} ${result.name}${result.error ? ` (${result.error})` : ''}`;
  list.append(line);
}
