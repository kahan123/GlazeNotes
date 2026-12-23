import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rank, related, keySentences, plain } from './search.js';
import { answerFrom, replyAbout } from './assistant.js';
import { seed } from './seed.js';

const { notes } = seed();
const top = (q) => rank(q, notes)[0]?.note.title;

test('finds a note by meaning, not just by word', () => {
  assert.equal(top('gym workout'), 'Leg day, week three');
  assert.equal(top('how do I make coffee'), 'Pour-over for two');
  assert.equal(top('holiday'), 'Goa in January');
  assert.equal(top('slow component'), 'Why did it render?');
});
test('forgives a typo', () => { assert.equal(top('dijkstar'), undefined); assert.equal(top('transactons'), 'Transactions on one page'); });
test('finds nothing for nonsense', () => assert.deepEqual(rank('zzqx', notes), []));
test('scores stay between 0 and 1, best first', () => {
  const s = rank('exam revise lock', notes).map((r) => r.score);
  assert.ok(s.every((x) => x > 0 && x <= 1)); assert.deepEqual(s, [...s].sort((a, b) => b - a));
});
test('related notes never include the note itself', () => assert.ok(related(notes[0], notes).every((r) => r.note._id !== notes[0]._id)));
test('answers quote a source', () => {
  const a = answerFrom('what does durability mean?', notes);
  assert.match(a.answer, /crash cannot lose it/); assert.equal(a.sources[0].title, 'Transactions on one page');
});
test('admits when it does not know', () => { assert.equal(answerFrom('zzqx', notes).sources.length, 0); });
test('finds tasks', () => assert.match(replyAbout('what are the tasks?', notes[6]), /Test sign-up/));
test('plain text drops tags and decodes once', () => assert.equal(plain('<p>a &amp;lt; b</p>'), 'a &lt; b'));
test('key sentences keep their order', () => { const t = plain(notes[1].content), k = keySentences(t, 3); assert.deepEqual([...k].sort((a, b) => t.indexOf(a) - t.indexOf(b)), k); });
test('the API uses the same search', () => assert.equal(readFileSync(new URL('./search.js', import.meta.url), 'utf8'), readFileSync(new URL('../../../Backend/lib/local/search.js', import.meta.url), 'utf8')));
