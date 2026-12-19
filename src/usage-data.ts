import type { ContextEvidence, ContextRecord, UsageEntry } from "./usage";

// Authored supplements and second contexts live in a dedicated async chunk
// (precached atomically by public/sw.js) so first paint does not block on 5.3 MB of JSON.
export const usageFiles = import.meta.glob<UsageEntry[]>(
  "../data/usage/*.json",
  {
    eager: true,
    import: "default",
  },
);

export const evidenceFiles = import.meta.glob<ContextEvidence>(
  "../data/usage-contexts/evidence.json",
  {
    eager: true,
    import: "default",
  },
);

export const contextFiles = import.meta.glob<ContextRecord[]>(
  "../data/usage-contexts/range-*.json",
  {
    eager: true,
    import: "default",
  },
);
