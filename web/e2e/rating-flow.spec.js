// Full demo-mode flow: create → join → pick → rate, plus the time-window edges.
import { test, expect } from '@playwright/test';

const DAY = 24 * 60 * 60 * 1000;

async function createPickedSession(page) {
  await page.goto('/create');
  await page.getByPlaceholder(/Session name/).fill('Friday dinner');
  await page.getByPlaceholder(/Area/).fill('Wicker Park, Chicago');
  await page.getByText('Create & get share link').click();
  await page.waitForURL('**/result');
  const sessionId = new URL(page.url()).pathname.split('/')[2];

  await page.goto(`/s/${sessionId}`);
  await page.getByPlaceholder('Your name').fill('Pratik');
  await page.getByRole('button', { name: 'Italian' }).click();
  await page.getByText("I'm in — submit my picks").click();
  await expect(page.getByText(/You're in\. Edit below/)).toBeVisible();

  await page.goto(`/s/${sessionId}/result`);
  await page.getByText('Get the pick (1 in)').click();
  await expect(page.getByText('Demo Trattoria')).toBeVisible();
  return sessionId;
}

const readSession = (page, id) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k)), `pts_session_${id}`);
const writeSession = (page, id, s) =>
  page.evaluate(([k, v]) => localStorage.setItem(k, v), [`pts_session_${id}`, JSON.stringify(s)]);

test('rate page before a pick says there is nothing to rate', async ({ page }) => {
  await page.goto('/create');
  await page.getByPlaceholder(/Session name/).fill('x');
  await page.getByPlaceholder(/Area/).fill('y');
  await page.getByText('Create & get share link').click();
  await page.waitForURL('**/result');
  const id = new URL(page.url()).pathname.split('/')[2];
  await page.goto(`/s/${id}/rate`);
  await expect(page.getByText(/No pick yet/)).toBeVisible();
});

test('member rates the meal, edits in place, and the ticket shows the verdict', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const id = await createPickedSession(page);

  await page.getByText('Copy rating link for the group').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/s/${id}/rate$`));

  await page.getByText('Rate the meal').click();
  await expect(page.getByPlaceholder('Your name')).toHaveValue('Pratik');
  await page.getByRole('radio', { name: '4 stars' }).click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.getByPlaceholder(/e\.g\./).fill('cacio e pepe');
  await page.getByText('Submit my rating').click();
  await expect(page.getByText(/your rating is in/)).toBeVisible();
  await expect(page.getByText("THE TABLE'S VERDICT")).toBeVisible();

  await page.getByRole('radio', { name: '5 stars' }).click();
  await page.getByText('Update my rating').click();
  await expect.poll(async () => Object.values((await readSession(page, id)).ratings)[0].stars).toBe(5);

  const s = await readSession(page, id);
  expect(Object.keys(s.ratings)).toHaveLength(1);
  const types = s.events.map((e) => e.type);
  for (const t of ['rating_link_copied', 'rating_link_opened', 'rating_submitted', 'rating_updated']) {
    expect(types).toContain(t);
  }
});

test('ticket and rating stay reachable after the 48h join expiry, then close after 14 days', async ({ page }) => {
  const id = await createPickedSession(page);
  const s = await readSession(page, id);
  const now = Date.now();

  s.expiresAt = now - DAY;
  s.result.generatedAt = now - 3 * DAY;
  await writeSession(page, id, s);
  await page.goto(`/s/${id}`);
  await expect(page.getByText('Demo Trattoria')).toBeVisible();
  await expect(page.getByText('Rate the meal')).toBeVisible();

  s.result.generatedAt = now - 15 * DAY;
  await writeSession(page, id, s);
  await page.goto(`/s/${id}/rate`);
  await expect(page.getByText('Ratings for this pick are closed.')).toBeVisible();
  await expect(page.getByText('Submit my rating')).toHaveCount(0);
});
