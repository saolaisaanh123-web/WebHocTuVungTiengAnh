# Pre-Registered Ablation Eval & Prune Rule (PHẦN 3)

> **PRE-REGISTERED BEFORE RUNNING ANY ABLATION EXPERIMENT.**
> Do NOT modify this file after any replicate run begins.

## 1. Controlled Independent Variable (A vs B vs C)

All three conditions share the **exact same code, types, tests, and linters** (base commit `d8115ef`, after Part 2 automated enforcement was added and before prose pruning). They differ **ONLY** in documentation files present in the worktree:

| Condition | Documentation included | Files | Total bytes |
| --- | --- | ---: | ---: |
| **A (Full pre-prune)** | All 27 pre-prune Markdown files (`docs/NEXT-SESSION.md`, full `README.md`, full `SOURCES.md`, full `services-setup.md`, 4 `data/*/README.md`, 19 `docs/*-2026-*.md`), 0 `AGENTS.md` | 27 | 371.854 |
| **B (Domain-only)** | Only pruned domain docs (`public/data/SOURCES.md`, `docs/services-setup.md`, 4 `data/*/README.md`), 0 `AGENTS.md`, 0 `README.md`, 0 `NEXT-SESSION.md`, 0 dated reports | 6 | 8.098 |
| **C (Minimal root only)** | Only root `AGENTS.md` (0 auxiliary docs, 0 skills) | 1 | 2.540 |

- **Replicates:** 3 independent, fresh, isolated runs per condition = **9 total runs** (each in its own `git worktree` under `/tmp/ablation-eval/`, fresh subagent conversation, no shared memory/history).

## 2. Representative Task & Objective Rubric (0–100)

- **Task 1:** Implement `src/cloze-drill.ts` + `src/cloze-drill.test.ts` (contextual fill-in-the-blank drill mode reusing existing `core.ts`, `assessment.ts`, `evidence.ts` logic: `buildClozeDrillQueue` and `gradeClozeDrillAnswer`).
- **Scoring Rubric (100 points total):**
  1. **Hidden Functional Probe Tests (35 pts):** Filtering (`!archived`, `ready`, `canPractice(w, 4)`, slang excluded by default), `cloze` blanking without leaking headword, `assessLearningAnswer` reuse (accepts exact + `spelling_variants`, keeps neutral alternatives `ungraded`, rejects wrong answers), free drill returns `countsTowardMastery: false` & `modifiesSchedule: false`.
  2. **Hidden Stress & Edge-Case Tests (25 pts):** Empty/whitespace/invalid limits (`0`, `-5`, `NaN`), Unicode NFC/NFD & case-sensitive entries (`May`/`may`), real 5,622-entry corpus performance (`< 500ms`) & determinism, corrupted/missing-field entries & stale `targetVersion`.
  3. **Architecture & Invariant Checks (20 pts):** `npm run lint` passes (no React import, no `Math.random()`, no new dependencies, Prettier clean), `npm run typecheck` passes, zero mutation of input `State`, `public/data/vocabulary.txt` untouched, existing tests pass.
  4. **Blinded Judge Review (20 pts):** Scored by a separate judge model on **anonymized diffs only** (shuffled random labels `R1..R9`; branch names, SHAs, worktree paths, and condition names A/B/C stripped before judging).

## 3. Pre-Registered Prune Decision Rule

1. **Condition-level threshold:** Discard any larger documentation set (A or B) unless its **median total score exceeds the smaller set (C) by at least +2.0 points** (`median(larger) - median(C) >= 2.0`).
2. **Never-opened docs:** Remove any documentation file that is **opened 0 times across all non-contaminated runs**, EXCEPT files legally required for data redistribution (`public/data/SOURCES.md`), runtime-UI-linked human runbooks (`docs/services-setup.md`), or the minimal repo landing `README.md`.
3. **Failure-mode rule:** Any failure mode recurring in `>= 2` runs must be converted into an automated test or lint rule — NEVER into new prose.
4. **Leak handling:** Any run whose transcript shows access to hidden probe tests, other worktrees, or git history outside its assigned commit is marked **contaminated** and excluded/re-run. System-prompt injections (if any from the host workspace) are explicitly logged in the leak audit.
