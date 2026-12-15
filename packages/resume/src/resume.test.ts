import { describe, expect, it } from "vitest";
import { parseResumeText } from "./index";

const RESUME = `
Priya Sharma
priya@example.com | +91 90000 00000

EDUCATION
B.Tech in Computer Science, Example Institute of Technology, 2022 - 2026
CGPA: 8.45/10
Class XII (CBSE), Example School, 2022 — 92.4%
Class X (CBSE), 2020 - 95%

TEST SCORES
IELTS Academic: Overall band 7.5 (2025)
GRE: 322 (Q 168, V 154)
JEE Main 2022: 97.8 percentile, CRL Rank: 24500
`;

describe("parseResumeText", () => {
  const r = parseResumeText(RESUME, new Date("2026-12-15"));

  it("finds academic records in their original system", () => {
    expect(r.profile.academicRecords).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ level: "ug", system: "CGPA_10", raw: "8.45", year: 2026 }),
        expect.objectContaining({ level: "class12", system: "PERCENTAGE", raw: "92.4" }),
        expect.objectContaining({ level: "class10", system: "PERCENTAGE", raw: "95" }),
      ]),
    );
  });

  it("finds exam scores", () => {
    const exams = Object.fromEntries((r.profile.examResults ?? []).map((e) => [e.exam, e]));
    expect(exams.IELTS.overall).toBe(7.5);
    expect(exams.GRE.total).toBe(322);
    expect(exams.JEE_MAIN.percentile).toBe(97.8);
    expect(exams.JEE_MAIN.rank).toBe(24500);
  });

  it("guesses level and field, and keeps evidence", () => {
    expect(r.profile.targetLevel).toBe("MASTER");
    expect(r.profile.fields).toContain("COMPUTER_SCIENCE");
    expect(r.findings.every((f) => f.evidence.length > 0)).toBe(true);
  });

  it("warns when nothing is found", () => {
    expect(parseResumeText("Hello world").warnings[0]).toMatch(/couldn't find/);
  });
});
