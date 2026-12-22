import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import ts from 'typescript';

// layout.ts uses KaTeX, so it is loaded as a module that may ask for others.
const source = readFileSync(new URL('../src/ui/maths/layout.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
const module = { exports: {} };
new Function('require', 'module', 'exports', js)(createRequire(import.meta.url), module, module.exports);
const { layout, piecesOf } = module.exports;

test('a long formula is cut only where a line may end', () => {
  assert.deepEqual(piecesOf('a+b=c'), ['a+{}', 'b={}', 'c']);
  assert.deepEqual(piecesOf('x=-1'), ['x={}', '-1'], 'the minus belongs to the number');
  assert.deepEqual(piecesOf('x^+y'), ['x^+y']);
  assert.deepEqual(piecesOf('1,000'), ['1,000']);
  assert.deepEqual(piecesOf('\\frac{a+b}{c+d}'), ['\\frac{a+b}{c+d}']);
  assert.deepEqual(piecesOf('\\left(a+b\\right)'), ['\\left(a+b\\right)']);
  assert.deepEqual(piecesOf('\\begin{array}{cc}a=1 & b\\end{array}'), ['\\begin{array}{cc}a=1 & b\\end{array}']);
  assert.deepEqual(piecesOf('\\text{if it is}'), ['\\text{if }', '\\text{it }', '\\text{is}']);
  assert.deepEqual(piecesOf('(u,v)=w', 0), ['(u,v)={}', 'w'], 'brackets stay together where they can');
  assert.deepEqual(piecesOf('(u,v)=w', 1), ['(u,{}', 'v)={}', 'w']);
});

test('the pieces together are as wide as the whole formula', () => {
  for (const tex of ['a+b=c-d', '\\forall x \\exists y (P(x) \\to Q(y))', 'L = \\{a^n b^n \\mid n \\ge 0\\}', '\\displaystyle \\sum_{i=1}^n i = \\frac{n(n+1)}{2}']) {
    const sum = piecesOf(tex).reduce((n, p) => n + layout(p, false).w, 0);
    assert.ok(Math.abs(sum - layout(tex, false).w) < 0.05, tex);
  }
});
