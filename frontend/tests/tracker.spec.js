import { test, expect } from '@playwright/test';

test('CRUD, database-backed dropdowns, and report refresh through the real backend', async ({ page, request }) => {
  const title = `Browser verification ${Date.now()}`;
  const genre = `Browser genre ${Date.now()}`;
  const platformResponse = await request.get('/api/platforms');
  expect(platformResponse.ok()).toBeTruthy();
  const platforms = await platformResponse.json();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let id;
  try {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Video Game Tracker' })).toBeVisible();
    const manage = page.getByRole('region', { name: 'Manage Games' });
    const report = page.getByRole('region', { name: 'Game Report' });
    const filters = page.getByRole('form', { name: 'Report filters' });
    await expect(filters.getByLabel('Platform').locator('option')).toHaveCount(platforms.length + 1);
    for (const platform of platforms) {
      await expect(filters.getByLabel('Platform').locator(`option[value="${platform.id}"]`)).toHaveText(platform.name);
    }
    await page.getByRole('button', { name: '+ Add Game', exact: true }).click();
    let form = page.getByRole('form', { name: 'Add game', exact: true });
    await form.getByLabel('Game title').fill(title);
    await form.getByLabel('Genre').fill(genre);
    await form.getByRole('combobox', { name: 'Platform', exact: true }).selectOption(String(platforms[0].id));
    await form.getByRole('button', { name: 'Save Game', exact: true }).click();
    await expect(manage.getByRole('row').filter({ hasText: title })).toContainText('Unrated');
    const all = await (await request.get('/api/games')).json();
    id = all.find(game => game.title === title).id;
    const storedGenres = await (await request.get('/api/games/genres')).json();
    await expect(filters.getByRole('combobox', { name: 'Genre', exact: true }).locator('option'))
      .toHaveCount(storedGenres.length + 1);
    await expect(filters.getByRole('combobox', { name: 'Genre', exact: true }).locator('option'))
      .toContainText(['All genres', ...storedGenres]);

    await filters.getByRole('button', { name: 'Generate Report', exact: true }).click();
    await expect(report.locator('.statistics')).toBeVisible();
    const ratings = async () => (await report.locator('tbody tr td:nth-child(5)').allTextContents())
      .map(text => text === 'Unrated' ? null : Number(text.split(' / ')[0]));
    const descending = await ratings();
    expect(descending).toEqual([...descending].sort((a, b) => a == null ? (b == null ? 0 : 1) : b == null ? -1 : b - a));
    await filters.getByRole('combobox', { name: 'Sort by rating' }).selectOption('asc');
    const ascending = await ratings();
    expect(ascending).toEqual([...descending].sort((a, b) => a == null ? (b == null ? 0 : 1) : b == null ? -1 : a - b));

    await filters.getByLabel('Platform').selectOption(String(platforms[0].id));
    await filters.getByLabel('Status').selectOption('Completed');
    await filters.getByRole('combobox', { name: 'Genre', exact: true }).selectOption(genre);
    await filters.getByRole('combobox', { name: 'Sort by rating' }).selectOption('desc');
    await filters.getByRole('button', { name: 'Generate Report', exact: true }).click();
    await expect(report.locator('.statistics')).toBeVisible();
    const before = Number(await report.locator('.statistics strong').first().textContent());
    await expect(report.getByRole('row').filter({ hasText: title })).toHaveCount(0);

    await page.getByRole('button', { name: `Edit ${title}`, exact: true }).click();
    form = page.getByRole('form', { name: 'Edit game', exact: true });
    await form.getByLabel('Status').selectOption('Completed');
    await form.getByLabel('Rating (optional)').fill('8');
    await form.getByRole('button', { name: 'Save Game', exact: true }).click();
    await expect(manage.getByRole('row').filter({ hasText: title })).toContainText('Completed');
    await expect(report.getByRole('row').filter({ hasText: title })).toHaveCount(0);
    await expect(report.locator('.statistics strong').first()).toHaveText(String(before));
    await filters.getByRole('button', { name: 'Generate Report', exact: true }).click();
    await expect(report.getByRole('row').filter({ hasText: title })).toContainText('Completed');
    await expect(report.locator('.statistics strong').first()).toHaveText(String(before + 1));
    await page.reload();
    await expect(manage.getByRole('row').filter({ hasText: title })).toContainText('8 / 10');
    await filters.getByLabel('Platform').selectOption(String(platforms[0].id));
    await filters.getByLabel('Status').selectOption('Completed');
    await filters.getByRole('combobox', { name: 'Genre', exact: true }).selectOption(genre);
    await filters.getByRole('combobox', { name: 'Sort by rating' }).selectOption('desc');
    await filters.getByRole('button', { name: 'Generate Report', exact: true }).click();
    await expect(report.getByRole('row').filter({ hasText: title })).toHaveCount(1);
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: `Delete ${title}`, exact: true }).click();
    await expect(manage.getByRole('row').filter({ hasText: title })).toHaveCount(0);
    await expect(report.getByRole('row').filter({ hasText: title })).toHaveCount(1);
    await expect(report.locator('.statistics strong').first()).toHaveText(String(before + 1));
    // Regenerating replaces the snapshot with the current matching rows.
    await filters.getByRole('button', { name: 'Generate Report', exact: true }).click();
    await expect(report.getByRole('row').filter({ hasText: title })).toHaveCount(0);
    expect((await request.get(`/api/games/${id}`)).status()).toBe(404);
    await expect(filters.getByRole('combobox', { name: 'Genre', exact: true }).locator('option'))
      .not.toContainText([genre]);
    expect(errors).toEqual([]);
    await page.screenshot({ path: 'test-results/tracker-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  } finally {
    // Clean up this test's record even if an assertion failed before its ID was captured.
    const all = await (await request.get('/api/games')).json();
    for (const game of all.filter(game => game.title === title)) await request.delete(`/api/games/${game.id}`);
  }
});

test('connection errors are visible', async ({ page }) => {
  await page.route('**/api/platforms', route => route.fulfill({ status: 503,
    contentType: 'application/problem+json', body: JSON.stringify({ detail: 'Database unavailable for test' }) }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Database unavailable for test');
  await expect(page.getByRole('button', { name: '+ Add Game', exact: true })).toBeDisabled();
});
