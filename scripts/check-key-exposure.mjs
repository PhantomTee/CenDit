// Verifies the Centaur API key cannot reach the browser.
// Usage: npm run build && npm run check:key
// Reads CENTAUR_API_KEY from the environment or .env.local. Prints only file paths, never the key.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const root = process.cwd();
let key = process.env.CENTAUR_API_KEY?.trim() ?? "";
if (!key && existsSync(join(root, ".env.local"))) {
  const m = readFileSync(join(root, ".env.local"), "utf8").match(/^CENTAUR_API_KEY=(.*)$/m);
  key = (m?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git" || name === "cache") continue;
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else if ([".js", ".mjs", ".css", ".html", ".json", ".map", ".txt", ".ts", ".tsx", ".md"].includes(extname(p))) out.push(p);
  }
  return out;
}

const problems = [];
const clientDir = join(root, ".next", "static");
if (!existsSync(clientDir)) {
  console.error("No .next/static folder. Run `npm run build` first.");
  process.exit(2);
}

// 1. Client bundles must not contain the key, the variable name, or the auth header.
for (const f of walk(clientDir)) {
  const c = readFileSync(f, "utf8");
  if (key && c.includes(key)) problems.push(`key value found in client bundle: ${f}`);
  if (c.includes("CENTAUR_API_KEY")) problems.push(`CENTAUR_API_KEY referenced in client bundle: ${f}`);
  if (c.includes("x-api-key")) problems.push(`x-api-key header in client bundle: ${f}`);
  if (c.includes("api.centaur.io")) problems.push(`direct Centaur API host in client bundle: ${f}`);
}

// 2. Source and docs must not contain the key value or a NEXT_PUBLIC_ key variable.
for (const f of walk(root).filter((p) => !p.includes(`${join(root, ".next")}`))) {
  if (f.endsWith(".env.local")) continue;
  const c = readFileSync(f, "utf8");
  if (key && c.includes(key)) problems.push(`key value found in repository file: ${f}`);
  if (/NEXT_PUBLIC_CENTAUR/.test(c) && !f.endsWith("check-key-exposure.mjs")) problems.push(`NEXT_PUBLIC_CENTAUR variable in: ${f}`);
}

if (problems.length) {
  console.error("FAIL\n" + problems.join("\n"));
  process.exit(1);
}
console.log(
  `PASS: checked ${walk(clientDir).length} client bundle files and the repository. ${key ? "The configured key value" : "No key configured, so only names and hosts were"} checked and nothing was found.`,
);
