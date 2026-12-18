import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import bank from "../data/conversations/listening-common-senses.json";
import senseAuthoring from "../data/authoring/common-senses-2026-10-31.json";
import { availableDialogues, type Dialogue } from "./conversations";
import { empty, merge, parse } from "./core";

const sha = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("hex");
const canonical = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b, "en"))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
      .join(",")}}`;
  return JSON.stringify(value);
};

describe("Reviewed common-sense listening expansion", () => {
  it("preserves every byte of the old 44 texts and their versions", () => {
    const source = readFileSync("src/conversations.ts", "utf8");
    const start = source.indexOf("const originalDialogues: Dialogue[] = [");
    const end = source.indexOf("\n];", start) + 3;
    expect(sha(source.slice(start, end))).toBe(
      "704e6bd4b6466ed6a85231ae3b3cb607156c4e573334d69317fd4beca2176681",
    );
    expect(sha(readFileSync("data/conversations/listening-a.json"))).toBe(
      "83685653ae59404cb29e58c358f10889991a93249b97e66dd441c3a6d85cab19",
    );
    expect(sha(readFileSync("data/conversations/listening-b.json"))).toBe(
      "b0e86c3205b0b36b754a2d14e562b8f5d563e0dc4c99432f6680123a186e52c6",
    );
  });

  it("uses all 36 new reviewed senses in source-bound natural dialogue contexts", () => {
    const state = merge(
      empty(),
      parse(readFileSync("public/data/vocabulary.txt", "utf8")),
      "default",
    );
    const newIds = new Set(
      senseAuthoring.entries.map((entry) => entry.word.id),
    );
    const covered = new Set(
      bank.dialogues.flatMap((d) =>
        d.targets.filter((target) => newIds.has(target.id)).map((t) => t.id),
      ),
    );
    expect(covered).toEqual(newIds);
    expect(covered.size).toBe(36);
    expect(
      availableDialogues(state, bank.dialogues as Dialogue[]),
    ).toHaveLength(12);
    for (const entry of senseAuthoring.entries) {
      const target =
        bank.metadata.targetSources[
          entry.word.id as keyof typeof bank.metadata.targetSources
        ];
      expect(target.headword).toBe(entry.word.word);
      expect(target.partOfSpeech).toBe(entry.word.part_of_speech);
      expect(target.meaningVi).toBe(entry.word.meaning_vi);
      expect(target.sourceId).toBe(entry.source.sourceId);
      expect(target.bodySha256).toBe(entry.source.sha256);
      expect(target.selectedDefinitionSha256).toBe(
        entry.source.selectedDefinitionSha256,
      );
      expect(target.url).toBe(
        `${entry.source.url}#${entry.source.selectedDefinitionId}`,
      );
      expect(target.originalCheckedAt).toBe(entry.source.checkedAt);
    }
    const edited = structuredClone(state);
    edited.entries["run-verb-manage-01"].word.meaning_vi = "nghĩa cá nhân khác";
    expect(
      availableDialogues(edited, bank.dialogues as Dialogue[]).some(
        (d) => d.id === "listen-common-community-cafe",
      ),
    ).toBe(false);
  });

  it("contains complete dialogue questions with verbatim listening gaps and independent approvals", () => {
    const review = JSON.parse(
      readFileSync(
        "data/authoring/listening-common-senses-review-2026-11-01.json",
        "utf8",
      ),
    ) as {
      entries: {
        id: string;
        reviewerId: string;
        verdict: string;
        contentSha256: string;
        reviewedAt: string;
      }[];
    };
    expect(bank.dialogues).toHaveLength(12);
    expect(bank.dialogues.flatMap((d) => d.lines)).toHaveLength(120);
    expect(bank.dialogues.flatMap((d) => d.questions)).toHaveLength(48);
    expect(review.entries).toHaveLength(12);
    for (const dialogue of bank.dialogues) {
      const { contentSha256, ...content } = dialogue;
      expect(sha(canonical(content))).toBe(contentSha256);
      const approval = review.entries.find(
        (entry) => entry.id === dialogue.id,
      )!;
      expect(approval.verdict).toBe("approved");
      expect(approval.reviewerId).not.toBe(bank.metadata.authorId);
      expect(approval.contentSha256).toBe(contentSha256);
      expect(Number.isFinite(Date.parse(approval.reviewedAt))).toBe(true);
      expect(new Set(dialogue.lines.map((line) => line.speaker)).size).toBe(2);
      expect(dialogue.lines.every((line) => line.en && line.vi)).toBe(true);
      expect(dialogue.targets.length).toBeGreaterThanOrEqual(3);
      expect(dialogue.targets.length).toBeLessThanOrEqual(7);
      expect(
        dialogue.questions.filter((q) => q.kind === "comprehension"),
      ).toHaveLength(2);
      expect(
        dialogue.questions.filter((q) => q.kind === "meaning"),
      ).toHaveLength(1);
      const question = dialogue.questions.find((q) => q.kind === "cloze")!;
      expect(question.prompt).toMatch(/^Điền đúng từ vừa nghe: /);
      const restored = question.prompt
        .replace(/^Điền đúng từ vừa nghe: /, "")
        .replace("____", question.accepted[0]);
      expect(dialogue.lines.some((line) => line.en.includes(restored))).toBe(
        true,
      );
      expect(dialogue.reply).toBeTruthy();
    }
  });
});
