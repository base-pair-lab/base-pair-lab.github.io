// A very small test runner for the browser, so nothing has to be installed.

const tests = [];

export function test(group, name, run) {
  tests.push({ group, name, run });
}

export function equal(actual, expected, message = '') {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${message ? `${message}: ` : ''}expected ${e}, got ${a}`);
}

export function ok(value, message) {
  if (!value) throw new Error(message);
}

export async function runAll() {
  const results = [];
  for (const { group, name, run } of tests) {
    try {
      await run();
      results.push({ group, name, passed: true });
    } catch (error) {
      results.push({ group, name, passed: false, error: error.message });
    }
  }
  return results;
}
