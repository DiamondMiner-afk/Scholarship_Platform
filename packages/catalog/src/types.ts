import type { CountryCode, Level, Money, SourceRef, ZonedDeadline } from "@sw/domain";
import type { AttributeDefinition, AwardScheduleJson, Checkable, RuleJson } from "@sw/eligibility";

export type PublishStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
export type Region = "INDIA" | "ABROAD" | "ALL";

export type InstitutionType =
  | "CENTRAL_UNIVERSITY"
  | "STATE_UNIVERSITY"
  | "DEEMED_UNIVERSITY"
  | "PRIVATE_UNIVERSITY"
  | "INSTITUTE_OF_NATIONAL_IMPORTANCE"
  | "COLLEGE"
  | "FOREIGN_UNIVERSITY";

export const INSTITUTION_TYPE_LABELS: Record<InstitutionType, string> = {
  CENTRAL_UNIVERSITY: "Central university",
  STATE_UNIVERSITY: "State university",
  DEEMED_UNIVERSITY: "Deemed university",
  PRIVATE_UNIVERSITY: "Private university",
  INSTITUTE_OF_NATIONAL_IMPORTANCE: "Institute of national importance",
  COLLEGE: "College",
  FOREIGN_UNIVERSITY: "University (abroad)",
};

export interface ExternalId {
  source: "AISHE" | "ROR" | "IPEDS" | "WIKIDATA" | "HIPO";
  id: string;
}

export interface Institution {
  id: string;
  slug: string;
  name: string;
  country: CountryCode;
  regionCode?: string;
  city: string;
  type: InstitutionType;
  website: string;
  aidPageUrl?: string;
  summary: string;
  externalIds: ExternalId[];
  status: PublishStatus;
  source: SourceRef;
  lastVerifiedAt: string;
}

export interface ProgramCost {
  audience: "DOMESTIC" | "INTERNATIONAL";
  tuition: Money;
  fees?: Money;
  living?: Money;
  academicYear: string;
}

export interface Cutoff {
  exam: string;
  year: number;
  round: string;
  quota?: string;
  category?: string;
  closingRank?: number;
  minScore?: number;
}

export interface Program {
  id: string;
  slug: string;
  institutionId: string;
  name: string;
  level: Level;
  field: string;
  durationMonths: number;
  languages: string[];
  examsAccepted: string[];
  intake?: string;
  admissionRule?: RuleJson;
  costs: ProgramCost[];
  cutoffs: Cutoff[];
  status: PublishStatus;
  source: SourceRef;
  lastVerifiedAt: string;
}

export type ProviderType = "GOVERNMENT" | "UNIVERSITY" | "CORPORATE" | "TRUST" | "FOUNDATION" | "BANK" | "LENDER";

export interface LoanTerms {
  maxAmount: Money;
  interestRate: { min: number; max: number };
  collateralFreeUpTo?: Money;
  cosignerRequired: boolean;
  moratorium?: string;
  repaymentYears?: number;
}

export interface Opportunity {
  id: string;
  slug: string;
  kind: "SCHOLARSHIP" | "LOAN";
  basis: "MERIT" | "NEED" | "MERIT_AND_NEED" | "TARGETED" | "RANK" | "LOAN";
  title: string;
  provider: { name: string; type: ProviderType };
  summary: string;
  howToApply: string;
  /** Study destinations; ["*"] = any. */
  countries: string[];
  /** Indian domicile states; ["*"] = any. */
  homeStates: string[];
  levels: string[];
  fields: string[];
  closesAt?: ZonedDeadline;
  eligibility: RuleJson;
  award?: AwardScheduleJson;
  loan?: LoanTerms;
  /** Yearly tuition a waiver applies to (used to value waiver bands for ranking). */
  indicativeValue?: Money;
  renewal?: string;
  links: Array<{ institutionId: string; programId?: string }>;
  status: PublishStatus;
  source: SourceRef;
  lastVerifiedAt: string;
}

export interface InstitutionFilter {
  q?: string;
  country?: string;
  state?: string;
  type?: InstitutionType;
  region?: Region;
}

export interface ProgramFilter {
  q?: string;
  country?: string;
  level?: string;
  field?: string;
  exam?: string;
  institutionId?: string;
}

export interface OpportunityFilter {
  q?: string;
  kind?: "SCHOLARSHIP" | "LOAN";
  country?: string;
  state?: string;
  level?: string;
  field?: string;
  basis?: string;
  region?: Region;
  includeClosed?: boolean;
}

/** The database pre-filter for matching (design doc §6.6). */
export interface CandidateQuery {
  targetCountries: string[];
  homeState?: string;
  targetLevels: string[];
  fields: string[];
  examsTaken: string[];
  now?: Date;
}

/**
 * Repository (design doc §7.7). Async so a Supabase implementation in
 * packages/adapters-supabase can replace the in-memory one without changes.
 */
export interface CatalogRepository {
  searchInstitutions(f?: InstitutionFilter): Promise<Institution[]>;
  getInstitution(slugOrId: string): Promise<Institution | null>;
  searchPrograms(f?: ProgramFilter): Promise<Program[]>;
  getProgram(slugOrId: string): Promise<Program | null>;
  searchOpportunities(f?: OpportunityFilter): Promise<Opportunity[]>;
  getOpportunity(slugOrId: string): Promise<Opportunity | null>;
  fundingFor(institutionId: string, programId?: string): Promise<Opportunity[]>;
  candidates(q: CandidateQuery): Promise<Opportunity[]>;
  /** A scholarship, loan or program as something the checker can evaluate. */
  checkable(targetId: string): Promise<Checkable | null>;
  /** Display names for institution and program ids used as rule values. */
  labels(ids: string[]): Promise<Record<string, string>>;
  /** Admin-defined criteria (attribute_definitions where built_in = false). */
  customAttributes(): Promise<AttributeDefinition[]>;
}
