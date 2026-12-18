import { describe, expect, it } from "vitest";
import { money } from "@sw/domain";
import { EligibilityChecker, type Checkable } from "./checker";
import { AttributeDictionary } from "./dictionary";
import { mergeAnswersIntoProfile, emptyProfile, profileToAttributes } from "./profile";
import { RuleValidationError } from "./rules";

// Design doc §6.4 Example A.
const exampleA: Checkable = {
  id: "a",
  kind: "SCHOLARSHIP",
  title: "Example A",
  eligibility: {
    type: "allOf",
    children: [
      { type: "inSet", attr: "homeState", values: ["MH"] },
      { type: "inSet", attr: "targetLevel", values: ["BACHELOR"] },
      { type: "range", attr: "class12.score100", min: 80 },
      { type: "moneyMax", attr: "householdIncome", max: money(800000, "INR") },
    ],
  },
  award: {
    tiers: [
      { when: { type: "range", attr: "class12.score100", min: 95 }, benefit: { type: "TUITION_WAIVER", percent: 100 } },
      { when: { type: "range", attr: "class12.score100", min: 90 }, benefit: { type: "TUITION_WAIVER", percent: 50 } },
      { when: { type: "range", attr: "class12.score100", min: 80 }, benefit: { type: "CASH", amount: money(25000, "INR") } },
    ],
  },
};

const checker = new EligibilityChecker();
const pass = {
  homeState: "MH",
  targetLevel: "BACHELOR",
  "class12.score100": { system: "PERCENTAGE", raw: "92" },
  householdIncome: { amount: 500000, currency: "INR" },
};

describe("checker", () => {
  it("asks only the questions the rule and award bands use", () => {
    expect(checker.questions(exampleA).map((q) => q.key)).toEqual(["homeState", "targetLevel", "class12.score100", "householdIncome"]);
    expect(checker.questions(exampleA)[2].gradeSystems?.length).toBeGreaterThan(0);
  });

  it("passes and picks the right award band", () => {
    const r = checker.check(exampleA, pass);
    expect(r.verdict).toBe("ELIGIBLE");
    expect(r.expectedAward?.text).toBe("50% tuition waiver");
    expect(r.perCriterion.every((l) => l.outcome === "PASS")).toBe(true);
  });

  it("first passing band wins at the top", () => {
    const r = checker.check(exampleA, { ...pass, "class12.score100": { system: "PERCENTAGE", raw: "96" } });
    expect(r.expectedAward?.tierIndex).toBe(0);
  });

  it("gives UNKNOWN, not a false 'not eligible', when an answer is missing", () => {
    const { householdIncome: _omit, ...partial } = pass;
    const r = checker.check(exampleA, partial);
    expect(r.verdict).toBe("NEEDS_INFO");
    expect(r.missingQuestions.map((q) => q.key)).toEqual(["householdIncome"]);
    expect(r.expectedAward).toBeNull();
  });

  it("reports a near miss with the gap", () => {
    const r = checker.check(exampleA, { ...pass, "class12.score100": { system: "PERCENTAGE", raw: "78.5" } });
    expect(r.verdict).toBe("NOT_ELIGIBLE");
    expect(r.nearMiss).toHaveLength(1);
    expect(r.nearMiss![0].gap).toBe("1.5 short");
  });

  it("converts income to the rule's currency", () => {
    const r = checker.check(exampleA, { ...pass, householdIncome: { amount: 12000, currency: "USD" } });
    expect(r.verdict).toBe("NOT_ELIGIBLE"); // ~₹10.2 lakh
    const ok = checker.check(exampleA, { ...pass, householdIncome: { amount: 5000, currency: "USD" } });
    expect(ok.verdict).toBe("ELIGIBLE");
  });

  it("converts CGPA answers and flags them as estimates", () => {
    const r = checker.check(exampleA, { ...pass, "class12.score100": { system: "CGPA_10", raw: "9.6" } });
    expect(r.estimates).toContain("class12.score100");
    expect(r.expectedAward?.tierIndex).toBe(1); // 9.6 × 9.5 = 91.2
  });

  it("returns validation errors for bad answers", () => {
    const r = checker.check(exampleA, { ...pass, "class12.score100": { system: "PERCENTAGE", raw: "140" } });
    expect(r.errors[0].key).toBe("class12.score100");
    expect(r.verdict).toBe("NEEDS_INFO");
  });
});

describe("combiners", () => {
  // Design doc Example B: English test alternatives.
  const exampleB: Checkable = {
    id: "b",
    kind: "SCHOLARSHIP",
    title: "Example B",
    eligibility: {
      type: "allOf",
      children: [
        { type: "inSet", attr: "admittedTo", values: ["prog_x"] },
        { type: "range", attr: "class12.score100", min: 85 },
        { type: "anyOf", children: [
          { type: "range", attr: "exam.IELTS.overall", min: 6.5 },
          { type: "range", attr: "exam.TOEFL.total", min: 90 },
        ] },
      ],
    },
  };

  it("anyOf passes on one alternative and does not ask for the other", () => {
    const r = checker.check(exampleB, { admittedTo: ["prog_x"], "class12.score100": 90, "exam.IELTS.overall": 7 });
    expect(r.verdict).toBe("ELIGIBLE");
    expect(r.missingQuestions).toHaveLength(0);
  });

  it("anyOf asks for both alternatives when neither is answered", () => {
    const r = checker.check(exampleB, { admittedTo: ["prog_x"], "class12.score100": 90 });
    expect(r.missingQuestions.map((q) => q.key)).toEqual(["exam.IELTS.overall", "exam.TOEFL.total"]);
  });

  it("requiredExams treats anyOf alternatives as optional", () => {
    expect(checker.build(exampleB.eligibility).requiredExams()).toEqual([]);
    expect(checker.build({ type: "examRank", exam: "JEE_MAIN", maxRank: 5000 }).requiredExams()).toEqual(["JEE_MAIN"]);
  });

  it("atLeastNOf is three-valued", () => {
    const rule = { type: "atLeastNOf" as const, n: 2, children: [
      { type: "range" as const, attr: "class12.score100", min: 90 },
      { type: "range" as const, attr: "exam.SAT.total", min: 1450 },
      { type: "equals" as const, attr: "firstGeneration", value: true },
    ] };
    const t: Checkable = { id: "n", kind: "SCHOLARSHIP", title: "n", eligibility: rule };
    expect(checker.check(t, { "class12.score100": 95, firstGeneration: true }).verdict).toBe("ELIGIBLE");
    expect(checker.check(t, { "class12.score100": 95 }).verdict).toBe("NEEDS_INFO");
    expect(checker.check(t, { "class12.score100": 80, "exam.SAT.total": 1300, firstGeneration: true }).verdict).toBe("NOT_ELIGIBLE");
  });

  it("examRank compares ranks (Example C)", () => {
    const t: Checkable = { id: "c", kind: "SCHOLARSHIP", title: "c", eligibility: { type: "examRank", exam: "JEE_MAIN", maxRank: 5000, rankType: "CRL" } };
    expect(checker.check(t, { "exam.JEE_MAIN.rank": 4200 }).verdict).toBe("ELIGIBLE");
    const miss = checker.check(t, { "exam.JEE_MAIN.rank": 5200 });
    expect(miss.nearMiss?.[0].gap).toBe("200 ranks behind");
  });

  it("rejects malformed rules", () => {
    expect(() => checker.build({ type: "range", attr: "x" } as never)).toThrow(RuleValidationError);
    expect(() => checker.build({ type: "nope" } as never)).toThrow(RuleValidationError);
    expect(() => checker.build({ type: "atLeastNOf", n: 3, children: [{ type: "equals", attr: "x", value: 1 }] })).toThrow(RuleValidationError);
  });
});

describe("criteria dictionary", () => {
  it("lets admins add custom criteria that work in the checker", () => {
    const dict = new AttributeDictionary();
    dict.define({ key: "custom.stateSportsMedal", type: "boolean", label: "State sports medal", question: "Have you won a state-level medal?" });
    const c = new EligibilityChecker({ dictionary: dict });
    const t: Checkable = { id: "s", kind: "SCHOLARSHIP", title: "s", eligibility: { type: "equals", attr: "custom.stateSportsMedal", value: true } };
    expect(c.questions(t)[0].question).toBe("Have you won a state-level medal?");
    expect(c.check(t, { "custom.stateSportsMedal": "true" }).verdict).toBe("ELIGIBLE");
    expect(c.check(t, { "custom.stateSportsMedal": "false" }).verdict).toBe("NOT_ELIGIBLE");
  });

  it("refuses custom criteria without the custom. prefix", () => {
    expect(() => new AttributeDictionary().define({ key: "gpa", type: "number", label: "x", question: "x" })).toThrow();
  });
});

describe("profile", () => {
  it("converts a profile to attributes and merges checker answers back", () => {
    const dict = new AttributeDictionary();
    let p = emptyProfile();
    p = mergeAnswersIntoProfile(p, { homeState: "MH", "class12.score100": { system: "PERCENTAGE", raw: "88" }, "exam.IELTS.overall": "7", field: ["ENGINEERING"] });
    const { attrs, errors } = profileToAttributes(p, dict);
    expect(errors).toEqual([]);
    expect(attrs.homeState).toBe("MH");
    expect(attrs["class12.score100"]).toBe(88);
    expect(attrs["class12.percentage"]).toBe(88);
    expect(attrs["exam.IELTS.overall"]).toBe(7);
    expect(attrs.field).toEqual(["ENGINEERING"]);
  });
});
