import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { load } from './load.mjs';

const { qr } = await load('../src/ui/qr.ts');
const { rupees, paiseOf } = await load('../src/ui/money.ts');

test('QR codes stay as they were when a real reader read them back', () => {
  const link = 'upi://pay?pa=oak.school@okbank&pn=Oak%20School&am=5000.50&cu=INR&tn=';
  const all = Array.from({ length: 213 }, (_, i) =>
    qr((link + 'Fees 2026 Class 10 A Asha '.repeat(9)).slice(0, i + 1))
      .map((row) => row.map((x) => (x ? 1 : 0)).join(''))
      .join('\n'),
  );
  assert.equal(createHash('sha256').update(all.join('\n\n')).digest('hex'), '5e6592094b2109d39d599e9a04a527c87931025a05b71eba466f171ab59bfccc');
  assert.throws(() => qr('x'.repeat(214)));
});

test('amounts are whole paise, read as people write them', () => {
  assert.deepEqual(['5000', '5,000.50', '₹ 1,00,000', '0.1', '19.99'].map(paiseOf), [500000, 500050, 10000000, 10, 1999]);
  assert.deepEqual(['', '0', '1.234', '-5', 'abc', '1.2.3'].map(paiseOf), [null, null, null, null, null, null]);
  assert.deepEqual([500000, 500050, 12345678].map(rupees), ['₹5,000', '₹5,000.50', '₹1,23,456.78']);
});
