/**
 * Resume parsing: pulls marks, exam scores and study details out of resume
 * text to pre-fill the student profile. Heuristic and deterministic (rules
 * decide; nothing here is used without the student confirming it). Every
 * finding carries the text it came from so the student can check it.
 */
import type { AcademicRecord, ExamResult, StudentProfile } from "@sw/eligibility";

export interface ResumeFinding {
  field: string;
  label: string;
  value: string;
  /** The line of the resume this came from. */
  evidence: string;
}

export interface ResumeParseResult {
  profile: Partial<StudentProfile>;
  findings: ResumeFinding[];
  warnings: string[];
}

type Level = AcademicRecord["level"];

const LEVEL_PATTERNS: Array<[Level, RegExp]> = [
  ["class10", /\b(class\s*(10|x)(th)?|10th|x\s*th|ssc|sslc|matric(ulation)?|secondary school|icse|igcse)\b/i],
  ["class12", /\b(class\s*(12|xii)(th)?|12th|xii\s*th|hsc|higher secondary|senior secondary|intermediate|isc|puc|a[\s-]?levels?|ib diploma)\b/i],
  ["ug", /\b(b\.?\s?tech|b\.?\s?e\b|b\.?\s?sc|b\.?\s?com|b\.?\s?a\b|bba|bca|mbbs|bachelor'?s?|undergraduate|b\.?\s?arch|b\.?\s?pharm|llb)\b/i],
];

const EXAM_PATTERNS: Array<{ exam: string; name: RegExp; metric: keyof ExamResult; value: RegExp; min: number; max: number }> = [
  { exam: "IELTS", name: /\bielts\b/i, metric: "overall", value: /(?:band|overall|score)?\s*[:\-]?\s*(\d(?:\.[05])?)\b/i, min: 0, max: 9 },
  { exam: "TOEFL", name: /\btoefl\b/i, metric: "total", value: /\b(\d{2,3})\b/, min: 0, max: 120 },
  { exam: "PTE", name: /\bpte\b/i, metric: "overall", value: /\b(\d{2})\b/, min: 10, max: 90 },
  { exam: "DUOLINGO", name: /\bduolingo\b/i, metric: "overall", value: /\b(\d{2,3})\b/, min: 10, max: 160 },
  { exam: "GRE", name: /\bgre\b/i, metric: "total", value: /\b(\d{3})\b/, min: 260, max: 340 },
  { exam: "GMAT", name: /\bgmat\b/i, metric: "total", value: /\b(\d{3})\b/, min: 205, max: 805 },
  { exam: "SAT", name: /\bsat\b/i, metric: "total", value: /\b(\d{3,4})\b/, min: 400, max: 1600 },
  { exam: "CAT", name: /\bcat\b/, metric: "percentile", value: /(\d{2}(?:\.\d+)?)\s*(?:%ile|percentile)/i, min: 0, max: 100 },
  { exam: "GATE", name: /\bgate\b/i, metric: "score", value: /score\s*[:\-]?\s*(\d{2,4})/i, min: 0, max: 1000 },
  { exam: "NEET_UG", name: /\bneet\b/i, metric: "score", value: /(?:score|marks)\s*[:\-]?\s*(\d{2,3})/i, min: 0, max: 720 },
  { exam: "CUET", name: /\bcuet\b/i, metric: "percentile", value: /(\d{2}(?:\.\d+)?)\s*(?:%ile|percentile)/i, min: 0, max: 100 },
  { exam: "JEE_MAIN", name: /\bjee\s*(main|mains)\b/i, metric: "percentile", value: /(\d{2}(?:\.\d+)?)\s*(?:%ile|percentile)/i, min: 0, max: 100 },
];

const RANK = /\b(?:air|all india rank|crl|rank)\s*[:\-]?\s*(\d{1,7})\b/i;

/** Finds a grade on a line: CGPA x/10, GPA x/4, percentage, IB points, or A-level grades. */
function gradeOn(line: string): { system: AcademicRecord["system"]; raw: string } | null {
  let m = /(\d{1,2}(?:\.\d{1,2})?)\s*\/\s*10\b/.exec(line) ?? /\bc?gpa\s*[:\-]?\s*(\d(?:\.\d{1,2})?)(?!\s*\/\s*4)\b/i.exec(line);
  if (m && Number(m[1]) <= 10 && !/\/\s*4\b/.test(line)) return { system: "CGPA_10", raw: m[1] };
  m = /(\d(?:\.\d{1,2})?)\s*\/\s*4(?:\.0)?\b/.exec(line);
  if (m && Number(m[1]) <= 4) return { system: "GPA_4", raw: m[1] };
  m = /(\d{2}(?:\.\d{1,2})?|100)\s*(?:%|percent)/i.exec(line);
  if (m && Number(m[1]) <= 100) return { system: "PERCENTAGE", raw: m[1] };
  m = /\bib\b.*?(\d{2})\s*(?:\/\s*45|points)/i.exec(line);
  if (m && Number(m[1]) <= 45) return { system: "IB_45", raw: m[1] };
  m = /\b((?:A\*|[A-E]){3,4})\b/.exec(line);
  if (m && /a[\s-]?level/i.test(line)) return { system: "A_LEVEL", raw: m[1] };
  return null;
}

const SYSTEM_LABEL: Record<string, string> = { PERCENTAGE: "percentage", CGPA_10: "CGPA on 10", GPA_4: "GPA on 4", IB_45: "IB points", A_LEVEL: "A-levels" };

const LEVEL_LABEL: Record<Level, string> = { class10: "Class 10", class12: "Class 12", ug: "Undergraduate" };

export function parseResumeText(text: string, now = new Date()): ResumeParseResult {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const findings: ResumeFinding[] = [];
  const warnings: string[] = [];
  const records = new Map<Level, AcademicRecord>();
  const exams = new Map<string, ExamResult>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Education: a level keyword, with a grade on the same or the next line.
    for (const [level, pattern] of LEVEL_PATTERNS) {
      if (records.has(level) || !pattern.test(line)) continue;
      const window = [line, lines[i + 1] ?? ""];
      for (const l of window) {
        const g = gradeOn(l);
        if (!g) continue;
        // Year of completion: the latest year on the line (e.g. "2021 - 2025" → 2025).
        const years = (line.match(/\b(?:19|20)\d{2}\b/g) ?? []).map(Number);
        const year = years.length ? Math.max(...years) : undefined;
        records.set(level, { level, system: g.system, raw: g.raw, year });
        findings.push({ field: `${level}.score100`, label: `${LEVEL_LABEL[level]} result`, value: `${g.raw} (${SYSTEM_LABEL[g.system] ?? g.system})`, evidence: l });
        break;
      }
    }
    // Exams.
    for (const p of EXAM_PATTERNS) {
      if (exams.has(p.exam) || !p.name.test(line)) continue;
      const after = line.slice(line.search(p.name));
      const m = p.value.exec(after.replace(p.name, ""));
      if (!m) continue;
      const v = Number(m[1]);
      if (!Number.isFinite(v) || v < p.min || v > p.max) continue;
      const result: ExamResult = { exam: p.exam, [p.metric]: v };
      const rank = RANK.exec(after);
      if (rank && ["JEE_MAIN", "NEET_UG", "GATE", "CLAT"].includes(p.exam)) result.rank = Number(rank[1]);
      const year = /\b(19|20)\d{2}\b/.exec(line)?.[0];
      if (year) result.year = Number(year);
      exams.set(p.exam, result);
      findings.push({ field: `exam.${p.exam}.${String(p.metric)}`, label: `${p.exam.replace("_", " ")} ${String(p.metric)}`, value: String(v), evidence: line });
      if (result.rank) findings.push({ field: `exam.${p.exam}.rank`, label: `${p.exam.replace("_", " ")} rank`, value: String(result.rank), evidence: line });
    }
    // JEE Advanced / CLAT ranks.
    for (const [exam, re] of [["JEE_ADVANCED", /\bjee\s*adv(anced)?\b/i], ["CLAT", /\bclat\b/i]] as const) {
      if (exams.has(exam) || !re.test(line)) continue;
      const rank = RANK.exec(line);
      if (rank) {
        exams.set(exam, { exam, rank: Number(rank[1]) });
        findings.push({ field: `exam.${exam}.rank`, label: `${exam.replace("_", " ")} rank`, value: rank[1], evidence: line });
      }
    }
  }

  const profile: Partial<StudentProfile> = {};
  if (records.size) profile.academicRecords = [...records.values()];
  if (exams.size) profile.examResults = [...exams.values()];

  // Current / target level from the highest education found.
  const ugRecord = records.get("ug");
  if (ugRecord) {
    const graduated = ugRecord.year !== undefined && ugRecord.year <= now.getFullYear();
    profile.currentLevel = "BACHELOR";
    profile.targetLevel = "MASTER";
    findings.push({ field: "targetLevel", label: "Next level (guessed)", value: graduated ? "Master's" : "Master's (after your degree)", evidence: "Based on the undergraduate degree in your resume" });
  } else if (records.has("class12")) {
    profile.currentLevel = "SCHOOL";
    profile.targetLevel = "BACHELOR";
    findings.push({ field: "targetLevel", label: "Next level (guessed)", value: "Bachelor's", evidence: "Based on the Class 12 result in your resume" });
  }

  // Field of study.
  const fieldGuess: Array<[string, RegExp]> = [
    ["COMPUTER_SCIENCE", /\b(computer science|cse|information technology|software|data science|bca)\b/i],
    ["ENGINEERING", /\b(engineering|b\.?\s?tech|mechanical|electrical|electronics|civil)\b/i],
    ["MEDICINE", /\b(mbbs|medicine|nursing|public health|biology)\b/i],
    ["COMMERCE", /\b(b\.?\s?com|commerce|finance|accounting|economics)\b/i],
    ["MANAGEMENT", /\b(bba|mba|management)\b/i],
    ["LAW", /\b(llb|law)\b/i],
    ["SCIENCE", /\b(b\.?\s?sc|physics|chemistry|mathematics)\b/i],
  ];
  const fields = fieldGuess.filter(([, re]) => re.test(text)).map(([f]) => f);
  if (fields.length) {
    profile.fields = fields.slice(0, 3);
    findings.push({ field: "field", label: "Fields of interest (guessed)", value: profile.fields.join(", "), evidence: "Keywords in your resume" });
  }

  if (!records.size && !exams.size) {
    warnings.push("We couldn't find marks or exam scores. Add them in the profile form instead.");
  }
  if ([...records.values()].some((r) => r.system !== "PERCENTAGE")) {
    warnings.push("CGPA, GPA, IB and A-level results are converted to a 0–100 scale as an estimate unless your university publishes a formula.");
  }
  return { profile, findings, warnings };
}
