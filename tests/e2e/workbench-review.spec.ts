import samples from '../../src/ui/i18n/overview-prototype.zh-CN.json' with { type: 'json' };
import { test, expect } from '@playwright/test';
import { copy } from '../../src/ui/i18n/zh-CN';

const labels = copy.workbench;
test('the workbench, archive and settings fit the reference windows', async ({
  page,
  browserName,
}, testInfo) => {
  testInfo.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-12-15T10:00:00Z'));
  await page.goto('/');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await expect(capture).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const titles = samples.titles.slice(0, 7);
  const defaults = page.getByRole('group', { name: labels.captureDefaults });
  const category = defaults.getByRole('button', { name: labels.category, exact: true });
  for (const title of titles) {
    if (title !== titles[0]) {
      await category.click();
      await defaults
        .getByRole('button', { name: samples.groups[titles.indexOf(title) % 3], exact: true })
        .click();
      await expect(category).toBeEnabled();
    }
    await capture.fill(title);
    await capture.press('Enter');
    await expect(capture).toHaveValue('');
  }
  await button(labels.completeTask(titles[0]!)).press('Space');
  await expect(button(labels.archive)).toHaveAccessibleDescription(labels.completedToday(1));
  for (const [width, height] of [
    [900, 620],
    [1200, 800],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    const snap = async (name: string) => {
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      await page.screenshot({
        scale: 'css',
        path: testInfo.outputPath(browserName + '-' + width + '-' + name + '.png'),
      });
    };
    const gear = button(copy.settings.title);
    await expect(gear).toHaveText('');
    await expect(gear).toBeInViewport({ ratio: 1 });
    for (const title of titles.slice(1))
      await expect(button(title)).toBeInViewport({ ratio: 0.999, timeout: 2500 });
    await snap('desk');
    await button(labels.dateRange).click();
    await button(labels.dateRanges.custom).click();
    await button(labels.lastWeek).click();
    await expect(button(labels.closePicker)).toBeInViewport({ ratio: 1 });
    await snap('picker');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await button(titles[1]!).click();
    await snap('editor');
    await button(labels.cancel).click();
    await button(labels.archive).click();
    await expect(page.getByRole('heading', { name: titles[0]! })).toBeVisible();
    await snap('archive');
    await gear.click();
    const row = page.getByRole('group', { name: labels.seed.study });
    const categoryBox = (await row.locator('.category-label').boundingBox())!;
    const editBox = (await row.getByRole('button', { name: copy.settings.edit }).boundingBox())!;
    expect(Math.abs(categoryBox.y - editBox.y)).toBeLessThan(12);
    await snap('settings');
    await button(labels.backToDesk).click();
  }
});

test('annual list scrolls independently through December back to January', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-01-12T10:00:00Z'));
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  for (let i = 0; i < 10; i++) {
    if (i === 1) {
      await page.clock.setFixedTime(new Date('2026-12-15T10:00:00Z'));
      await page.reload();
    }
    const title = 'Log ' + i;
    await capture.fill(title);
    await capture.press('Enter');
    await page.getByRole('button', { name: labels.completeTask(title) }).press('Space');
    await expect(page.getByRole('button', { name: labels.archive })).toHaveAccessibleDescription(
      labels.completedToday(i || 1),
    );
  }
  await page.getByRole('button', { name: labels.archive }).click();
  const calendar = page.getByRole('group', { name: copy.archive.calendar });
  const before = await calendar.boundingBox();
  const january = page.getByRole('heading', { name: 'Log 0' });
  await expect(january).not.toBeInViewport();
  await january.scrollIntoViewIfNeeded();
  await expect(january).toBeInViewport();
  expect(await calendar.boundingBox()).toEqual(before);
});

test('first use, filtered zero, filing and undo keep the cloth clear', async ({
  page,
  browserName,
}, info) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-12-15T10:00:00Z'));
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await expect(capture).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const snap = async (name: string) => {
    await page.mouse.move(1, 1);
    await page.screenshot({
      scale: 'css',
      path: info.outputPath(browserName + '-1200-' + name + '.png'),
    });
  };
  await snap('empty');
  const title = samples.titles[0]!;
  await capture.fill(title);
  await capture.press('Enter');
  await expect(button(title)).toBeVisible();
  await button(labels.seed.study).click();
  await expect(button(title)).toHaveCount(0);
  await snap('filtered');
  await button(labels.showAll(1)).click();
  await button(labels.completeTask(title)).press('Enter');
  await expect(button(labels.undo)).toBeVisible();
  await expect(button(title)).toHaveCount(0);
  await snap('cleared');
  await button(labels.undo).click();
  await expect(button(title)).toBeVisible();
  await snap('restored');
});
