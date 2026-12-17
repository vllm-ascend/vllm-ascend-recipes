import assert from 'node:assert/strict';
import test from 'node:test';
import { fuzzyScore, exactScore, bestFieldScore } from '../../src/lib/fuzzy';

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

test('exactScore only matches literal substrings', () => {
  assert.ok(exactScore('flash', 'DeepSeek-V4-Flash') >= 0);
  assert.equal(exactScore('flash', 'GLM-5 and Mixture-of-Experts models from Zhipu AI'), -1);
});

test('free-text fields do not fuzzy match scattered characters', () => {
  const glm5 = {
    title: 'GLM-5',
    description:
      'GLM-5 and GLM-5.1 are Mixture-of-Experts (MoE) models from Zhipu AI, ' +
      'targeting complex systems engineering and long-horizon agentic tasks.',
  };
  // Only identifier fields are fuzzy; the description must match exactly.
  assert.equal(bestFieldScore('flash', glm5, ['title']), null);
});

test('identifier fields still fuzzy match when opted in', () => {
  const model = {
    title: 'DeepSeek-V4-Flash',
    description: 'A large MoE model.',
  };
  const result = bestFieldScore('flsh', model, ['title']);
  assert.ok(result);
  assert.equal(result?.field, 'title');
});
