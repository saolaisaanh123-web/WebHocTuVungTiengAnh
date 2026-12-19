import { contentKey, type Word } from "./core";
import type {
  WritingAttempt,
  WritingIssue,
  WritingCategory,
} from "./practice-data";

export const WRITING_LIMIT = 1000;
export const writingCategories: Record<WritingCategory, string> = {
  "verb-pattern": "Cấu trúc động từ",
  agreement: "Hòa hợp chủ ngữ và động từ",
  spelling: "Chính tả",
  preposition: "Giới từ",
  tense: "Thì và chia động từ",
  article: "Mạo từ",
  "word-order": "Trật tự từ",
  "word-choice": "Nghĩa và cách dùng từ",
  naturalness: "Cách diễn đạt",
  other: "Lỗi khác",
};

type Rule = {
  id: string;
  pattern: RegExp;
  category: WritingCategory;
  message: string;
  explanation: string;
  example: string;
  replace: (match: RegExpExecArray) => string;
  focus?: (match: RegExpExecArray) => [number, number];
  skip?: (match: RegExpExecArray, text: string) => boolean;
};
const subjects: Record<string, string> = {
  me: "I",
  you: "you",
  him: "he",
  her: "she",
  us: "we",
  them: "they",
};
const gerunds: Record<string, string> = {
  see: "seeing",
  meet: "meeting",
  hear: "hearing",
  receive: "receiving",
  visit: "visiting",
  learn: "learning",
  speak: "speaking",
  join: "joining",
  attend: "attending",
  discuss: "discussing",
  study: "studying",
  read: "reading",
  work: "working",
  play: "playing",
  travel: "traveling",
  swim: "swimming",
  drive: "driving",
  move: "moving",
  write: "writing",
  cook: "cooking",
  clean: "cleaning",
  damage: "damaging",
  rent: "renting",
  order: "ordering",
  finish: "finishing",
  repair: "repairing",
  solve: "solving",
  reduce: "reducing",
  sign: "signing",
  help: "helping",
  go: "going",
  take: "taking",
  make: "making",
  do: "doing",
  be: "being",
  have: "having",
  use: "using",
  wait: "waiting",
  call: "calling",
  start: "starting",
  stop: "stopping",
  confirm: "confirming",
  schedule: "scheduling",
  book: "booking",
  apply: "applying",
  accept: "accepting",
  complete: "completing",
  save: "saving",
  check: "checking",
  listen: "listening",
  talk: "talking",
  run: "running",
  leave: "leaving",
  arrive: "arriving",
  install: "installing",
  rest: "resting",
  borrow: "borrowing",
};
// This is a reviewed spelling table, not an automatic inflection engine.
// Unknown verbs remain outside the checker instead of receiving guessed forms.
const baseVerbs = Object.keys(gerunds).join("|");
const infinitives = Object.fromEntries(
  Object.entries(gerunds).map(([base, gerund]) => [gerund, base]),
);
const ingVerbs = Object.keys(infinitives).join("|");
const preserveCase = (source: string, value: string) =>
  /^[A-Z]/.test(source) ? value[0].toUpperCase() + value.slice(1) : value;

// About may introduce an approximate quantity or an independent time/place
// adjunct. A regex cannot reliably distinguish all of those from a topic.
// Only correct the small set of clearly topic-like noun phrases below; an
// unrecognized continuation remains ungraded, not a grammar endorsement.
const clearDiscussTopic =
  /^(?:(?:the|this|that|these|those|my|your|his|her|our|their)\s+)?(?:schedules?|plans?|budgets?|projects?|problems?|issues?|proposals?|reports?|results?|options?|ideas?|decisions?|polic(?:y|ies)|work|art|music|politics)\b/i;
const rules: Rule[] = [
  {
    id: "suggest-object-infinitive",
    pattern:
      /\b(suggest(?:s|ed|ing)?)\s+(me|you|him|her|us|them)\s+to\s+(study|read|work|play|travel|swim|see|meet|learn|visit|speak|go|take|make|do|be|have|use|try|wait|call|write|start|stop|confirm|schedule|book|apply|accept|help|discuss)\b/gi,
    category: "verb-pattern",
    message: "Kiểm tra cấu trúc suggest + người + to + động từ.",
    explanation:
      "Trong nghĩa đề xuất một hành động, suggest không đi với tân ngữ chỉ người rồi to + động từ. Có thể dùng suggest + V-ing hoặc suggest + that + chủ ngữ + động từ nguyên thể. Gợi ý dưới đây dùng mệnh đề that; hãy kiểm tra lại ý và thì trong ngữ cảnh của bạn.",
    example:
      "He suggested that I study English. / He suggested studying English.",
    replace: (m) => `${m[1]} that ${subjects[m[2].toLowerCase()]} ${m[3]}`,
  },
  {
    id: "discuss-about",
    pattern: /\b(discuss(?:es|ed|ing)?)(\s+about)\b/gi,
    category: "preposition",
    message: "Discuss nhận chủ đề trực tiếp, thường không thêm about.",
    explanation:
      "Khi about chỉ có ý nối discuss với chủ đề, dùng discuss + chủ đề hoặc talk about + chủ đề. About vẫn có thể mang nghĩa xấp xỉ hay thuộc trạng ngữ thời gian, nên không phải cứ thấy discuss và about đứng cạnh nhau là sai. Bộ kiểm tra chỉ gợi ý sửa một số cụm chủ đề rõ ràng; không áp dụng cho danh từ discussion about.",
    example: "We discussed the schedule. / We talked about the schedule.",
    replace: () => "",
    focus: (m) => [m[1].length, m[0].length],
    // A positive scope avoids endlessly extending an incomplete blacklist of
    // quantities (double, another ten, almost twice...) and time expressions.
    skip: (m, text) =>
      !clearDiscussTopic.test(text.slice(m.index! + m[0].length).trimStart()),
  },
  {
    id: "look-forward-gerund",
    pattern:
      /\b(look(?:s|ed|ing)?\s+forward\s+to)\s+(meet|hear|receive|visit|learn|speak|join|attend|discuss)\s+(you|him|her|us|them|the|a|an|my|your|our|their|more)\b/gi,
    category: "verb-pattern",
    message: "Nếu nghĩa là “mong đợi”, sau look forward to dùng V-ing.",
    explanation:
      "Nếu bạn muốn diễn đạt sự mong đợi, to trong look forward to là giới từ; động từ theo sau dùng V-ing. Hãy kiểm tra ý nghĩa trước khi dùng gợi ý: look forward còn có thể là nhìn về phía trước, với to + động từ chỉ mục đích. Bộ kiểm không tự sửa look forward to see vì chưa phân biệt chắc hai cách hiểu đó.",
    example:
      "I look forward to meeting you. / We look forward to hearing your ideas.",
    // Perception with see can also describe a literal direction followed by a
    // purpose infinitive. Without parsing intent, leaving it ungraded is safer
    // than changing the learner's meaning to anticipation.
    replace: (m) => `${m[1]} ${gerunds[m[2].toLowerCase()]} ${m[3]}`,
  },
  {
    id: "enjoy-infinitive",
    pattern: new RegExp(
      `\\b(enjoy(?:s|ed|ing)?)\\s+to\\s+(${baseVerbs})\\b`,
      "gi",
    ),
    category: "verb-pattern",
    message: "Enjoy thường đi với V-ing, không dùng to + động từ.",
    explanation:
      "Khi diễn tả thích làm một việc, dùng enjoy + V-ing. Câu gợi ý chỉ thay cấu trúc này và chưa xác nhận các phần còn lại.",
    example: "I enjoy reading. / She enjoys learning English.",
    replace: (m) => `${m[1]} ${gerunds[m[2].toLowerCase()]}`,
  },
  {
    id: "despite-of",
    pattern: /\bdespite\s+of\b/gi,
    category: "preposition",
    message: "Không dùng of ngay sau despite trong cấu trúc này.",
    explanation:
      "Dùng despite + danh từ/V-ing, hoặc in spite of + danh từ/V-ing. Chưa kiểm tra được toàn bộ thành phần sau giới từ.",
    example:
      "Despite the rain, we went out. / In spite of the rain, we went out.",
    replace: (m) => preserveCase(m[0], "despite"),
  },
  {
    id: "modal-to",
    pattern:
      /\b(I|you|he|she|it|we|they)(\s+)(can|could|must|should|would|may|might)(\s+to)\s+(study|read|work|play|travel|swim|see|meet|learn|visit|speak|go|take|make|do|be|have|use|try|wait|call|write|start|stop|confirm|schedule|book|apply|accept|help|discuss)\b/gi,
    category: "verb-pattern",
    message:
      "Sau động từ khuyết thiếu này, dùng động từ nguyên thể không có to.",
    explanation:
      "Can, could, must, should, would, may và might đi với động từ nguyên thể không to. Quy tắc không áp dụng cho have to, ought to hoặc used to.",
    example: "You should confirm the appointment. / I can help you.",
    replace: () => "",
    focus: (m) => {
      const start = m[1].length + m[2].length + m[3].length;
      return [start, start + m[4].length];
    },
  },
  {
    id: "i-am-agree",
    pattern: /\b(I\s+am|I['’]m)\s+agree\b/g,
    category: "verb-pattern",
    message: "Agree là động từ; trong mẫu I agree không cần am.",
    explanation:
      "Dùng I agree để nói tôi đồng ý. Có thể dùng I am in agreement nhưng đó là một cấu trúc khác. Chưa đánh giá các mệnh đề khác trong câu.",
    example: "I agree with you. / I agree that we should wait.",
    replace: () => "I agree",
  },
];

// Every added pattern is deliberately narrower than its reference article.
// In particular, no rule rewrites all "to" after a verb, treats all -ing words
// as verbs, or judges meaning/naturalness from matching this small inventory.
for (const { id, verb, label, explanation, example } of [
  {
    id: "avoid-infinitive",
    verb: "avoid(?:s|ed|ing)?",
    label: "avoid",
    explanation:
      "Khi muốn nói tránh làm một việc, dùng avoid + V-ing, không dùng avoid + to + động từ. Câu gợi ý chỉ sửa mẫu này, chưa xác nhận các phần khác.",
    example:
      "I avoid driving during rush hour. / We avoid ordering food too late.",
  },
  {
    id: "consider-infinitive",
    verb: "consider(?:s|ed|ing)?",
    label: "consider",
    explanation:
      "Nếu ý là cân nhắc thực hiện một hành động, dùng consider + V-ing. Đây khác với consider somebody/something (to be) + bổ ngữ khi nhận định về người hoặc vật; bộ kiểm không sửa mẫu đó.",
    example: "We are considering moving closer to work.",
  },
  {
    id: "deny-infinitive",
    verb: "deny|denies|denied|denying",
    label: "deny",
    explanation:
      "Nếu ý là phủ nhận mình đã làm một việc, dùng deny + V-ing. Nếu ý là từ chối sẽ làm, hãy xem lại từ vựng: refuse + to + động từ mang nghĩa khác. Không tự đổi deny thành refuse vì có thể làm thay đổi ý.",
    example: "She denied damaging the fence. / She refused to sign the form.",
  },
]) {
  rules.push({
    id,
    pattern: new RegExp(`\\b(${verb})\\s+to\\s+(${baseVerbs})\\b`, "gi"),
    category: "verb-pattern",
    message: `Kiểm tra ${label} + to + động từ trong nghĩa này.`,
    explanation,
    example,
    replace: (m) => `${m[1]} ${gerunds[m[2].toLowerCase()]}`,
  });
}

rules.push(
  {
    id: "mind-infinitive",
    // A noun such as "my mind to leave" is not this verb construction.
    pattern: new RegExp(
      `\\b((?:(?:would|could|do|does|did)\\s+(?:you|he|she|we|they)|(?:I|you|he|she|we|they)\\s+(?:do\\s+not|does\\s+not|did\\s+not|don't|doesn't|didn't|wouldn't|would\\s+not))\\s+)(mind)\\s+to\\s+(${baseVerbs})\\b`,
      "gi",
    ),
    category: "verb-pattern",
    message:
      "Khi mind mang nghĩa ngại hoặc phiền, hành động theo sau dùng V-ing.",
    explanation:
      "Dùng Would you mind doing…? hoặc I don't mind doing… Trong mẫu này mind là động từ. Danh từ mind trong make up my mind to do có cấu trúc khác và không bị sửa theo quy tắc này.",
    example: "Would you mind waiting outside? / I don't mind helping you.",
    replace: (m) => `${m[2]} ${gerunds[m[3].toLowerCase()]}`,
    focus: (m) => [m[1].length, m[0].length],
  },
  {
    id: "finish-infinitive",
    // Require an overt pronoun subject so "a finish to write home about"
    // and other noun uses do not become false verb corrections.
    pattern:
      /\b((?:I|you|he|she|we|they)\s+(?:(?:will|must|should|can|could|would|may|might|have|has|had|need\s+to|want\s+to)\s+)?)(finish(?:es|ed|ing)?)\s+to\s+(write|read|cook|clean|complete|study)\b/gi,
    category: "verb-pattern",
    message: "Nếu ý là làm xong một hành động, dùng finish + V-ing.",
    explanation:
      "Khi động từ sau finish gọi tên công việc được hoàn thành, dùng dạng -ing. Bộ kiểm chỉ nhận một số hành động với chủ ngữ rõ ràng, không kết luận mọi từ to ở gần finish đều sai.",
    example:
      "I need to finish writing this report. / Have you finished reading the book?",
    replace: (m) => `${m[2]} ${gerunds[m[3].toLowerCase()]}`,
    focus: (m) => [m[1].length, m[0].length],
  },
  {
    id: "let-object-to",
    pattern: new RegExp(
      `\\b(let|lets|letting)\\s+(me|you|him|her|us|them)\\s+(to\\s+)(${baseVerbs})\\b`,
      "gi",
    ),
    category: "verb-pattern",
    message: "Let ở mẫu cho phép này đi với người + động từ không to.",
    explanation:
      "Với ý để hoặc cho phép ai làm gì, dùng let + tân ngữ + động từ nguyên thể không to. Help có thể dùng có hoặc không có to; không chuyển quy tắc của let sang help, allow hoặc permit.",
    example: "They let me borrow a laptop. / My teacher let us leave early.",
    replace: () => "",
    focus: (m) => {
      const start = m[0].length - m[3].length - m[4].length;
      return [start, start + m[3].length];
    },
  },
  {
    id: "make-causative-to",
    // Restrict make to an explicit classroom/workplace authority context.
    // Creation + purpose ("God made us to help others") can legitimately
    // contain to; the unrestricted adjacent string is not enough evidence.
    pattern: new RegExp(
      `\\b((?:the|my|your|his|her|our|their)\\s+(?:teacher|boss|manager|coach|instructor|guard|parents?)\\s+)(make|makes|made)\\s+(me|you|him|her|us|them)\\s+(to\\s+)(${baseVerbs})\\b`,
      "gi",
    ),
    category: "verb-pattern",
    message:
      "Nếu ý là người này bắt/khiến ai làm gì, make ở thể chủ động không có to.",
    explanation:
      "Trong mẫu chủ động mang nghĩa bắt/khiến, dùng make + người + động từ nguyên mẫu không to. Dạng bị động was made to wait vẫn có to. Make mang nghĩa tạo ra còn có thể đi với cụm chỉ mục đích; bộ kiểm không áp dụng quy tắc chủ động này cho mọi nghĩa của make.",
    example:
      "The teacher made us wait outside. / We were made to wait outside.",
    replace: () => "",
    focus: (m) => {
      const start = m[0].length - m[4].length - m[5].length;
      return [start, start + m[4].length];
    },
  },
);

for (const { id, verb, example } of [
  {
    id: "advise-object-bare",
    verb: "advis(?:e|es|ed|ing)",
    example: "The nurse advised me to rest.",
  },
  {
    id: "allow-object-bare",
    verb: "allow(?:s|ed|ing)?",
    example: "The teacher allowed us to leave early.",
  },
  {
    id: "permit-object-bare",
    verb: "permit|permits|permitted|permitting",
    example: "The city permits them to install solar panels.",
  },
  {
    id: "encourage-object-bare",
    verb: "encourag(?:e|es|ed|ing)",
    example: "Our librarian encouraged them to read aloud.",
  },
]) {
  rules.push({
    id,
    // "her study/work/play" may be a noun phrase. Excluding her/it from
    // this bare-verb correction avoids rewriting those valid objects.
    pattern: new RegExp(
      `\\b(${verb})\\s+(me|you|him|us|them)\\s+(${baseVerbs})\\b`,
      "gi",
    ),
    category: "verb-pattern",
    message: "Với người thực hiện đã nêu ở đây, cần to trước hành động.",
    explanation:
      "Trong mẫu khuyên, cho phép hoặc khuyến khích người nào làm gì, dùng động từ + người + to + động từ nguyên mẫu. Không áp dụng máy móc cho mẫu không có người như encourage reading hoặc allow parking.",
    example,
    replace: (m) => `${m[1]} ${m[2]} to ${m[3]}`,
  });
}

rules.push(
  {
    id: "depend-of",
    pattern:
      /\b(depend(?:s|ed|ing)?)(\s+of)(?=\s+(?:the|this|that|these|those|my|your|his|her|our|their|a|an)\s)/gi,
    category: "preposition",
    message: "Trong nghĩa phụ thuộc vào một điều, dùng depend on/upon.",
    explanation:
      "Dùng depend on/upon + danh từ trong mẫu phụ thuộc này. Không phải mọi depend thiếu on đều sai: It depends what you mean có thể dùng trong văn nói. Các trạng ngữ như of course cũng không phải lỗi depend of.",
    example: "Our plans depend on the weather. / It depends what you mean.",
    replace: () => " on",
    focus: (m) => [m[1].length, m[0].length],
  },
  {
    id: "capable-infinitive",
    pattern: new RegExp(`\\b(capable)\\s+to\\s+(${baseVerbs})\\b`, "gi"),
    category: "verb-pattern",
    message: "Capable đi với of + V-ing khi nêu khả năng làm việc gì.",
    explanation:
      "Phân biệt capable of doing với able to do. Không chuyển nguyên mẫu to + động từ từ able sang capable; câu gợi ý giữ capable và thay bằng of + V-ing.",
    example:
      "This team is capable of repairing the trail. / This team is able to repair it.",
    replace: (m) => `${m[1]} of ${gerunds[m[2].toLowerCase()]}`,
  },
  {
    id: "succeed-infinitive",
    // The bounded action list avoids the separate succession meaning in
    // "succeed to ..." and never treats that whole construction as invalid.
    pattern:
      /\b(succeed(?:s|ed|ing)?)\s+to\s+(solve|reduce|repair|complete|finish|learn)\b/gi,
    category: "verb-pattern",
    message:
      "Nếu ý là thành công trong một hành động, dùng succeed in + V-ing.",
    explanation:
      "Khi nêu hành động đã hoặc sẽ thực hiện thành công, dùng succeed in doing. Succeed còn có nghĩa kế nhiệm; bộ kiểm không áp dụng quy tắc này cho tân ngữ hoặc cấu trúc của nghĩa kế nhiệm.",
    example: "She hopes to succeed in solving the problem.",
    replace: (m) => `${m[1]} in ${gerunds[m[2].toLowerCase()]}`,
  },
);

for (const { id, phrase, label, example } of [
  {
    id: "interested-in-to",
    phrase: "interested\\s+in",
    label: "interested in",
    example:
      "She is interested in learning more. / She was interested to hear the news.",
  },
  {
    id: "responsible-for-to",
    phrase: "responsible\\s+for",
    label: "responsible for",
    example: "He is responsible for checking the figures.",
  },
  {
    id: "good-at-to",
    phrase: "good\\s+at",
    label: "good at",
    example: "She is good at solving problems.",
  },
  {
    id: "capable-of-to",
    phrase: "capable\\s+of",
    label: "capable of",
    example: "The team is capable of repairing the trail.",
  },
  {
    id: "concentrate-on-to",
    phrase: "concentrat(?:e|es|ed|ing)\\s+on",
    label: "concentrate on",
    example: "I need to concentrate on finishing this report.",
  },
  {
    id: "insist-on-to",
    phrase: "insist(?:s|ed|ing)?\\s+on",
    label: "insist on",
    example: "She insisted on checking the figures herself.",
  },
  {
    id: "succeed-in-to",
    phrase: "succeed(?:s|ed|ing)?\\s+in",
    label: "succeed in",
    example: "They succeeded in reducing food waste.",
  },
]) {
  rules.push({
    id,
    pattern: new RegExp(`\\b(${phrase})\\s+to\\s+(${baseVerbs})\\b`, "gi"),
    category: "verb-pattern",
    message: `Sau giới từ trong ${label}, dùng V-ing để nêu hành động.`,
    explanation: `Trong mẫu ${label} đang xét, hành động theo sau giới từ dùng dạng -ing, không thêm to + động từ. Không suy ra mọi to là giới từ; chẳng hạn interested to hear vẫn là cách dùng hợp lệ khác.`,
    example,
    replace: (m) => `${m[1]} ${gerunds[m[2].toLowerCase()]}`,
  });
}

for (const { id, verb, label, example } of [
  {
    id: "refuse-to-gerund",
    verb: "refus(?:e|es|ed|ing)",
    label: "refuse",
    example: "The tenant refused to sign the agreement.",
  },
  {
    id: "offer-to-gerund",
    verb: "offer(?:s|ed|ing)?",
    label: "offer",
    example: "They offered to help us move.",
  },
  {
    id: "decide-to-gerund",
    verb: "decid(?:e|es|ed|ing)",
    label: "decide",
    example: "We decided to take the earlier flight.",
  },
  {
    id: "hope-to-gerund",
    verb: "hop(?:e|es|ed|ing)",
    label: "hope",
    example: "They hope to visit us next month.",
  },
  {
    id: "want-to-gerund",
    verb: "want(?:s|ed|ing)?",
    label: "want",
    example: "I want to learn more about the project.",
  },
]) {
  rules.push({
    id,
    // An overt subject avoids a noun such as "an offer to Reading".
    pattern: new RegExp(
      `\\b((?:I|you|he|she|we|they)\\s+(?:(?:will|would|can|could|may|might|have|has|had|never|often|always)\\s+)?)(` +
        verb +
        `)\\s+to\\s+(${ingVerbs})\\b`,
      "gi",
    ),
    category: "verb-pattern",
    message: `Trong mẫu ${label} to do, sau to dùng động từ nguyên mẫu.`,
    explanation: `Nếu bạn muốn nêu hành động sau ${label} to, dùng động từ nguyên mẫu, không dùng V-ing. Bộ kiểm chỉ nhận mẫu có chủ ngữ rõ và một số dạng đã biết; không sửa mọi danh từ có đuôi -ing hoặc mọi to trong câu.`,
    example,
    replace: (m) => `${m[2]} to ${infinitives[m[3].toLowerCase()]}`,
    focus: (m) => [m[1].length, m[0].length],
    skip: (m) => /^[A-Z]/.test(m[3]),
  });
}

rules.push(
  {
    id: "explain-recipient",
    pattern:
      /\b(explain(?:s|ed|ing)?)\s+(me|you|him|her|us|them)(?=\s+(?:the|a|an|this|that)\s+(?:process|rules?|problems?|answers?|schedule|meaning)\b)/gi,
    category: "verb-pattern",
    message: "Người nhận lời giải thích đi sau to trong mẫu này.",
    explanation:
      "Khi nêu nội dung và người nghe, dùng explain something to somebody hoặc explain to somebody something. Không dùng explain somebody something như tell somebody something. Bộ kiểm chỉ gợi ý với một số nội dung rõ ràng, không sửa trường hợp explain me mang nghĩa giải thích về bản thân tôi.",
    example:
      "Please explain the process to me. / Please explain to me the meaning of this word.",
    replace: (m) => `${m[1]} to ${m[2]}`,
  },
  {
    id: "listen-object",
    pattern:
      /\b(listen(?:s|ed|ing)?)\s+(music|(?:the|this|that|my|your|our|their)\s+(?:music|radio|podcast|story|speaker|teacher))\b/gi,
    category: "preposition",
    message: "Dùng listen to khi nêu đối tượng được chú ý nghe.",
    explanation:
      "Trong các cụm này, nguồn âm thanh đứng sau listen to. Listen carefully không cần thêm tân ngữ; listen for có nghĩa chú ý đợi một âm thanh, nên không bị đổi thành listen to.",
    example:
      "I listen to music while cooking. / Listen carefully for the alarm.",
    replace: (m) => `${m[1]} to ${m[2]}`,
  },
);

export type WritingRuleSource = { title: string; url: string };
const oxford = (headword: string, path = headword): WritingRuleSource => ({
  title: `Oxford Advanced American Dictionary — ${headword}`,
  url: `https://www.oxfordlearnersdictionaries.com/definition/american_english/${path}`,
});
// These exact links already occur in the reviewed usage/grammar datasets.
// Resolving them by rule ID adds no fields to immutable learner history and
// keeps old backups and previously stored feedback compatible.
const ruleSources: Record<string, WritingRuleSource[]> = {
  "suggest-object-infinitive": [oxford("suggest")],
  "discuss-about": [oxford("discuss")],
  "look-forward-gerund": [
    {
      title: "British Council — '-ing' forms",
      url: "https://learnenglish.britishcouncil.org/free-resources/grammar/english-grammar-reference/ing-forms",
    },
  ],
  "enjoy-infinitive": [oxford("enjoy")],
  "despite-of": [
    {
      title:
        "British Council — Contrasting ideas: 'although', 'despite' and others",
      url: "https://learnenglish.britishcouncil.org/free-resources/grammar/b1-b2/contrasting-ideas-although-despite-others",
    },
  ],
  "modal-to": [
    {
      title: "British Council — Modals: permission and obligation",
      url: "https://learnenglish.britishcouncil.org/free-resources/grammar/b1-b2/modals-permission-obligation",
    },
  ],
  "i-am-agree": [oxford("agree")],
  "avoid-infinitive": [oxford("avoid")],
  "consider-infinitive": [oxford("consider")],
  "deny-infinitive": [oxford("deny")],
  "mind-infinitive": [
    {
      title: "British Council — Verbs followed by '-ing' or infinitive",
      url: "https://learnenglish.britishcouncil.org/free-resources/grammar/a1-a2/verbs-followed-ing-or-infinitive",
    },
  ],
  "finish-infinitive": [oxford("finish", "finish_1")],
  "let-object-to": [
    {
      title: "British Council — Verbs followed by the infinitive",
      url: "https://learnenglish.britishcouncil.org/free-resources/grammar/english-grammar-reference/verbs-followed-infinitive",
    },
  ],
  "make-causative-to": [
    {
      title: "British Council — Verbs followed by the infinitive",
      url: "https://learnenglish.britishcouncil.org/free-resources/grammar/english-grammar-reference/verbs-followed-infinitive",
    },
  ],
  "advise-object-bare": [oxford("advise")],
  "allow-object-bare": [oxford("allow")],
  "permit-object-bare": [oxford("permit", "permit_1")],
  "encourage-object-bare": [oxford("encourage")],
  "depend-of": [oxford("depend")],
  "capable-infinitive": [oxford("capable")],
  "succeed-infinitive": [oxford("succeed")],
  "interested-in-to": [oxford("interested")],
  "responsible-for-to": [oxford("responsible")],
  "good-at-to": [
    {
      title: "British Council — Adjectives and prepositions",
      url: "https://learnenglish.britishcouncil.org/free-resources/grammar/a1-a2/adjectives-prepositions",
    },
  ],
  "capable-of-to": [oxford("capable")],
  "concentrate-on-to": [oxford("concentrate", "concentrate_1")],
  "insist-on-to": [oxford("insist")],
  "succeed-in-to": [oxford("succeed")],
  "refuse-to-gerund": [oxford("refuse", "refuse1")],
  "offer-to-gerund": [oxford("offer", "offer_1")],
  "decide-to-gerund": [oxford("decide")],
  "hope-to-gerund": [oxford("hope", "hope_1")],
  "want-to-gerund": [oxford("want", "want_1")],
  "explain-recipient": [oxford("explain")],
  "listen-object": [oxford("listen")],
};

const ruleGrammarArticleIds: Record<string, string> = {
  "suggest-object-infinitive": "gerunds-infinitives",
  "discuss-about": "verb-adjective-prepositions",
  "look-forward-gerund": "gerunds-infinitives",
  "enjoy-infinitive": "gerunds-infinitives",
  "despite-of": "linking-words",
  "modal-to": "modal-permission-obligation",
  "avoid-infinitive": "gerunds-infinitives",
  "consider-infinitive": "gerunds-infinitives",
  "deny-infinitive": "gerunds-infinitives",
  "mind-infinitive": "gerunds-infinitives",
  "finish-infinitive": "gerunds-infinitives",
  "let-object-to": "gerunds-infinitives",
  "make-causative-to": "gerunds-infinitives",
  "advise-object-bare": "gerunds-infinitives",
  "allow-object-bare": "gerunds-infinitives",
  "permit-object-bare": "gerunds-infinitives",
  "encourage-object-bare": "gerunds-infinitives",
  "depend-of": "verb-adjective-prepositions",
  "capable-infinitive": "verb-adjective-prepositions",
  "succeed-infinitive": "verb-adjective-prepositions",
  "interested-in-to": "verb-adjective-prepositions",
  "responsible-for-to": "verb-adjective-prepositions",
  "good-at-to": "verb-adjective-prepositions",
  "capable-of-to": "verb-adjective-prepositions",
  "concentrate-on-to": "verb-adjective-prepositions",
  "insist-on-to": "verb-adjective-prepositions",
  "succeed-in-to": "verb-adjective-prepositions",
  "refuse-to-gerund": "gerunds-infinitives",
  "offer-to-gerund": "gerunds-infinitives",
  "decide-to-gerund": "gerunds-infinitives",
  "hope-to-gerund": "gerunds-infinitives",
  "want-to-gerund": "gerunds-infinitives",
  "explain-recipient": "verb-adjective-prepositions",
  "listen-object": "verb-adjective-prepositions",
};

export function writingRuleSources(
  issue: Pick<WritingIssue, "id">,
): WritingRuleSource[] {
  return ruleSources[issue.id.split(":")[0]] || [];
}

export function writingRuleGrammarArticleId(
  issue: Pick<WritingIssue, "id">,
): string | undefined {
  return ruleGrammarArticleIds[issue.id.split(":")[0]];
}

export function validateWritingText(text: string): string | undefined {
  if (!text.trim()) return "Hãy viết câu trước khi kiểm tra.";
  if (text.length > WRITING_LIMIT)
    return `Câu quá dài. Giới hạn ${WRITING_LIMIT} ký tự cho mỗi lượt kiểm tra.`;
  return undefined;
}

/** A small structural checker, deliberately never a general correctness grader. */
export function checkWritingLocally(text: string): WritingIssue[] {
  if (validateWritingText(text)) return [];
  const issues: WritingIssue[] = [];
  // Quoted or metalinguistic material is not necessarily the learner's own
  // intended sentence. Checking fewer spans is safer than correcting a quote.
  const quoted = [
    ...text.matchAll(
      /"[^"\n]*"|“[^”\n]*”|‘[^’\n]*’|`[^`\n]*`|(?:^|[\s([:])'[^'\n]+'(?=$|[\s.,!?;:)])/g,
    ),
  ].map((match) => [match.index!, match.index! + match[0].length]);
  for (const rule of rules) {
    rule.pattern.lastIndex = 0;
    for (const match of text.matchAll(rule.pattern)) {
      const focus = rule.focus?.(match) || [0, match[0].length];
      const start = match.index! + focus[0];
      const end = match.index! + focus[1];
      if (
        rule.skip?.(match, text) ||
        quoted.some(([left, right]) => start < right && end > left)
      )
        continue;
      // Do not stack two proposed replacements on the same source span.
      if (issues.some((issue) => start < issue.end && end > issue.start))
        continue;
      issues.push({
        id: `${rule.id}:${start}`,
        category: rule.category,
        start,
        end,
        message: rule.message,
        explanation: rule.explanation,
        suggestion: rule.replace(match),
        example: rule.example,
      });
    }
  }
  return issues.sort((a, b) => a.start - b.start);
}

export function applyWritingSuggestions(text: string, issues: WritingIssue[]) {
  return [...issues]
    .sort((a, b) => b.start - a.start)
    .reduce(
      (value, issue) =>
        issue.suggestion === undefined
          ? value
          : value.slice(0, issue.start) +
            issue.suggestion +
            value.slice(issue.end),
      text,
    );
}

export function makeWritingAttempt(
  word: Word,
  text: string,
  parentId?: string,
): WritingAttempt {
  const validation = validateWritingText(text);
  if (validation) throw new Error(validation);
  const issues = checkWritingLocally(text);
  return {
    id: crypto.randomUUID(),
    wordId: word.id,
    text,
    time: Date.now(),
    contentVersion: contentKey(word, 5),
    ...(parentId ? { parentId } : {}),
    source: "local",
    status: issues.length ? "issues" : "ungraded",
    issues,
    summary: issues.length
      ? "Phát hiện một số cấu trúc cần sửa hoặc xem lại; chưa chấm toàn bộ câu."
      : "Không phát hiện lỗi trong phạm vi kiểm tra; chưa thể xác nhận cách dùng từ và ngữ cảnh.",
    assessment: {
      grammar: issues.length ? "issues" : "uncertain",
      usage: "uncertain",
      naturalness: "uncertain",
    },
    ...(issues.some((issue) => issue.suggestion !== undefined)
      ? { correctedText: applyWritingSuggestions(text, issues) }
      : {}),
  };
}

export function writingErrorCounts(attempts: WritingAttempt[]) {
  const counts: Record<string, number> = {};
  for (const attempt of attempts)
    for (const category of new Set(
      attempt.issues.map((issue) => issue.category),
    ))
      counts[category] = (counts[category] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}
