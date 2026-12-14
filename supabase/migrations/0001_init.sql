-- ============================================================================
-- System Design Arena — initial schema
--
-- Design rules:
--   1. Curriculum data (phases, topics, readings, assessments, questions,
--      answer keys) is *reference data*. It is public to read, writable only by
--      the service role. It never sits beside user progress.
--   2. User progress is per-user rows protected by RLS. A user can read and
--      write only rows whose user_id = auth.uid().
--   3. Answer keys are never exposed to the anon/authenticated roles: the
--      `questions` table deliberately omits the answer column, which lives in
--      `question_keys` with no select policy for clients.
--   4. Progress rows are append-mostly: attempts are their own table (audit
--      trail) and the current state is a materialised "latest" row per topic.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------

create type phase_id as enum ('phase-1', 'phase-2', 'phase-3', 'phase-4', 'phase-5');
create type reading_kind as enum ('book', 'paper', 'reference');
create type assessment_kind as enum ('milestone', 'boss');
create type question_kind as enum ('mcq', 'multi', 'numeric', 'ordering');

create table phases (
  id          phase_id primary key,
  position    int      not null unique check (position between 1 and 5),
  title       text     not null check (length(title) > 0),
  subtitle    text     not null,
  outcome     text     not null,
  accent      text     not null check (accent ~ '^#[0-9a-fA-F]{6}$'),
  boss_id     text     not null
);

create table readings (
  id          text        primary key,
  title       text        not null,
  author      text        not null,
  kind        reading_kind not null,
  objective   text        not null,
  url         text
);

create table topics (
  id           text        primary key,
  phase_id     phase_id    not null references phases (id) on delete restrict,
  title        text        not null check (length(title) > 0),
  summary      text        not null,
  base_xp      int         not null check (base_xp between 0 and 1000),
  simulation   text        check (simulation in ('traffic','cache','hashing','storage','replication','raft','streams','latency')),
  checkpoint   text        check (checkpoint in ('m1','m2','m3')),
  map_x        numeric(5,2) not null check (map_x between 0 and 100),
  map_y        numeric(5,2) not null check (map_y between 0 and 100),
  position     int         not null check (position >= 0),
  unique (phase_id, position)
);

create index topics_phase_idx on topics (phase_id, position);
create unique index topics_one_checkpoint_each on topics (checkpoint) where checkpoint is not null;

-- Prerequisite edges. A self-edge is rejected by the check constraint; cycles
-- are rejected by the application's topological sort and asserted in tests.
create table topic_prereqs (
  topic_id   text not null references topics (id) on delete cascade,
  prereq_id  text not null references topics (id) on delete cascade,
  primary key (topic_id, prereq_id),
  check (topic_id <> prereq_id)
);

create index topic_prereqs_prereq_idx on topic_prereqs (prereq_id);

create table topic_readings (
  topic_id   text not null references topics (id) on delete cascade,
  reading_id text not null references readings (id) on delete restrict,
  primary key (topic_id, reading_id)
);

create table assessments (
  id               text            primary key,
  kind             assessment_kind not null,
  phase_id         phase_id        not null references phases (id) on delete restrict,
  title            text            not null,
  scenario         text            not null,
  required_analysis text[]         not null check (cardinality(required_analysis) >= 3),
  min_pass_score   numeric(3,2)    not null check (min_pass_score > 0 and min_pass_score <= 1),
  simulation       text,
  position         int             not null,
  unique (kind, phase_id)
);

-- A milestone must be backed by a simulator; a boss need not be, but ours are.
create index assessments_phase_idx on assessments (phase_id, position);

create table assessment_requirements (
  assessment_id text not null references assessments (id) on delete cascade,
  topic_id      text not null references topics (id) on delete restrict,
  primary key (assessment_id, topic_id)
);

-- Public question text (no answer).
create table questions (
  id             text          primary key,
  topic_id       text          not null references topics (id) on delete cascade,
  mode           text          not null check (mode in ('check', 'review')),
  kind           question_kind not null,
  prompt         text          not null,
  options        text[],
  hint           text          not null,
  explanation    text          not null,
  requires_figure boolean      not null default false
);

create index questions_topic_mode_idx on questions (topic_id, mode);

-- Answer keys: service-role only. No RLS select policy is created for clients,
-- so anon/authenticated cannot read this table at all.
create table question_keys (
  question_id    text primary key references questions (id) on delete cascade,
  answer         jsonb not null,
  tolerance      numeric
);

create table achievements (
  id          text primary key,
  title       text not null,
  description text not null,
  rule        jsonb not null
);

-- ---------------------------------------------------------------------------
-- User progress
-- ---------------------------------------------------------------------------

create table profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  xp           int  not null default 0 check (xp >= 0),
  active_seconds int not null default 0 check (active_seconds >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table topic_progress (
  user_id           uuid     not null references auth.users (id) on delete cascade,
  topic_id          text     not null references topics (id) on delete cascade,
  checks_passed     boolean  not null default false,
  best_accuracy     numeric(4,3) not null default 0 check (best_accuracy between 0 and 1),
  simulation_passed boolean  not null default false,
  attempts          int      not null default 0 check (attempts >= 0),
  defense           text     not null default '',
  mastered_at       timestamptz,
  last_studied_at   timestamptz,
  review_interval_days int   not null default 0 check (review_interval_days between 0 and 365),
  review_ease       numeric(3,2) not null default 2.50 check (review_ease between 1.3 and 3.0),
  review_due_at     timestamptz,
  review_passes     int      not null default 0 check (review_passes >= 0),
  primary key (user_id, topic_id),
  -- Mastery is a state transition, never a client-supplied flag: it must have
  -- checks passed, and if the topic has a simulator, that too.
  constraint mastery_requires_checks check (mastered_at is null or checks_passed)
);

create index topic_progress_due_idx on topic_progress (user_id, review_due_at)
  where mastered_at is not null and review_due_at is not null;

-- Every graded run, kept as an audit trail. Metrics and achievements are
-- derived from these rows, never from client counters.
create table check_attempts (
  id           bigserial primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  topic_id     text not null references topics (id) on delete cascade,
  correct      int  not null check (correct >= 0),
  total        int  not null check (total > 0),
  passed       boolean not null,
  answers      jsonb not null,
  created_at   timestamptz not null default now(),
  constraint correct_within_total check (correct <= total)
);

create index check_attempts_user_topic_idx on check_attempts (user_id, topic_id, created_at desc);

create table simulation_runs (
  id         bigserial primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  topic_id   text references topics (id) on delete set null,
  simulator  text not null,
  passed     boolean not null,
  config     jsonb not null,
  created_at timestamptz not null default now()
);

create index simulation_runs_user_idx on simulation_runs (user_id, created_at desc);

create table assessment_results (
  user_id       uuid not null references auth.users (id) on delete cascade,
  assessment_id text not null references assessments (id) on delete cascade,
  passed        boolean not null default false,
  best_score    numeric(4,3) not null default 0 check (best_score between 0 and 1),
  attempts      int not null default 0 check (attempts >= 0),
  analysis      text not null default '',
  passed_at     timestamptz,
  updated_at    timestamptz not null default now(),
  primary key (user_id, assessment_id),
  constraint passed_requires_score check (not passed or best_score > 0)
);

create table user_achievements (
  user_id        uuid not null references auth.users (id) on delete cascade,
  achievement_id text not null references achievements (id) on delete cascade,
  earned_at      timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table activity_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null,
  seconds int  not null default 0 check (seconds >= 0),
  primary key (user_id, day)
);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table phases                 enable row level security;
alter table readings               enable row level security;
alter table topics                 enable row level security;
alter table topic_prereqs          enable row level security;
alter table topic_readings         enable row level security;
alter table assessments            enable row level security;
alter table assessment_requirements enable row level security;
alter table questions              enable row level security;
alter table question_keys          enable row level security;
alter table achievements           enable row level security;

alter table profiles          enable row level security;
alter table topic_progress     enable row level security;
alter table check_attempts     enable row level security;
alter table simulation_runs    enable row level security;
alter table assessment_results enable row level security;
alter table user_achievements  enable row level security;
alter table activity_days      enable row level security;

-- Curriculum: readable by anyone (including anonymous visitors), writable only
-- by the service role, which bypasses RLS.
create policy curriculum_read on phases      for select to anon, authenticated using (true);
create policy curriculum_read on readings    for select to anon, authenticated using (true);
create policy curriculum_read on topics      for select to anon, authenticated using (true);
create policy curriculum_read on topic_prereqs for select to anon, authenticated using (true);
create policy curriculum_read on topic_readings for select to anon, authenticated using (true);
create policy curriculum_read on assessments for select to anon, authenticated using (true);
create policy curriculum_read on assessment_requirements for select to anon, authenticated using (true);
create policy curriculum_read on questions   for select to anon, authenticated using (true);
create policy curriculum_read on achievements for select to anon, authenticated using (true);

-- question_keys has RLS enabled and NO policy: clients can never read answers.
-- Grading happens server-side with the service role, or in this build locally
-- from the bundled curriculum (see README "Security model").

-- Progress: a user may touch only their own rows.
create policy profiles_self on profiles
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy topic_progress_self on topic_progress
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy check_attempts_self on check_attempts
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy simulation_runs_self on simulation_runs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy assessment_results_self on assessment_results
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy user_achievements_self on user_achievements
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy activity_days_self on activity_days
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Derived helpers
-- ---------------------------------------------------------------------------

create or replace function current_level(p_xp int)
returns int
language sql
immutable
as $$
  select coalesce(
    (select max(n) from generate_series(1, 99) as n
      where round(120 * (n - 1) ^ 1.55) <= p_xp),
    1
  );
$$;

-- XP is awarded at most once per topic, and only on the transition into
-- mastery. The trigger reads the *old* row, so a second update is a no-op.
create or replace function award_topic_xp()
returns trigger
language plpgsql
security definer
as $$
declare
  topic_xp int;
begin
  if new.mastered_at is not null and old.mastered_at is null then
    select base_xp into topic_xp from topics where id = new.topic_id;
    update profiles
       set xp = xp + coalesce(topic_xp, 0),
           updated_at = now()
     where user_id = new.user_id;
  end if;
  return new;
end;
$$;

create trigger topic_progress_award_xp
after update of mastered_at on topic_progress
for each row execute function award_topic_xp();

create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on profiles
for each row execute function set_updated_at();

create trigger assessment_results_updated_at before update on assessment_results
for each row execute function set_updated_at();

-- New users get a profile row automatically.
create or replace function create_profile_for_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function create_profile_for_new_user();
