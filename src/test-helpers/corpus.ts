import { readFileSync } from "node:fs";
import { parse, type Word } from "../core";

let cachedWords: Word[] | undefined;

/** Read and parse public/data/vocabulary.txt at most once per Vitest worker. */
export function loadCorpusWords(): readonly Word[] {
  if (!cachedWords) {
    cachedWords = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
  }
  return cachedWords;
}
