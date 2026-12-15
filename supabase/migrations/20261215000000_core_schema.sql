-- Scholarship Wrapper — core schema (design doc v3 §6.8) and Row Level Security (§6.9).
-- Not yet applied anywhere: the app currently runs on the in-memory sample catalog.
-- Apply with `supabase db push` once a project is linked.

create extension if not exists pg_trgm;
create extension if not exists vector;

create schema if not exists staging;

-- ------------------------------------------------------------------ Roles

create type app_role as enum ('student', 'editor', 'reviewer', 'admin');
create type publish_status as enum ('DRAFT', 'PUBLISHED', 'ARCHIVED');

create table user_roles (
  user_id uuid not null references auth.users on delete cascade,
  role app_role not null,
  primary key (user_id, role)
);

create or replace function has_role(r app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_roles where user_id = auth.uid() and (role = r or role = 'admin'));
$$;

create table consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  purpose text not null,              -- e.g. 'store_profile', 'sensitive_details', 'parental'
  jurisdiction text not null,         -- 'IN' (DPDP), 'EU' (GDPR) …
  granted boolean not null,
  guardian_verified boolean not null default false,
  at timestamptz not null default now()
);

-- ------------------------------------------------------------------ Sources and provenance

create table sources (
  id text primary key,                -- 'AISHE', 'ROR', 'HIPO', 'WIKIDATA', 'SCORECARD', 'CSV', 'OFFICIAL_PAGE'
  name text not null,
  adapter text not null,
  license text not null,
  attribution_text text,
  schedule text,                      -- cron expression
  last_run_at timestamptz,
  enabled boolean not null default true
);

-- ------------------------------------------------------------------ Catalog: institutions and programs

create table institutions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name jsonb not null,                -- by language: {"en": "...", "hi": "..."}
  country char(2) not null,
  region_code text,
  city text,
  type text not null,
  website text,
  aid_page_url text,
  summary jsonb,
  status publish_status not null default 'DRAFT',
  current_version int not null default 1,
  source_ref jsonb not null,          -- {name, url, license, fetchedAt}
  last_verified_at timestamptz,
  search tsvector generated always as (to_tsvector('simple', coalesce(name->>'en', '') || ' ' || coalesce(city, ''))) stored
);
create index institutions_country_idx on institutions (country, region_code) where status = 'PUBLISHED';
create index institutions_search_idx on institutions using gin (search);
create index institutions_name_trgm on institutions using gin ((name->>'en') gin_trgm_ops);

create table external_ids (
  institution_id uuid not null references institutions on delete cascade,
  source text not null check (source in ('AISHE', 'ROR', 'IPEDS', 'WIKIDATA', 'HIPO')),
  external_id text not null,
  unique (source, external_id)
);

create table programs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  institution_id uuid not null references institutions on delete cascade,
  name jsonb not null,
  level text not null,
  field text not null,
  duration_months int,
  languages text[] not null default '{en}',
  exams_accepted text[] not null default '{}',
  intake text,
  admission_rule jsonb,               -- same rule JSON as scholarships
  status publish_status not null default 'DRAFT',
  source_ref jsonb not null,
  last_verified_at timestamptz
);
create index programs_inst_idx on programs (institution_id);
create index programs_filter_idx on programs (level, field) where status = 'PUBLISHED';
create index programs_exams_idx on programs using gin (exams_accepted);

create table cutoffs (
  id bigint generated always as identity primary key,
  program_id uuid not null references programs on delete cascade,
  exam text not null,
  year int not null,
  round text not null,
  quota text,
  category text,
  closing_rank int,
  min_score numeric,
  source_ref jsonb not null
);

create table program_costs (
  program_id uuid not null references programs on delete cascade,
  audience text not null check (audience in ('DOMESTIC', 'INTERNATIONAL')),
  tuition jsonb not null,             -- {amount, currency}
  fees jsonb,
  living jsonb,
  academic_year text not null,
  primary key (program_id, audience, academic_year)
);

-- ------------------------------------------------------------------ Catalog: scholarships and loans

create table opportunities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  kind text not null check (kind in ('SCHOLARSHIP', 'LOAN')),
  basis text not null,
  provider jsonb not null,            -- {name, type}
  status publish_status not null default 'DRAFT',
  current_version int not null default 1,
  closes_at timestamptz,
  closes_zone text,
  -- Denormalised pre-filter columns (design doc §6.6); '{*}' = any.
  countries text[] not null default '{*}',
  home_states text[] not null default '{*}',
  levels text[] not null default '{*}',
  fields text[] not null default '{*}',
  exams_used text[] not null default '{}',
  last_verified_at timestamptz
);
create index opp_countries_idx on opportunities using gin (countries);
create index opp_states_idx on opportunities using gin (home_states);
create index opp_levels_idx on opportunities using gin (levels);
create index opp_fields_idx on opportunities using gin (fields);
create index opp_exams_idx on opportunities using gin (exams_used);
create index opp_open_idx on opportunities (status, closes_at);

create table opportunity_versions (
  opportunity_id uuid not null references opportunities on delete cascade,
  version int not null,
  content jsonb not null,             -- title, summary, howToApply, renewal, loan terms
  rules jsonb not null,               -- eligibility rule tree
  award_schedule jsonb,               -- {tiers: [{when, benefit}]}
  source_ref jsonb not null,
  created_by uuid references auth.users,
  approved_by uuid references auth.users,
  published_at timestamptz,
  primary key (opportunity_id, version),
  -- Maker-checker: nobody approves their own draft.
  check (approved_by is null or approved_by <> created_by)
);

create table opportunity_links (
  opportunity_id uuid not null references opportunities on delete cascade,
  institution_id uuid not null references institutions on delete cascade,
  program_id uuid references programs on delete cascade
);
create index opp_links_inst_idx on opportunity_links (institution_id);

-- ------------------------------------------------------------------ Criteria, grades, exams

create table attribute_definitions (
  key text primary key,
  type text not null check (type in ('number', 'enum', 'set', 'boolean', 'money', 'grade')),
  allowed_values jsonb,
  labels jsonb not null,              -- {en: {label, question, help}}
  sensitive boolean not null default false,
  built_in boolean not null default false,
  created_by uuid references auth.users,
  check (built_in or key like 'custom.%')
);

create table grade_systems (id text primary key, name text not null, scale text not null, converter text not null, country char(2));
create table exams (id text primary key, name text not null, country char(2), score_type text not null, metrics jsonb not null);

create table exchange_rates (
  currency char(3) not null,
  per_usd numeric not null,
  as_of date not null,
  primary key (currency, as_of)
);

-- ------------------------------------------------------------------ Students

create table student_profiles (
  student_id uuid not null references auth.users on delete cascade,
  version int not null,
  nationalities text[] not null default '{}',
  residence_country char(2),
  home_state text,
  current_level text,
  target_level text,
  target_countries text[] not null default '{}',
  fields text[] not null default '{}',
  household_income jsonb,             -- sensitive: only with consent
  gender text,
  category text,
  has_disability boolean,
  first_generation boolean,
  admitted_to uuid[] not null default '{}',
  custom_answers jsonb not null default '{}',
  currency char(3),
  created_at timestamptz not null default now(),
  primary key (student_id, version)
);

create table academic_records (
  id bigint generated always as identity primary key,
  student_id uuid not null references auth.users on delete cascade,
  level text not null check (level in ('class10', 'class12', 'ug')),
  board text,
  grade_system text not null references grade_systems,
  raw_value text not null,
  score100 numeric,
  is_estimate boolean not null default false,
  year int
);

create table exam_results (
  id bigint generated always as identity primary key,
  student_id uuid not null references auth.users on delete cascade,
  exam text not null references exams,
  score numeric, percentile numeric, rank int, category_rank int, overall numeric, total numeric,
  year int
);

create table matches (
  student_id uuid not null references auth.users on delete cascade,
  profile_version int not null,
  opportunity_id uuid not null references opportunities on delete cascade,
  label text not null check (label in ('ELIGIBLE', 'NEEDS_INFO', 'NEAR_MISS')),
  award jsonb,
  score numeric not null,
  computed_at timestamptz not null default now(),
  primary key (student_id, opportunity_id)
);

create table applications (
  id bigint generated always as identity primary key,
  student_id uuid not null references auth.users on delete cascade,
  target_kind text not null check (target_kind in ('SCHOLARSHIP', 'LOAN', 'PROGRAM')),
  target_id uuid not null,
  status text not null default 'SAVED',
  checklist jsonb not null default '[]',
  saved_at timestamptz not null default now(),
  unique (student_id, target_kind, target_id)
);

create table reminders (
  id bigint generated always as identity primary key,
  application_id bigint not null references applications on delete cascade,
  send_at timestamptz not null,
  channel text not null default 'email',
  sent_at timestamptz
);

create table error_reports (
  id bigint generated always as identity primary key,
  target_id text not null,
  message text not null,
  reporter uuid references auth.users,
  status text not null default 'OPEN',
  at timestamptz not null default now()
);

-- ------------------------------------------------------------------ Import pipeline (staging, never read by student pages)

create table staging.import_runs (
  id bigint generated always as identity primary key,
  source_id text not null references public.sources,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  raw_file_path text,                 -- Supabase Storage path of the file exactly as downloaded
  fetched int default 0, created int default 0, updated int default 0, conflicts int default 0, rejected int default 0,
  status text not null default 'RUNNING'
);

create table staging.staging_records (
  id bigint generated always as identity primary key,
  run_id bigint not null references staging.import_runs on delete cascade,
  entity_type text not null,          -- 'institution' | 'program' | 'opportunity'
  proposed jsonb not null,
  live_id uuid,
  diff jsonb,
  confidence numeric,
  review_status text not null default 'PENDING' check (review_status in ('PENDING', 'APPROVED', 'REJECTED', 'AUTO_APPROVED')),
  created_by uuid references auth.users,
  reviewer uuid references auth.users,
  reviewed_at timestamptz,
  check (reviewer is null or reviewer <> created_by)
);

create table audit_log (
  id bigint generated always as identity primary key,
  actor uuid,
  action text not null,
  entity text not null,
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);

-- ------------------------------------------------------------------ Row Level Security

alter table institutions enable row level security;
alter table external_ids enable row level security;
alter table programs enable row level security;
alter table cutoffs enable row level security;
alter table program_costs enable row level security;
alter table opportunities enable row level security;
alter table opportunity_versions enable row level security;
alter table opportunity_links enable row level security;
alter table attribute_definitions enable row level security;
alter table grade_systems enable row level security;
alter table exams enable row level security;
alter table exchange_rates enable row level security;
alter table sources enable row level security;
alter table student_profiles enable row level security;
alter table academic_records enable row level security;
alter table exam_results enable row level security;
alter table matches enable row level security;
alter table applications enable row level security;
alter table reminders enable row level security;
alter table consents enable row level security;
alter table user_roles enable row level security;
alter table error_reports enable row level security;
alter table audit_log enable row level security;

-- Public catalog: anyone reads published rows; editors read and write everything.
create policy "public read" on institutions for select using (status = 'PUBLISHED' or has_role('editor') or has_role('reviewer'));
create policy "public read" on programs for select using (status = 'PUBLISHED' or has_role('editor') or has_role('reviewer'));
create policy "public read" on opportunities for select using (status = 'PUBLISHED' or has_role('editor') or has_role('reviewer'));
create policy "public read" on opportunity_versions for select using (published_at is not null or has_role('editor') or has_role('reviewer'));
create policy "public read" on cutoffs for select using (true);
create policy "public read" on program_costs for select using (true);
create policy "public read" on opportunity_links for select using (true);
create policy "public read" on external_ids for select using (true);
create policy "public read" on attribute_definitions for select using (true);
create policy "public read" on grade_systems for select using (true);
create policy "public read" on exams for select using (true);
create policy "public read" on exchange_rates for select using (true);

create policy "editors write" on institutions for all using (has_role('editor')) with check (has_role('editor'));
create policy "editors write" on programs for all using (has_role('editor')) with check (has_role('editor'));
create policy "editors write" on opportunities for all using (has_role('editor')) with check (has_role('editor'));
create policy "editors draft" on opportunity_versions for insert with check (has_role('editor') and created_by = auth.uid() and approved_by is null);
-- Publishing: reviewers only, never their own drafts (also enforced by the check constraint).
create policy "reviewers publish" on opportunity_versions for update using (has_role('reviewer') and created_by <> auth.uid()) with check (approved_by = auth.uid());
create policy "admins manage criteria" on attribute_definitions for all using (has_role('admin')) with check (has_role('admin'));
create policy "editors read sources" on sources for select using (has_role('editor') or has_role('reviewer'));
create policy "admins manage sources" on sources for all using (has_role('admin')) with check (has_role('admin'));

-- Students: only their own rows.
create policy "own rows" on student_profiles for all using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "own rows" on academic_records for all using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "own rows" on exam_results for all using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "own rows" on matches for select using (student_id = auth.uid());
create policy "own rows" on applications for all using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy "own rows" on reminders for select using (exists (select 1 from applications a where a.id = application_id and a.student_id = auth.uid()));
create policy "own rows" on consents for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own roles" on user_roles for select using (user_id = auth.uid() or has_role('admin'));

-- Error reports: anyone can file; editors read.
create policy "anyone reports" on error_reports for insert with check (true);
create policy "editors read reports" on error_reports for select using (has_role('editor'));
create policy "admins read audit" on audit_log for select using (has_role('admin'));

-- Staging schema: not exposed to the API roles at all; import jobs use the service role on the server only.
revoke all on schema staging from anon, authenticated;
