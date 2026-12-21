import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = {};
await import('../assets/js/course-data.js');

test('preserves the complete A1.1 lesson and exercise set', () => {
  const { lessons } = window.COURSE;
  assert.equal(lessons.length, 12);
  assert.deepEqual(lessons.map((lesson) => lesson.exercises.length), Array(12).fill(30));
  assert.equal(lessons.reduce((total, lesson) => total + lesson.exercises.length, 0), 360);
  assert.ok(lessons.every((lesson) =>
    lesson.exercises.every((exercise) => exercise.question && exercise.answer !== undefined),
  ));
});
