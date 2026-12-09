const assert = require('assert');
const L = require('../public/lib.js');

const rows = L.parseVocab(`Stage 13
puella, puellae f. girl
amicus, amici m. - friend
portō, portāre, portāvī, portātus - carry; bring
rēx\tking\t14
huh`, 1);
assert.deepStrictEqual(rows.map((r) => [r.latin, r.meaning, r.stage]), [
  ['puella, puellae f.', 'girl', 13],
  ['amicus, amici m.', 'friend', 13],
  ['portō, portāre, portāvī, portātus', 'carry; bring', 13],
  ['rēx', 'king', 14],
  ['huh', '', 13],
]);
assert.ok(rows[4].problem);

const csv = L.parseVocab('latin,meaning,stage\n"puella, puellae f.",girl,13\nservus,slave,', 5);
assert.deepStrictEqual(csv.map((r) => [r.latin, r.meaning, r.stage]), [['puella, puellae f.', 'girl', 13], ['servus', 'slave', 5]]);

assert.ok(L.checkMeaning('to carry', 'carry; bring'));
assert.ok(L.checkMeaning('Bring', 'carry; bring'));
assert.ok(L.checkMeaning('girl', 'a girl (young)'));
assert.ok(!L.checkMeaning('boy', 'girl'));
assert.ok(L.checkLatin('puella', 'puella, puellae f.'));
assert.ok(L.checkLatin('amīcus', 'amicus, amici m.'));
assert.ok(!L.checkLatin('x', 'amicus'));
console.log('ok');
