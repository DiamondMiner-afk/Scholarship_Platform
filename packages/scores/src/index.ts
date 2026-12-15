/**
 * Score normalisation (design doc §6.2). Students enter results exactly as on
 * their marksheet; a GradeConverter per grading system turns them into a
 * Score100. A new grading system is one new class registered in the registry.
 */
import { Score100 } from "@sw/domain";

export type GradeSystemId = "PERCENTAGE" | "CGPA_10" | "GPA_4" | "IB_45" | "A_LEVEL" | (string & {});

export interface GradeSystemInfo {
  id: GradeSystemId;
  label: string;
  placeholder: string;
}

export interface GradeConverter {
  readonly info: GradeSystemInfo;
  supports(system: GradeSystemId): boolean;
  /** Throws InvalidGradeError when `raw` is not a valid value for this system. */
  toScore100(raw: string): Score100;
  /** Extra attributes rules may test directly, e.g. { cgpa: 8.2 }. */
  nativeAttributes(raw: string): Record<string, number>;
}

export class InvalidGradeError extends Error {}

function parseNumber(raw: string, min: number, max: number, label: string): number {
  const n = Number(String(raw).replace(/[%\s]/g, ""));
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new InvalidGradeError(`${label} must be a number between ${min} and ${max}`);
  }
  return n;
}

export class PercentageConverter implements GradeConverter {
  readonly info = { id: "PERCENTAGE", label: "Percentage (CBSE, ICSE, state boards)", placeholder: "87.4" };
  supports(s: GradeSystemId) {
    return s === "PERCENTAGE";
  }
  toScore100(raw: string) {
    return Score100.of(parseNumber(raw, 0, 100, "Percentage"));
  }
  nativeAttributes(raw: string) {
    return { percentage: parseNumber(raw, 0, 100, "Percentage") };
  }
}

/**
 * CGPA on 10. Uses a university's published multiplier when supplied;
 * otherwise the commonly used ×9.5 default, flagged as an estimate.
 */
export class Cgpa10Converter implements GradeConverter {
  readonly info = { id: "CGPA_10", label: "CGPA on 10 (Indian universities)", placeholder: "8.2" };
  constructor(private readonly officialMultiplier?: number) {}
  supports(s: GradeSystemId) {
    return s === "CGPA_10";
  }
  toScore100(raw: string) {
    const g = parseNumber(raw, 0, 10, "CGPA");
    const score = Score100.of(g * (this.officialMultiplier ?? 9.5));
    return this.officialMultiplier ? score : score.asEstimate();
  }
  nativeAttributes(raw: string) {
    return { cgpa: parseNumber(raw, 0, 10, "CGPA") };
  }
}

/** GPA on 4 (US style): table-based, always an estimate. */
export class Gpa4Converter implements GradeConverter {
  readonly info = { id: "GPA_4", label: "GPA on 4 (US style)", placeholder: "3.6" };
  private static readonly TABLE: Array<[gpa: number, score: number]> = [
    [4.0, 97],
    [3.7, 92],
    [3.3, 87],
    [3.0, 83],
    [2.7, 78],
    [2.3, 73],
    [2.0, 70],
    [1.0, 60],
    [0, 0],
  ];
  supports(s: GradeSystemId) {
    return s === "GPA_4";
  }
  toScore100(raw: string) {
    const g = parseNumber(raw, 0, 4, "GPA");
    const t = Gpa4Converter.TABLE;
    for (let i = 0; i < t.length - 1; i++) {
      const [hiG, hiS] = t[i];
      const [loG, loS] = t[i + 1];
      if (g <= hiG && g >= loG) {
        const ratio = hiG === loG ? 1 : (g - loG) / (hiG - loG);
        return Score100.of(loS + ratio * (hiS - loS)).asEstimate();
      }
    }
    return Score100.of(0).asEstimate();
  }
  nativeAttributes(raw: string) {
    return { gpa: parseNumber(raw, 0, 4, "GPA") };
  }
}

/** IB Diploma points out of 45. Providers usually test points directly. */
export class IbConverter implements GradeConverter {
  readonly info = { id: "IB_45", label: "IB Diploma (points / 45)", placeholder: "38" };
  supports(s: GradeSystemId) {
    return s === "IB_45";
  }
  toScore100(raw: string) {
    return Score100.of((parseNumber(raw, 0, 45, "IB points") / 45) * 100).asEstimate();
  }
  nativeAttributes(raw: string) {
    return { ibPoints: parseNumber(raw, 0, 45, "IB points") };
  }
}

/** A-levels, e.g. "A*AA". Average of grade points per subject. */
export class ALevelConverter implements GradeConverter {
  readonly info = { id: "A_LEVEL", label: "A-levels (e.g. A*AA)", placeholder: "A*AA" };
  private static readonly POINTS: Record<string, number> = { "A*": 95, A: 85, B: 75, C: 65, D: 55, E: 45 };
  supports(s: GradeSystemId) {
    return s === "A_LEVEL";
  }
  private grades(raw: string): string[] {
    const grades = String(raw).toUpperCase().replace(/\s/g, "").match(/A\*|[A-E]/g) ?? [];
    if (grades.length === 0 || grades.join("") !== String(raw).toUpperCase().replace(/\s/g, "")) {
      throw new InvalidGradeError("A-level grades must look like A*AA");
    }
    return grades;
  }
  toScore100(raw: string) {
    const g = this.grades(raw);
    return Score100.of(g.reduce((s, x) => s + ALevelConverter.POINTS[x], 0) / g.length).asEstimate();
  }
  nativeAttributes(raw: string) {
    const g = this.grades(raw);
    return { aLevelAStars: g.filter((x) => x === "A*").length, aLevelSubjects: g.length };
  }
}

export class GradeConverterRegistry {
  private readonly converters: GradeConverter[] = [];

  register(c: GradeConverter): this {
    this.converters.push(c);
    return this;
  }

  get(system: GradeSystemId): GradeConverter {
    const c = this.converters.find((x) => x.supports(system));
    if (!c) throw new InvalidGradeError(`Unknown grading system: ${system}`);
    return c;
  }

  systems(): GradeSystemInfo[] {
    return this.converters.map((c) => c.info);
  }
}

export function defaultGradeConverters(): GradeConverterRegistry {
  return new GradeConverterRegistry()
    .register(new PercentageConverter())
    .register(new Cgpa10Converter())
    .register(new Gpa4Converter())
    .register(new IbConverter())
    .register(new ALevelConverter());
}

// ---------------------------------------------------------------- Exams

export type ExamMetric = "score" | "percentile" | "rank" | "categoryRank" | "overall" | "total";

export interface ExamInfo {
  id: string;
  name: string;
  country: string;
  /** Metrics this exam reports, with valid ranges. */
  metrics: Partial<Record<ExamMetric, { min: number; max: number; step?: number }>>;
}

/** Seed of the exams table. New exams are rows, not code. */
export const EXAMS: ExamInfo[] = [
  { id: "JEE_MAIN", name: "JEE Main", country: "IN", metrics: { percentile: { min: 0, max: 100, step: 0.0000001 }, rank: { min: 1, max: 2_000_000 }, categoryRank: { min: 1, max: 2_000_000 } } },
  { id: "JEE_ADVANCED", name: "JEE Advanced", country: "IN", metrics: { rank: { min: 1, max: 300_000 }, categoryRank: { min: 1, max: 300_000 } } },
  { id: "NEET_UG", name: "NEET-UG", country: "IN", metrics: { score: { min: 0, max: 720 }, rank: { min: 1, max: 3_000_000 }, categoryRank: { min: 1, max: 3_000_000 } } },
  { id: "CUET", name: "CUET-UG", country: "IN", metrics: { score: { min: 0, max: 1000 }, percentile: { min: 0, max: 100, step: 0.01 } } },
  { id: "CAT", name: "CAT", country: "IN", metrics: { percentile: { min: 0, max: 100, step: 0.01 } } },
  { id: "GATE", name: "GATE", country: "IN", metrics: { score: { min: 0, max: 1000 }, rank: { min: 1, max: 1_000_000 } } },
  { id: "CLAT", name: "CLAT", country: "IN", metrics: { rank: { min: 1, max: 100_000 } } },
  { id: "SAT", name: "SAT", country: "US", metrics: { total: { min: 400, max: 1600, step: 10 } } },
  { id: "ACT", name: "ACT", country: "US", metrics: { total: { min: 1, max: 36 } } },
  { id: "IELTS", name: "IELTS Academic", country: "GB", metrics: { overall: { min: 0, max: 9, step: 0.5 } } },
  { id: "TOEFL", name: "TOEFL iBT", country: "US", metrics: { total: { min: 0, max: 120 } } },
  { id: "PTE", name: "PTE Academic", country: "GB", metrics: { overall: { min: 10, max: 90 } } },
  { id: "DUOLINGO", name: "Duolingo English Test", country: "US", metrics: { overall: { min: 10, max: 160, step: 5 } } },
  { id: "GRE", name: "GRE General", country: "US", metrics: { total: { min: 260, max: 340 } } },
  { id: "GMAT", name: "GMAT Focus", country: "US", metrics: { total: { min: 205, max: 805, step: 10 } } },
];

export function examById(id: string): ExamInfo | undefined {
  return EXAMS.find((e) => e.id === id);
}
