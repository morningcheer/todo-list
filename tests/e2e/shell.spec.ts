import { expect, test } from '@playwright/test';
import { copy } from '../../src/ui/i18n/zh-CN';

/**
 * Asserts on the i18n table rather than inline Chinese: no literal UI copy outside `src/ui/i18n/`,
 * and the test breaks when the copy changes instead of silently passing.
 */
test('the shell renders localized copy on both render targets', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: copy.app.title })).toBeVisible();
  await expect(page.locator('.shell')).toHaveAttribute('data-season', /[a-z]+/);
});

test('captures work with Enter and restores it from the archive after reopening', async ({
  page,
}) => {
  const labels = copy.workbench;
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('   ');
  await capture.press('Enter');
  await expect(
    page.getByRole('region', { name: labels.deskSurface }).getByRole('listitem'),
  ).toHaveCount(0);
  await expect(page.getByText(labels.visibleCount(0))).toBeAttached();

  await capture.fill('File the papers');
  await capture.press('Enter');
  await expect(page.getByRole('button', { name: 'File the papers', exact: true })).toBeVisible();
  await expect(capture).toBeFocused();
  await expect(capture).toHaveValue('');

  await page.getByRole('button', { name: labels.completeTask('File the papers') }).press('Enter');
  await expect(page.getByRole('button', { name: labels.archive })).toHaveAccessibleDescription(
    labels.completedToday(1),
  );
  await page.reload();
  await page.getByRole('button', { name: labels.archive }).click();
  await expect(page.getByRole('heading', { name: 'File the papers' })).toBeVisible();
  await page.getByRole('button', { name: labels.restore }).click();
  await expect(page.getByText(labels.emptyArchive)).toBeVisible();
  await page.getByRole('button', { name: labels.backToDesk }).click();
  await expect(page.getByRole('button', { name: 'File the papers', exact: true })).toBeVisible();
});
