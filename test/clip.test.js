'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { clip } = require('../lib/core');

test('clip: short text is left alone', () => {
  assert.strictEqual(clip('A short line.', 40), 'A short line.');
});

test('clip: a word cut in two is finished, and an ellipsis marks the cut', () => {
  assert.strictEqual(clip('Strangers should be able to speak here freely', 30), 'Strangers should be able to speak…');
});

test('clip: a word longer than 15 characters is dropped rather than finished', () => {
  assert.strictEqual(clip('one two supercalifragilisticexpialidocious three', 12), 'one two…');
});

test('clip: a cut that falls on a space keeps every whole word and no trailing comma', () => {
  assert.strictEqual(clip('alpha beta, gamma delta', 11), 'alpha beta…');
});
