/**
 * Builds Zipf-ranked US IPA and POS-aware corpus-verified collocation coverage
 * drafts under data/review-pending/ (Top 1-500 and Top 501-1500).
 *
 * Sources:
 *   1. Frequency ranking: public/data/vocabulary.txt `frequency_zipf`
 *      (wordfreq-3.1.1-en-large, see public/data/frequency-provenance.json).
 *   2. US IPA:
 *      - Primary: CMU Pronouncing Dictionary (cmusphinx/cmudict master,
 *        ARPAbet -> standardized General American IPA matching formatDisplayIpa()).
 *      - Secondary (independent): data/pronunciation/verified-us.json
 *        (Oxford Advanced American Dictionary).
 *   3. Collocations (3-4 phrases per entry):
 *      - Primary POS-tagged syntactic corpus: Universal Dependencies English EWT
 *        (UniversalDependencies/UD_English-EWT train+dev+test, 313k lines).
 *      - Co-occurrence frequency corpus: Google Web 1T 2-gram table
 *        (norvig.com/ngrams/count_2w.txt, Brants & Franz 2006, 286k bigrams).
 *      - Cross-checked with reviewed usage patterns in data/usage/group-*.json.
 *
 * Usage:
 *   node scripts/build-top500-coverage.mjs \
 *     --start 1 --end 500 \
 *     --cmudict /tmp/cmudict.dict \
 *     --bigrams /tmp/count_2w.txt \
 *     --ud /tmp/ud-ewt-train.conllu,/tmp/ud-ewt-dev.conllu,/tmp/ud-ewt-test.conllu \
 *     --out data/review-pending/top500-coverage.json
 *
 * NOTE: Outputs ONLY to data/review-pending/*.json.
 * NEVER modifies public/data/vocabulary.txt.
 */

import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// --- 1. ARPAbet -> Standardized General American IPA ---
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

  const syllables = [];
  let start = 0;
  for (let v = 0; v < vowelIndices.length; v++) {
    const vIdx = vowelIndices[v];
    const nextVIdx =
      v + 1 < vowelIndices.length ? vowelIndices[v + 1] : items.length;
    let end = nextVIdx;
    if (v + 1 < vowelIndices.length) {
      const cluster = items.slice(vIdx + 1, nextVIdx);
      if (cluster.length <= 1) {
        end = vIdx + 1;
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
    .replace(/g/g, "ɡ")
    .replace(/y/g, "j")
    .replace(/['ˈˌ. ]/g, "")
    .toLowerCase();
}

// Known English heteronyms / POS-dependent multi-pronunciation words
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
      note: "noun /ˈædrɛs/ vs verb /əˈdrɛs/",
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
    "contract",
    {
      note: "noun /ˈkɑntrækt/ vs verb /kənˈtrækt/",
      byPos: { noun: "/ˈkɑntrækt/", verb: "/kənˈtrækt/" },
    },
  ],
  [
    "content",
    {
      note: "noun /ˈkɑntɛnt/ vs adj /kənˈtɛnt/",
      byPos: { noun: "/ˈkɑntɛnt/", adjective: "/kənˈtɛnt/" },
    },
  ],
  [
    "desert",
    {
      note: "noun /ˈdɛzɚt/ vs verb /dɪˈzɝt/",
      byPos: { noun: "/ˈdɛzɚt/", verb: "/dɪˈzɝt/" },
    },
  ],
  [
    "permit",
    {
      note: "noun /ˈpɝmɪt/ vs verb /pɚˈmɪt/",
      byPos: { noun: "/ˈpɝmɪt/", verb: "/pɚˈmɪt/" },
    },
  ],
  [
    "progress",
    {
      note: "noun /ˈprɑɡrɛs/ vs verb /prəˈɡrɛs/",
      byPos: { noun: "/ˈprɑɡrɛs/", verb: "/prəˈɡrɛs/" },
    },
  ],
  [
    "conflict",
    {
      note: "noun /ˈkɑnflɪkt/ vs verb /kənˈflɪkt/",
      byPos: { noun: "/ˈkɑnflɪkt/", verb: "/kənˈflɪkt/" },
    },
  ],
  [
    "contrast",
    {
      note: "noun /ˈkɑntræst/ vs verb /kənˈtræst/",
      byPos: { noun: "/ˈkɑntræst/", verb: "/kənˈtræst/" },
    },
  ],
  [
    "impact",
    {
      note: "noun /ˈɪmpækt/ vs verb /ɪmˈpækt/",
      byPos: { noun: "/ˈɪmpækt/", verb: "/ɪmˈpækt/" },
    },
  ],
  [
    "research",
    {
      note: "noun /ˈrisɝtʃ/ or /rɪˈsɝtʃ/ vs verb /rɪˈsɝtʃ/",
      byPos: { noun: "/ˈrisɝtʃ/", verb: "/rɪˈsɝtʃ/" },
    },
  ],
  [
    "survey",
    {
      note: "noun /ˈsɝveɪ/ vs verb /sɚˈveɪ/",
      byPos: { noun: "/ˈsɝveɪ/", verb: "/sɚˈveɪ/" },
    },
  ],
  [
    "suspect",
    {
      note: "noun /ˈsʌspɛkt/ vs verb /səˈspɛkt/",
      byPos: { noun: "/ˈsʌspɛkt/", verb: "/səˈspɛkt/" },
    },
  ],
  [
    "transfer",
    {
      note: "noun /ˈtrænsfɚ/ vs verb /trænsˈfɝ/",
      byPos: { noun: "/ˈtrænsfɚ/", verb: "/trænsˈfɝ/" },
    },
  ],
  [
    "bow",
    {
      note: "verb (bend) /baʊ/ vs noun (ribbon/weapon) /boʊ/",
      byPos: { verb: "/baʊ/", noun: "/boʊ/" },
    },
  ],
  [
    "row",
    {
      note: "noun/verb (line/paddle) /roʊ/ vs noun (argument) /raʊ/",
      byPos: { noun: "/roʊ/", verb: "/roʊ/" },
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

// Citation (strong) form preference for common function words where CMUdict lists weak form first
const FUNCTION_CITATION_FORMS = new Map([
  ["and", "/ænd/"],
  ["from", "/frʌm/"],
  ["for", "/fɔr/"],
  ["or", "/ɔr/"],
  ["can", "/kæn/"],
  ["them", "/ðɛm/"],
  ["than", "/ðæn/"],
  ["him", "/hɪm/"],
  ["her", "/hɝ/"],
  ["us", "/ʌs/"],
  ["as", "/æz/"],
  ["at", "/æt/"],
  ["of", "/ʌv/"],
  ["but", "/bʌt/"],
  ["that", "/ðæt/"],
  ["your", "/jʊr/"],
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

// --- 4. Load Universal Dependencies English-EWT (POS-tagged syntactic collocations) ---
function mapPosToUpos(pos) {
  switch ((pos || "").toLowerCase()) {
    case "noun":
      return new Set(["NOUN"]);
    case "verb":
      return new Set(["VERB", "AUX"]);
    case "modal verb":
      return new Set(["AUX"]);
    case "adjective":
      return new Set(["ADJ"]);
    case "adverb":
      return new Set(["ADV"]);
    case "preposition":
      return new Set(["ADP"]);
    case "conjunction":
      return new Set(["CCONJ", "SCONJ"]);
    case "pronoun":
      return new Set(["PRON"]);
    case "determiner":
      return new Set(["DET"]);
    case "article":
      return new Set(["DET"]);
    case "number":
      return new Set(["NUM"]);
    case "interjection":
      return new Set(["INTJ"]);
    default:
      return new Set();
  }
}

const CLEAN_WORD_RE = /^[a-z]{1,18}$/;

function loadUdCollocations(filePaths, targetWords) {
  // key: `${word}|${upos}` -> Map<phrase, { udCount, rel, partner }>
  const store = new Map();
  const add = (word, upos, phrase, partner, rel) => {
    if (!targetWords.has(word)) return;
    if (STOP_NOISE.has(partner)) return;
    const k = `${word}|${upos}`;
    if (!store.has(k)) store.set(k, new Map());
    const m = store.get(k);
    const prev = m.get(phrase);
    if (prev) prev.udCount++;
    else m.set(phrase, { phrase, partner, rel, udCount: 1 });
  };

  for (const fp of filePaths) {
    if (!fp || !existsSync(fp)) continue;
    const lines = readFileSync(fp, "utf8").split(/\r?\n/);
    let sent = [];

    const flush = () => {
      if (sent.length === 0) return;
      const byId = new Map(sent.map((t) => [t.id, t]));
      for (const tok of sent) {
        const w = tok.lemma;
        const form = tok.form;
        if (!CLEAN_WORD_RE.test(form)) continue;
        if (form.length === 1 && form !== "i" && form !== "a") continue;

        const head = byId.get(tok.head);
        if (!head || !CLEAN_WORD_RE.test(head.form)) continue;
        if (head.form.length === 1 && head.form !== "i" && head.form !== "a")
          continue;
        if (tok.form === head.form) continue;

        // 1. VERB + obj / compound:prt / advmod / obl+case
        if (head.upos === "VERB") {
          if (tok.deprel === "obj" && tok.upos === "NOUN") {
            add(
              head.lemma,
              "VERB",
              `${head.lemma} ${tok.form}`,
              tok.form,
              "verb+obj",
            );
            add(
              tok.lemma,
              "NOUN",
              `${head.lemma} ${tok.form}`,
              head.lemma,
              "verb+obj",
            );
          } else if (tok.deprel === "compound:prt") {
            add(
              head.lemma,
              "VERB",
              `${head.lemma} ${tok.form}`,
              tok.form,
              "verb+prt",
            );
            add(
              tok.form,
              tok.upos,
              `${head.lemma} ${tok.form}`,
              head.lemma,
              "verb+prt",
            );
          } else if (
            tok.deprel === "advmod" &&
            tok.upos === "ADV" &&
            Math.abs(tok.id - head.id) <= 2
          ) {
            const phrase =
              tok.id < head.id
                ? `${tok.form} ${head.lemma}`
                : `${head.lemma} ${tok.form}`;
            add(head.lemma, "VERB", phrase, tok.form, "verb+adv");
            add(tok.form, "ADV", phrase, head.lemma, "adv+verb");
          }
        }

        // 2. NOUN + amod / compound
        if (head.upos === "NOUN") {
          if (tok.deprel === "amod" && tok.upos === "ADJ" && tok.id < head.id) {
            const phrase = `${tok.form} ${head.form}`;
            add(tok.lemma, "ADJ", phrase, head.form, "adj+noun");
            add(head.lemma, "NOUN", phrase, tok.form, "adj+noun");
          } else if (
            tok.deprel === "compound" &&
            tok.upos === "NOUN" &&
            tok.id === head.id - 1
          ) {
            const phrase = `${tok.form} ${head.form}`;
            add(tok.lemma, "NOUN", phrase, head.form, "noun+noun");
            add(head.lemma, "NOUN", phrase, tok.form, "noun+noun");
          } else if (
            tok.deprel === "nummod" &&
            tok.upos === "NUM" &&
            tok.id === head.id - 1
          ) {
            add(
              tok.form,
              "NUM",
              `${tok.form} ${head.form}`,
              head.form,
              "num+noun",
            );
          } else if (
            tok.deprel === "det" &&
            tok.upos === "DET" &&
            tok.id === head.id - 1
          ) {
            add(
              tok.form,
              "DET",
              `${tok.form} ${head.form}`,
              head.form,
              "det+noun",
            );
          }
        }

        // 3. ADJ + advmod
        if (
          head.upos === "ADJ" &&
          tok.deprel === "advmod" &&
          tok.upos === "ADV" &&
          tok.id === head.id - 1
        ) {
          const phrase = `${tok.form} ${head.form}`;
          add(tok.form, "ADV", phrase, head.form, "adv+adj");
          add(head.lemma, "ADJ", phrase, tok.form, "adv+adj");
        }

        // 4. Preposition (ADP) + head NOUN/VERB, and VERB/ADJ + ADP
        if (tok.deprel === "case" && tok.upos === "ADP") {
          if (head.upos === "NOUN" && tok.id === head.id - 1) {
            const phrase = `${tok.form} ${head.form}`;
            add(tok.form, "ADP", phrase, head.form, "prep+noun");
            add(head.lemma, "NOUN", phrase, tok.form, "prep+noun");
          }
          // Also link grandparent VERB/ADJ + ADP (e.g., "live in", "aware of")
          const gp = byId.get(head.head);
          if (
            gp &&
            (gp.upos === "VERB" || gp.upos === "ADJ") &&
            CLEAN_WORD_RE.test(gp.lemma) &&
            tok.id > gp.id &&
            tok.id <= gp.id + 3
          ) {
            const phrase = `${gp.lemma} ${tok.form}`;
            add(
              gp.lemma,
              gp.upos,
              phrase,
              tok.form,
              `${gp.upos.toLowerCase()}+prep`,
            );
            add(
              tok.form,
              "ADP",
              phrase,
              gp.lemma,
              `${gp.upos.toLowerCase()}+prep`,
            );
          }
        }

        // 5. PRON / AUX / SCONJ / CCONJ adjacent syntactic pairs
        if (
          (tok.upos === "PRON" || tok.upos === "AUX") &&
          head.upos === "VERB" &&
          tok.id === head.id - 1
        ) {
          add(
            tok.form,
            tok.upos,
            `${tok.form} ${head.form}`,
            head.form,
            `${tok.upos.toLowerCase()}+verb`,
          );
        }
        if (
          (tok.upos === "SCONJ" || tok.upos === "CCONJ") &&
          tok.id === head.id - 1 &&
          head.upos !== "PROPN"
        ) {
          add(
            tok.form,
            tok.upos,
            `${tok.form} ${head.form}`,
            head.form,
            "conj+head",
          );
        }
        // Adjacent right token for INTJ / ADV
        if (w !== form && tok.upos === "VERB" && tok.deprel === "xcomp") {
          // covered via lemma above
        }
      }
      sent = [];
    };

    for (const line of lines) {
      if (!line || line.startsWith("#")) {
        if (!line) flush();
        continue;
      }
      const cols = line.split("\t");
      if (cols.length < 8 || !/^\d+$/.test(cols[0])) continue;
      sent.push({
        id: Number(cols[0]),
        form: cols[1].toLowerCase(),
        lemma: cols[2].toLowerCase(),
        upos: cols[3],
        head: Number(cols[6]),
        deprel: cols[7],
      });
    }
    flush();
  }
  return store;
}

// --- 5. Load Google Web 1T 2-gram table ---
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
  // Web-UI boilerplate noise (applied ONLY to partner word, never target!)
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
  "file",
  "files",
  "next",
  "prev",
  "chat",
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
  const phraseCounts = new Map();
  for (const w of targetWords) byWord.set(w, []);

  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    if (!line) continue;
    const tab = line.indexOf("\t");
    if (tab < 0) continue;
    const phrase = line.slice(0, tab);
    const count = Number(line.slice(tab + 1));
    if (!Number.isFinite(count) || count < 50000) continue;
    if (!/^[a-z]{1,18} [a-z]{1,18}$/.test(phrase)) continue;

    const [w1, w2] = phrase.split(" ");
    if (
      (w1.length === 1 && w1 !== "i" && w1 !== "a") ||
      (w2.length === 1 && w2 !== "i" && w2 !== "a")
    ) {
      continue;
    }
    if (w1 === w2) continue;

    // Always store count for UD cross-lookup
    if (byWord.has(w1) || byWord.has(w2)) {
      phraseCounts.set(phrase, count);
    }

    // Apply STOP_NOISE ONLY to the partner word, never the target headword!
    if (byWord.has(w1) && !STOP_NOISE.has(w2)) {
      byWord.get(w1).push({ phrase, other: w2, pos: "left", count });
    }
    if (byWord.has(w2) && !STOP_NOISE.has(w1)) {
      byWord.get(w2).push({ phrase, other: w1, pos: "right", count });
    }
  }
  return { byWord, phraseCounts };
}

function selectCollocations(
  word,
  partOfSpeech,
  bigramList,
  phraseCounts,
  udStore,
  usageEntry,
) {
  const w = word.toLowerCase();
  const isContent = CONTENT_POS.has((partOfSpeech || "").toLowerCase());
  const uposSet = mapPosToUpos(partOfSpeech);
  const selected = [];
  const seen = new Set();

  // Gather UD-EWT syntactic collocations matching this exact POS
  const udCandidates = [];
  for (const upos of uposSet) {
    const m = udStore.get(`${w}|${upos}`);
    if (!m) continue;
    for (const item of m.values()) {
      const webCount = phraseCounts.get(item.phrase) || 0;
      udCandidates.push({ ...item, webCount });
    }
  }
  // Rank UD candidates: prioritize those ALSO confirmed in Google Web 1T, then UD count * log(webCount)
  udCandidates.sort((a, b) => {
    const aBoth = a.webCount > 0 ? 1 : 0;
    const bBoth = b.webCount > 0 ? 1 : 0;
    if (aBoth !== bBoth) return bBoth - aBoth;
    if (aBoth) {
      return (
        b.udCount * Math.log10(b.webCount) - a.udCount * Math.log10(a.webCount)
      );
    }
    return b.udCount - a.udCount;
  });

  const addUnique = (phrase, partner, count, source, udCount = 0) => {
    if (selected.length >= 4) return false;
    if (seen.has(phrase)) return false;
    const stem = partner.replace(/(s|es|ed|ing)$/, "");
    if (stem.length >= 4 && selected.some((s) => s.partner.startsWith(stem))) {
      return false;
    }
    seen.add(phrase);
    selected.push({ phrase, partner, count, udCount, source });
    return true;
  };

  // Tier 1: UD-EWT POS-matched AND Google Web 1T confirmed (2 independent corpora!)
  for (const c of udCandidates) {
    if (selected.length >= 4) break;
    if (c.webCount <= 0) continue;
    if (
      isContent &&
      ["and", "or", "but", "the", "a", "an", "that", "this"].includes(c.partner)
    ) {
      continue;
    }
    addUnique(
      c.phrase,
      c.partner,
      c.webCount,
      "UD English-EWT (POS-tagged) + Google Web 1T 2-gram",
      c.udCount,
    );
  }

  // Tier 2: UD-EWT POS-matched with udCount >= 2 (even if not in Web 1T 2-gram top 286k)
  if (selected.length < 3) {
    for (const c of udCandidates) {
      if (selected.length >= 4) break;
      if (c.udCount < 2) continue;
      if (
        isContent &&
        ["and", "or", "but", "the", "a", "an", "that", "this"].includes(
          c.partner,
        )
      ) {
        continue;
      }
      addUnique(
        c.phrase,
        c.partner,
        c.webCount,
        "UD English-EWT (POS-tagged)",
        c.udCount,
      );
    }
  }

  // Tier 3: Fallback to Google Web 1T 2-grams (content partners first)
  const ranked = [...(bigramList || [])].sort((a, b) => b.count - a.count);
  if (selected.length < 3) {
    for (const c of ranked) {
      if (selected.length >= 4) break;
      if (PURE_FUNCTION.has(c.other)) continue;
      addUnique(
        c.phrase,
        c.other,
        c.count,
        "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)",
      );
    }
  }

  // Tier 4: Prepositional / grammatical partners if still < 3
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
      if (isContent && !goodPreps.has(c.other)) continue;
      addUnique(
        c.phrase,
        c.other,
        c.count,
        "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)",
      );
    }
  }

  // Tier 5: Ultra-short function word fallback
  if (selected.length < 3) {
    for (const c of ranked) {
      if (selected.length >= 3) break;
      addUnique(
        c.phrase,
        c.other,
        c.count,
        "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)",
      );
    }
  }

  const dualVerifiedCount = selected.filter((s) =>
    s.source.includes("UD English-EWT (POS-tagged) + Google Web 1T"),
  ).length;
  const udAnyCount = selected.filter((s) =>
    s.source.includes("UD English-EWT"),
  ).length;
  const usagePatterns = (usageEntry?.patterns || []).map((p) =>
    p.form.toLowerCase(),
  );
  const confirmedByUsage = selected.some((s) =>
    usagePatterns.some(
      (up) => up.includes(s.phrase) || up.includes(`${w} + ${s.partner}`),
    ),
  );

  let status = "needs_review";
  let source = "";
  if (selected.length >= 3 && (dualVerifiedCount >= 2 || confirmedByUsage)) {
    status = "verified";
    source = confirmedByUsage
      ? "UD English-EWT (POS-tagged) + Google Web 1T 2-gram + data/usage/ reviewed patterns"
      : "UD English-EWT (POS-tagged) + Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)";
  } else if (selected.length >= 3 && (udAnyCount >= 2 || isContent)) {
    status = "single_source";
    source =
      udAnyCount > 0
        ? "UD English-EWT (POS-tagged) + Google Web 1T 2-gram (partial POS match)"
        : "Google Web 1T 2-gram (norvig.com/ngrams/count_2w.txt)";
  } else {
    status = "needs_review";
    source =
      selected.length < 3
        ? "Google Web 1T 2-gram — <3 clean collocations"
        : "Google Web 1T 2-gram — function word / POS check needed";
  }

  return {
    items: selected.map(({ phrase, count, udCount, source: src }) => ({
      phrase,
      count,
      ...(udCount ? { udCount } : {}),
      source: src,
    })),
    collocation: selected.map((s) => s.phrase).join("; "),
    status,
    source,
  };
}

// --- Main ---
function main() {
  const args = process.argv.slice(2);
  const getArg = (flag, fallback) => {
    const i = args.indexOf(flag);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
  };
  const startRank = Number(getArg("--start", "1"));
  const endRank = Number(getArg("--end", "500"));
  const cmudictPath = getArg("--cmudict", "/tmp/cmudict.dict");
  const bigramsPath = getArg("--bigrams", "/tmp/count_2w.txt");
  const udPaths = getArg(
    "--ud",
    "/tmp/ud-ewt-train.conllu,/tmp/ud-ewt-dev.conllu,/tmp/ud-ewt-test.conllu",
  )
    .split(",")
    .filter(Boolean);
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
  const slice = withZipf.slice(startRank - 1, endRank);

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

  const targetWords = new Set(slice.map((e) => e.word.toLowerCase()));
  const { byWord: bigrams, phraseCounts } = loadBigrams(
    bigramsPath,
    targetWords,
  );
  const udStore = loadUdCollocations(udPaths, targetWords);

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

  for (let i = 0; i < slice.length; i++) {
    const e = slice[i];
    const rank = startRank + i;
    const w = e.word.toLowerCase();
    const pos = (e.part_of_speech || "").toLowerCase();
    const existingIpa = (e.ipa || "").trim();
    const existingCol = (e.collocation || "").trim();
    if (existingIpa) existingIpaCount++;
    if (existingCol) existingColCount++;

    // --- IPA ---
    const rawCmuList = cmu.get(w) || [];
    // Filter out uppercase acronym bleed (e.g., "us" picking up "US" /ˌjuˈɛs/)
    const cmuList =
      w === "us" ? rawCmuList.filter((v) => !v.includes("ju")) : rawCmuList;
    const oxEntry =
      verifiedById.get(e.id) || verifiedByWordPos.get(`${w}|${pos}`);
    const oxIpas = (oxEntry?.pronunciations || []).map((v) =>
      v.replace(/y/g, "j"),
    );
    const heteronym = HETERONYMS.get(w);
    const preferredHeteronymIpa = heteronym?.byPos?.[pos];
    const citationIpa = FUNCTION_CITATION_FORMS.get(w);

    let ipa = existingIpa
      ? `/${existingIpa.replace(/^\/+|\/+$/g, "").replace(/y/g, "j")}/`
      : preferredHeteronymIpa || citationIpa || cmuList[0] || "";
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
      } else if (citationIpa) {
        ipaSource =
          "CMUdict (cmusphinx/cmudict master) — standard citation strong form (weak forms in ipa_variants)";
        ipaStatus = "single_source";
      } else if (cmuList.length > 1) {
        // Ignore archaic wine-whine /hw/ vs /w/ and trivial unstressed /ə/~/ɪ/ reduction
        const norms = new Set(
          cmuList.map((v) =>
            normIpaForCompare(v).replace(/^hw/, "w").replace(/[əɪ]/g, "ə"),
          ),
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
        phraseCounts,
        udStore,
        usageById.get(e.id),
      );
      colValue = picked.collocation;
      colItems = picked.items;
      if (picked.items.length > 0) colAddedCount++;
      colSource = picked.source;
      colStatus = picked.status;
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
      rank,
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
    createdAt: "2026-12-22",
    range: { start: startRank, end: endRank },
    note: `Bản nháp phủ IPA (kiểu Mỹ) và collocation (gắn nhãn POS qua UD English-EWT + tần suất đồng xuất hiện Google Web 1T) cho nhóm hạng ${startRank}–${endRank} theo Zipf (wordfreq-3.1.1-en-large). CHƯA gộp vào public/data/vocabulary.txt.`,
    sources: {
      frequency:
        "wordfreq-3.1.1-en-large (public/data/frequency-provenance.json)",
      ipa_primary:
        "CMU Pronouncing Dictionary (https://raw.githubusercontent.com/cmusphinx/cmudict/master/cmudict.dict)",
      ipa_secondary:
        "Oxford Advanced American Dictionary subset in data/pronunciation/verified-us.json",
      collocation_primary:
        "Universal Dependencies English EWT (https://github.com/UniversalDependencies/UD_English-EWT, train+dev+test POS-tagged dependencies)",
      collocation_secondary:
        "Google Web 1T 2-gram co-occurrence counts (https://norvig.com/ngrams/count_2w.txt, Brants & Franz 2006)",
      collocation_tertiary:
        "Repo reviewed usage patterns (data/usage/group-*.json)",
    },
    summary: {
      corpusTotal: vocab.length,
      sliceRange: `${startRank}-${endRank}`,
      sliceSize: slice.length,
      uniqueHeadwordsInSlice: targetWords.size,
      zipfRange: [
        Number(slice[slice.length - 1].frequency_zipf),
        Number(slice[0].frequency_zipf),
      ],
      before: {
        hasIpa: existingIpaCount,
        missingIpa: slice.length - existingIpaCount,
        hasCollocation: existingColCount,
        missingCollocation: slice.length - existingColCount,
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
    items: entries,
  };

  writeFileSync(outPath, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(output.summary, null, 2));
}

main();
