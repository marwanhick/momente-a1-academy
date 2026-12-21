import test from 'node:test';
import assert from 'node:assert/strict';

const entries = new Map();
globalThis.localStorage = {
  getItem(key) {
    return entries.get(key) ?? null;
  },
  setItem(key, value) {
    entries.set(key, String(value));
  },
  removeItem(key) {
    entries.delete(key);
  },
};
globalThis.window = { dispatchEvent() {} };
await import('../assets/js/learning-store.js');

test('learning store tracks attempts, repeated mistakes, review scheduling and notes', () => {
  const store = window.MomenteLearningStore;
  const question = {
    lessonId: 'l01',
    lessonTitle: 'Ich heiße Miriam.',
    question: 'Ich ___ Miriam.',
    response: 'heißt',
    answer: 'heiße',
    explanation: 'مع ich نستخدم heiße.',
    category: 'اختيار',
  };

  assert.equal(store.recordAnswer({ ...question, correct: true }).xpAwarded, 1);
  assert.equal(store.recordAnswer({ ...question, correct: true }).xpAwarded, 0);
  store.recordAnswer({ ...question, correct: false });
  store.recordAnswer({ ...question, correct: false, response: 'kommen' });

  let state = store.getState();
  assert.equal(state.metrics.attempts, 4);
  assert.equal(state.metrics.correct, 2);
  assert.equal(state.xp, 1);
  assert.equal(state.mistakes.length, 1);
  assert.equal(state.mistakes[0].count, 2);
  assert.equal(state.mistakes[0].response, 'kommen');

  store.setNote('l01', 'راجع تصريف heißen');
  store.toggleBookmark('l01');
  const due = store.reviewVocabulary('Guten Tag!', 2);
  state = store.getState();

  assert.equal(state.notes.l01, 'راجع تصريف heißen');
  assert.deepEqual(state.bookmarks, ['l01']);
  assert.equal(due.interval, 1);
  assert.ok(due.due > Date.now());
});

test('daily challenge rewards five unique real practice questions only once', () => {
  localStorage.removeItem('momenteLearningState');
  const store = window.MomenteLearningStore;
  const rewards = Array.from({ length: 5 }, (_, index) => store.recordAnswer({
    lessonId: 'l01',
    lessonTitle: 'Ich heiße Miriam.',
    question: `Frage ${index + 1}`,
    response: 'heiße',
    answer: 'heiße',
    correct: true,
  }));
  const state = store.getState();

  assert.equal(state.metrics.attempts, 5);
  assert.equal(state.xp, 10);
  assert.equal(rewards[4].xpAwarded, 6);
  assert.equal(state.rewardedChallengeDate, new Date().toISOString().slice(0, 10));
});
