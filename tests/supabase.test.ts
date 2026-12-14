import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0001_init.sql"), "utf8");
const lower = sql.toLowerCase();

describe("database schema", () => {
  it("defines curriculum and progress in separate tables", () => {
    for (const table of ["phases", "readings", "topics", "assessments", "questions"]) {
      expect(lower).toContain(`create table ${table} `);
    }
    for (const table of ["profiles", "topic_progress", "check_attempts", "assessment_results", "activity_days"]) {
      expect(lower).toContain(`create table ${table} `);
    }
  });

  it("keeps answer keys in a table with RLS and no client policy", () => {
    expect(lower).toContain("create table question_keys");
    expect(lower).toContain("alter table question_keys          enable row level security;");
    // No select policy is granted on question_keys to anon/authenticated.
    const policyLines = sql.split("\n").filter((line) => /^\s*create policy/i.test(line));
    expect(policyLines.filter((line) => /question_keys/i.test(line))).toHaveLength(0);
  });

  it("enables RLS on every table", () => {
    const tables = [...sql.matchAll(/create table (\w+)/g)].map((m) => m[1]);
    expect(tables.length).toBeGreaterThan(12);
    for (const table of tables) {
      const pattern = new RegExp(`alter table ${table}\\s+enable row level security`, "i");
      expect(pattern.test(sql), `${table} has no RLS`).toBe(true);
    }
  });

  it("scopes every user table to auth.uid()", () => {
    for (const table of ["profiles", "topic_progress", "check_attempts", "simulation_runs", "assessment_results", "user_achievements", "activity_days"]) {
      const policy = new RegExp(`create policy \\w+ on ${table}\\s+for all to authenticated using \\(user_id = auth\\.uid\\(\\)\\)`, "i");
      expect(policy.test(sql), `${table} lacks a self policy`).toBe(true);
    }
  });

  it("has foreign keys, checks and indexes on the hot paths", () => {
    expect(lower).toContain("references topics (id) on delete cascade");
    expect(lower).toContain("check (best_accuracy between 0 and 1)");
    expect(lower).toContain("check (topic_id <> prereq_id)");
    expect(lower).toContain("create index topics_phase_idx");
    expect(lower).toContain("create index topic_progress_due_idx");
    expect(lower).toContain("create unique index topics_one_checkpoint_each");
  });

  it("enforces that mastery requires checks to have passed", () => {
    expect(lower).toContain("constraint mastery_requires_checks check (mastered_at is null or checks_passed)");
  });

  it("awards XP once per mastery transition, in the database", () => {
    expect(lower).toContain("create or replace function award_topic_xp()");
    expect(lower).toContain("if new.mastered_at is not null and old.mastered_at is null then");
    expect(lower).toContain("after update of mastered_at on topic_progress");
  });

  it("permits anonymous reads of curriculum but writes only via service role", () => {
    expect(lower).toContain("create policy curriculum_read on topics      for select to anon, authenticated using (true)");
    // No insert/update/delete policy is granted to clients on curriculum tables.
    const curriculumWrites = sql.match(/create policy [\s\S]*?(topics|phases|readings|assessments|questions)[\s\S]*?for (insert|update|delete)/gi) ?? [];
    expect(curriculumWrites).toHaveLength(0);
  });
});
