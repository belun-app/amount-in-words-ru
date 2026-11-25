#!/usr/bin/env node
// Build: tsc → dist/ (ES modules and .d.ts). Files that the entry point does not reach are
// removed from dist/, and every relative import of the rest must point at a file that exists.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
rmSync(dist, { recursive: true, force: true });

const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
execFileSync(process.execPath, [tsc, "-p", join(root, "tsconfig.build.json")], {
  stdio: "inherit",
});

const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])(\.{1,2}\/[^"']+?)\1/g;
const problems = [];
const reached = new Set();

function reach(file) {
  if (reached.has(file)) return;
  reached.add(file);
  for (const [, , spec] of readFileSync(file, "utf8").matchAll(SPEC)) {
    const js = join(dirname(file), spec);
    const target = file.endsWith(".d.ts") ? js.replace(/\.js$/, ".d.ts") : js;
    if (!spec.endsWith(".js")) problems.push(`${file}: ${spec} has no .js extension`);
    else if (!existsSync(target)) problems.push(`${file}: ${spec} not found`);
    else reach(target);
  }
}
reach(join(dist, "index.js"));
reach(join(dist, "index.d.ts"));
if (problems.length) {
  for (const p of problems) console.error(`build: ${p}`);
  process.exit(1);
}

(function prune(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) prune(p);
    else if (!reached.has(p)) rmSync(p);
  }
})(dist);
console.log(`build: ${reached.size} files in dist/`);
