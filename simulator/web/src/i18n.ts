// Fixed UI labels in English and Thai (R-sim-route-06); technical terms stay English.
// Content text comes from the server in the language asked for; these are only the app's own labels.
import { createContext, useContext } from "react";
import type { Language } from "./api/me";

const en = {
  language: "Language",
  lesson: "Lesson",
  practice: "Practice",
  route: "Route",
  topics: "TOPICS",
  reviewQueue: "review queue",
  mockDefense: "Mock defense",
  loading: "Loading…",
  englishOnly: "English only: this topic has no Thai text yet.",
  showWidget: "Show widget panel",
  hideWidget: "Hide widget panel",
  noWidget: "No live widget for this topic.",
  openWidget: "Open widget",
  noPractice: "No practice items for this topic.",
  submit: "Submit",
  number: "Number",
  yourAnswer: "Your answer",
  expected: "Expected",
  reference: "Reference answer",
  tickPoints: "Tick each point your answer covers",
  llmPoints: "LLM grade per point: flip any point you disagree with, then confirm",
  confirmGrade: "Confirm grade",
  submitSelfGrade: "Submit self-grade",
  unverified: "Unverified: these questions are estimates, not checked against the official 42 evaluation scale.",
  back: "◂ Back to the route",
  showTimer: "Show a timer",
  mockIntro:
    "A corrector-style run over the stored mock-defense questions of every topic, in route order. Answer each in your own words; an answer that misses a rubric point gets one follow-up, then the model answer.",
  startMock: "Start mock defense",
  modelAnswer: "Model answer",
  updateGrade: "Update grade",
  mockComplete: "Mock defense complete.",
  submitAnswer: "Submit answer",
  gradeYourself: "Grade yourself against the model answer.",
};

export type Strings = typeof en;

const th: Strings = {
  language: "ภาษา",
  lesson: "บทเรียน",
  practice: "แบบฝึกหัด",
  route: "เส้นทาง",
  topics: "หัวข้อ",
  reviewQueue: "คิวทบทวน",
  mockDefense: "ซ้อม defense",
  loading: "กำลังโหลด…",
  englishOnly: "English only: หัวข้อนี้ยังไม่มีเนื้อหาภาษาไทย",
  showWidget: "แสดงแผง widget",
  hideWidget: "ซ่อนแผง widget",
  noWidget: "หัวข้อนี้ไม่มี widget",
  openWidget: "เปิด widget",
  noPractice: "หัวข้อนี้ไม่มีแบบฝึกหัด",
  submit: "ส่งคำตอบ",
  number: "ตัวเลข",
  yourAnswer: "คำตอบของคุณ",
  expected: "คำตอบที่ถูก",
  reference: "คำตอบอ้างอิง",
  tickPoints: "ติ๊กทุกประเด็นที่คำตอบของคุณครอบคลุม",
  llmPoints: "คะแนนจาก LLM รายประเด็น: สลับประเด็นที่คุณไม่เห็นด้วย แล้วกดยืนยัน",
  confirmGrade: "ยืนยันคะแนน",
  submitSelfGrade: "ส่งคะแนนที่ให้ตัวเอง",
  unverified: "ยังไม่ได้ตรวจสอบ: คำถามเหล่านี้เป็นการประมาณ ยังไม่ได้เทียบกับ evaluation scale ทางการของ 42",
  back: "◂ กลับไปที่เส้นทาง",
  showTimer: "แสดงตัวจับเวลา",
  mockIntro:
    "ซ้อมแบบผู้ตรวจด้วยคำถาม mock defense ที่เก็บไว้ของทุกหัวข้อ ตามลำดับเส้นทาง ตอบแต่ละข้อด้วยคำพูดของคุณเอง คำตอบที่ขาดประเด็นใน rubric จะได้คำถามต่อเนื่องหนึ่งข้อ แล้วจึงแสดงคำตอบตัวอย่าง",
  startMock: "เริ่มซ้อม defense",
  modelAnswer: "คำตอบตัวอย่าง",
  updateGrade: "แก้คะแนน",
  mockComplete: "ซ้อม defense เสร็จแล้ว",
  submitAnswer: "ส่งคำตอบ",
  gradeYourself: "ให้คะแนนตัวเองโดยเทียบกับคำตอบตัวอย่าง",
};

export const STRINGS: Record<Language, Strings> = { en, th };

// The language the user picked; components outside a provider (most tests) get English.
export const LangContext = createContext<Language>("en");
export const useLang = () => useContext(LangContext);
export const useT = () => STRINGS[useLang()];
