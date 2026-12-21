/**
 * Builds data/review-pending/top500-coverage.json for VIỆC 3.
 *
 * Sources:
 *   1. Frequency ranking: public/data/vocabulary.txt `frequency_zipf`
 *      (wordfreq-3.1.1-en-large, see public/data/frequency-provenance.json).
 *   2. US IPA:
 *      - Primary: CMU Pronouncing Dictionary (cmusphinx/cmudict master,
 *        ARPAbet -> standardized General American IPA matching formatDisplayIpa()).
 *      - Secondary (independent): data/pronunciation/verified-us.json
 *        (Oxford Advanced American Dictionary).
 *   3. Collocations (3-5 phrases per entry):
 *      - Google Web 1T 2-gram co-occurrence table (norvig.com/ngrams/count_2w.txt,
 *        286,358 English bigrams with real corpus counts).
 *      - Cross-checked with reviewed usage patterns in data/usage/group-*.json.
 *
 * Usage:
 *   node scripts/build-top500-coverage.mjs \
 *     --cmudict /tmp/cmudict.dict \
 *     --bigrams /tmp/count_2w.txt \
 *     --out data/review-pending/top500-coverage.json
 *
 * NOTE: Outputs ONLY to data/review-pending/top500-coverage.json.
 * NEVER modifies public/data/vocabulary.txt.
 */

import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// --- 1. ARPAbet -> Standardized General American IPA ---
// Consistent with formatDisplayIpa() in src/core.ts (uses /.../, ˈ ˌ, ɚ ɝ, ɡ, tʃ, dʒ, j, r)
const CONSONANTS = {
  B: "b",
  CH: "tʃ",
  D: "d",
  DH: "ð",
  F: "f",
  G: "ɡ",
  HH: "h",
  JH: "dʒ",
  K: "k",
  L: "l",
  M: "m",
  N: "n",
  NG: "ŋ",
  P: "p",
  R: "r",
  S: "s",
  SH: "ʃ",
  T: "t",
  TH: "θ",
  V: "v",
  W: "w",
  Y: "j",
  Z: "z",
  ZH: "ʒ",
};

const VOWELS = {
  AA: { 0: "ɑ", 1: "ɑ", 2: "ɑ" },
  AE: { 0: "æ", 1: "æ", 2: "æ" },
  AH: { 0: "ə", 1: "ʌ", 2: "ʌ" },
  AO: { 0: "ɔ", 1: "ɔ", 2: "ɔ" },
  AW: { 0: "aʊ", 1: "aʊ", 2: "aʊ" },
  AY: { 0: "aɪ", 1: "aɪ", 2: "aɪ" },
  EH: { 0: "ɛ", 1: "ɛ", 2: "ɛ" },
  ER: { 0: "ɚ", 1: "ɝ", 2: "ɝ" },
  EY: { 0: "eɪ", 1: "eɪ", 2: "eɪ" },
  IH: { 0: "ɪ", 1: "ɪ", 2: "ɪ" },
  IY: { 0: "i", 1: "i", 2: "i" },
  OW: { 0: "oʊ", 1: "oʊ", 2: "oʊ" },
  OY: { 0: "ɔɪ", 1: "ɔɪ", 2: "ɔɪ" },
  UH: { 0: "ʊ", 1: "ʊ", 2: "ʊ" },
  UW: { 0: "u", 1: "u", 2: "u" },
};

// Legal English 2-consonant syllable onsets for stress placement
const VALID_ONSETS_2 = new Set([
  "bl",
  "br",
  "dr",
  "dw",
  "fl",
  "fr",
  "ɡl",
  "ɡr",
  "kl",
  "kr",
  "kw",
  "pl",
  "pr",
  "sf",
  "sk",
  "sl",
  "sm",
  "sn",
  "sp",
  "st",
  "sw",
  "tr",
  "tw",
  "θr",
  "θw",
  "ʃr",
  "bj",
  "fj",
  "hj",
  "kj",
  "mj",
  "nj",
  "pj",
  "vj",
]);

function arpabetToIpa(phoneStr) {
  const tokens = phoneStr.trim().split(/\s+/).filter(Boolean);
  // Build phoneme items with vowel/stress tags
  const items = tokens.map((tok) => {
    const m = tok.match(/^([A-Z]+)([012])$/);
    if (m && VOWELS[m[1]]) {
      return {
        isVowel: true,
        stress: Number(m[2]),
        ipa: VOWELS[m[1]][Number(m[2])],
      };
    }
    return {
      isVowel: false,
      stress: -1,
      ipa: CONSONANTS[tok] || tok.toLowerCase(),
    };
  });

  const vowelIndices = [];
  items.forEach((it, idx) => {
    if (it.isVowel) vowelIndices.push(idx);
  });

  if (vowelIndices.length === 0) {
    return `/${items.map((i) => i.ipa).join("")}/`;
  }

  // Group into syllables using Maximal Onset Principle
  const syllables = [];
  let start = 0;
  for (let v = 0; v < vowelIndices.length; v++) {
    const vIdx = vowelIndices[v];
    const nextVIdx =
      v + 1 < vowelIndices.length ? vowelIndices[v + 1] : items.length;
    let end = nextVIdx;
    if (v + 1 < vowelIndices.length) {
      const cluster = items.slice(vIdx + 1, nextVIdx);
      if (cluster.length === 0) {
        end = vIdx + 1;
      } else if (cluster.length === 1) {
        end = vIdx + 1; // single consonant goes to next syllable onset
      } else if (
        cluster.length >= 2 &&
        VALID_ONSETS_2.has(
          cluster[cluster.length - 2].ipa + cluster[cluster.length - 1].ipa,
        )
      ) {
        end = nextVIdx - 2;
      } else {
        end = nextVIdx - 1;
      }
    }
    syllables.push({
      stress: items[vIdx].stress,
      text: items
        .slice(start, end)
        .map((i) => i.ipa)
        .join(""),
    });
    start = end;
  }

  const multiSyllable = syllables.length > 1;
  const body = syllables
    .map((s) => {
      if (!multiSyllable) return s.text;
      if (s.stress === 1) return `ˈ${s.text}`;
      if (s.stress === 2) return `ˌ${s.text}`;
      return s.text;
    })
    .join("");

  return `/${body}/`;
}

// Normalize IPA for cross-source equivalence check (Oxford vs CMUdict)
function normIpaForCompare(ipa) {
  return (ipa || "")
    .replace(/^\/+|\/+$/g, "")
    .replace(/ː/g, "")
    .replace(/t̮/g, "t")
    .replace(/t͡ʃ/g, "tʃ")
    .replace(/d͡ʒ/g, "dʒ")
    .replace(/ɹ/g, "r")
    .replace(/ɚ/g, "ər")
    .replace(/ɝ/g, "ɜr")
    .replace(/ər/g, "ər")
    .replace(/g/g, "ɡ")
    .replace(/y/g, "j")
    .replace(/['ˈˌ. ]/g, "")
    .toLowerCase();
}

// Known English heteronyms / POS-dependent or strong/weak multi-pronunciation words
const HETERONYMS = new Map([
  [
    "read",
    { note: "verb present /rid/ vs past /rɛd/", byPos: { verb: "/rid/" } },
  ],
  [
    "live",
    {
      note: "verb /lɪv/ vs adjective /laɪv/",
      byPos: { verb: "/lɪv/", adjective: "/laɪv/" },
    },
  ],
  [
    "use",
    {
      note: "verb /juz/ vs noun /jus/",
      byPos: { verb: "/juz/", noun: "/jus/" },
    },
  ],
  [
    "close",
    {
      note: "verb /kloʊz/ vs adjective/adverb /kloʊs/",
      byPos: { verb: "/kloʊz/", adjective: "/kloʊs/", adverb: "/kloʊs/" },
    },
  ],
  [
    "present",
    {
      note: "noun/adj /ˈprɛzənt/ vs verb /prɪˈzɛnt/",
      byPos: {
        noun: "/ˈprɛzənt/",
        adjective: "/ˈprɛzənt/",
        verb: "/prɪˈzɛnt/",
      },
    },
  ],
  [
    "lead",
    {
      note: "verb /lid/ vs noun (metal) /lɛd/",
      byPos: { verb: "/lid/", noun: "/lid/" },
    },
  ],
  [
    "record",
    {
      note: "noun /ˈrɛkɚd/ vs verb /rɪˈkɔrd/",
      byPos: { noun: "/ˈrɛkɚd/", verb: "/rɪˈkɔrd/" },
    },
  ],
  [
    "minute",
    {
      note: "noun (time) /ˈmɪnət/ vs adj (tiny) /maɪˈnut/",
      byPos: { noun: "/ˈmɪnət/", adjective: "/maɪˈnut/" },
    },
  ],
  [
    "wind",
    {
      note: "noun (air) /wɪnd/ vs verb (turn) /waɪnd/",
      byPos: { noun: "/wɪnd/", verb: "/waɪnd/" },
    },
  ],
  [
    "tear",
    {
      note: "noun (eye) /tɪr/ vs verb (rip) /tɛr/",
      byPos: { noun: "/tɪr/", verb: "/tɛr/" },
    },
  ],
  [
    "house",
    {
      note: "noun /haʊs/ vs verb /haʊz/",
      byPos: { noun: "/haʊs/", verb: "/haʊz/" },
    },
  ],
  [
    "second",
    {
      note: "number/noun /ˈsɛkənd/ vs verb /sɪˈkɑnd/",
      byPos: { number: "/ˈsɛkənd/", noun: "/ˈsɛkənd/", verb: "/sɪˈkɑnd/" },
    },
  ],
  [
    "project",
    {
      note: "noun /ˈprɑdʒɛkt/ vs verb /prəˈdʒɛkt/",
      byPos: { noun: "/ˈprɑdʒɛkt/", verb: "/prəˈdʒɛkt/" },
    },
  ],
  [
    "object",
    {
      note: "noun /ˈɑbdʒɛkt/ vs verb /əbˈdʒɛkt/",
      byPos: { noun: "/ˈɑbdʒɛkt/", verb: "/əbˈdʒɛkt/" },
    },
  ],
  [
    "produce",
    {
      note: "verb /prəˈdus/ vs noun /ˈproʊdus/",
      byPos: { verb: "/prəˈdus/", noun: "/ˈproʊdus/" },
    },
  ],
  [
    "subject",
    {
      note: "noun /ˈsʌbdʒɛkt/ vs verb /səbˈdʒɛkt/",
      byPos: { noun: "/ˈsʌbdʒɛkt/", verb: "/səbˈdʒɛkt/" },
    },
  ],
  [
    "address",
    {
      note: "noun/verb /ˈædrɛs/ vs /əˈdrɛs/",
      byPos: { noun: "/ˈædrɛs/", verb: "/əˈdrɛs/" },
    },
  ],
  [
    "increase",
    {
      note: "verb /ɪnˈkris/ vs noun /ˈɪnkris/",
      byPos: { verb: "/ɪnˈkris/", noun: "/ˈɪnkris/" },
    },
  ],
  [
    "separate",
    {
      note: "adj /ˈsɛprət/ vs verb /ˈsɛpəˌreɪt/",
      byPos: { adjective: "/ˈsɛprət/", verb: "/ˈsɛpəˌreɪt/" },
    },
  ],
  [
    "perfect",
    {
      note: "adj /ˈpɝfɪkt/ vs verb /pɚˈfɛkt/",
      byPos: { adjective: "/ˈpɝfɪkt/", verb: "/pɚˈfɛkt/" },
    },
  ],
  [
    "the",
    {
      note: "before consonant /ðə/ vs before vowel /ði/",
      byPos: { article: "/ðə/" },
    },
  ],
  ["a", { note: "weak /ə/ vs strong /eɪ/", byPos: { article: "/ə/" } }],
  ["to", { note: "weak /tə/ vs strong /tu/", byPos: { preposition: "/tu/" } }],
]);

// --- 2. Load Vocabulary ---
function parseVocabulary(path) {
  const txt = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
  return txt
    .split(/\n---\n/)
    .map((block) => {
      const obj = {};
      for (const line of block.split(/\r?\n/)) {
        const m = line.match(/^([a-z_]+):[ \t]*(.*)$/);
        if (m) obj[m[1]] = m[2];
      }
      return obj;
    })
    .filter((o) => o.id);
}

// --- 3. Load CMUdict ---
function loadCmudict(path) {
  const map = new Map();
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith(";;;")) continue;
    const clean = line.replace(/\s+#.*$/, "");
    const sp = clean.indexOf(" ");
    if (sp < 0) continue;
    const key = clean
      .slice(0, sp)
      .replace(/\(\d+\)$/, "")
      .toLowerCase();
    const ipa = arpabetToIpa(clean.slice(sp + 1));
    if (!map.has(key)) map.set(key, []);
    const list = map.get(key);
    if (!list.includes(ipa)) list.push(ipa);
  }
  return map;
}

// --- 4. Load Google Web 1T 2-gram table ---
const STOP_NOISE = new Set([
  "http",
  "https",
  "www",
  "com",
  "org",
  "net",
  "html",
  "htm",
  "php",
  "pdf",
  "jpg",
  "gif",
  "png",
  "xml",
  "css",
  "url",
  "amp",
  "nbsp",
  "quot",
  "etc",
  "inc",
  "ltd",
  "corp",
  "llc",
  "isbn",
  "issn",
  "faq",
  "login",
  "logout",
  "signup",
  "click",
  "copyright",
  "reserved",
  "privacy",
  "sitemap",
  "rss",
  "blog",
  "forum",
  "forums",
  "wiki",
  "google",
  "yahoo",
  "ebay",
  "amazon",
  "microsoft",
  "windows",
  "linux",
  "apple",
  "york",
  "los",
  "angeles",
  "san",
  "francisco",
  "uk",
  "usa",
  "jan",
  "feb",
  "mar",
  "apr",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
  "pm",
  "am",
  "est",
  "pst",
  "gmt",
  "utc",
  "vs",
  "al",
  "de",
  "la",
  "el",
  "en",
  "et",
  "le",
  "les",
  "des",
  // NSFW / adult / spam web-corpus terms
  "sex",
  "sexcam",
  "porn",
  "porno",
  "xxx",
  "nude",
  "naked",
  "erotic",
  "fetish",
  "webcam",
  "cams",
  "cam",
  "escort",
  "escorts",
  "dating",
  "casino",
  "poker",
  "gambling",
  "viagra",
  "cialis",
  "pills",
  "teen",
  "teens",
  "lesbian",
  "gay",
  "boobs",
  "pussy",
  "dick",
  "cock",
  "fuck",
  "fucking",
  "shit",
  "bitch",
  "ass",
  "hentai",
  "milf",
  "anal",
  "oral",
  "bdsm",
  "adult",
  "sexually",
  // Web-UI boilerplate noise
  "download",
  "downloads",
  "free",
  "online",
  "website",
  "webpage",
  "email",
  "password",
  "username",
  "bookmark",
  "unsubscribe",
  "newsletter",
  "rss",
  "mp3",
  "dvd",
  "cd",
  "pics",
  "pic",
  "thumbnail",
  "thumbnails",
  "gallery",
  "hotels",
  "cheap",
  "discount",
  "coupon",
  "coupons",
  "shipping",
  "cart",
  "checkout",
  "ebay",
  "craigslist",
  "myspace",
  "youtube",
  "facebook",
  "permalink",
  "posted",
  "replied",
  "thread",
  "threads",
  "moderator",
]);

const PURE_FUNCTION = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "if",
  "of",
  "to",
  "in",
  "on",
  "at",
  "for",
  "by",
  "with",
  "from",
  "as",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "it",
  "its",
  "this",
  "that",
  "these",
  "those",
  "he",
  "she",
  "they",
  "we",
  "you",
  "i",
  "me",
  "him",
  "her",
  "us",
  "them",
  "my",
  "your",
  "his",
  "their",
  "our",
  "not",
  "no",
  "so",
  "than",
  "then",
  "also",
  "just",
  "only",
  "very",
  "too",
  "here",
  "there",
  "which",
  "who",
  "what",
  "when",
  "where",
  "how",
  "why",
  "all",
  "any",
  "some",
  "each",
  "every",
  "both",
  "few",
  "more",
  "most",
  "other",
  "such",
  "into",
  "onto",
  "upon",
  "over",
  "under",
  "about",
  "after",
  "before",
  "between",
  "through",
  "during",
  "without",
  "within",
  "can",
  "could",
  "will",
  "would",
  "shall",
  "should",
  "may",
  "might",
  "must",
  "do",
  "does",
  "did",
  "have",
  "has",
  "had",
  "up",
  "out",
  "off",
  "down",
]);

const CONTENT_POS = new Set(["noun", "verb", "adjective", "adverb"]);

function loadBigrams(path, targetWords) {
  const byWord = new Map();
  for (const w of targetWords) byWord.set(w, []);

  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (!line) continue;
    const tab = line.indexOf("\t");
    if (tab < 0) continue;
    const phrase = line.slice(0, tab);
    const count = Number(line.slice(tab + 1));
    if (!Number.isFinite(count) || count < 50000) continue;

    // Require clean lowercase ASCII letters only (filters proper nouns & junk; allow 'i'/'a')
    if (!/^[a-z]{1,18} [a-z]{1,18}$/.test(phrase)) continue;
    const [w1, w2] = phrase.split(" ");
    if (
      (w1.length === 1 && w1 !== "i" && w1 !== "a") ||
      (w2.length === 1 && w2 !== "i" && w2 !== "a")
    ) {
      continue;
    }
    if (w1 === w2) continue;
    if (STOP_NOISE.has(w1) || STOP_NOISE.has(w2)) continue;

    if (byWord.has(w1)) {
      byWord.get(w1).push({ phrase, other: w2, pos: "left", count });
    }
    if (byWord.has(w2)) {
      byWord.get(w2).push({ phrase, other: w1, pos: "right", count });
    }
  }
  return byWord;
}

function selectCollocations(word, partOfSpeech, bigramList, usageEntry) {
  const w = word.toLowerCase();
  const isContent = CONTENT_POS.has((partOfSpeech || "").toLowerCase());
  const selected = [];
  const seen = new Set();

  // 1. Prefer corpus bigrams where the partner is a meaningful content word
  // (for content words) or a natural grammatical partner (for function words)
  const ranked = [...(bigramList || [])].sort((a, b) => b.count - a.count);

  const tryAdd = (cand, requireContentPartner) => {
    if (selected.length >= 4) return;
    if (seen.has(cand.phrase)) return;
    if (requireContentPartner && PURE_FUNCTION.has(cand.other)) return;
    // Avoid trivial "word and" / "and word" / "the word" / "a word"
    if (
      [
        "and",
        "or",
        "but",
        "the",
        "a",
        "an",
        "that",
        "this",
        "is",
        "was",
        "are",
        "were",
        "be",
      ].includes(cand.other) &&
      isContent
    ) {
      return;
    }
    // Avoid near-duplicate plural/inflected partner already picked
    const stem = cand.other.replace(/(s|es|ed|ing)$/, "");
    if (stem.length >= 4 && selected.some((s) => s.other.startsWith(stem)))
      return;

    seen.add(cand.phrase);
    selected.push({
      phrase: cand.phrase,
      other: cand.other,
      count: cand.count,
      source: "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)",
    });
  };

  // Pass 1: content-word partners (verb+noun, adj+noun, adv+adj/verb)
  for (const c of ranked) tryAdd(c, true);

  // Pass 2: for verbs/adjectives/function words, allow prepositional/grammatical partners
  if (selected.length < 3) {
    const goodPreps = new Set([
      "to",
      "for",
      "with",
      "about",
      "into",
      "from",
      "on",
      "in",
      "at",
      "by",
      "of",
      "out",
      "up",
      "down",
      "off",
      "over",
      "through",
      "between",
      "against",
    ]);
    for (const c of ranked) {
      if (selected.length >= 4) break;
      if (seen.has(c.phrase)) continue;
      if (isContent && !goodPreps.has(c.other)) continue;
      if (
        !isContent &&
        ["and", "or", "the", "a", "an"].includes(c.other) &&
        ["conjunction", "article", "determiner"].includes(partOfSpeech)
      ) {
        // still allow natural phrases if needed in pass 3
        continue;
      }
      seen.add(c.phrase);
      selected.push({
        phrase: c.phrase,
        other: c.other,
        count: c.count,
        source: "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)",
      });
    }
  }

  // Pass 3: fallback for ultra-short function words / pronouns / conjunctions
  if (selected.length < 3) {
    for (const c of ranked) {
      if (selected.length >= 3) break;
      if (seen.has(c.phrase)) continue;
      seen.add(c.phrase);
      selected.push({
        phrase: c.phrase,
        other: c.other,
        count: c.count,
        source: "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)",
      });
    }
  }

  // Check if any usage pattern in data/usage/group-*.json confirms the same collocation
  const usagePatterns = (usageEntry?.patterns || []).map((p) =>
    p.form.toLowerCase(),
  );
  const confirmedByUsage = selected.some((s) =>
    usagePatterns.some(
      (up) => up.includes(s.phrase) || up.includes(`${w} + ${s.other}`),
    ),
  );

  return {
    items: selected.map(({ phrase, count, source }) => ({
      phrase,
      count,
      source,
    })),
    collocation: selected.map((s) => s.phrase).join("; "),
    confirmedByUsage,
  };
}

// --- Main ---
function main() {
  const args = process.argv.slice(2);
  const getArg = (flag, fallback) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const cmudictPath = getArg("--cmudict", "/tmp/cmudict.dict");
  const bigramsPath = getArg("--bigrams", "/tmp/count_2w.txt");
  const outPath = getArg("--out", "data/review-pending/top500-coverage.json");

  const vocab = parseVocabulary("public/data/vocabulary.txt");
  const withZipf = vocab
    .filter(
      (e) => e.frequency_zipf && Number.isFinite(Number(e.frequency_zipf)),
    )
    .sort(
      (a, b) =>
        Number(b.frequency_zipf) - Number(a.frequency_zipf) ||
        a.id.localeCompare(b.id),
    );
  const top500 = withZipf.slice(0, 500);

  const cmu = loadCmudict(cmudictPath);

  const verifiedUs = JSON.parse(
    readFileSync("data/pronunciation/verified-us.json", "utf8"),
  ).entries;
  const verifiedById = new Map(verifiedUs.map((e) => [e.wordId, e]));
  const verifiedByWordPos = new Map(
    verifiedUs.map((e) => [
      `${e.headword.toLowerCase()}|${e.partOfSpeech.toLowerCase()}`,
      e,
    ]),
  );

  const usageById = new Map();
  for (const f of readdirSync("data/usage")) {
    if (!f.endsWith(".json")) continue;
    for (const item of JSON.parse(
      readFileSync(join("data/usage", f), "utf8"),
    )) {
      usageById.set(item.wordId, item);
    }
  }

  const targetWords = new Set(top500.map((e) => e.word.toLowerCase()));
  const bigrams = loadBigrams(bigramsPath, targetWords);

  const entries = [];
  const refinements = [];

  let existingIpaCount = 0;
  let existingColCount = 0;
  let ipaAddedCount = 0;
  let colAddedCount = 0;
  let ipaVerifiedCount = 0;
  let ipaSingleSourceCount = 0;
  let ipaNeedsReviewCount = 0;
  let colVerifiedCount = 0;
  let colSingleSourceCount = 0;
  let colNeedsReviewCount = 0;

  for (let i = 0; i < top500.length; i++) {
    const e = top500[i];
    const w = e.word.toLowerCase();
    const pos = (e.part_of_speech || "").toLowerCase();
    const existingIpa = (e.ipa || "").trim();
    const existingCol = (e.collocation || "").trim();
    if (existingIpa) existingIpaCount++;
    if (existingCol) existingColCount++;

    // --- IPA ---
    const cmuList = cmu.get(w) || [];
    const oxEntry =
      verifiedById.get(e.id) || verifiedByWordPos.get(`${w}|${pos}`);
    const oxIpas = (oxEntry?.pronunciations || []).map((v) =>
      v.replace(/y/g, "j"),
    );
    const heteronym = HETERONYMS.get(w);
    const preferredHeteronymIpa = heteronym?.byPos?.[pos];

    let ipa = existingIpa
      ? `/${existingIpa.replace(/^\/+|\/+$/g, "")}/`
      : preferredHeteronymIpa || cmuList[0] || "";
    let ipaVariants = [...new Set([...cmuList, ...oxIpas])].filter(
      (v) => v !== ipa,
    );
    let ipaSource = "";
    let ipaStatus = "needs_review";

    if (existingIpa) {
      const matchCmu = cmuList.some(
        (c) => normIpaForCompare(c) === normIpaForCompare(existingIpa),
      );
      ipaSource = matchCmu
        ? "public/data/vocabulary.txt (existing) + CMUdict (cmusphinx/cmudict master)"
        : "public/data/vocabulary.txt (existing) vs CMUdict (cmusphinx/cmudict master)";
      ipaStatus = heteronym
        ? "needs_review"
        : matchCmu
          ? "verified"
          : "needs_review";
    } else if (cmuList.length > 0) {
      ipaAddedCount++;
      const oxMatch = oxIpas.some(
        (o) => normIpaForCompare(o) === normIpaForCompare(ipa),
      );
      if (heteronym) {
        ipaSource = oxEntry
          ? `CMUdict (cmusphinx/cmudict master) + Oxford Advanced American (${oxEntry.source.url}) — heteronym: ${heteronym.note}`
          : `CMUdict (cmusphinx/cmudict master) — heteronym: ${heteronym.note}`;
        ipaStatus = "needs_review";
      } else if (oxEntry && oxMatch) {
        ipa = oxIpas[0];
        ipaVariants = [...new Set([...cmuList, ...oxIpas])].filter(
          (v) => v !== ipa,
        );
        ipaSource = `Oxford Advanced American (${oxEntry.source.url}) + CMUdict (cmusphinx/cmudict master)`;
        ipaStatus = "verified";
      } else if (oxEntry && !oxMatch) {
        ipa = oxIpas[0];
        ipaVariants = [...new Set([...cmuList, ...oxIpas])].filter(
          (v) => v !== ipa,
        );
        ipaSource = `Oxford Advanced American (${oxEntry.source.url}) vs CMUdict (cmusphinx/cmudict master) — variant difference`;
        ipaStatus = "needs_review";
      } else if (cmuList.length > 1) {
        // Check if variants differ beyond trivial schwa/length/unstressed vowel
        const norms = new Set(
          cmuList.map((v) => normIpaForCompare(v).replace(/[əɪ]/g, "ə")),
        );
        ipaSource = "CMUdict (cmusphinx/cmudict master)";
        ipaStatus = norms.size > 1 ? "needs_review" : "single_source";
      } else {
        ipaSource = "CMUdict (cmusphinx/cmudict master)";
        ipaStatus = "single_source";
      }
    }

    if (ipaStatus === "verified") ipaVerifiedCount++;
    else if (ipaStatus === "single_source") ipaSingleSourceCount++;
    else ipaNeedsReviewCount++;

    // --- Collocation ---
    let colValue = existingCol;
    let colItems = [];
    let colSource = "";
    let colStatus = "needs_review";

    if (existingCol) {
      colSource = "public/data/vocabulary.txt (existing)";
      colStatus = "single_source";
    } else {
      const picked = selectCollocations(
        e.word,
        pos,
        bigrams.get(w),
        usageById.get(e.id),
      );
      colValue = picked.collocation;
      colItems = picked.items;
      if (picked.items.length >= 3) {
        colAddedCount++;
        if (picked.confirmedByUsage) {
          colSource =
            "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt) + data/usage/ reviewed patterns";
          colStatus = "verified";
        } else if (!CONTENT_POS.has(pos)) {
          colSource =
            "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt) — function word / POS check needed";
          colStatus = "needs_review";
        } else {
          colSource = "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)";
          colStatus = "single_source";
        }
      } else {
        if (picked.items.length > 0) colAddedCount++;
        colSource =
          "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt) — <3 clean bigrams";
        colStatus = "needs_review";
      }
    }

    if (colStatus === "verified") colVerifiedCount++;
    else if (colStatus === "single_source") colSingleSourceCount++;
    else colNeedsReviewCount++;

    const overallStatus =
      ipaStatus === "needs_review" || colStatus === "needs_review"
        ? "needs_review"
        : ipaStatus === "verified" && colStatus === "verified"
          ? "verified"
          : "single_source";

    entries.push({
      rank: i + 1,
      id: e.id,
      word: e.word,
      part_of_speech: e.part_of_speech || "",
      frequency_zipf: Number(e.frequency_zipf),
      frequency_source: e.frequency_source || "wordfreq-3.1.1-en-large",
      existing_ipa: existingIpa,
      ipa,
      ipa_variants: ipaVariants,
      ipa_source: ipaSource,
      ipa_status: ipaStatus,
      existing_collocation: existingCol,
      collocation: colValue,
      collocation_items: colItems,
      collocation_source: colSource,
      collocation_status: colStatus,
      status: overallStatus,
    });

    if (!existingIpa && ipa) {
      refinements.push({
        id: e.id,
        word: e.word,
        field: "ipa",
        before: "",
        after: ipa,
        source: ipaSource,
        status: ipaStatus,
      });
    }
    if (!existingCol && colValue) {
      refinements.push({
        id: e.id,
        word: e.word,
        field: "collocation",
        before: "",
        after: colValue,
        source: colSource,
        status: colStatus,
      });
    }
  }

  const output = {
    status: "chờ duyệt",
    createdAt: "2026-12-21",
    note: "Bản nháp phủ IPA (kiểu Mỹ) và collocation (3-5 cụm có tần suất đồng xuất hiện) cho Top 500 mục tần suất cao nhất theo Zipf (wordfreq-3.1.1-en-large). CHƯA gộp vào public/data/vocabulary.txt.",
    sources: {
      frequency:
        "wordfreq-3.1.1-en-large (public/data/frequency-provenance.json)",
      ipa_primary:
        "CMU Pronouncing Dictionary (https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict)",
      ipa_secondary:
        "Oxford Advanced American Dictionary subset in data/pronunciation/verified-us.json",
      collocation_primary:
        "Google Web 1T 2-gram co-occurrence counts (https://norvig.com/ngrams/count_2w.txt, Brants & Franz 2006)",
      collocation_secondary:
        "Repo reviewed usage patterns (data/usage/group-*.json)",
    },
    summary: {
      corpusTotal: vocab.length,
      topN: top500.length,
      uniqueHeadwordsInTop500: targetWords.size,
      zipfRange: [
        Number(top500[top500.length - 1].frequency_zipf),
        Number(top500[0].frequency_zipf),
      ],
      before: {
        hasIpa: existingIpaCount,
        missingIpa: top500.length - existingIpaCount,
        hasCollocation: existingColCount,
        missingCollocation: top500.length - existingColCount,
      },
      after: {
        hasIpa: existingIpaCount + ipaAddedCount,
        ipaAdded: ipaAddedCount,
        ipaVerified: ipaVerifiedCount,
        ipaSingleSource: ipaSingleSourceCount,
        ipaNeedsReview: ipaNeedsReviewCount,
        hasCollocation: existingColCount + colAddedCount,
        collocationAdded: colAddedCount,
        collocationVerified: colVerifiedCount,
        collocationSingleSource: colSingleSourceCount,
        collocationNeedsReview: colNeedsReviewCount,
      },
      totalRefinements: refinements.length,
      entriesNeedsReview: entries.filter((x) => x.status === "needs_review")
        .length,
    },
    refinements,
    top500: entries,
  };

  writeFileSync(outPath, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(output.summary, null, 2));
}

main();
