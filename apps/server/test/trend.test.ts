import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freshShare, isFresh, mindshare } from '../src/trend/score.ts';

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

test('mindshare puts the busiest coin at 100%', () => assert.deepEqual(mindshare([500, 1000, null]), [0.5, 1, null]));
test('a wallet first seen 3 days ago is fresh', () => assert.equal(isFresh({ firstTs: NOW - 3 * DAY, old: false }, NOW), true));
test('a 30-day-old wallet is not fresh', () => assert.equal(isFresh({ firstTs: NOW - 30 * DAY, old: false }, NOW), false));
test('an unread history never counts as fresh', () => assert.equal(isFresh({ firstTs: null, old: false }, NOW), false));
test('fresh share over a sample', () => assert.equal(freshShare([{ firstTs: NOW - DAY, old: false }, { firstTs: null, old: true }], NOW), 0.5));
