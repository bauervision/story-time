// Syntax-check the inline JavaScript in every v2.html under apps/story-time.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join as j } from "node:path";

function findHtml(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) findHtml(p, acc);
    else if (name.endsWith(".html")) acc.push(p);
  }
  return acc;
}

let failed = 0;
for (const file of findHtml("apps")) {
  const html = readFileSync(file, "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  if (!scripts.length) { console.log(`SKIP ${file} (no inline script)`); continue; }
  try {
    execFileSync(process.execPath, ["--check", "-"], { input: scripts.join("\n;\n"), stdio: ["pipe", "inherit", "inherit"] });
    console.log(`OK   ${file}`);
  } catch (e) {
    failed++;
    console.error(`FAIL ${file}`);
  }
}
if (failed) { console.error(`${failed} file(s) failed`); process.exit(1); }
// syntax-check standalone scripts too
for (const js of ["apps/story-time/data.js"]) {
  try {
    execFileSync(process.execPath, ["--check", js], { stdio: "inherit" });
    console.log(`OK   ${js}`);
  } catch (e) { failed++; console.error(`FAIL ${js}`); }
}
if (failed) process.exit(1);
console.log("all inline scripts parse");
