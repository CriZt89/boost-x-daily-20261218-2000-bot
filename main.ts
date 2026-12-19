// Boost-x entry program for boost-x-daily-20261218-2000.
// Copies POSTS.json from the repository into the output directory,
// validating the list shape on the way. Deterministic, stdlib only.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
let data: { posts?: unknown };
try {
  data = JSON.parse(raw) as { posts?: unknown };
} catch (err) {
  throw new Error(`POSTS.json is not valid JSON: ${(err as Error).message}`);
}

if (typeof data !== "object" || data === null || !Array.isArray(data.posts)) {
  throw new Error("POSTS.json must hold a posts array");
}
if (data.posts.length > 4) {
  throw new Error(`POSTS.json names ${data.posts.length} posts, more than the 4 allowed`);
}

// Capture handle and status id so we can enforce the bounty rule that all
// posts come from one public X account, and dedupe by status id even if the
// same post is listed under both x.com and twitter.com.
const pattern =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/([1-9]\d*)$/;
const seen = new Set<string>();
const posts: string[] = [];
let account: string | null = null;
let duplicates = 0;
for (const [index, item] of data.posts.entries()) {
  const match = typeof item === "string" ? pattern.exec(item) : null;
  if (!match) {
    throw new Error(`posts[${index}] is not an X post address: ${String(item)}`);
  }
  const [, handle, id] = match;
  if (account === null) {
    account = handle.toLowerCase();
  } else if (handle.toLowerCase() !== account) {
    throw new Error(
      `posts[${index}] is from @${handle}, but earlier posts are from @${account}; ` +
        "all posts must come from one account",
    );
  }
  if (seen.has(id)) {
    duplicates += 1;
    continue;
  }
  seen.add(id);
  posts.push(item);
}
if (duplicates > 0) {
  console.log(`skipped ${duplicates} duplicate post(s)`);
}

// Deterministic output: order posts by status id ascending (numeric, via
// BigInt since ids exceed Number.MAX_SAFE_INTEGER), so the written file is
// identical regardless of the order posts were listed in POSTS.json.
const statusId = (url: string): bigint => BigInt(url.split("/status/")[1]);
posts.sort((a, b) => {
  const [x, y] = [statusId(a), statusId(b)];
  return x < y ? -1 : x > y ? 1 : 0;
});

mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "POSTS.json");
const body = JSON.stringify({ posts }, null, 2) + "\n";
writeFileSync(outPath, body);

// Verify what landed on disk matches what we meant to write.
if (readFileSync(outPath, "utf8") !== body) {
  throw new Error(`written ${outPath} does not match the validated posts`);
}

console.log(
  `summary: account=@${account ?? "(none)"} listed=${data.posts.length} ` +
    `unique=${posts.length} duplicates-skipped=${duplicates}`,
);
console.log(`wrote ${posts.length} post(s) to ${outPath}`);
