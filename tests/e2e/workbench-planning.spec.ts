import { expect, test } from '@playwright/test';
import { copy } from '../../src/ui/i18n/zh-CN';

const labels = copy.workbench;

test('moves a slip without opening it and keeps the position through filters and reopening', async ({
  page,
}) => {
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('Rearrange the notes');
  await capture.press('Enter');
  const slip = page.getByRole('button', { name: 'Rearrange the notes', exact: true });
  await expect(slip).toBeVisible();
  const initial = (await slip.boundingBox())!;
  await page.mouse.move(initial.x + 25, initial.y + 20);
  await page.mouse.down();
  await page.mouse.move(initial.x + 200, initial.y + 95, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('heading', { name: labels.editTask })).toHaveCount(0);
  await expect
    .poll(async () => Math.abs(((await slip.boundingBox())?.x ?? 0) - (initial.x + 175)))
    .toBeLessThan(1.2);
  const moved = await slip.boundingBox();

  await page.getByRole('button', { name: labels.dateRange }).click();
  await page.getByRole('button', { name: labels.dateRanges.nextWeek, exact: true }).click();
  await expect(slip).toHaveCount(0);
  await page.getByRole('button', { name: labels.dateRange }).click();
  await page.getByRole('button', { name: labels.dateRanges.thisWeek, exact: true }).click();
  await expect.poll(() => slip.boundingBox()).toEqual(moved);
  await page.reload();
  await expect.poll(() => slip.boundingBox()).toEqual(moved);
  await slip.click();
  await expect(page.getByRole('heading', { name: labels.editTask })).toBeVisible();
});
