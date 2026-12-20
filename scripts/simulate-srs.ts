/**
 * Offline 90-day SRS policy simulator for Jeongyeon audit (docs-audit/audit-2.md).
 *
 * Usage (Node 22+):
 *   node --experimental-strip-types scripts/simulate-srs.ts
 *
 * Uses a deterministic seeded PRNG and an exponential forgetting curve
 * R(t, S) = exp(-t / S) to compare four scheduling policies across three
 * learner profiles (steady, 7-day break, weekend binge).
 *
 * NOTE: Memory parameters (initial stability, stability growth, lapse decay)
 * are synthetic modeling assumptions, NOT fitted to real Jeongyeon learner logs.
 */

const DAY_MS = 86_400_000;
const SIM_DAYS = 90;
const SESSION_TASK_LIMIT = 40;
const SESSION_BUDGET_SEC = 20 * 60;
const DAILY_NEW_WORDS = 5;
const SKILLS_PER_WORD = 6; // skills 0..5
const SECONDS_PER_SKILL = [15, 30, 25, 40, 30, 90];
const BASE_INTERVALS = [1, 3, 7, 14, 30];

type PolicyId = "current" | "oldest-first" | "backlog-capped" | "fsrs-like";
type ProfileId = "steady" | "break-7d" | "binge-weekend";

type Card = {
  key: string;
  wordId: number;
  skill: number;
  // Scheduler state
  dueDay: number;
  lastDay: number;
  step: number;
  plannedInterval: number;
  consecutiveLapses: number;
  cleanDelayedDays: number;
  // FSRS-like scheduler stability (days)
  schedStability: number;
  // Ground-truth simulated learner memory (hidden from scheduler)
  trueStability: number;
  trueLastReviewDay: number;
  reviews: number;
  lapses: number;
};

type WordRecord = {
  wordId: number;
  enrolledDay: number;
  pendingSkills: number[];
};

type SimMetrics = {
  profile: ProfileId;
  policy: PolicyId;
  enrolledWords: number;
  totalReviews: number;
  avgReviewsPerActiveDay: number;
  maxDailyReviews: number;
  peakBacklog: number;
  endBacklog: number;
  maxOverdueDaysSeen: number;
  starvedAtEndCount: number; // overdue >= 14d at day 90
  sessionPassRate: number;
  meanRetentionDay90: number;
  retainedCardsDay90: number; // R >= 0.80 at day 90
  totalCardsDay90: number;
};

function makeRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function sessionsForDay(profile: ProfileId, dayIndex: number): number {
  if (profile === "steady") return 1;
  if (profile === "break-7d") {
    // Days 30..36 (7 days) skipped; steady otherwise
    return dayIndex >= 30 && dayIndex < 37 ? 0 : 1;
  }
  // binge-weekend: 0 sessions Mon-Fri, 3 sessions Sat & Sun
  const weekday = dayIndex % 7;
  return weekday === 5 || weekday === 6 ? 3 : 0;
}

/**
 * Standard FSRS-like forgetting curve where stability S is the interval (days)
 * at which retrievability R drops to 90%: R(t, S) = 0.9^(t / S).
 */
function retrievability(elapsedDays: number, stability: number): number {
  if (elapsedDays <= 0) return 1;
  return Math.pow(0.9, elapsedDays / Math.max(0.25, stability));
}

function updateTrueMemory(
  card: Card,
  dayIndex: number,
  passed: boolean,
): void {
  const elapsed = Math.max(0.5, dayIndex - card.trueLastReviewDay);
  const r = retrievability(elapsed, card.trueStability);
  if (passed) {
    // Spacing effect: recalling at lower R (desirable difficulty) boosts stability more
    const spacingBoost = 1 + 1.8 * (1 - r) + 0.45;
    card.trueStability = Math.min(365, card.trueStability * spacingBoost);
  } else {
    card.trueStability = Math.max(0.8, card.trueStability * 0.35);
  }
  card.trueLastReviewDay = dayIndex;
}

function nextScheduledInterval(
  policy: PolicyId,
  card: Card,
  passed: boolean,
  dayIndex: number,
): { step: number; interval: number; schedStability: number } {
  if (policy === "fsrs-like") {
    const elapsed = Math.max(1, dayIndex - card.lastDay);
    const estR = retrievability(elapsed, card.schedStability);
    const nextS = passed
      ? Math.min(365, card.schedStability * (1 + 1.8 * (1 - estR) + 0.45))
      : Math.max(1.0, card.schedStability * 0.35);
    // Since R(t, S) = 0.9^(t/S), scheduling at t = round(nextS) targets R = 90%
    const interval = Math.max(1, Math.min(180, Math.round(nextS)));
    return {
      step: Math.min(4, passed ? card.step + 1 : Math.max(0, card.step - 1)),
      interval,
      schedStability: nextS,
    };
  }

  // Jeongyeon core.ts rules (SRS-1 soft mature lapse + matureReviewInterval 30->60->90->180)
  if (!passed) {
    const lapseStep = card.step >= 3 ? Math.max(1, card.step - 2) : 0;
    return {
      step: lapseStep,
      interval: BASE_INTERVALS[lapseStep],
      schedStability: card.schedStability,
    };
  }

  const nextStep = Math.min(card.step + 1, 4);
  if (nextStep < 4) {
    return {
      step: nextStep,
      interval: BASE_INTERVALS[nextStep],
      schedStability: card.schedStability,
    };
  }

  // Step 4 mature progression (matches src/core.ts:708-760)
  const elapsed = dayIndex - card.lastDay;
  let interval = 30;
  if (card.step === 4 && card.cleanDelayedDays >= 3 && elapsed >= 30) {
    if (card.plannedInterval >= 90 && elapsed >= 90) interval = 180;
    else if (card.plannedInterval >= 60 && elapsed >= 60) interval = 90;
    else if (card.plannedInterval >= 30 && elapsed >= 30) interval = 60;
  }
  return {
    step: 4,
    interval,
    schedStability: card.schedStability,
  };
}

function simulate(profile: ProfileId, policy: PolicyId): SimMetrics {
  const rng = makeRng(20261220);
  const cards = new Map<string, Card>();
  const words: WordRecord[] = [];
  let nextWordId = 1;

  let totalReviews = 0;
  let totalPasses = 0;
  let activeDays = 0;
  let maxDailyReviews = 0;
  let peakBacklog = 0;
  let maxOverdueDaysSeen = 0;

  for (let dayIndex = 0; dayIndex < SIM_DAYS; dayIndex++) {
    const numSessions = sessionsForDay(profile, dayIndex);

    // Measure start-of-day backlog
    const startDue = [...cards.values()].filter((c) => c.dueDay <= dayIndex);
    if (startDue.length > peakBacklog) peakBacklog = startDue.length;
    for (const c of startDue) {
      const overdue = dayIndex - c.dueDay;
      if (overdue > maxOverdueDaysSeen) maxOverdueDaysSeen = overdue;
    }

    if (numSessions === 0) continue;
    activeDays++;
    let enrolledToday = 0;
    let reviewsToday = 0;

    for (let s = 0; s < numSessions; s++) {
      const dueNow = [...cards.values()].filter((c) => c.dueDay <= dayIndex);
      const backlogOverflow = dueNow.length > SESSION_TASK_LIMIT;

      // Sort due cards according to policy
      dueNow.sort((a, b) => {
        if (policy === "current") {
          // SRS-2: newest-due-first when dueNow > 40, oldest-first otherwise
          return (
            (backlogOverflow ? b.dueDay - a.dueDay : a.dueDay - b.dueDay) ||
            a.key.localeCompare(b.key)
          );
        }
        if (policy === "fsrs-like") {
          // Prioritize cards closest to forgetting threshold (highest retrievability among due,
          // capped so cards > 14d overdue get mixed in)
          const rA = retrievability(dayIndex - a.lastDay, a.schedStability);
          const rB = retrievability(dayIndex - b.lastDay, b.schedStability);
          return rB - rA || a.key.localeCompare(b.key);
        }
        // oldest-first & backlog-capped: oldest due first
        return a.dueDay - b.dueDay || a.key.localeCompare(b.key);
      });

      let usedTasks = 0;
      let usedSec = 0;
      const fits = (skills: number[]) =>
        usedTasks + skills.length <= SESSION_TASK_LIMIT &&
        usedSec + skills.reduce((acc, sk) => acc + SECONDS_PER_SKILL[sk], 0) <=
          SESSION_BUDGET_SEC;

      // 1. Admit due reviews
      const plannedReviews: Card[] = [];
      for (const card of dueNow) {
        if (!fits([card.skill]) && usedTasks > 0) break;
        plannedReviews.push(card);
        usedTasks++;
        usedSec += SECONDS_PER_SKILL[card.skill];
      }
      const remainingReviews = dueNow.length - plannedReviews.length;

      // 2. Admit continuing skills of enrolled words (only if no remaining reviews)
      const plannedContinuing: { word: WordRecord; skill: number }[] = [];
      let remainingContinuing = 0;
      if (remainingReviews === 0) {
        const allContinuing: { word: WordRecord; skill: number }[] = [];
        for (const w of words) {
          for (const sk of w.pendingSkills) {
            allContinuing.push({ word: w, skill: sk });
          }
        }
        for (const item of allContinuing) {
          if (!fits([item.skill]) && usedTasks > 0) break;
          plannedContinuing.push(item);
          usedTasks++;
          usedSec += SECONDS_PER_SKILL[item.skill];
        }
        remainingContinuing = allContinuing.length - plannedContinuing.length;
      }

      // 3. Admit new words (SRS-3: 2 initial skills/word)
      const plannedFresh: WordRecord[] = [];
      if (remainingReviews === 0 && remainingContinuing === 0) {
        let freshLimit = Math.max(0, DAILY_NEW_WORDS - enrolledToday);
        if (policy === "backlog-capped" || policy === "fsrs-like") {
          // Throttle new words aggressively when due queue is heavy
          if (dueNow.length > 25) freshLimit = 0;
          else if (dueNow.length > 15) freshLimit = Math.min(freshLimit, 2);
        } else {
          // Current & oldest-first: src/session-planning.ts:141
          freshLimit = Math.min(
            freshLimit,
            dueNow.length > 20 ? 2 : DAILY_NEW_WORDS,
          );
        }
        for (let i = 0; i < freshLimit; i++) {
          const initSkills = [0, 1];
          if (!fits(initSkills)) break;
          const word: WordRecord = {
            wordId: nextWordId++,
            enrolledDay: dayIndex,
            pendingSkills: [2, 3, 4, 5],
          };
          plannedFresh.push(word);
          words.push(word);
          enrolledToday++;
          usedTasks += initSkills.length;
          usedSec += initSkills.reduce(
            (acc, sk) => acc + SECONDS_PER_SKILL[sk],
            0,
          );
        }
      }

      // Execute reviews
      for (const card of plannedReviews) {
        const elapsed = Math.max(0.5, dayIndex - card.trueLastReviewDay);
        const r = retrievability(elapsed, card.trueStability);
        const passed = rng() < r;
        totalReviews++;
        reviewsToday++;
        card.reviews++;
        if (passed) {
          totalPasses++;
          card.consecutiveLapses = 0;
          if (elapsed >= 1) card.cleanDelayedDays++;
        } else {
          card.lapses++;
          card.consecutiveLapses++;
          card.cleanDelayedDays = 0;
        }
        updateTrueMemory(card, dayIndex, passed);
        const next = nextScheduledInterval(policy, card, passed, dayIndex);
        card.step = next.step;
        card.plannedInterval = next.interval;
        card.schedStability = next.schedStability;
        card.lastDay = dayIndex;
        card.dueDay = dayIndex + next.interval;
      }

      // Execute continuing skills
      for (const item of plannedContinuing) {
        item.word.pendingSkills = item.word.pendingSkills.filter(
          (sk) => sk !== item.skill,
        );
        const key = `${item.word.wordId}:${item.skill}`;
        const initialS = 2.5 + rng() * 1.5;
        cards.set(key, {
          key,
          wordId: item.word.wordId,
          skill: item.skill,
          dueDay: dayIndex + 1,
          lastDay: dayIndex,
          step: 0,
          plannedInterval: 1,
          consecutiveLapses: 0,
          cleanDelayedDays: 0,
          schedStability: 2.0,
          trueStability: initialS,
          trueLastReviewDay: dayIndex,
          reviews: 1,
          lapses: 0,
        });
        totalReviews++;
        totalPasses++;
        reviewsToday++;
      }

      // Execute fresh word introductions (2 initial skills)
      for (const word of plannedFresh) {
        for (const sk of [0, 1]) {
          const key = `${word.wordId}:${sk}`;
          const initialS = 2.5 + rng() * 1.5;
          cards.set(key, {
            key,
            wordId: word.wordId,
            skill: sk,
            dueDay: dayIndex + 1,
            lastDay: dayIndex,
            step: 0,
            plannedInterval: 1,
            consecutiveLapses: 0,
            cleanDelayedDays: 0,
            schedStability: 2.0,
            trueStability: initialS,
            trueLastReviewDay: dayIndex,
            reviews: 1,
            lapses: 0,
          });
          totalReviews++;
          totalPasses++;
          reviewsToday++;
        }
      }
    }

    if (reviewsToday > maxDailyReviews) maxDailyReviews = reviewsToday;
  }

  // Day 90 evaluation
  const allCards = [...cards.values()];
  const endDue = allCards.filter((c) => c.dueDay <= SIM_DAYS);
  const starvedAtEndCount = endDue.filter(
    (c) => SIM_DAYS - c.dueDay >= 14,
  ).length;
  const retentions = allCards.map((c) =>
    retrievability(SIM_DAYS - c.trueLastReviewDay, c.trueStability),
  );
  const meanRetentionDay90 =
    retentions.reduce((a, b) => a + b, 0) / Math.max(1, retentions.length);
  const retainedCardsDay90 = retentions.filter((r) => r >= 0.8).length;

  return {
    profile,
    policy,
    enrolledWords: words.length,
    totalReviews,
    avgReviewsPerActiveDay: totalReviews / Math.max(1, activeDays),
    maxDailyReviews,
    peakBacklog,
    endBacklog: endDue.length,
    maxOverdueDaysSeen,
    starvedAtEndCount,
    sessionPassRate: totalPasses / Math.max(1, totalReviews),
    meanRetentionDay90,
    retainedCardsDay90,
    totalCardsDay90: allCards.length,
  };
}

const profiles: ProfileId[] = ["steady", "break-7d", "binge-weekend"];
const policies: PolicyId[] = [
  "current",
  "oldest-first",
  "backlog-capped",
  "fsrs-like",
];

const results: SimMetrics[] = [];
for (const profile of profiles) {
  for (const policy of policies) {
    results.push(simulate(profile, policy));
  }
}

console.log(
  "| Profile | Policy | Words | AvgRev/Day | PeakBacklog | EndBacklog | MaxOverdue(d) | Starved(>=14d) | PassRate | MeanR@D90 | Retained>=80% |",
);
console.log(
  "|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
);
for (const r of results) {
  console.log(
    `| ${r.profile} | ${r.policy} | ${r.enrolledWords} | ${r.avgReviewsPerActiveDay.toFixed(1)} | ${r.peakBacklog} | ${r.endBacklog} | ${r.maxOverdueDaysSeen} | ${r.starvedAtEndCount} | ${(r.sessionPassRate * 100).toFixed(1)}% | ${(r.meanRetentionDay90 * 100).toFixed(1)}% | ${r.retainedCardsDay90}/${r.totalCardsDay90} |`,
  );
}

// Keep unused constant referenced to document unit scale
void DAY_MS;
void SKILLS_PER_WORD;
