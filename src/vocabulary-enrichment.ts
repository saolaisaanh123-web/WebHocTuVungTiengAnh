import { formatDisplayIpa } from "./core";
import {
  ENRICHMENT_META,
  VOCABULARY_ENRICHMENT,
  type EnrichmentStatusCode,
} from "./vocabulary-enrichment-data";

export { ENRICHMENT_META };

export type EnrichmentInfo = {
  ipa?: string;
  ipaStatus?: "verified" | "single_source" | "needs_review";
  collocation?: string;
  collocationStatus?: "verified" | "single_source" | "needs_review";
};

function decodeStatus(
  code: EnrichmentStatusCode,
): "verified" | "single_source" | "needs_review" | undefined {
  if (code === "v") return "verified";
  if (code === "s") return "single_source";
  if (code === "r") return "needs_review";
  return undefined;
}

export function getWordEnrichment(wordId: string): EnrichmentInfo | undefined {
  const tuple = VOCABULARY_ENRICHMENT[wordId];
  if (!tuple) return undefined;
  const [ipa, ipaCode, collocation, colCode] = tuple;
  return {
    ...(ipa
      ? { ipa: formatDisplayIpa(ipa), ipaStatus: decodeStatus(ipaCode) }
      : {}),
    ...(collocation
      ? { collocation, collocationStatus: decodeStatus(colCode) }
      : {}),
  };
}

/**
 * Returns effective display IPA for a word: existing corpus/user IPA first,
 * falling back to the Top 1–1500 enrichment overlay (formatted with /.../).
 */
export function effectiveIpa(word: { id: string; ipa?: string }): {
  ipa: string;
  source: "corpus" | "enrichment" | "none";
  status?: "verified" | "single_source" | "needs_review";
} {
  const own = formatDisplayIpa(word.ipa);
  if (own) return { ipa: own, source: "corpus" };
  const extra = getWordEnrichment(word.id);
  if (extra?.ipa) {
    return { ipa: extra.ipa, source: "enrichment", status: extra.ipaStatus };
  }
  return { ipa: "", source: "none" };
}

/**
 * Returns effective collocation string for a word: existing corpus/user
 * collocation first, falling back to the Top 1–1500 POS-tagged enrichment.
 */
export function effectiveCollocation(word: {
  id: string;
  collocation?: string;
}): {
  collocation: string;
  source: "corpus" | "enrichment" | "none";
  status?: "verified" | "single_source" | "needs_review";
} {
  const own = (word.collocation || "").trim();
  if (own) return { collocation: own, source: "corpus" };
  const extra = getWordEnrichment(word.id);
  if (extra?.collocation) {
    return {
      collocation: extra.collocation,
      source: "enrichment",
      status: extra.collocationStatus,
    };
  }
  return { collocation: "", source: "none" };
}
