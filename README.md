# Scholarship Wrapper

Indian and international scholarship, loan and university platform. Students add their details (or upload a resume) and see which scholarships, loans and programs they are eligible for, criterion by criterion, with the award band they fall in.

Built from the **System Design Document v3.0** (`Scholarship_Wrapper_System_Design_v3`).

> **Demo data:** every institution, program, scholarship and loan in `packages/catalog/src/seed.ts` is fictional, with placeholder numbers. Real data arrives through the import pipeline and editor review.

## Quick start

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # rule engine, score conversion, matching, resume parsing
npm run typecheck
npm run build
```

Needs Node 20+.

## What's in it

| Area (design doc §) | Status |
| --- | --- |
| University & program catalog, India + abroad (2.1) | ✅ Search and filters, institution and program pages, costs, past cut-offs |
| Scholarships and loans, score-based award bands (2.2) | ✅ Award tiers, loan terms, links to institutions and programs, renewal text |
| Student profile and scores (2.3) | ✅ Percentage / CGPA / GPA / IB / A-levels, 15 exams, optional sensitive details; stored in the browser for now |
| **Resume upload** | ✅ PDF or text; extracts marks, CGPA, exam scores, level and field; the student confirms each item |
| "Am I eligible?" checker (2.4) | ✅ Only the needed questions, pre-filled from profile, works for guests, ✓ ✗ ? per criterion, expected award, near-miss gap, program admission estimate |
| Personal matching (2.5) | ✅ Eligible / needs info / near miss, ranking by deadline, value, specificity and freshness, India/abroad filters |
| Application tracker (2.7) | ✅ Status and document checklist (browser storage) |
| Error reports (2.6) | ✅ On every page (in memory until the DB is connected) |
| Rule dry run + criteria dictionary (2.6, 6.3) | ✅ `/admin` (read-only, **not behind login yet**) |
| Supabase schema + RLS (6.8, 6.9) | ✅ Written in `supabase/migrations`, not yet applied |
| Open-data import pipeline (2.6, 6.7) | ⏳ Next |
| Auth, saved profiles, re-matching, reminders, AI assistant, funding plan | ⏳ Later |

## Layout (design doc §6.1)

```
apps/web/                     Next.js 16 app (App Router, Tailwind v4)
  src/app/(public)/           scholarships, loans, opportunities/[slug], universities, programs
  src/app/(student)/          profile (+ resume upload), matches, tracker
  src/app/(admin)/admin/      rule dry run, criteria dictionary
  src/app/api/v1/             thin route handlers (see below)
  src/lib/server.ts           composition root: swap the sample catalog for Supabase here
packages/
  domain/                     Money, Score100, ZonedDeadline, SourceRef, exchange rates
  scores/                     GradeConverter + registry, exams table
  eligibility/                rule engine (Composite, 3-valued), RuleRegistry, criteria dictionary,
                              award schedules, profile → attributes, EligibilityChecker
  catalog/                    CatalogRepository interface, in-memory implementation, sample seed
  recommendation/             MatchService, RankingStrategy
  resume/                     resume text → profile suggestions with evidence
supabase/migrations/          tables, indexes, RLS policies
```

Packages are plain TypeScript with no framework dependency, so the same code can run in Next.js route handlers and Supabase Edge Functions.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/v1/institutions?q=&country=&state=&type=&region=` | Search institutions |
| GET | `/api/v1/institutions/{slug}` | Institution with programs and funding |
| GET | `/api/v1/programs?q=&country=&level=&field=&exam=` | Search programs |
| GET | `/api/v1/opportunities?kind=&country=&state=&level=&field=&basis=&region=` | Search scholarships and loans |
| GET | `/api/v1/check/{targetId}/questions` | Questions needed for one item |
| POST | `/api/v1/check/{targetId}` | `{ answers }` → per-criterion report (guest OK, nothing stored) |
| POST | `/api/v1/matches` | `{ profile, kind?, region? }` → ranked matches (becomes `GET /me/matches` with auth) |
| POST | `/api/v1/resume/parse` | multipart `file` (PDF/txt ≤ 5 MB) → profile suggestions |
| POST | `/api/v1/reports` | Report incorrect information |
| GET | `/api/v1/attributes` | Criteria dictionary |
| POST | `/api/v1/admin/rules/dry-run` | Test a rule against must-pass / must-fail profiles |

## Writing rules

Rules are JSON trees (design doc §6.4): `range`, `inSet`, `equals`, `examRank`, `moneyMax`, combined with `allOf`, `anyOf`, `atLeastNOf`. Attribute keys come from the criteria dictionary (for example `class12.score100`, `ug.cgpa`, `exam.IELTS.overall`, `householdIncome`, `custom.<key>`).

```json
{ "type": "allOf", "children": [
  { "type": "inSet", "attr": "homeState", "values": ["MH"] },
  { "type": "range", "attr": "class12.score100", "min": 80 },
  { "type": "moneyMax", "attr": "householdIncome", "max": { "amount": 800000, "currency": "INR" } }
]}
```

An unanswered question gives **UNKNOWN**, never a false "not eligible". Test new rules at `/admin` before publishing.

**Extending:** a new grading system is one `GradeConverter` registered in `defaultGradeConverters()`. A new rule type is one class registered in `defaultRuleRegistry()`. A new criterion is a dictionary row with the `custom.` prefix. A new exam is a row in `EXAMS`.

## Next steps

1. Create the Supabase project, apply the migration, and write `packages/adapters-supabase` implementing `CatalogRepository`. Switch to it in `apps/web/src/lib/server.ts`.
2. Supabase Auth: move the profile and tracker from localStorage to `student_profiles` / `applications`, with consent flows (DPDP / GDPR). Put `/admin` and the dry-run API behind editor roles.
3. Import pipeline (`packages/ingestion`): a `SourceAdapter` per source (AISHE, ROR, Hipo, Wikidata, College Scorecard, CSV), with mapper, validators, entity resolver, staging and a review queue.
4. Seed real, verified scholarships by CSV, with rules and test profiles.
5. Re-match job, reminders, funding plan, AI assistant (P1).
6. Have a lawyer confirm data-source licenses, the privacy notice and consent before launch (design doc §8).
