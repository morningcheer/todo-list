import { expect, test } from '@playwright/test';
import { copy } from '../../src/ui/i18n/zh-CN';

const labels = copy.workbench;

test('capture and editing share offline typography and a single field edge', async ({ page }) => {
  const fonts = new Set<string>();
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'localhost') return route.abort();
    if (route.request().resourceType() === 'font') fonts.add(url.pathname);
    return route.continue();
  });
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await expect(capture).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await expect(capture).toHaveCSS('font-family', /Museum Rounded/);
  expect(
    await page.evaluate(
      () =>
        new Set(
          Array.from(document.fonts)
            .filter((face) => face.family.includes('Museum Rounded') && face.status === 'loaded')
            .map((face) => face.weight),
        ).size,
    ),
  ).toBe(2);
  expect(fonts).toEqual(new Set(['/fonts/rounded-regular.woff2', '/fonts/rounded-medium.woff2']));
  await page.context().setOffline(true);
  const title = copy.app.title + ' · 2027 🐚';
  await capture.fill(title);
  await expect(capture).toHaveCSS('outline-style', 'none');
  await expect(capture).toHaveCSS('box-shadow', /inset/);
  await capture.press('Enter');
  const slip = page.getByRole('button', { name: title, exact: true });
  await expect(slip).toHaveCSS('font-family', /Museum Rounded/);
  await expect(capture).toHaveCSS('border-top-color', 'rgb(82, 99, 49)', { timeout: 1200 });
  await slip.click();
  const field = page.getByRole('textbox', { name: labels.title, exact: true });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(title);
  await expect(field).toHaveCSS('outline-style', 'none');
  await expect(field).toHaveCSS('box-shadow', /inset/);
  await field.fill('');
  await expect(page.getByRole('button', { name: labels.save, exact: true })).toBeDisabled();
  await field.press('Tab');
  await expect(field).toHaveCSS('border-top-color', 'rgb(149, 62, 49)');
});

test('all four capture fields reserve the same space for long dates', async ({ page }) => {
  await page.goto('/');
  const fields = page.getByRole('group', { name: labels.captureDefaults }).getByRole('button');
  await expect(fields).toHaveCount(4);
  await fields.nth(2).click();
  await page.getByRole('spinbutton', { name: labels.year }).fill('2026');
  await page.getByRole('combobox', { name: labels.month }).selectOption('12');
  await page.getByRole('button', { name: labels.weekRange('2026-12-28', '2027-01-03') }).click();
  await fields.nth(3).click();
  await page.locator('input[type=date]').fill('2027-01-03');
  await expect(fields.nth(2)).toHaveText('12/28–01/03');
  await expect(fields.nth(3)).toHaveText('2027/01/03');
  await page.evaluate(() => document.fonts.ready);
  for (const width of [900, 1200, 1440]) {
    await page.setViewportSize({ width, height: 620 });
    expect(
      await fields
        .nth(3)
        .locator('span')
        .first()
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    const boxes = await fields.evaluateAll((elements) =>
      elements.map((el) => [el.clientWidth, el.clientHeight, el.scrollWidth] as const),
    );
    expect(new Set(boxes.map(([w, h]) => w + 'x' + h)).size).toBe(1);
    for (const [width, , content] of boxes) expect(content).toBeLessThanOrEqual(width);
  }
  const week = fields.nth(2);
  await week.click();
  await page.keyboard.press('Escape');
  await expect(week).toBeFocused();
});

test('editor protects a draft and fits nested calendars at minimum size', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('Draft');
  await capture.press('Enter');
  const slip = page.getByRole('button', { name: 'Draft', exact: true });
  await slip.click();
  const editor = page.getByRole('dialog');
  await expect(editor).toBeVisible({ timeout: 1500 });
  await editor.getByRole('textbox', { name: labels.title, exact: true }).fill('Changed');
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab');
  await expect(editor.getByRole('button', { name: labels.delete, exact: true })).toBeFocused();
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(editor.getByRole('textbox', { name: labels.title, exact: true })).toBeFocused();
  for (const name of [labels.plannedWeek, labels.deadline]) {
    const button = editor.getByRole('button', { name, exact: true });
    await button.click();
    const panel = editor.getByRole('group');
    await expect(panel).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(editor.getByRole('textbox', { name: labels.title, exact: true })).toHaveValue(
    'Changed',
  );
  await editor.getByRole('button', { name: labels.cancel }).click();
  await expect(slip).toBeFocused();
});

test('custom weeks use seven-day rows, and changing presets does not shift the category strip', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.clock.setFixedTime(new Date('2026-12-28T11:00:00Z'));
  await page.goto('/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const category = button(labels.allCategories);
  await expect(category).toBeVisible();
  const x = (await category.boundingBox())!.x;
  await button(labels.dateRange).click();
  await button(labels.dateRanges.custom).click();
  await button(labels.firstWeek).click();
  const week = button(labels.weekRange('2026-12-28', '2027-01-03'));
  await expect(week).toHaveText('28293031123', { timeout: 1200 });
  await week.click();
  await button(labels.applyDateRange).click();
  await expect(button(labels.dateRange)).toHaveText(
    labels.dateCaption(labels.plannedWeek, '12/28–01/03'),
  );
  expect(Math.abs((await category.boundingBox())!.x - x)).toBeLessThanOrEqual(1);
  await button(labels.dateRange).click();
  await button(labels.dateRanges.all).click();
  expect(Math.abs((await category.boundingBox())!.x - x)).toBeLessThanOrEqual(1);
});

test('shared-prefix categories remain identifiable at the keyboard', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto('/');
  await page.getByRole('button', { name: copy.settings.title }).click();
  const add = page.getByRole('group', { name: copy.settings.add });
  for (let i = 1; i <= 5; i++) {
    const name = 'Conservation project ' + i;
    await add.getByRole('textbox', { name: copy.settings.name }).fill(name);
    await add.getByRole('button', { name: copy.settings.add }).click();
    await expect(page.getByRole('group', { name })).toBeVisible();
  }
  await page.getByRole('button', { name: labels.backToDesk }).click();
  const filters = page.getByRole('group', { name: labels.categoryFilters });
  const choices = filters.getByRole('button');
  await expect(choices).toHaveCount(9);
  await choices.first().focus();
  for (let i = 1; i <= 8; i++) {
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
    await expect(choices.nth(i)).toBeFocused();
    await expect(choices.nth(i)).toBeInViewport({ ratio: 0.999, timeout: 1200 });
  }
  await page.keyboard.press('Enter');
  await expect(choices.last()).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: copy.settings.title }).click();
  await page.getByRole('button', { name: labels.backToDesk }).click();
  await expect(choices.last()).toBeInViewport({ ratio: 0.999, timeout: 1200 });
});
