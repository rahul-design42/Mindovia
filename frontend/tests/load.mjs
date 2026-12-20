import { readFileSync } from 'node:fs';
import ts from 'typescript';

/** Imports one of the app's plain TypeScript files (no React, no phone) into a test. */
export const load = (path) => {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
};
