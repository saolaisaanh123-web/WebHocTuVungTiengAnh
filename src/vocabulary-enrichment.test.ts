import { describe, expect, it } from "vitest";
import { contentKey, formatDisplayIpa, type Word } from "./core";
import {
  ENRICHMENT_META,
  effectiveCollocation,
  effectiveIpa,
  getWordEnrichment,
} from "./vocabulary-enrichment";
import { VOCABULARY_ENRICHMENT } from "./vocabulary-enrichment-data";

describe("Top 1–1500 vocabulary enrichment overlay", () => {
  it("provides valid IPA formatting (no y, wrapped in /.../) for all enriched IPA entries", () => {
    expect(ENRICHMENT_META.ipaAdded).toBeGreaterThanOrEqual(1400);
    expect(ENRICHMENT_META.collocationAdded).toBeGreaterThanOrEqual(900);
    for (const [id, [ipa, , , colStatus]] of Object.entries(
      VOCABULARY_ENRICHMENT,
    )) {
      if (ipa) {
        const formatted = formatDisplayIpa(ipa);
        expect(formatted, `malformed IPA for ${id}`).toMatch(/^\/[^/\r\n]+\/$/);
        expect(formatted, `unexpected y in IPA for ${id}`).not.toContain("y");
      }
      // Only verified or single_source collocations are shipped in runtime overlay
      expect(colStatus).not.toBe("r");
    }
  });

  it("prefers existing corpus/user values over overlay and never alters contentKey()", () => {
    const sampleId = Object.keys(VOCABULARY_ENRICHMENT)[0];
    const extra = getWordEnrichment(sampleId);
    expect(extra).toBeDefined();

    const baseWord: Word = {
      id: sampleId,
      word: "sample",
      meaning_vi: "mẫu",
      example_en: "A sample sentence.",
      example_vi: "Một câu mẫu.",
      ipa: "",
      collocation: "",
    };
    const keyBefore = contentKey(baseWord);

    const ipaRes = effectiveIpa(baseWord);
    expect(ipaRes.source).toBe("enrichment");
    expect(ipaRes.ipa).toMatch(/^\/.+\/$/);

    const customWord: Word = {
      ...baseWord,
      ipa: "/ˈkʌstəm/",
      collocation: "custom phrase",
    };
    expect(effectiveIpa(customWord)).toEqual({
      ipa: "/ˈkʌstəm/",
      source: "corpus",
    });
    expect(effectiveCollocation(customWord)).toEqual({
      collocation: "custom phrase",
      source: "corpus",
    });
    expect(contentKey(customWord)).toBe(keyBefore);
  });
});
