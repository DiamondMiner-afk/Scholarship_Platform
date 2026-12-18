import { defaultRuleRegistry, type AttributeDefinition, type Checkable } from "@sw/eligibility";
import type {
  CandidateQuery,
  CatalogRepository,
  Institution,
  InstitutionFilter,
  Opportunity,
  OpportunityFilter,
  Program,
  ProgramFilter,
  Region,
} from "./types";

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
const anyOrHas = (arr: string[], v?: string) => !v || arr.includes("*") || arr.includes(v);
const overlapsOrAny = (arr: string[], want: string[]) => arr.includes("*") || want.length === 0 || arr.some((x) => want.includes(x));

export function opportunityRegion(o: Pick<Opportunity, "countries">): Region {
  if (o.countries.includes("*")) return "ALL";
  if (o.countries.every((c) => c === "IN")) return "INDIA";
  if (!o.countries.includes("IN")) return "ABROAD";
  return "ALL";
}

function matchesRegion(r: Region, filter?: Region): boolean {
  return !filter || filter === "ALL" || r === "ALL" || r === filter;
}

/** Exams an opportunity's rule needs in every branch (the exams_used column). */
export function examsUsed(o: Pick<Opportunity, "eligibility">): string[] {
  return defaultRuleRegistry().build(o.eligibility).requiredExams();
}

export class InMemoryCatalogRepository implements CatalogRepository {
  constructor(
    private readonly data: {
      institutions: Institution[];
      programs: Program[];
      opportunities: Opportunity[];
      customAttributes?: AttributeDefinition[];
    },
  ) {}

  private published<T extends { status: string }>(xs: T[]): T[] {
    return xs.filter((x) => x.status === "PUBLISHED");
  }

  async searchInstitutions(f: InstitutionFilter = {}) {
    const q = f.q ? norm(f.q) : null;
    return this.published(this.data.institutions).filter(
      (i) =>
        (!q || norm(`${i.name} ${i.city}`).includes(q)) &&
        (!f.country || i.country === f.country) &&
        (!f.state || i.regionCode === f.state) &&
        (!f.type || i.type === f.type) &&
        (!f.region || f.region === "ALL" || (f.region === "INDIA" ? i.country === "IN" : i.country !== "IN")),
    );
  }

  async getInstitution(slugOrId: string) {
    return this.published(this.data.institutions).find((i) => i.slug === slugOrId || i.id === slugOrId) ?? null;
  }

  async searchPrograms(f: ProgramFilter = {}) {
    const q = f.q ? norm(f.q) : null;
    const inst = new Map(this.data.institutions.map((i) => [i.id, i]));
    return this.published(this.data.programs).filter((p) => {
      const i = inst.get(p.institutionId);
      return (
        (!q || norm(`${p.name} ${i?.name ?? ""}`).includes(q)) &&
        (!f.country || i?.country === f.country) &&
        (!f.level || p.level === f.level) &&
        (!f.field || p.field === f.field) &&
        (!f.exam || p.examsAccepted.includes(f.exam)) &&
        (!f.institutionId || p.institutionId === f.institutionId)
      );
    });
  }

  async getProgram(slugOrId: string) {
    return this.published(this.data.programs).find((p) => p.slug === slugOrId || p.id === slugOrId) ?? null;
  }

  async searchOpportunities(f: OpportunityFilter = {}) {
    const q = f.q ? norm(f.q) : null;
    const now = Date.now();
    return this.published(this.data.opportunities).filter(
      (o) =>
        (!q || norm(`${o.title} ${o.provider.name} ${o.summary}`).includes(q)) &&
        (!f.kind || o.kind === f.kind) &&
        anyOrHas(o.countries, f.country) &&
        anyOrHas(o.homeStates, f.state) &&
        anyOrHas(o.levels, f.level) &&
        anyOrHas(o.fields, f.field) &&
        (!f.basis || o.basis === f.basis) &&
        matchesRegion(opportunityRegion(o), f.region) &&
        (f.includeClosed || !o.closesAt || new Date(o.closesAt.at).getTime() > now),
    );
  }

  async getOpportunity(slugOrId: string) {
    return this.published(this.data.opportunities).find((o) => o.slug === slugOrId || o.id === slugOrId) ?? null;
  }

  async fundingFor(institutionId: string, programId?: string) {
    return this.published(this.data.opportunities).filter((o) =>
      o.links.some((l) => l.institutionId === institutionId && (!programId || !l.programId || l.programId === programId)),
    );
  }

  /** Mirrors the SQL pre-filter in design doc §6.6. */
  async candidates(q: CandidateQuery) {
    const now = (q.now ?? new Date()).getTime();
    return this.published(this.data.opportunities).filter(
      (o) =>
        (!o.closesAt || new Date(o.closesAt.at).getTime() > now) &&
        overlapsOrAny(o.countries, q.targetCountries) &&
        (o.homeStates.includes("*") || !q.homeState || o.homeStates.includes(q.homeState)) &&
        overlapsOrAny(o.levels, q.targetLevels) &&
        overlapsOrAny(o.fields, q.fields) &&
        examsUsed(o).every((e) => q.examsTaken.includes(e)),
    );
  }

  async checkable(targetId: string): Promise<Checkable | null> {
    const o = await this.getOpportunity(targetId);
    if (o) {
      return {
        id: o.id,
        kind: o.kind,
        title: o.title,
        eligibility: o.eligibility,
        award: o.award,
        howToApply: o.howToApply,
        source: o.source,
        lastVerifiedAt: o.lastVerifiedAt,
      };
    }
    const p = await this.getProgram(targetId);
    if (p?.admissionRule) {
      const latest = [...p.cutoffs].sort((a, b) => b.year - a.year)[0];
      return {
        id: p.id,
        kind: "PROGRAM",
        title: p.name,
        eligibility: p.admissionRule,
        source: p.source,
        lastVerifiedAt: p.lastVerifiedAt,
        howToApply: "Apply through the institution's official admissions page.",
        disclaimer: latest
          ? `Admission estimate based on the ${latest.year} cut-off (${latest.round}); not a guarantee. Cut-offs change every year.`
          : "Admission estimate based on published minimum requirements; meeting them does not guarantee admission.",
      };
    }
    return null;
  }

  async labels(ids: string[]) {
    const out: Record<string, string> = {};
    const inst = new Map(this.data.institutions.map((i) => [i.id, i]));
    for (const id of ids) {
      const i = inst.get(id);
      if (i) out[id] = i.name;
      const p = this.data.programs.find((x) => x.id === id);
      if (p) out[id] = `${p.name}, ${inst.get(p.institutionId)?.name ?? ""}`.replace(/, $/, "");
    }
    return out;
  }

  async customAttributes() {
    return this.data.customAttributes ?? [];
  }
}
