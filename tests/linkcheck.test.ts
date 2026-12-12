import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkPaths, extractLinks, targetPath } from '../src/linkcheck.ts';
import { parseArgs } from '../src/cli.ts';

test('extractLinks skips fenced blocks', () => {
  const markdown = ['[a](a.md)', '```', '[b](b.md)', '```', '[c](c.md)'].join('\n');
  assert.deepEqual(extractLinks(markdown).map((link) => link.target), ['a.md', 'c.md']);
});

test('targetPath removes query and fragment', () => {
  assert.equal(targetPath('guide.md#setup'), 'guide.md');
  assert.equal(targetPath('guide.md?plain=1'), 'guide.md');
  assert.equal(targetPath('#top'), null);
});

test('parseArgs collects ignore prefixes', () => {
  const options = parseArgs(['docs', '--ignore', 'http,mailto', '--jsonl']);
  assert.deepEqual(options.paths, ['docs']);
  assert.deepEqual(options.ignore, ['http', 'mailto']);
  assert.equal(options.jsonl, true);
});

test('checkPaths reports missing relative targets', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'mdlinks-'));
  try {
    const docs = path.join(root, 'docs');
    await mkdir(docs);
    await writeFile(path.join(docs, 'index.md'), [
      '[ok](guide.md)',
      '[missing](missing.md)',
      '[web](https://nodejs.org)',
      '[anchor](#top)',
    ].join('\n'), 'utf8');
    await writeFile(path.join(docs, 'guide.md'), '# Guide\n', 'utf8');
    const result = await checkPaths([docs], { ignorePrefixes: ['http'] });
    assert.equal(result.files, 2);
    assert.equal(result.records.length, 4);
    assert.equal(result.missing, 1);
    assert.equal(result.records.find((record) => record.target === 'missing.md')?.status, 'missing');
    assert.equal(result.records.find((record) => record.target === '#top')?.status, 'ignored');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
