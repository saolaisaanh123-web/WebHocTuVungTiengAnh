import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { empty, contentKey, type Word } from "./core";
import { validatePracticeCollections } from "./practice-data";
import { grammarArticles } from "./grammar-data";
import {
  WRITING_LIMIT,
  applyWritingSuggestions,
  checkWritingLocally,
  makeWritingAttempt,
  validateWritingText,
  writingErrorCounts,
  writingRuleGrammarArticleId,
  writingRuleSources,
} from "./writing";

const word: Word = {
  id: "suggest",
  word: "suggest",
  meaning_vi: "đề xuất",
  example_en: "He suggested that I study English.",
  example_vi: "Anh ấy đề xuất tôi học tiếng Anh.",
};

describe("bounded, offline sentence feedback", () => {
  it("explains the requested suggest pattern, highlights actual source, and proposes a that clause", () => {
    const text = "He suggested me to study English.";
    const issues = checkWritingLocally(text);
    expect(issues).toHaveLength(1);
    expect(issues[0].category).toBe("verb-pattern");
    expect(text.slice(issues[0].start, issues[0].end)).toBe(
      "suggested me to study",
    );
    expect(issues[0].explanation).toContain("suggest + V-ing");
    expect(issues[0].example).toContain("He suggested that I study English.");
    expect(applyWritingSuggestions(text, issues)).toBe(
      "He suggested that I study English.",
    );
  });

  it.each([
    ["We discussed about the schedule.", "We discussed the schedule."],
    ["I look forward to meet you.", "I look forward to meeting you."],
    ["She enjoys to study English.", "She enjoys studying English."],
    ["I enjoy to travel.", "I enjoy traveling."],
    ["Despite of the rain, we went out.", "Despite the rain, we went out."],
    [
      "You should to confirm the appointment.",
      "You should confirm the appointment.",
    ],
    ["I'm agree with you.", "I agree with you."],
  ])("provides a narrow structural correction for %s", (text, expected) => {
    const issues = checkWritingLocally(text);
    expect(issues.length).toBeGreaterThan(0);
    expect(applyWritingSuggestions(text, issues)).toBe(expected);
    expect(issues.every((issue) => issue.explanation && issue.example)).toBe(
      true,
    );
  });

  it("accepts alternative correct structures without treating one reference sentence as the answer", () => {
    for (const text of [
      "He suggested studying English.",
      "He suggested that I should study English.",
      "He suggested that I study English.",
      "We had a discussion about the schedule.",
      "I look forward to the visit.",
      "He suggested me to a producer.",
      "The schedule runs from May to June.",
      "You ought to confirm it.",
      "We discussed about twenty cases.",
      "We discussed about 20 cases.",
      "We discussed about a dozen cases.",
      "We discussed about half the cases.",
      "We discussed about the same number of cases.",
      "We discussed about as many cases as we did last week.",
      "We discussed about as few cases as last week.",
      "We discussed about as much as I expected.",
      "We discussed about as little as possible.",
      "We discussed about double the usual number of cases.",
      "We discussed about another ten cases before lunch.",
      "We discussed about almost twice the usual number of cases.",
      "We discussed about noon whether to postpone the meeting.",
      "We discussed about midnight what we should do next.",
      "We discussed about the same time whether to cancel.",
      "We discussed about how many people to invite.",
      "I need a can to make a lantern.",
      "It is a must to visit the museum.",
      'The phrase "despite of" is wrong.',
      "The phrase 'despite of' is wrong.",
    ])
      expect(checkWritingLocally(text)).toEqual([]);
  });

  it("leaves uncertain discuss-about continuations unchanged and ungraded", () => {
    const text = "We discussed about double the usual number of cases.";
    const attempt = makeWritingAttempt(word, text);
    expect(attempt.status).toBe("ungraded");
    expect(attempt.issues).toEqual([]);
    expect(attempt).not.toHaveProperty("correctedText");
    expect(applyWritingSuggestions(text, attempt.issues)).toBe(text);
    expect(attempt.assessment.grammar).toBe("uncertain");
  });

  it.each([
    "In the cockpit, I looked forward to see the runway.",
    "At the front window, she looked forward to see the road ahead.",
    "He looks forward to see whether the path is clear.",
  ])(
    "does not turn literal forward + purpose into anticipation: %s",
    (text) => {
      const attempt = makeWritingAttempt(word, text);
      expect(attempt.issues).toEqual([]);
      expect(attempt.status).toBe("ungraded");
      expect(attempt.assessment.grammar).toBe("uncertain");
      expect(attempt).not.toHaveProperty("correctedText");
      expect(applyWritingSuggestions(text, attempt.issues)).toBe(text);
    },
  );

  it("limits look-forward advice to the intended anticipation meaning and still checks independent errors", () => {
    const anticipation = checkWritingLocally("I look forward to meet you.");
    expect(anticipation).toHaveLength(1);
    expect(anticipation[0].message).toContain("mong đợi");
    expect(anticipation[0].explanation.toLowerCase()).toContain("nếu");
    expect(
      applyWritingSuggestions("I look forward to meet you.", anticipation),
    ).toBe("I look forward to meeting you.");
    const literal =
      "In the cockpit, I looked forward to see the runway. I am agree with you.";
    const issues = checkWritingLocally(literal);
    expect(issues.map((issue) => issue.id.split(":")[0])).toEqual([
      "i-am-agree",
    ]);
    expect(applyWritingSuggestions(literal, issues)).toBe(
      "In the cockpit, I looked forward to see the runway. I agree with you.",
    );
  });

  it("retains modal-to detection with a clear pronoun subject and exact offsets", () => {
    const text =
      "Maybe they should to discuss the plan, but I need a can to make a lantern.";
    const issues = checkWritingLocally(text);
    expect(issues).toHaveLength(1);
    expect(text.slice(issues[0].start, issues[0].end)).toBe(" to");
    expect(applyWritingSuggestions(text, issues)).toBe(
      "Maybe they should discuss the plan, but I need a can to make a lantern.",
    );
  });

  it("never infers correctness or target usage from the absence of local matches", () => {
    const attempt = makeWritingAttempt(
      word,
      "Something not grammatical yesterday yes.",
    );
    expect(attempt.status).toBe("ungraded");
    expect(attempt.assessment).toEqual({
      grammar: "uncertain",
      usage: "uncertain",
      naturalness: "uncertain",
    });
    expect(attempt.summary).toContain("chưa thể xác nhận");
    expect(attempt.contentVersion).toBe(contentKey(word, 5));
    expect(attempt).not.toHaveProperty("independent");
  });

  it("keeps UTF-16 offsets correct and does not replace similar text elsewhere", () => {
    const text =
      "🙂 We discussed about art; our discussion about music was useful.";
    const issues = checkWritingLocally(text);
    expect(issues).toHaveLength(1);
    expect(text.slice(issues[0].start, issues[0].end)).toBe(" about");
    expect(applyWritingSuggestions(text, issues)).toBe(
      "🙂 We discussed art; our discussion about music was useful.",
    );
  });

  it("resolves multiple corrections using source offsets and ignores overlapping replacements", () => {
    const text = "I am agree, and you should to discuss about the plan.";
    const issues = checkWritingLocally(text);
    expect(issues).toHaveLength(3);
    expect(applyWritingSuggestions(text, issues)).toBe(
      "I agree, and you should discuss the plan.",
    );
    expect(
      issues.every(
        (issue, index) => !index || issue.start >= issues[index - 1].end,
      ),
    ).toBe(true);
  });

  it("preserves original and revised records under unique IDs and a parent link", () => {
    const original = makeWritingAttempt(
      word,
      "He suggested me to study English.",
    );
    const snapshot = structuredClone(original);
    const revised = makeWritingAttempt(
      word,
      original.correctedText!,
      original.id,
    );
    expect(original).toEqual(snapshot);
    expect(revised.id).not.toBe(original.id);
    expect(revised.parentId).toBe(original.id);
    expect(revised.status).toBe("ungraded");
    expect(original.status).toBe("issues");
    const state = empty();
    state.entries[word.id] = { word, origin: "personal", archived: false };
    state.writing = [original, revised];
    expect(() => validatePracticeCollections(state)).not.toThrow();
    expect(state.history).toEqual([]);
    expect(state.schedules).toEqual({});
  });

  it("counts affected attempts per category rather than duplicating repeated issues in a sentence", () => {
    const a = makeWritingAttempt(
      word,
      "We discuss about music and discuss about art.",
    );
    const b = makeWritingAttempt(word, "You should to study English.");
    expect(a.issues).toHaveLength(2);
    expect(writingErrorCounts([a, b])).toEqual([
      ["preposition", 1],
      ["verb-pattern", 1],
    ]);
  });

  it("rejects empty or oversized inputs without pretending they were checked", () => {
    expect(validateWritingText("   ")).toContain("Hãy viết");
    expect(validateWritingText("a".repeat(WRITING_LIMIT + 1))).toContain(
      "quá dài",
    );
    expect(() => makeWritingAttempt(word, "")).toThrow();
    expect(() =>
      makeWritingAttempt(word, "a".repeat(WRITING_LIMIT + 1)),
    ).toThrow();
    expect(checkWritingLocally("a".repeat(WRITING_LIMIT + 1))).toEqual([]);
  });
});

const reviewedPatternCases = [
  [
    "I avoid to drive during rush hour.",
    "I avoid driving during rush hour.",
    "avoid-infinitive",
  ],
  [
    "She avoids to swim alone.",
    "She avoids swimming alone.",
    "avoid-infinitive",
  ],
  [
    "We are considering to move closer to work.",
    "We are considering moving closer to work.",
    "consider-infinitive",
  ],
  [
    "She denied to damage the fence.",
    "She denied damaging the fence.",
    "deny-infinitive",
  ],
  [
    "Would you mind to wait outside?",
    "Would you mind waiting outside?",
    "mind-infinitive",
  ],
  ["I don't mind to help you.", "I don't mind helping you.", "mind-infinitive"],
  [
    "I need to finish to write this report.",
    "I need to finish writing this report.",
    "finish-infinitive",
  ],
  [
    "They let me to borrow a laptop.",
    "They let me borrow a laptop.",
    "let-object-to",
  ],
  [
    "The teacher made us to wait outside.",
    "The teacher made us wait outside.",
    "make-causative-to",
  ],
  [
    "The nurse advised me rest.",
    "The nurse advised me to rest.",
    "advise-object-bare",
  ],
  [
    "They allowed us leave early.",
    "They allowed us to leave early.",
    "allow-object-bare",
  ],
  [
    "The city permitted them install solar panels.",
    "The city permitted them to install solar panels.",
    "permit-object-bare",
  ],
  [
    "The librarian encourages them read aloud.",
    "The librarian encourages them to read aloud.",
    "encourage-object-bare",
  ],
  [
    "Our plans depend of the weather.",
    "Our plans depend on the weather.",
    "depend-of",
  ],
  ["It depends of your budget.", "It depends on your budget.", "depend-of"],
  [
    "This team is capable to repair the trail.",
    "This team is capable of repairing the trail.",
    "capable-infinitive",
  ],
  [
    "She hopes to succeed to solve the problem.",
    "She hopes to succeed in solving the problem.",
    "succeed-infinitive",
  ],
  [
    "She is interested in to learn more.",
    "She is interested in learning more.",
    "interested-in-to",
  ],
  [
    "He is responsible for to check the figures.",
    "He is responsible for checking the figures.",
    "responsible-for-to",
  ],
  [
    "She is good at to solve problems.",
    "She is good at solving problems.",
    "good-at-to",
  ],
  [
    "They are capable of to repair it.",
    "They are capable of repairing it.",
    "capable-of-to",
  ],
  [
    "I concentrate on to finish this report.",
    "I concentrate on finishing this report.",
    "concentrate-on-to",
  ],
  [
    "She insisted on to check the figures.",
    "She insisted on checking the figures.",
    "insist-on-to",
  ],
  [
    "We succeeded in to reduce food waste.",
    "We succeeded in reducing food waste.",
    "succeed-in-to",
  ],
  [
    "She refused to signing the agreement.",
    "She refused to sign the agreement.",
    "refuse-to-gerund",
  ],
  [
    "They offered to helping us move.",
    "They offered to help us move.",
    "offer-to-gerund",
  ],
  [
    "We decided to taking the earlier flight.",
    "We decided to take the earlier flight.",
    "decide-to-gerund",
  ],
  [
    "They hope to visiting us next month.",
    "They hope to visit us next month.",
    "hope-to-gerund",
  ],
  ["I want to learning English.", "I want to learn English.", "want-to-gerund"],
  [
    "Please explain me the process.",
    "Please explain to me the process.",
    "explain-recipient",
  ],
  [
    "I listen music while cooking.",
    "I listen to music while cooking.",
    "listen-object",
  ],
  [
    "Please listen the speaker carefully.",
    "Please listen to the speaker carefully.",
    "listen-object",
  ],
  [
    "I enjoy to cook for my friends.",
    "I enjoy cooking for my friends.",
    "enjoy-infinitive",
  ],
] as const;

describe("reviewed high-confidence writing constructions", () => {
  it.each(reviewedPatternCases)(
    "repairs only the identified construction: %s",
    (original, corrected, ruleId) => {
      const issues = checkWritingLocally(original);
      expect(issues).toHaveLength(1);
      expect(issues[0].id.split(":")[0]).toBe(ruleId);
      expect(original.slice(issues[0].start, issues[0].end)).not.toBe("");
      expect(applyWritingSuggestions(original, issues)).toBe(corrected);
      expect(issues[0].explanation.length).toBeGreaterThan(30);
      expect(issues[0].example).toBeTruthy();
      expect(writingRuleSources(issues[0]).length).toBeGreaterThan(0);
      // A repaired construction is never a certificate for the rest of a sentence.
      const revised = makeWritingAttempt(word, corrected);
      expect(revised.status).toBe("ungraded");
      expect(revised.assessment.grammar).toBe("uncertain");
    },
  );

  it.each([
    "I made up my mind to leave.",
    "I changed my mind to avoid wasting time.",
    "She has a mind to study abroad.",
    "Would you mind waiting outside?",
    "I don't mind helping you.",
    "They made her a finish to write home about.",
    "God made us to help others.",
    "The sculptor made her to order.",
    "We were made to wait outside.",
    "The teacher made us wait outside.",
    "They made it to work on time.",
    "They made her work to earn money.",
    "The coach helped us to swim.",
    "The coach helped us swim.",
    "They let me borrow a laptop.",
    "The school encourages reading.",
    "The rules allow parking here.",
    "They encouraged her work.",
    "They permitted her study to continue.",
    "They allowed her play to be performed.",
    "Our plans depend on the weather.",
    "It depends what you mean.",
    "It depends whether they agree.",
    "It depends, of course, on the budget.",
    "It depends of course on the budget.",
    "It depends of necessity on external funding.",
    "The team is capable of work.",
    "The team is capable of repairing the trail.",
    "She is able to repair it.",
    "He succeeded to the throne.",
    "He succeeded his father as director.",
    "She succeeded in solving the problem.",
    "I was interested to hear the news.",
    "We are interested in renting a studio.",
    "I am responsible to the director for the budget.",
    "I am responsible for the work.",
    "He is good at work.",
    "She insisted that every volunteer wear a vest.",
    "I recommend you to read the report.",
    "I recommend reading the report.",
    "They recommended a reliable mechanic to me.",
    "She hopes that I pass the exam.",
    "I offered to help them move.",
    "They made an offer to Reading Football Club.",
    "I offered to Reading Football Club.",
    "They sent the refuse to Reading for recycling.",
    "I refused to sign the agreement.",
    "I decided against taking the train.",
    "I decided to take the train.",
    "I want to learn English.",
    "She wants the cooking to be finished by six.",
    "I like to cook for my friends.",
    "I like cooking for my friends.",
    "I remember to call her every week.",
    "I remember calling her last week.",
    "I stopped to read the sign.",
    "I stopped reading the sign.",
    "I prefer to work at home.",
    "I prefer working at home.",
    "I am listening for the alarm.",
    "Please listen carefully.",
    "I listened to the podcast.",
    "Please explain the process to me.",
    "Can you explain me to someone who has never met me?",
    "They explain me the way they explain everyone else.",
    'The incorrect example is "I avoid to drive during rush hour."',
    "The phrase ‘capable to repair’ needs checking.",
    "They wrote `depends of the weather` on the board.",
    "The phrase 'interested in to learn' is an example of an error.",
  ])(
    "does not rewrite a valid alternative, noun, quote, or ambiguous case: %s",
    (text) => {
      const attempt = makeWritingAttempt(word, text);
      expect(attempt.issues).toEqual([]);
      expect(attempt.status).toBe("ungraded");
      expect(attempt.assessment).toEqual({
        grammar: "uncertain",
        usage: "uncertain",
        naturalness: "uncertain",
      });
      expect(attempt).not.toHaveProperty("correctedText");
    },
  );

  it("uses only reference URLs already recorded in reviewed usage/grammar datasets", () => {
    const urls = new Set<string>();
    for (const folder of ["usage", "grammar"]) {
      for (const file of readdirSync(
        new URL(`../data/${folder}/`, import.meta.url),
      ).filter((name) => name.endsWith(".json"))) {
        const rows = JSON.parse(
          readFileSync(
            new URL(`../data/${folder}/${file}`, import.meta.url),
            "utf8",
          ),
        );
        for (const row of rows)
          for (const source of row.sources || []) urls.add(source.url);
      }
    }
    const cases = [
      ...reviewedPatternCases.map(([original]) => original),
      "He suggested me to study English.",
      "We discussed about the schedule.",
      "I look forward to meet you.",
      "Despite of the rain, we went out.",
      "You should to confirm the appointment.",
      "I'm agree with you.",
    ];
    for (const text of cases) {
      for (const issue of checkWritingLocally(text)) {
        const sources = writingRuleSources(issue);
        expect(sources.length).toBeGreaterThan(0);
        for (const source of sources) {
          expect(urls.has(source.url), `${issue.id}: ${source.url}`).toBe(true);
          expect(source.url).toMatch(
            /^https:\/\/(?:www\.oxfordlearnersdictionaries\.com|learnenglish\.britishcouncil\.org)\//,
          );
        }
      }
    }
    expect(writingRuleSources({ id: "unknown-old-rule:0" })).toEqual([]);
  });

  it("keeps multiple Unicode source spans and the existing learner history format intact", () => {
    const original =
      "🙂 I avoid to drive. She is capable to repair it, but I am agree.";
    const attempt = makeWritingAttempt(word, original);
    expect(attempt.issues).toHaveLength(3);
    expect(attempt.correctedText).toBe(
      "🙂 I avoid driving. She is capable of repairing it, but I agree.",
    );
    for (const issue of attempt.issues) {
      expect(original.slice(issue.start, issue.end)).not.toBe("");
      expect(issue.start).toBeGreaterThanOrEqual(3);
    }
    const state = empty();
    state.entries[word.id] = { word, origin: "personal", archived: false };
    state.writing = [attempt];
    expect(() =>
      validatePracticeCollections(JSON.parse(JSON.stringify(state))),
    ).not.toThrow();
    expect(state.history).toEqual([]);
    expect(state.schedules).toEqual({});
  });

  it("maps grammar-backed writing rules to valid offline in-app grammar articles (IMP-L3)", () => {
    const validIds = new Set(grammarArticles.map((article) => article.id));
    const samples: [string, string][] = [
      ["avoid-infinitive:0", "gerunds-infinitives"],
      ["look-forward-gerund:0", "gerunds-infinitives"],
      ["despite-of:0", "linking-words"],
      ["modal-to:0", "modal-permission-obligation"],
      ["good-at-to:0", "verb-adjective-prepositions"],
      ["depend-of:0", "verb-adjective-prepositions"],
    ];
    for (const [issueId, expectedArticleId] of samples) {
      const resolved = writingRuleGrammarArticleId({ id: issueId });
      expect(resolved).toBe(expectedArticleId);
      expect(validIds.has(resolved!)).toBe(true);
    }
    expect(
      writingRuleGrammarArticleId({ id: "unknown-rule:0" }),
    ).toBeUndefined();
  });
});
