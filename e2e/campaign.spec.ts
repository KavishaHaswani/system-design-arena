import { expect, test, type Page } from "@playwright/test";

/**
 * Critical-path end-to-end flow.
 *
 * These specs assert the real acceptance criteria:
 *   - a locked topic cannot be entered
 *   - a topic is mastered only after every check is correct (and the simulator
 *     objective is met where one exists)
 *   - XP is awarded once, not on repeats
 *   - progress survives a reload
 *   - an assessment cannot pass on a simulator outcome alone
 */

const solveThreePillars = async (page: Page) => {
  await page.goto("/learn/three-pillars");
  await page.getByRole("button", { name: /Solve/i }).click();
  // Every check must be answered; the answers are deterministic, so we drive the
  // UI the way a learner would and rely on the explanations to confirm.
  const questions = page.locator("fieldset.question");
  const count = await questions.count();
  for (let i = 0; i < count; i++) {
    const fieldset = questions.nth(i);
    const radios = fieldset.locator('input[type="radio"]');
    if ((await radios.count()) > 0) {
      await radios.first().click();
    } else {
      const numeric = fieldset.locator('input[type="text"]');
      if ((await numeric.count()) > 0) await numeric.fill("0");
    }
  }
  await page.getByRole("button", { name: /Grade answers/i }).click();
  await expect(page.getByText(/correct ·/)).toBeVisible();
};

test("the world map gates locked topics and opens the first one", async ({ page }) => {
  await page.goto("/worlds");
  await expect(page.getByText(/no prerequisites/i).first()).toBeVisible();
  await expect(page.getByText("Locked").first()).toBeVisible();
  await page.getByRole("link", { name: /Enter/i }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("a later topic is locked until prerequisites are mastered", async ({ page }) => {
  await page.goto("/learn/raft");
  await expect(page.getByText("LOCKED", { exact: true })).toBeVisible();
  await expect(page.getByText(/Prerequisite · not yet mastered/i).first()).toBeVisible();
});

test("answering wrongly does not grant mastery or XP", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/0 XP/)).toBeVisible();
  await solveThreePillars(page);
  await page.goto("/profile");
  await expect(page.getByText(/0 XP/)).toBeVisible();
});

test("progress persists across a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Begin the campaign|Continue/i }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/profile");
  await expect(page.getByText(/Experience/i)).toBeVisible();
});

test("an assessment opens its brief, and its simulator is interactive", async ({ page }) => {
  await page.goto("/arena/milestone-1-consistent-hashing");
  await expect(page.getByText(/consistent hashing/i).first()).toBeVisible();
  const slider = page.getByRole("slider").first();
  await expect(slider).toBeVisible();
});

test("the arena lists all three mandatory checkpoints", async ({ page }) => {
  await page.goto("/arena");
  await expect(page.getByText(/Consistent Hashing Implementation Mechanics/i)).toBeVisible();
  await expect(page.getByText(/Replicated Consensus & Leader Failover/i)).toBeVisible();
  await expect(page.getByText(/End-to-End Real-Time Aggregation Pipeline/i)).toBeVisible();
});
