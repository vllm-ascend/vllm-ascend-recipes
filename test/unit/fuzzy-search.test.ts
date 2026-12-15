import assert from 'node:assert/strict';
import test from 'node:test';
import { fuzzyScore, bestFieldScore } from '../../src/lib/fuzzy';

test('exact substring matches with a high score', () => {
  assert.ok(fuzzyScore('qwen', 'Qwen3-30B-A3B') >= 0);
  // Earlier matches rank higher.
  assert.ok(fuzzyScore('qwen', 'Qwen3') > fuzzyScore('qwen', 'XXX-Qwen3'));
});

test('ordered subsequence matches across separators', () => {
  // "qwen3vl" skips the hyphens in "Qwen3-VL-Dense".
  assert.ok(fuzzyScore('qwen3vl', 'Qwen3-VL-Dense') >= 0);
});

test('tolerates a single typo on short queries', () => {
  assert.ok(fuzzyScore('quen3', 'Qwen3-30B-A3B') >= 0);
});

test('rejects unrelated queries', () => {
  assert.equal(fuzzyScore('zzzzz', 'Qwen3-30B-A3B'), -1);
});

test('empty query matches everything', () => {
  assert.equal(fuzzyScore('   ', 'Qwen3-30B-A3B'), 0);
});

test('case-insensitive matching', () => {
  assert.ok(fuzzyScore('gLm-5', 'GLM-5.2') >= 0);
});

test('bestFieldScore reports the strongest field', () => {
  const result = bestFieldScore('qwen', {
    title: 'Qwen3-30B-A3B',
    provider: 'Qwen',
    description: 'A MoE model from the Qwen family',
  });
  assert.ok(result);
  assert.equal(result?.field, 'title');
  assert.ok((result?.score ?? 0) > 0);
});

test('bestFieldScore returns null when nothing matches', () => {
  assert.equal(
    bestFieldScore('zzzzz', {
      title: 'Qwen3-30B-A3B',
      provider: 'Qwen',
    }),
    null,
  );
});
