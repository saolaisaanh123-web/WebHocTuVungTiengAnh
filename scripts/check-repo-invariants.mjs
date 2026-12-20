import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const violations = [];

function fail(rule, detail) {
  violations.push(`[${rule}] ${detail}`);
}

function readText(relPath) {
  return readFileSync(path.join(root, relPath), "utf8");
}

function listFiles(dir, predicate) {
  const results = [];
  const full = path.join(root, dir);
  if (!existsSync(full)) return results;
  for (const entry of readdirSync(full, { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(rel, predicate));
    } else if (predicate(rel)) {
      results.push(rel);
    }
  }
  return results.sort();
}

// 1. Domain modules in src/ must stay decoupled from React UI.
const pureDomainModules = [
  "src/american-english.ts",
  "src/american-examples.ts",
  "src/analytics.ts",
  "src/assessment.ts",
  "src/conversations.ts",
  "src/core.ts",
  "src/evidence.ts",
  "src/exposure-events.ts",
  "src/grammar-data.ts",
  "src/grammar-reference.ts",
  "src/learning-preferences.ts",
  "src/learning-view.ts",
  "src/meaning-practice.ts",
  "src/offline.ts",
  "src/part-of-speech.ts",
  "src/practice-data.ts",
  "src/pronunciation.ts",
  "src/recommendations.ts",
  "src/reviewed-spellings.ts",
  "src/schedule-state.ts",
  "src/session-guidance.ts",
  "src/session-planning.ts",
  "src/startup-assets.ts",
  "src/storage.ts",
  "src/sync.ts",
  "src/usage-context-guide.ts",
  "src/usage.ts",
  "src/verified-pronunciation.ts",
  "src/vocabulary-search.ts",
  "src/writing-drafts.ts",
  "src/writing-word-picker.ts",
  "src/writing.ts",
];
for (const file of pureDomainModules) {
  const src = readText(file);
  if (/\bfrom\s+["']react(?:-dom)?["']/.test(src)) {
    fail("domain-boundary", `${file} must not import react or react-dom`);
  }
}

// 2. Grammar reference must stay read-only, offline, and isolated from IndexedDB/storage/network.
for (const file of [
  "src/grammar-data.ts",
  "src/grammar-reference.ts",
  "src/GrammarReference.tsx",
]) {
  const src = readText(file);
  if (/\bfrom\s+["']\.\/storage(?:\.ts)?["']/.test(src)) {
    fail("grammar-isolation", `${file} must not import ./storage`);
  }
  if (/\bindexedDB\b/.test(src)) {
    fail("grammar-isolation", `${file} must not access indexedDB`);
  }
  if (/\bfetch\s*\(/.test(src)) {
    fail("grammar-isolation", `${file} must not call fetch()`);
  }
}

// 3. Selection, scheduling, and search engines must remain deterministic (no Math.random()).
for (const file of [
  "src/recommendations.ts",
  "src/conversations.ts",
  "src/grammar-reference.ts",
  "src/meaning-practice.ts",
  "src/session-planning.ts",
  "src/vocabulary-search.ts",
]) {
  const src = readText(file);
  if (/\bMath\.random\s*\(/.test(src)) {
    fail("determinism", `${file} must not use Math.random()`);
  }
}

// 4. Security & zero-cost invariants across frontend runtime assets.
const runtimeFiles = [
  ...listFiles(
    "src",
    (f) => /\.(ts|tsx|css)$/.test(f) && !f.endsWith(".test.ts"),
  ),
  "index.html",
  "public/sw.js",
];
const forbiddenPatterns = [
  {
    name: "no-google-fonts",
    regex: /fonts\.googleapis\.com|fonts\.gstatic\.com/i,
    msg: "must not load Google Fonts remotely (fonts are bundled locally)",
  },
  {
    name: "no-paid-ai-api",
    regex:
      /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com/i,
    msg: "must not call external paid/AI endpoints",
  },
  {
    name: "no-secret-keys",
    regex:
      /sb_secret_[A-Za-z0-9_-]{8,}|eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/,
    msg: "must not embed secret keys or JWT tokens in runtime code",
  },
];
for (const file of runtimeFiles) {
  const src = readText(file);
  for (const pat of forbiddenPatterns) {
    if (pat.regex.test(src)) {
      fail(pat.name, `${file} ${pat.msg}`);
    }
  }
}
const envExample = readText(".env.example");
if (
  !/^VITE_SUPABASE_URL=$/m.test(envExample) ||
  !/^VITE_SUPABASE_ANON_KEY=$/m.test(envExample)
) {
  fail(
    "env-example",
    ".env.example must keep VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY empty",
  );
}

// 5. Automated tests must never contain real personal email addresses.
const testFiles = [
  ...listFiles("src", (f) => f.endsWith(".test.ts")),
  ...listFiles("e2e", (f) => f.endsWith(".spec.ts")),
];
const isAllowedEmailDomain = (domain) =>
  /^(?:.+\.)?(?:example\.(?:com|org|net|test)|invalid|localhost)$/.test(domain);
const emailRegex = /\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g;
for (const file of testFiles) {
  const src = readText(file);
  for (const match of src.matchAll(emailRegex)) {
    const domain = match[1].toLowerCase();
    if (!isAllowedEmailDomain(domain)) {
      fail(
        "no-real-test-email",
        `${file} uses non-example email domain "${match[0]}"`,
      );
    }
  }
}

// 6. Supabase SQL must enforce RLS and revoke direct table writes.
const schemaSql = readText("supabase/schema.sql");
if (!/enable row level security/i.test(schemaSql)) {
  fail("supabase-rls", "supabase/schema.sql must enable row level security");
}
if (
  !/revoke all on public\.learning_snapshots from anon, authenticated/i.test(
    schemaSql,
  )
) {
  fail(
    "supabase-rls",
    "supabase/schema.sql must revoke direct table privileges",
  );
}
if (
  !/create or replace function public\.cas_learning_snapshot/i.test(schemaSql)
) {
  fail(
    "supabase-rls",
    "supabase/schema.sql must define cas_learning_snapshot RPC",
  );
}

// 7. GitHub Pages subpath safety & gitignore hygiene.
const viteConfig = readText("vite.config.ts");
if (!/base:\s*["']\.\/["']/.test(viteConfig)) {
  fail(
    "pages-base",
    'vite.config.ts must keep base: "./" for GitHub Pages subpath',
  );
}
const gitignore = readText(".gitignore");
for (const required of ["node_modules/", "dist/"]) {
  if (!gitignore.split(/\r?\n/).includes(required)) {
    fail("gitignore", `.gitignore must exclude ${required}`);
  }
}

// 8. Runtime npm dependencies allowlist (prevent unapproved dependency bloat).
const pkg = JSON.parse(readText("package.json"));
const allowedRuntimeDeps = new Set([
  "@fontsource/be-vietnam-pro",
  "lucide-react",
  "react",
  "react-dom",
]);
for (const dep of Object.keys(pkg.dependencies || {})) {
  if (!allowedRuntimeDeps.has(dep)) {
    fail(
      "dependency-budget",
      `Unapproved runtime dependency "${dep}" in package.json`,
    );
  }
}

// 9. Required open-data license files must exist and be non-empty.
const requiredLicenses = [
  "public/data/licenses/CC-BY-SA-4.0.txt",
  "public/data/licenses/GPL-2.0.txt",
  "public/data/licenses/OEWN-CC-BY-4.0.txt",
  "public/data/licenses/OEWN-NOTICE.txt",
  "public/data/licenses/Princeton-WordNet.txt",
  "public/data/licenses/wordfreq-NOTICE.txt",
  "public/data/licenses/wordfreq-upstream-attribution.txt",
];
for (const lic of requiredLicenses) {
  const full = path.join(root, lic);
  if (!existsSync(full) || statSync(full).size === 0) {
    fail("license-files", `Missing or empty required license file: ${lic}`);
  }
}

// 10. Grammar research files must store metadata only (no full HTML dumps, no blocked Cambridge claims).
for (const file of listFiles("data/grammar/research", (f) =>
  f.endsWith(".json"),
)) {
  const raw = readText(file);
  if (/<html\b|<body\b/i.test(raw)) {
    fail("grammar-metadata-only", `${file} must not store raw HTML body`);
  }
  if (/dictionary\.cambridge\.org\/(?:us\/)?grammar/i.test(raw)) {
    fail(
      "no-blocked-cambridge",
      `${file} must not claim blocked Cambridge Grammar URLs as verified sources`,
    );
  }
}

// 11. Default dev/preview scripts must stay bound to loopback, never 0.0.0.0.
for (const scriptName of ["dev", "preview"]) {
  const cmd = pkg.scripts?.[scriptName] || "";
  if (/--host(?:\s+0\.0\.0\.0|\s*$|\s+--)/i.test(cmd)) {
    fail(
      "dev-loopback-only",
      `package.json scripts.${scriptName} must bind loopback (127.0.0.1), not 0.0.0.0`,
    );
  }
}

// 12. index.html must declare a Content-Security-Policy without unsafe-inline/unsafe-eval in script-src.
const indexHtml = readText("index.html");
const cspMatch = indexHtml.match(
  /<meta\s+http-equiv=["']Content-Security-Policy["']\s+content="([^"]+)"/i,
);
if (!cspMatch) {
  fail(
    "strict-csp",
    "index.html must include a Content-Security-Policy meta tag",
  );
} else {
  const csp = cspMatch[1];
  const scriptSrc = csp.match(/script-src\s+([^;]+)/i)?.[1] || "";
  if (!scriptSrc || /unsafe-inline|unsafe-eval/i.test(scriptSrc)) {
    fail(
      "strict-csp",
      "index.html CSP script-src must be explicit and forbid unsafe-inline/unsafe-eval",
    );
  }
  if (!/object-src\s+'none'/i.test(csp)) {
    fail("strict-csp", "index.html CSP must set object-src 'none'");
  }
}
if (/\bonclick=/i.test(indexHtml)) {
  fail(
    "strict-csp",
    "index.html must not use inline onclick handlers (incompatible with strict CSP)",
  );
}

if (violations.length) {
  console.error(`FAIL: ${violations.length} repo invariant violation(s):`);
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}
console.log("PASS: all repo invariants verified (12 rule groups).");
