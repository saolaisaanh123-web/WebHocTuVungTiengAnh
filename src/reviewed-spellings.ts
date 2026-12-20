import type { Word } from "./core";

type ReviewedSpelling = {
  headword: string;
  partOfSpeech: string;
  meaningVi: string;
  forms: readonly string[];
};

// Runtime corrections for existing reviewed entries. They leave the canonical
// TXT, imported words, frozen questions and content keys unchanged. A spelling
// is not a synonym: never infer these from punctuation, case or word endings.
const reviewed: Readonly<Record<string, ReviewedSpelling>> = {
  // Oxford American OK (exclamation), read 2026-10-27: "also okay";
  // its sentence-initial example uses Okay. Preserve other explicit case rules.
  // https://www.oxfordlearnersdictionaries.com/definition/american_english/ok_1
  "ox-565339bc4d33d7-01": {
    headword: "OK",
    partOfSpeech: "interjection",
    meaningVi: "được; đồng ý",
    forms: ["okay", "Okay"],
  },
  // Oxford American e-mail (noun), message sense, read 2026-10-27: "also email".
  // https://www.oxfordlearnersdictionaries.com/definition/american_english/e-mail_2
  "ox-82244417f956ac-01": {
    headword: "email",
    partOfSpeech: "noun",
    meaningVi: "thư điện tử",
    forms: ["e-mail"],
  },
  // Standard UK -ise/-isation equivalents for reviewed US -ize/-ization IELTS entries (E-02).
  // Bound strictly by ID, headword, POS, and Vietnamese meaning so custom edits fail closed.
  "ox-0d7925903f3e8b-01": {
    headword: "apologize",
    partOfSpeech: "verb",
    meaningVi: "xin lỗi",
    forms: ["apologise"],
  },
  "ox-4a2dbd905287e7-01": {
    headword: "authorize",
    partOfSpeech: "verb",
    meaningVi: "cho phép; phê chuẩn",
    forms: ["authorise"],
  },
  "ox-6b15713240e87a-01": {
    headword: "civilization",
    partOfSpeech: "noun",
    meaningVi: "nền văn minh; xã hội ở một thời kỳ và nơi cụ thể",
    forms: ["civilisation"],
  },
  "ox-3bd933a3238b7a-01": {
    headword: "criticize",
    partOfSpeech: "verb",
    meaningVi: "phê bình; chỉ trích",
    forms: ["criticise"],
  },
  "ox-c21f0c94db79d7-01": {
    headword: "emphasize",
    partOfSpeech: "verb",
    meaningVi: "nhấn mạnh",
    forms: ["emphasise"],
  },
  "ox-1620c063e92eea-01": {
    headword: "globalization",
    partOfSpeech: "noun",
    meaningVi: "sự toàn cầu hóa",
    forms: ["globalisation"],
  },
  "ox-15719127b3dd99-01": {
    headword: "maximize",
    partOfSpeech: "verb",
    meaningVi: "tận dụng tối đa; khai thác hết",
    forms: ["maximise"],
  },
  "ox-5879a0f59f728f-01": {
    headword: "minimize",
    partOfSpeech: "verb",
    meaningVi: "giảm đến mức thấp nhất",
    forms: ["minimise"],
  },
  "ox-61fb11e9a8309a-01": {
    headword: "mobilize",
    partOfSpeech: "verb",
    meaningVi: "huy động",
    forms: ["mobilise"],
  },
  "ox-af3a1bb312bf84-01": {
    headword: "organization",
    partOfSpeech: "noun",
    meaningVi: "tổ chức",
    forms: ["organisation"],
  },
  "ox-b6ad82a52d2b03-01": {
    headword: "organize",
    partOfSpeech: "verb",
    meaningVi: "tổ chức; lên kế hoạch",
    forms: ["organise"],
  },
  "ox-4e44848937ce0a-01": {
    headword: "privatization",
    partOfSpeech: "noun",
    meaningVi: "sự tư nhân hóa",
    forms: ["privatisation"],
  },
  "ox-8acb12bcffdf7f-01": {
    headword: "realization",
    partOfSpeech: "noun",
    meaningVi: "sự nhận ra, sự hiểu rõ",
    forms: ["realisation"],
  },
  "ox-9f6eec7d586f63-01": {
    headword: "realize",
    partOfSpeech: "verb",
    meaningVi: "nhận ra, hiểu rõ",
    forms: ["realise"],
  },
  "ox-1b00de68c4c961-01": {
    headword: "recognize",
    partOfSpeech: "verb",
    meaningVi: "nhận ra người hoặc vật đã biết",
    forms: ["recognise"],
  },
  "ox-ccd69193910d5f-01": {
    headword: "specialize",
    partOfSpeech: "verb",
    meaningVi: "chuyên về một lĩnh vực công việc",
    forms: ["specialise"],
  },
  "ox-bbf7cf0f2758f1-01": {
    headword: "stabilize",
    partOfSpeech: "verb",
    meaningVi: "làm ổn định, giữ không dao động",
    forms: ["stabilise"],
  },
  "ox-bae9264d6d972b-01": {
    headword: "summarize",
    partOfSpeech: "verb",
    meaningVi: "tóm tắt những ý chính",
    forms: ["summarise"],
  },
  "ox-7bfc303b6d927d-01": {
    headword: "utilize",
    partOfSpeech: "verb",
    meaningVi: "sử dụng vào một mục đích (trang trọng)",
    forms: ["utilise"],
  },
  "opal-7d931c1eebaeb5-01": {
    headword: "categorize",
    partOfSpeech: "verb",
    meaningVi: "phân loại người hoặc sự vật thành các nhóm theo đặc điểm",
    forms: ["categorise"],
  },
  "opal-50ac466bdb1326-01": {
    headword: "centralize",
    partOfSpeech: "verb",
    meaningVi: "tập trung quyền kiểm soát vào một nhóm hoặc một đầu mối",
    forms: ["centralise"],
  },
  "opal-276648597a0237-01": {
    headword: "characterization",
    partOfSpeech: "noun",
    meaningVi: "sự mô tả hoặc xác định những đặc điểm của một đối tượng",
    forms: ["characterisation"],
  },
  "opal-35f2a42303af29-01": {
    headword: "conceptualize",
    partOfSpeech: "verb",
    meaningVi: "hình thành ý niệm hoặc cách hình dung về một điều",
    forms: ["conceptualise"],
  },
  "opal-ca441466c24813-01": {
    headword: "generalization",
    partOfSpeech: "noun",
    meaningVi:
      "nhận định khái quát về nhiều trường hợp hoặc một nhóm đối tượng",
    forms: ["generalisation"],
  },
  "opal-21c57c2f1fed9c-01": {
    headword: "generalize",
    partOfSpeech: "verb",
    meaningVi: "khái quát từ những dữ kiện cụ thể sang trường hợp khác",
    forms: ["generalise"],
  },
  "opal-63c79ea4f73bfa-01": {
    headword: "hypothesize",
    partOfSpeech: "verb",
    meaningVi: "đưa ra một giả thuyết hoặc nhận định cần được kiểm chứng",
    forms: ["hypothesise"],
  },
  "opal-25aa2657c50224-01": {
    headword: "modernization",
    partOfSpeech: "noun",
    meaningVi: "sự hiện đại hóa hệ thống, phương pháp hoặc thiết bị",
    forms: ["modernisation"],
  },
  "opal-0bc235cea81e00-01": {
    headword: "randomize",
    partOfSpeech: "verb",
    meaningVi: "phân bổ hoặc sắp xếp bằng một phương pháp ngẫu nhiên",
    forms: ["randomise"],
  },
  "opal-179c7ccbc6d72c-01": {
    headword: "utilization",
    partOfSpeech: "noun",
    meaningVi: "việc sử dụng hoặc khai thác cho mục đích thực tế",
    forms: ["utilisation"],
  },
};

/** Fail closed if an existing ID is edited or repurposed for another sense. */
export function reviewedSpellingVariants(word: Word): readonly string[] {
  const match = Object.hasOwn(reviewed, word.id)
    ? reviewed[word.id]
    : undefined;
  return match &&
    word.word === match.headword &&
    word.part_of_speech === match.partOfSpeech &&
    word.meaning_vi === match.meaningVi &&
    word.content_status === "reviewed" &&
    word.learning_status === "ready"
    ? match.forms
    : [];
}
