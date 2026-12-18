/**
 * SAMPLE DATA FOR DEVELOPMENT ONLY.
 * Every institution, program, scholarship and loan below is fictional, and
 * every number is a placeholder that shows the data format. Real records come
 * from the open-data import pipeline and editor review (design doc §3, §6.7).
 */
import { money, type Money, type SourceRef } from "@sw/domain";
import type { AttributeDefinition, RuleJson } from "@sw/eligibility";
import type { Institution, Opportunity, Program, ProgramCost } from "./types";

const VERIFIED = "2026-12-01T00:00:00Z";
const src = (path: string): SourceRef => ({
  name: "Sample data (fictional)",
  url: `https://example.org/sample/${path}`,
  license: "Sample data for development — not a real source",
  fetchedAt: VERIFIED,
});

const deadline = (date: string, zone = "Asia/Kolkata") => ({ at: `${date}T18:29:59Z`, zone });

// ---------------------------------------------------------------- Institutions

function inst(
  id: string,
  name: string,
  country: string,
  regionCode: string,
  city: string,
  type: Institution["type"],
  summary: string,
): Institution {
  const slug = id.replace(/^inst_/, "").replace(/_/g, "-");
  return {
    id,
    slug,
    name,
    country,
    regionCode,
    city,
    type,
    summary,
    website: `https://example.org/${slug}`,
    aidPageUrl: `https://example.org/${slug}/financial-aid`,
    externalIds: [],
    status: "PUBLISHED",
    source: src(`institutions/${slug}`),
    lastVerifiedAt: VERIFIED,
  };
}

export const SAMPLE_INSTITUTIONS: Institution[] = [
  inst("inst_aravali_tech", "Aravali Institute of Technology", "IN", "RJ", "Jaipur", "INSTITUTE_OF_NATIONAL_IMPORTANCE", "Engineering and technology institute with undergraduate and postgraduate programs."),
  inst("inst_deccan_state", "Deccan State University", "IN", "MH", "Pune", "STATE_UNIVERSITY", "Multi-disciplinary state university with arts, science and commerce faculties."),
  inst("inst_kaveri_medical", "Kaveri College of Medical Sciences", "IN", "KA", "Mysuru", "COLLEGE", "Medical college offering MBBS through NEET-UG counselling."),
  inst("inst_yamuna_central", "Yamuna Central University", "IN", "DL", "New Delhi", "CENTRAL_UNIVERSITY", "Central university admitting undergraduates through CUET."),
  inst("inst_sabarmati_business", "Sabarmati University of Business", "IN", "GJ", "Ahmedabad", "PRIVATE_UNIVERSITY", "Private business school offering an MBA through CAT."),
  inst("inst_northbridge", "Northbridge University", "GB", "ENG", "Leeds", "FOREIGN_UNIVERSITY", "Research university with taught master's programs for international students."),
  inst("inst_maple_lakes", "Maple Lakes University", "CA", "ON", "Toronto", "FOREIGN_UNIVERSITY", "Comprehensive university known for engineering co-op programs."),
  inst("inst_pacific_coast", "Pacific Coast State University", "US", "CA", "San Diego", "FOREIGN_UNIVERSITY", "Public research university with large international enrolment."),
  inst("inst_rhine_tech", "Rhine Technical University", "DE", "NW", "Cologne", "FOREIGN_UNIVERSITY", "Technical university with English-taught master's programs and low tuition."),
  inst("inst_coral_bay", "Coral Bay University", "AU", "QLD", "Brisbane", "FOREIGN_UNIVERSITY", "University with strong health sciences and public health programs."),
];

// ---------------------------------------------------------------- Programs

const cost = (audience: ProgramCost["audience"], tuition: Money, living?: Money): ProgramCost => ({
  audience,
  tuition,
  living,
  academicYear: "2027-28",
});

const englishTest = (ielts = 6.5, toefl = 90): RuleJson => ({
  type: "anyOf",
  label: `English test: IELTS ${ielts}+ or TOEFL ${toefl}+`,
  children: [
    { type: "range", attr: "exam.IELTS.overall", min: ielts },
    { type: "range", attr: "exam.TOEFL.total", min: toefl },
  ],
});

function prog(p: Omit<Program, "slug" | "status" | "source" | "lastVerifiedAt" | "languages" | "cutoffs"> & Partial<Pick<Program, "languages" | "cutoffs">>): Program {
  const slug = p.id.replace(/^prog_/, "").replace(/_/g, "-");
  return { languages: ["en"], cutoffs: [], ...p, slug, status: "PUBLISHED", source: src(`programs/${slug}`), lastVerifiedAt: VERIFIED };
}

export const SAMPLE_PROGRAMS: Program[] = [
  prog({
    id: "prog_ait_btech_cse", institutionId: "inst_aravali_tech", name: "B.Tech Computer Science and Engineering", level: "BACHELOR", field: "COMPUTER_SCIENCE",
    durationMonths: 48, examsAccepted: ["JEE_MAIN"], intake: "July",
    admissionRule: { type: "allOf", children: [{ type: "examRank", exam: "JEE_MAIN", maxRank: 15000 }, { type: "range", attr: "class12.score100", min: 75 }] },
    cutoffs: [{ exam: "JEE_MAIN", year: 2026, round: "Round 6", quota: "All India", category: "GEN", closingRank: 15000 }],
    costs: [cost("DOMESTIC", money(220000, "INR"), money(90000, "INR"))],
  }),
  prog({
    id: "prog_ait_mtech_ai", institutionId: "inst_aravali_tech", name: "M.Tech Artificial Intelligence", level: "MASTER", field: "ENGINEERING",
    durationMonths: 24, examsAccepted: ["GATE"],
    admissionRule: { type: "allOf", children: [{ type: "range", attr: "exam.GATE.score", min: 600 }, { type: "range", attr: "ug.score100", min: 60 }] },
    cutoffs: [{ exam: "GATE", year: 2026, round: "Final", category: "GEN", minScore: 600 }],
    costs: [cost("DOMESTIC", money(150000, "INR"))],
  }),
  prog({
    id: "prog_dsu_bcom", institutionId: "inst_deccan_state", name: "B.Com (Honours)", level: "BACHELOR", field: "COMMERCE",
    durationMonths: 36, examsAccepted: ["CUET"],
    admissionRule: { type: "anyOf", children: [{ type: "range", attr: "exam.CUET.score", min: 600 }, { type: "range", attr: "class12.score100", min: 70 }] },
    costs: [cost("DOMESTIC", money(30000, "INR"))],
  }),
  prog({
    id: "prog_dsu_bsc_physics", institutionId: "inst_deccan_state", name: "B.Sc Physics", level: "BACHELOR", field: "SCIENCE",
    durationMonths: 36, examsAccepted: [],
    admissionRule: { type: "range", attr: "class12.score100", min: 60 },
    costs: [cost("DOMESTIC", money(25000, "INR"))],
  }),
  prog({
    id: "prog_kaveri_mbbs", institutionId: "inst_kaveri_medical", name: "MBBS", level: "BACHELOR", field: "MEDICINE",
    durationMonths: 66, examsAccepted: ["NEET_UG"],
    admissionRule: { type: "allOf", children: [{ type: "range", attr: "exam.NEET_UG.score", min: 600 }, { type: "range", attr: "class12.score100", min: 50 }] },
    cutoffs: [{ exam: "NEET_UG", year: 2026, round: "State Round 2", category: "GEN", minScore: 600 }],
    costs: [cost("DOMESTIC", money(750000, "INR"))],
  }),
  prog({
    id: "prog_ycu_ba_econ", institutionId: "inst_yamuna_central", name: "B.A. (Honours) Economics", level: "BACHELOR", field: "ARTS",
    durationMonths: 48, examsAccepted: ["CUET"],
    admissionRule: { type: "range", attr: "exam.CUET.percentile", min: 90 },
    costs: [cost("DOMESTIC", money(20000, "INR"))],
  }),
  prog({
    id: "prog_sab_mba", institutionId: "inst_sabarmati_business", name: "MBA", level: "MASTER", field: "MANAGEMENT",
    durationMonths: 24, examsAccepted: ["CAT"],
    admissionRule: { type: "allOf", children: [{ type: "range", attr: "exam.CAT.percentile", min: 85 }, { type: "range", attr: "ug.score100", min: 50 }] },
    costs: [cost("DOMESTIC", money(1200000, "INR"))],
  }),
  prog({
    id: "prog_nb_msc_ds", institutionId: "inst_northbridge", name: "MSc Data Science", level: "MASTER", field: "COMPUTER_SCIENCE",
    durationMonths: 12, examsAccepted: ["IELTS", "TOEFL"], intake: "September",
    admissionRule: { type: "allOf", children: [{ type: "range", attr: "ug.score100", min: 60 }, englishTest()] },
    costs: [cost("INTERNATIONAL", money(28000, "GBP"), money(13000, "GBP"))],
  }),
  prog({
    id: "prog_nb_bsc_econ", institutionId: "inst_northbridge", name: "BSc Economics", level: "BACHELOR", field: "COMMERCE",
    durationMonths: 36, examsAccepted: ["IELTS", "TOEFL"],
    admissionRule: { type: "allOf", children: [{ type: "range", attr: "class12.score100", min: 80 }, englishTest()] },
    costs: [cost("INTERNATIONAL", money(24000, "GBP"), money(13000, "GBP"))],
  }),
  prog({
    id: "prog_ml_beng", institutionId: "inst_maple_lakes", name: "BEng Mechatronics (Co-op)", level: "BACHELOR", field: "ENGINEERING",
    durationMonths: 60, examsAccepted: ["IELTS", "TOEFL", "DUOLINGO"],
    admissionRule: {
      type: "allOf",
      children: [
        { type: "range", attr: "class12.score100", min: 85 },
        { type: "anyOf", label: "English test: IELTS 6.5+, TOEFL 90+ or Duolingo 120+", children: [
          { type: "range", attr: "exam.IELTS.overall", min: 6.5 },
          { type: "range", attr: "exam.TOEFL.total", min: 90 },
          { type: "range", attr: "exam.DUOLINGO.overall", min: 120 },
        ] },
      ],
    },
    costs: [cost("INTERNATIONAL", money(48000, "CAD"), money(18000, "CAD"))],
  }),
  prog({
    id: "prog_pcs_bs_cs", institutionId: "inst_pacific_coast", name: "BS Computer Science", level: "BACHELOR", field: "COMPUTER_SCIENCE",
    durationMonths: 48, examsAccepted: ["SAT", "TOEFL", "IELTS"],
    admissionRule: { type: "allOf", children: [
      { type: "anyOf", label: "Class 12 at least 85, or SAT 1350+", children: [{ type: "range", attr: "class12.score100", min: 85 }, { type: "range", attr: "exam.SAT.total", min: 1350 }] },
      englishTest(7, 100),
    ] },
    costs: [cost("INTERNATIONAL", money(42000, "USD"), money(20000, "USD"))],
  }),
  prog({
    id: "prog_pcs_ms_ee", institutionId: "inst_pacific_coast", name: "MS Electrical Engineering", level: "MASTER", field: "ENGINEERING",
    durationMonths: 24, examsAccepted: ["GRE", "TOEFL", "IELTS"],
    admissionRule: { type: "allOf", children: [{ type: "range", attr: "exam.GRE.total", min: 315 }, { type: "range", attr: "ug.score100", min: 65 }, englishTest()] },
    costs: [cost("INTERNATIONAL", money(38000, "USD"), money(20000, "USD"))],
  }),
  prog({
    id: "prog_rtu_msc_mech", institutionId: "inst_rhine_tech", name: "MSc Mechanical Engineering (English-taught)", level: "MASTER", field: "ENGINEERING",
    durationMonths: 24, examsAccepted: ["IELTS", "TOEFL"],
    admissionRule: { type: "allOf", children: [{ type: "range", attr: "ug.score100", min: 70 }, englishTest()] },
    costs: [cost("INTERNATIONAL", money(1500, "EUR"), money(11000, "EUR"))],
  }),
  prog({
    id: "prog_cbu_mph", institutionId: "inst_coral_bay", name: "Master of Public Health", level: "MASTER", field: "MEDICINE",
    durationMonths: 24, examsAccepted: ["IELTS", "TOEFL", "PTE"],
    admissionRule: { type: "allOf", children: [{ type: "range", attr: "ug.score100", min: 65 }, englishTest(6.5, 79)] },
    costs: [cost("INTERNATIONAL", money(42000, "AUD"), money(24000, "AUD"))],
  }),
];

// ---------------------------------------------------------------- Admin-defined criteria

export const SAMPLE_CUSTOM_ATTRIBUTES: AttributeDefinition[] = [
  {
    key: "custom.stateSportsMedal",
    type: "boolean",
    label: "State-level sports medal",
    question: "Have you won a medal at a state-level (or higher) sports competition?",
    builtIn: false,
    group: "Other",
  },
];

// ---------------------------------------------------------------- Scholarships and loans

function opp(o: Omit<Opportunity, "slug" | "status" | "source" | "lastVerifiedAt">): Opportunity {
  const slug = o.id.replace(/^(opp|loan)_/, "").replace(/_/g, "-");
  return { ...o, slug, status: "PUBLISHED", source: src(`funding/${slug}`), lastVerifiedAt: VERIFIED };
}

export const SAMPLE_OPPORTUNITIES: Opportunity[] = [
  // Design doc Example A: state merit scholarship with score bands.
  opp({
    id: "opp_sahyadri_merit", kind: "SCHOLARSHIP", basis: "MERIT_AND_NEED",
    title: "Sahyadri Merit Scholarship", provider: { name: "Sahyadri Education Trust", type: "TRUST" },
    summary: "For Maharashtra-domiciled students starting a bachelor's degree with strong Class 12 marks and family income up to ₹8 lakh. The award grows with your marks.",
    howToApply: "Apply online with your Class 12 marksheet, domicile certificate and income certificate.",
    countries: ["IN"], homeStates: ["MH"], levels: ["BACHELOR"], fields: ["*"],
    closesAt: deadline("2027-03-31"),
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "homeState", values: ["MH"] },
      { type: "inSet", attr: "targetLevel", values: ["BACHELOR"] },
      { type: "range", attr: "class12.score100", min: 80 },
      { type: "moneyMax", attr: "householdIncome", max: money(800000, "INR") },
    ] },
    award: { tiers: [
      { when: { type: "range", attr: "class12.score100", min: 95 }, benefit: { type: "TUITION_WAIVER", percent: 100, cap: money(200000, "INR") } },
      { when: { type: "range", attr: "class12.score100", min: 90 }, benefit: { type: "TUITION_WAIVER", percent: 50, cap: money(100000, "INR") } },
      { when: { type: "range", attr: "class12.score100", min: 80 }, benefit: { type: "CASH", amount: money(25000, "INR"), period: "YEARLY" } },
    ] },
    renewal: "Renewed each year with a CGPA of 7.0 or more.",
    links: [],
  }),
  // Design doc Example B: foreign university scholarship.
  opp({
    id: "opp_northbridge_global", kind: "SCHOLARSHIP", basis: "MERIT",
    title: "Northbridge Global Excellence Scholarship", provider: { name: "Northbridge University", type: "UNIVERSITY" },
    summary: "Tuition reduction for international students admitted to selected Northbridge programs.",
    howToApply: "No separate application: offer-holders are considered automatically. Accept your offer by the deadline.",
    countries: ["GB"], homeStates: ["*"], levels: ["BACHELOR", "MASTER"], fields: ["*"],
    closesAt: deadline("2027-06-30", "Europe/London"),
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "admittedTo", values: ["prog_nb_msc_ds", "prog_nb_bsc_econ"] },
      { type: "anyOf", label: "Class 12 at least 85, or undergraduate result at least 70", children: [
        { type: "range", attr: "class12.score100", min: 85 },
        { type: "range", attr: "ug.score100", min: 70 },
      ] },
      englishTest(),
    ] },
    award: { tiers: [
      { when: { type: "anyOf", label: "Class 12 at least 95 or UG at least 85", children: [{ type: "range", attr: "class12.score100", min: 95 }, { type: "range", attr: "ug.score100", min: 85 }] }, benefit: { type: "CASH", amount: money(10000, "GBP"), period: "ONE_TIME" } },
      { when: { type: "anyOf", label: "Class 12 at least 85 or UG at least 70", children: [{ type: "range", attr: "class12.score100", min: 85 }, { type: "range", attr: "ug.score100", min: 70 }] }, benefit: { type: "CASH", amount: money(5000, "GBP"), period: "ONE_TIME" } },
    ] },
    links: [{ institutionId: "inst_northbridge", programId: "prog_nb_msc_ds" }, { institutionId: "inst_northbridge", programId: "prog_nb_bsc_econ" }],
  }),
  // Design doc Example C: entrance-rank based award.
  opp({
    id: "opp_aravali_rank", kind: "SCHOLARSHIP", basis: "RANK",
    title: "Aravali Rank Excellence Award", provider: { name: "Aravali Institute of Technology", type: "UNIVERSITY" },
    summary: "Tuition waiver for top JEE Main rankers who join Aravali's B.Tech programs.",
    howToApply: "Upload your JEE Main scorecard on the admissions portal after seat allotment.",
    countries: ["IN"], homeStates: ["*"], levels: ["BACHELOR"], fields: ["ENGINEERING", "COMPUTER_SCIENCE"],
    closesAt: deadline("2027-08-15"),
    eligibility: { type: "examRank", exam: "JEE_MAIN", maxRank: 5000, rankType: "CRL" },
    award: { tiers: [
      { when: { type: "examRank", exam: "JEE_MAIN", maxRank: 1000 }, benefit: { type: "TUITION_WAIVER", percent: 100 } },
      { when: { type: "examRank", exam: "JEE_MAIN", maxRank: 5000 }, benefit: { type: "TUITION_WAIVER", percent: 50 } },
    ] },
    indicativeValue: money(220000, "INR"),
    links: [{ institutionId: "inst_aravali_tech", programId: "prog_ait_btech_cse" }],
  }),
  opp({
    id: "opp_bharat_vidya_need", kind: "SCHOLARSHIP", basis: "NEED",
    title: "Bharat Vidya Need-based Grant", provider: { name: "Bharat Vidya Foundation", type: "FOUNDATION" },
    summary: "Yearly grant for students from low-income families pursuing a diploma or bachelor's degree anywhere in India.",
    howToApply: "Apply online with an income certificate issued in the last 12 months.",
    countries: ["IN"], homeStates: ["*"], levels: ["DIPLOMA", "BACHELOR"], fields: ["*"],
    closesAt: deadline("2027-02-28"),
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "residenceCountry", values: ["IN"] },
      { type: "inSet", attr: "targetLevel", values: ["DIPLOMA", "BACHELOR"] },
      { type: "range", attr: "class12.score100", min: 60 },
      { type: "moneyMax", attr: "householdIncome", max: money(250000, "INR") },
    ] },
    award: { tiers: [{ when: { type: "range", attr: "class12.score100", min: 60 }, benefit: { type: "CASH", amount: money(12000, "INR"), period: "YEARLY" } }] },
    links: [],
  }),
  opp({
    id: "opp_northstar_women_stem", kind: "SCHOLARSHIP", basis: "TARGETED",
    title: "Northstar Women in STEM Scholarship", provider: { name: "Northstar Technologies Foundation", type: "CORPORATE" },
    summary: "For women starting a bachelor's degree in engineering, computer science or the sciences in India.",
    howToApply: "Apply online; shortlisted applicants are interviewed.",
    countries: ["IN"], homeStates: ["*"], levels: ["BACHELOR"], fields: ["ENGINEERING", "COMPUTER_SCIENCE", "SCIENCE"],
    closesAt: deadline("2027-04-30"),
    eligibility: { type: "allOf", children: [
      { type: "equals", attr: "gender", value: "FEMALE" },
      { type: "inSet", attr: "field", values: ["ENGINEERING", "COMPUTER_SCIENCE", "SCIENCE"] },
      { type: "inSet", attr: "targetLevel", values: ["BACHELOR"] },
      { type: "range", attr: "class12.score100", min: 75 },
    ] },
    award: { tiers: [{ when: { type: "range", attr: "class12.score100", min: 75 }, benefit: { type: "CASH", amount: money(50000, "INR"), period: "YEARLY" } }] },
    links: [],
  }),
  opp({
    id: "opp_maple_first_gen", kind: "SCHOLARSHIP", basis: "TARGETED",
    title: "Maple Lakes First Generation Scholars Fund", provider: { name: "Maple Lakes University", type: "UNIVERSITY" },
    summary: "For first-generation students admitted to the BEng Mechatronics co-op program.",
    howToApply: "Complete the scholarship section of your admission application.",
    countries: ["CA"], homeStates: ["*"], levels: ["BACHELOR"], fields: ["ENGINEERING"],
    closesAt: deadline("2027-05-01", "America/Toronto"),
    eligibility: { type: "allOf", children: [
      { type: "equals", attr: "firstGeneration", value: true },
      { type: "inSet", attr: "admittedTo", values: ["prog_ml_beng"] },
      { type: "range", attr: "class12.score100", min: 80 },
    ] },
    award: { tiers: [{ when: { type: "range", attr: "class12.score100", min: 80 }, benefit: { type: "CASH", amount: money(8000, "CAD"), period: "YEARLY" } }] },
    links: [{ institutionId: "inst_maple_lakes", programId: "prog_ml_beng" }],
  }),
  // Uses an admin-defined criterion (custom.stateSportsMedal).
  opp({
    id: "opp_deccan_sports", kind: "SCHOLARSHIP", basis: "TARGETED",
    title: "Deccan State Sports Achievers Scholarship", provider: { name: "Deccan State University", type: "UNIVERSITY" },
    summary: "For state-level sports medal winners joining Deccan State University's undergraduate programs.",
    howToApply: "Submit your medal certificate to the sports office within 30 days of admission.",
    countries: ["IN"], homeStates: ["*"], levels: ["BACHELOR"], fields: ["*"],
    closesAt: deadline("2027-09-30"),
    eligibility: { type: "allOf", children: [
      { type: "equals", attr: "custom.stateSportsMedal", value: true },
      { type: "inSet", attr: "admittedTo", values: ["prog_dsu_bcom", "prog_dsu_bsc_physics"] },
      { type: "range", attr: "class12.score100", min: 55 },
    ] },
    award: { tiers: [{ when: { type: "range", attr: "class12.score100", min: 55 }, benefit: { type: "CASH", amount: money(30000, "INR"), period: "YEARLY" } }] },
    links: [{ institutionId: "inst_deccan_state" }],
  }),
  opp({
    id: "opp_equal_access", kind: "SCHOLARSHIP", basis: "TARGETED",
    title: "Equal Access Scholarship", provider: { name: "Samarth Trust", type: "TRUST" },
    summary: "For students with a certified disability pursuing a bachelor's or master's degree in India.",
    howToApply: "Apply with your disability certificate (40% or more) and latest marksheet.",
    countries: ["IN"], homeStates: ["*"], levels: ["BACHELOR", "MASTER"], fields: ["*"],
    closesAt: deadline("2027-01-31"),
    eligibility: { type: "allOf", children: [
      { type: "equals", attr: "hasDisability", value: true },
      { type: "inSet", attr: "targetLevel", values: ["BACHELOR", "MASTER"] },
    ] },
    award: { tiers: [{ when: { type: "inSet", attr: "targetLevel", values: ["BACHELOR", "MASTER"] }, benefit: { type: "CASH", amount: money(40000, "INR"), period: "YEARLY" } }] },
    links: [],
  }),
  opp({
    id: "opp_pacific_presidential", kind: "SCHOLARSHIP", basis: "MERIT",
    title: "Pacific Coast Presidential Merit Award", provider: { name: "Pacific Coast State University", type: "UNIVERSITY" },
    summary: "Renewable merit award for international first-year students in BS Computer Science. Meet at least two of three criteria.",
    howToApply: "Considered automatically when you apply by the early-action deadline.",
    countries: ["US"], homeStates: ["*"], levels: ["BACHELOR"], fields: ["COMPUTER_SCIENCE"],
    closesAt: deadline("2027-01-15", "America/Los_Angeles"),
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "admittedTo", values: ["prog_pcs_bs_cs"] },
      { type: "atLeastNOf", n: 2, children: [
        { type: "range", attr: "class12.score100", min: 90 },
        { type: "range", attr: "exam.SAT.total", min: 1450 },
        { type: "equals", attr: "firstGeneration", value: true },
      ] },
    ] },
    award: { tiers: [
      { when: { type: "range", attr: "exam.SAT.total", min: 1500 }, benefit: { type: "CASH", amount: money(20000, "USD"), period: "YEARLY" } },
      { when: { type: "range", attr: "exam.SAT.total", min: 1450 }, benefit: { type: "CASH", amount: money(12000, "USD"), period: "YEARLY" } },
      { when: { type: "range", attr: "class12.score100", min: 90 }, benefit: { type: "CASH", amount: money(8000, "USD"), period: "YEARLY" } },
    ] },
    renewal: "Renewed each year with a GPA of 3.0 or more.",
    links: [{ institutionId: "inst_pacific_coast", programId: "prog_pcs_bs_cs" }],
  }),
  opp({
    id: "opp_rhine_stipend", kind: "SCHOLARSHIP", basis: "MERIT",
    title: "Rhine Master's Living Stipend", provider: { name: "Rhine Technical University", type: "UNIVERSITY" },
    summary: "Monthly stipend for high-achieving international students in the English-taught MSc Mechanical Engineering.",
    howToApply: "Upload your degree transcript with your application.",
    countries: ["DE"], homeStates: ["*"], levels: ["MASTER"], fields: ["ENGINEERING"],
    closesAt: deadline("2027-03-15", "Europe/Berlin"),
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "admittedTo", values: ["prog_rtu_msc_mech"] },
      { type: "anyOf", label: "UG CGPA at least 7.5/10, or UG result at least 75", children: [
        { type: "range", attr: "ug.cgpa", min: 7.5 },
        { type: "range", attr: "ug.score100", min: 75 },
      ] },
    ] },
    award: { tiers: [{ when: { type: "range", attr: "ug.score100", min: 0 }, benefit: { type: "STIPEND", amount: money(900, "EUR"), period: "MONTHLY" } }] },
    links: [{ institutionId: "inst_rhine_tech", programId: "prog_rtu_msc_mech" }],
  }),
  opp({
    id: "opp_global_futures", kind: "SCHOLARSHIP", basis: "MERIT_AND_NEED",
    title: "Global Futures Master's Scholarship", provider: { name: "Global Futures Foundation", type: "FOUNDATION" },
    summary: "One-time award for Indian residents going abroad for a master's degree, with strong grades and family income up to ₹15 lakh.",
    howToApply: "Apply online with transcripts, test scores and an income certificate. Shortlisted applicants are interviewed.",
    countries: ["US", "GB", "CA", "AU", "DE"], homeStates: ["*"], levels: ["MASTER"], fields: ["*"],
    closesAt: deadline("2027-04-15"),
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "residenceCountry", values: ["IN"] },
      { type: "inSet", attr: "targetLevel", values: ["MASTER"] },
      { type: "inSet", attr: "targetCountries", values: ["US", "GB", "CA", "AU", "DE"] },
      { type: "range", attr: "ug.score100", min: 75 },
      { type: "moneyMax", attr: "householdIncome", max: money(1500000, "INR") },
    ] },
    award: { tiers: [
      { when: { type: "range", attr: "ug.score100", min: 85 }, benefit: { type: "CASH", amount: money(500000, "INR"), period: "ONE_TIME" } },
      { when: { type: "range", attr: "ug.score100", min: 75 }, benefit: { type: "CASH", amount: money(300000, "INR"), period: "ONE_TIME" } },
    ] },
    links: [],
  }),
  opp({
    id: "opp_sabarmati_leadership", kind: "SCHOLARSHIP", basis: "MERIT",
    title: "Sabarmati Leadership Scholarship", provider: { name: "Sabarmati University of Business", type: "UNIVERSITY" },
    summary: "Tuition waiver for MBA admits by CAT percentile.",
    howToApply: "Awarded automatically at admission based on your CAT percentile.",
    countries: ["IN"], homeStates: ["*"], levels: ["MASTER"], fields: ["MANAGEMENT"],
    closesAt: deadline("2027-05-31"),
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "admittedTo", values: ["prog_sab_mba"] },
      { type: "range", attr: "exam.CAT.percentile", min: 90 },
    ] },
    award: { tiers: [
      { when: { type: "range", attr: "exam.CAT.percentile", min: 99 }, benefit: { type: "TUITION_WAIVER", percent: 100 } },
      { when: { type: "range", attr: "exam.CAT.percentile", min: 95 }, benefit: { type: "TUITION_WAIVER", percent: 50 } },
      { when: { type: "range", attr: "exam.CAT.percentile", min: 90 }, benefit: { type: "TUITION_WAIVER", percent: 25 } },
    ] },
    indicativeValue: money(1200000, "INR"),
    links: [{ institutionId: "inst_sabarmati_business", programId: "prog_sab_mba" }],
  }),

  // ------------------------------------------------------------ Loans
  opp({
    id: "loan_vidya_shakti", kind: "LOAN", basis: "LOAN",
    title: "Vidya Shakti Education Loan", provider: { name: "Sample Cooperative Bank", type: "BANK" },
    summary: "Education loan for Indian nationals studying in India. No collateral up to ₹7.5 lakh; a parent or guardian is co-borrower.",
    howToApply: "Apply at any branch or online with your admission letter, fee structure and co-borrower KYC.",
    countries: ["IN"], homeStates: ["*"], levels: ["DIPLOMA", "BACHELOR", "MASTER", "PHD"], fields: ["*"],
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "nationalities", values: ["IN"] },
      { type: "inSet", attr: "targetLevel", values: ["DIPLOMA", "BACHELOR", "MASTER", "PHD"] },
    ] },
    loan: { maxAmount: money(1000000, "INR"), interestRate: { min: 8.5, max: 10.5 }, collateralFreeUpTo: money(750000, "INR"), cosignerRequired: true, moratorium: "Course length + 1 year", repaymentYears: 15 },
    links: [],
  }),
  opp({
    id: "loan_horizon_abroad", kind: "LOAN", basis: "LOAN",
    title: "Horizon Study Abroad Loan", provider: { name: "Horizon Education Finance", type: "LENDER" },
    summary: "Loan for Indian students going abroad for a bachelor's or master's degree. Collateral-free up to ₹40 lakh with a co-signer.",
    howToApply: "Apply online with your admission letter (or applications in progress), test scores and co-signer income proof.",
    countries: ["US", "GB", "CA", "AU", "DE", "IE", "NZ", "SG"], homeStates: ["*"], levels: ["BACHELOR", "MASTER"], fields: ["*"],
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "nationalities", values: ["IN"] },
      { type: "inSet", attr: "targetLevel", values: ["BACHELOR", "MASTER"] },
      { type: "inSet", attr: "targetCountries", values: ["US", "GB", "CA", "AU", "DE", "IE", "NZ", "SG"] },
      { type: "anyOf", label: "Class 12 at least 60, or UG result at least 60", children: [
        { type: "range", attr: "class12.score100", min: 60 },
        { type: "range", attr: "ug.score100", min: 60 },
      ] },
    ] },
    loan: { maxAmount: money(7500000, "INR"), interestRate: { min: 10, max: 13 }, collateralFreeUpTo: money(4000000, "INR"), cosignerRequired: true, moratorium: "Course length + 6 months", repaymentYears: 12 },
    links: [],
  }),
  opp({
    id: "loan_premier_institute", kind: "LOAN", basis: "LOAN",
    title: "Premier Institute Education Loan", provider: { name: "Sample Cooperative Bank", type: "BANK" },
    summary: "Lower-rate, collateral-free loan for students admitted to listed institutes.",
    howToApply: "Apply with your admission letter from a listed institute.",
    countries: ["IN"], homeStates: ["*"], levels: ["BACHELOR", "MASTER"], fields: ["*"],
    eligibility: { type: "allOf", children: [
      { type: "inSet", attr: "nationalities", values: ["IN"] },
      { type: "inSet", attr: "admittedTo", values: ["prog_ait_btech_cse", "prog_ait_mtech_ai", "prog_sab_mba"] },
    ] },
    loan: { maxAmount: money(4000000, "INR"), interestRate: { min: 8, max: 9.5 }, collateralFreeUpTo: money(4000000, "INR"), cosignerRequired: false, moratorium: "Course length + 1 year", repaymentYears: 15 },
    links: [{ institutionId: "inst_aravali_tech" }, { institutionId: "inst_sabarmati_business", programId: "prog_sab_mba" }],
  }),
];
