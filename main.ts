// Boost-x entry program for boost-x-daily-20261218-2000.
// Copies POSTS.json from the repository into the output directory,
// validating the list shape on the way. Deterministic, stdlib only.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
const data = JSON.parse(raw) as { posts?: unknown };

if (!Array.isArray(data.posts)) {
  throw new Error("POSTS.json must hold a posts array");
}
if (data.posts.length > 4) {
  throw new Error("POSTS.json names more than 4 posts");
}

const pattern = /^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/[^/]+\/status\/\d+$/;
const seen = new Set<string>();
const posts: string[] = [];
for (const item of data.posts) {
  if (typeof item !== "string" || !pattern.test(item)) {
    throw new Error(`not an X post address: ${String(item)}`);
  }
  const id = item.split("/status/")[1];
  if (seen.has(id)) continue;
  seen.add(id);
  posts.push(item);
}

mkdirSync(outDir, { recursive: true });
const body = JSON.stringify({ posts }, null, 2) + "\n";
writeFileSync(join(outDir, "POSTS.json"), body);
console.log(`wrote ${posts.length} post(s) to ${join(outDir, "POSTS.json")}`);
