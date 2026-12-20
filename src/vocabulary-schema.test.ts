import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cloze,
  fields,
  formatDisplayIpa,
  normalizeTopic,
  parse,
  type Word,
} from "./core";

const ALLOWED_ENUMS: Record<string, ReadonlySet<string>> = {
  learning_status: new Set(["ready", "lookup"]),
  content_status: new Set(["reviewed", "dictionary", "reference"]),
  expression_type: new Set([
    "idiom",
    "slang",
    "colloquialism",
    "abbreviation",
    "term",
  ]),
  definition_source: new Set(["oewn", "authored"]),
  news_source_type: new Set(["reporting", "language-lesson"]),
  case_sensitive: new Set(["true", "false"]),
  level: new Set(["A1", "A2", "B1", "B2", "C1", "C2"]),
  example_type: new Set(["authored", "no-cloze"]),
};

const HTTP_URL_FIELDS = [
  "audio_word",
  "audio_example",
  "news_url",
  "news_media_url",
] as const;

const ALLOWED_TOPICS = new Set([
  "Giao tiếp hiện đại",
  "Học thuật",
  "Nền tảng Anh–Mỹ",
  "clothes",
  "communication",
  "community",
  "culture",
  "daily-life",
  "economy",
  "education",
  "energy",
  "environment",
  "family",
  "feelings",
  "food and drink",
  "foundation",
  "geography",
  "government",
  "grammar",
  "health",
  "home",
  "information",
  "investigation",
  "law",
  "media",
  "money",
  "music",
  "nature",
  "news",
  "people",
  "politics",
  "relationships",
  "research",
  "safety",
  "science",
  "shopping",
  "slang",
  "society",
  "sport",
  "study",
  "study-skills",
  "technology",
  "transport",
  "travel",
  "weather",
  "work",
]);

export function validateVocabularyRecord(entry: Word): string[] {
  const errors: string[] = [];
  const required =
    entry.learning_status === "ready"
      ? (["id", "word", "meaning_vi", "example_en", "example_vi"] as const)
      : (["id", "word"] as const);
  for (const field of required) {
    if (!entry[field] || !entry[field].trim()) {
      errors.push(`${entry.id || "<missing-id>"}: missing required ${field}`);
    }
  }
  for (const [key, value] of Object.entries(entry)) {
    if (/[\r\n]/.test(value)) {
      errors.push(`${entry.id}: embedded newline in ${key}`);
    }
    const allowed = ALLOWED_ENUMS[key];
    if (allowed && value && !allowed.has(value)) {
      errors.push(`${entry.id}: invalid ${key}="${value}"`);
    }
  }
  if (entry.ipa) {
    const formatted = formatDisplayIpa(entry.ipa);
    if (!/^\/[^/\r\n]+\/$/.test(formatted) || /y/.test(formatted)) {
      errors.push(`${entry.id}: malformed ipa="${entry.ipa}"`);
    }
  }
  if (entry.topics) {
    for (const rawTopic of entry.topics.split(",")) {
      const topic = normalizeTopic(rawTopic);
      if (topic && !ALLOWED_TOPICS.has(topic)) {
        errors.push(`${entry.id}: non-canonical topic="${topic}"`);
      }
    }
  }
  for (const field of HTTP_URL_FIELDS) {
    const value = entry[field];
    if (value && !/^https?:\/\/\S+$/i.test(value)) {
      errors.push(`${entry.id}: invalid HTTP(S) URL in ${field}="${value}"`);
    }
  }
  return errors;
}

describe("Canonical vocabulary.txt schema contract", () => {
  it("matches vocabulary-version.json with LF line endings and unique IDs", () => {
    const rawBytes = readFileSync("public/data/vocabulary.txt");
    const rawText = rawBytes.toString("utf8");
    const manifest = JSON.parse(
      readFileSync("public/data/vocabulary-version.json", "utf8"),
    );

    expect(rawText.includes("\r")).toBe(false);
    expect(rawText.endsWith("\n")).toBe(true);
    expect(rawBytes.length).toBe(manifest.bytes);
    expect(createHash("sha256").update(rawBytes).digest("hex")).toBe(
      manifest.version,
    );

    const words = parse(rawText);
    expect(words.length).toBe(manifest.entryCount);

    const seenIds = new Set<string>();
    const duplicates: string[] = [];
    for (const entry of words) {
      if (seenIds.has(entry.id)) duplicates.push(entry.id);
      seenIds.add(entry.id);
    }
    expect(duplicates).toEqual([]);
  });

  it("validates required fields, enums, and URLs for all 5,622 entries", () => {
    const words = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
    const errors: string[] = [];
    for (const entry of words) {
      errors.push(...validateVocabularyRecord(entry));
    }
    expect(errors).toEqual([]);
  });

  it("rejects malformed enums, embedded newlines, missing fields, and non-HTTP URLs", () => {
    const broken: Word = {
      id: "broken-01",
      word: "test",
      meaning_vi: "",
      example_en: "Line 1\nLine 2",
      example_vi: "Ví dụ",
      learning_status: "ready",
      content_status: "unknown",
      level: "D1",
      audio_word: "javascript:alert(1)",
    };
    const errors = validateVocabularyRecord(broken);
    expect(errors).toHaveLength(5);
  });

  it("validates all 12 entries in data/review-pending/ielts-polysemy-draft.json against schema, cloze, and corpus uniqueness", () => {
    const corpusIds = new Set(
      parse(readFileSync("public/data/vocabulary.txt", "utf8")).map(
        (w) => w.id,
      ),
    );
    const draft = JSON.parse(
      readFileSync("data/review-pending/ielts-polysemy-draft.json", "utf8"),
    ) as { entries: Array<Record<string, unknown>> };
    const canonicalKeys = new Set<string>(fields);
    const errors: string[] = [];

    expect(draft.entries).toHaveLength(12);
    for (const raw of draft.entries) {
      const record: Record<string, string> = {};
      for (const [k, v] of Object.entries(raw)) {
        if (canonicalKeys.has(k) && typeof v === "string") record[k] = v;
      }
      const word = record as unknown as Word;
      if (corpusIds.has(word.id)) {
        errors.push(`${word.id}: collides with existing vocabulary.txt ID`);
      }
      errors.push(...validateVocabularyRecord(word));
      if (cloze(word) === word.example_en) {
        errors.push(`${word.id}: cloze() did not blank example_en`);
      }
    }
    expect(errors).toEqual([]);
  });
});
