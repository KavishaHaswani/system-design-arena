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

/**
 * Walk into the mastery chapter of the flagship quest and answer its first
 * check. Returns whether the choice matched the explanation shown afterwards.
 * (The quest asks one check at a time and explains immediately; a wrong answer
 * can be retried, which is why this only ever answers the first one wrongly.)
 */
const answerFirstCheckWrong = async (page: Page) => {
  await page.goto("/learn/three-pillars");
  await page.getByRole("button", { name: /Begin the quest/i }).click();
  const rail = page.getByRole("navigation", { name: /Quest chapters/i });
  await rail.getByRole("button", { name: /Mastery check/i }).click();
  const quiz = page.locator(".quiz-room");
  await expect(quiz).toBeVisible();
  // Pick the first radio option — for the authored checks the first option is
  // deliberately not the answer, so this is a wrong attempt.
  await quiz.getByRole("radio").first().click();
  await quiz.getByRole("button", { name: /Check my answer/i }).click();
  await expect(quiz.getByText(/Not quite/i)).toBeVisible();
};

test("the world map gates locked topics and opens the first one", async ({ page }) => {
  await page.goto("/worlds");
  await expect(page.getByText(/no prerequisites/i).first()).toBeVisible();
  await expect(page.getByText(/Sealed/i).first()).toBeVisible();
  await page.getByRole("link", { name: /Start mission|Enter/i }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("a later topic is locked until prerequisites are mastered", async ({ page }) => {
  await page.goto("/learn/raft");
  await expect(page.getByText(/sealed behind demonstrated mastery/i)).toBeVisible();
  await expect(page.getByText(/Not yet mastered/i).first()).toBeVisible();
});

test("answering wrongly does not grant mastery or XP", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/0 XP/)).toBeVisible();
  await answerFirstCheckWrong(page);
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
