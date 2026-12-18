import { describe, expect, it } from "vitest";
import { money, StaticExchangeRates } from "@sw/domain";
import { sampleCatalog } from "@sw/catalog";
import { AttributeDictionary, EligibilityChecker, emptyProfile, type StudentProfile } from "@sw/eligibility";
import { MatchService } from "./index";

const now = new Date("2026-12-15T00:00:00Z");

async function service() {
  const catalog = sampleCatalog();
  const dict = new AttributeDictionary(await catalog.customAttributes());
  const fx = new StaticExchangeRates();
  return new MatchService(catalog, new EligibilityChecker({ dictionary: dict, fx }), fx);
}

const student: StudentProfile = {
  ...emptyProfile(),
  nationalities: ["IN"],
  residenceCountry: "IN",
  homeState: "MH",
  currentLevel: "SCHOOL",
  targetLevel: "BACHELOR",
  targetCountries: ["IN"],
  fields: ["ENGINEERING"],
  householdIncome: money(600000, "INR"),
  gender: "FEMALE",
  academicRecords: [{ level: "class12", system: "PERCENTAGE", raw: "91" }],
  examResults: [],
};

describe("MatchService", () => {
  it("finds Indian scholarships the student is eligible for, with the award band", async () => {
    const matches = await (await service()).match(student, { now });
    const byId = Object.fromEntries(matches.map((m) => [m.opportunity.id, m]));
    expect(byId.opp_sahyadri_merit.label).toBe("ELIGIBLE");
    expect(byId.opp_sahyadri_merit.award?.text).toContain("50% tuition waiver");
    expect(byId.opp_northstar_women_stem.label).toBe("ELIGIBLE");
    expect(byId.loan_vidya_shakti.label).toBe("ELIGIBLE");
  });

  it("skips items that need an exam the student has not taken", async () => {
    const matches = await (await service()).match(student, { now });
    expect(matches.find((m) => m.opportunity.id === "opp_aravali_rank")).toBeUndefined();
  });

  it("filters out abroad-only items for an India-only student", async () => {
    const matches = await (await service()).match(student, { now });
    expect(matches.every((m) => m.region !== "ABROAD")).toBe(true);
  });

  it("labels a single failed criterion as a near miss", async () => {
    const rich = { ...student, householdIncome: money(900000, "INR") };
    const m = (await (await service()).match(rich, { now })).find((x) => x.opportunity.id === "opp_sahyadri_merit");
    expect(m?.label).toBe("NEAR_MISS");
    expect(m?.failed[0].attr).toBe("householdIncome");
  });

  it("ranks eligible items above needs-info items", async () => {
    const matches = await (await service()).match(student, { now });
    const firstNeedsInfo = matches.findIndex((m) => m.label !== "ELIGIBLE");
    const lastEligible = matches.map((m) => m.label).lastIndexOf("ELIGIBLE");
    if (firstNeedsInfo !== -1) expect(lastEligible).toBeLessThan(firstNeedsInfo);
  });

  it("matches abroad master's funding for a graduate", async () => {
    const grad: StudentProfile = {
      ...student,
      currentLevel: "BACHELOR",
      targetLevel: "MASTER",
      targetCountries: ["GB", "DE"],
      academicRecords: [{ level: "ug", system: "CGPA_10", raw: "8.6" }],
      examResults: [{ exam: "IELTS", overall: 7 }],
      admittedTo: ["prog_nb_msc_ds"],
    };
    const matches = await (await service()).match(grad, { now, region: "ABROAD" });
    const ids = matches.filter((m) => m.label === "ELIGIBLE").map((m) => m.opportunity.id);
    expect(ids).toContain("opp_northbridge_global");
    expect(ids).toContain("opp_global_futures");
    expect(ids).toContain("loan_horizon_abroad");
  });
});
