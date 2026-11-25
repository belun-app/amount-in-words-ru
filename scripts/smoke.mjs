#!/usr/bin/env node
// Smoke test of the built package in plain Node, through its own exports map: every line of the
// README written as `expression; // "result"` must give that result. Run `npm run build` first.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as api from "amount-in-words-ru";

const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const names = Object.keys(api);
let checked = 0;
for (const [, code] of readme.matchAll(/^```js\n([\s\S]*?)^```/gm)) {
  for (const [, expression, expected] of code.matchAll(/^(\w.*);\n?\s*\/\/ (".*")$/gm)) {
    const value = new Function(...names, `return ${expression};`)(...Object.values(api));
    assert.equal(value, JSON.parse(expected), expression);
    checked++;
  }
}
assert.ok(checked >= 10, `only ${checked} README examples found`);
console.log(`smoke: ${checked} README examples OK (Node ${process.versions.node})`);
