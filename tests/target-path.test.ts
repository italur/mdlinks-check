import test from 'node:test';
import assert from 'node:assert/strict';
import { targetPath } from '../src/linkcheck.ts';

test('targetPath rejects absolute and external targets', () => {
  assert.equal(targetPath('/etc/passwd'), null);
  assert.equal(targetPath('https://nodejs.org'), null);
});

test('targetPath decodes percent-encoded paths', () => {
  assert.equal(targetPath('guide%20one.md#start'), 'guide one.md');
});
