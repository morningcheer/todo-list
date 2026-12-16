import { expect, test } from '@playwright/test';
import { copy } from '../../src/ui/i18n/zh-CN';

const labels = copy.workbench;

test('an early seal release leaves the slip on the desk, while a hold files it and offers undo', async ({
  page,
}) => {
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('Sort the desk photos');
  await capture.press('Enter');
  const slip = page.getByRole('button', { name: 'Sort the desk photos', exact: true });
  const seal = page.getByRole('button', { name: labels.completeTask('Sort the desk photos') });
  const archive = page.getByRole('button', { name: labels.archive });
  await seal.click();
  await expect(slip).toBeVisible();
  await expect(archive).toHaveAccessibleDescription(labels.completedToday(0));

  await seal.hover();
  await page.mouse.down();
  await expect(page.locator('.task-slip[data-filing=true]')).toBeVisible();
  await expect(page.locator('.task-slip__paper')).toHaveCSS('background-image', /paper-fold\.svg/);
  await page.mouse.up();
  await expect(archive).toHaveAccessibleDescription(labels.completedToday(1));
  await expect(slip).toHaveCount(0);
  await page.getByRole('button', { name: labels.undo }).click();
  await expect(archive).toHaveAccessibleDescription(labels.completedToday(0));
  await expect(slip).toBeVisible();
});

test('keeps the cloth below the toolbar, the title unboxed and the fold still', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.goto('/');
  const toolbar = page.locator('.workbench__chrome');
  const desk = page.locator('.workbench__desk-frame');
  await expect(toolbar).toBeVisible();
  const barBox = (await toolbar.boundingBox())!;
  const deskBox = (await desk.boundingBox())!;
  expect(deskBox.y).toBeGreaterThanOrEqual(barBox.y + barBox.height);
  expect(
    await toolbar.evaluate((element) => getComputedStyle(element, '::before').backgroundImage),
  ).toContain('toolbar-paper.svg');
  expect(await desk.evaluate((element) => getComputedStyle(element).backgroundImage)).toContain(
    'workbench-cloth.webp',
  );
  await expect(page.locator('.desk-ambience')).toHaveCSS('background-image', 'none');

  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('Inspect the paper corner');
  await capture.press('Enter');
  const body = page.getByRole('button', { name: 'Inspect the paper corner', exact: true });
  await body.hover();
  await expect(body).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)');
  const paper = page.locator('.task-slip__paper');
  const seal = page.getByRole('button', { name: labels.completeTask('Inspect the paper corner') });
  await expect(paper).toHaveCSS('background-image', /paper-fold\.svg/);
  const surface = await paper.evaluate((el) => getComputedStyle(el).backgroundImage);
  await seal.hover();
  await page.mouse.down();
  await expect(seal).toHaveAttribute('data-holding', 'true');
  await expect(paper).toHaveCSS('background-image', surface);
  await expect(seal.locator('.task-slip__seal-mark')).toHaveCSS('animation-name', 'seal-press');
  await page.mouse.up();
  await expect(seal).toHaveAttribute('data-holding', 'false');
  await expect(paper).toHaveCSS('background-image', surface);
  await expect(body).toBeVisible();
});

test('the Museum round trip preserves the desk filters and position', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('Prepare a talk');
  await capture.press('Enter');
  const slip = page.getByRole('button', { name: 'Prepare a talk', exact: true });
  await page.evaluate(() => document.fonts.ready);
  await expect(slip).toBeVisible();
  const original = (await slip.boundingBox())!;
  await page.mouse.move(original.x + 35, original.y + 22);
  await page.mouse.down();
  await page.mouse.move(original.x + 115, original.y + 62);
  await page.mouse.up();
  await expect
    .poll(async () => Math.abs(((await slip.boundingBox())?.x ?? 0) - (original.x + 80)))
    .toBeLessThan(1.2);
  await page.getByRole('button', { name: labels.seed.work, exact: true }).click();
  await page.getByRole('button', { name: labels.dateRange }).click();
  await page.getByRole('button', { name: labels.dateRanges.all, exact: true }).click();
  const position = await slip.boundingBox();

  await page.getByRole('button', { name: copy.museum.entrance }).click();
  await expect(page.getByRole('heading', { name: copy.museum.halls })).toBeVisible();
  await expect(slip).toHaveCount(0);
  await page.getByRole('button', { name: copy.museum.natureHall }).click();
  await expect(page.getByRole('heading', { name: copy.museum.natureHall })).toBeFocused();
  await expect(page.getByRole('heading', { name: copy.museum.collectionIndex })).toBeVisible();
  await expect(page.getByText(copy.museum.emptyCollectionIndex)).toBeVisible();
  await page.getByRole('button', { name: copy.museum.backToHalls }).click();
  await expect(page.getByRole('heading', { name: copy.museum.halls })).toBeFocused();
  await page.getByRole('button', { name: labels.backToDesk }).click();
  await expect(page.getByRole('button', { name: labels.dateRange })).toHaveText(
    labels.dateCaption(labels.plannedWeek, labels.dateRanges.all),
  );
  await expect(page.getByRole('button', { name: labels.seed.work, exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect.poll(() => slip.boundingBox()).toEqual(position);
});

test('the fixed desk gives the tray, curator and ornament separate space at the minimum window size', async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 620 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('Review the proofs');
  await capture.press('Enter');
  const slip = page.getByRole('button', { name: 'Review the proofs', exact: true });
  await expect(slip).toBeVisible();
  await expect(capture).toBeFocused();
  await page.getByRole('button', { name: labels.completeTask('Review the proofs') }).press('Space');
  await expect(page.getByRole('button', { name: labels.archive })).toHaveAccessibleDescription(
    labels.completedToday(1),
  );
  const archive = page.getByRole('button', { name: labels.archive });
  await expect(archive).toHaveAccessibleDescription(labels.completedToday(1));

  const curator = page.getByRole('button', { name: copy.museum.entrance });
  const reveal = page.locator('.desk-ornament');
  await expect(curator).toHaveCount(1);
  await expect(reveal).toBeVisible();
  const tray = (await archive.boundingBox())!;
  const curatorLabel = (await curator.boundingBox())!;
  const revealLabel = (await reveal.boundingBox())!;
  expect(curatorLabel.y + curatorLabel.height).toBeLessThan(tray.y);
  expect(revealLabel.x).toBeGreaterThan(tray.x + tray.width);
  await archive.click();
  await expect(page.getByRole('heading', { name: 'Review the proofs' })).toBeVisible();
});

test('archive tray keeps keyboard focus visible without a pointer border', async ({
  page,
  browserName,
}) => {
  await page.goto('/');
  const tray = page.getByRole('button', { name: labels.archive });
  await tray.hover();
  await page.mouse.down();
  expect(await tray.evaluate((button) => getComputedStyle(button).borderTopColor)).toBe(
    'rgba(0, 0, 0, 0)',
  );
  await expect(tray).toHaveCSS('outline-style', 'none');
  await page.mouse.up();
  await page.getByRole('button', { name: labels.backToDesk }).click();

  await page.mouse.move(0, 0);
  await expect(tray).toBeVisible();
  for (let i = 0; i < 30 && !(await tray.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  }
  await expect(tray).toBeFocused();
  await expect(tray).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: labels.backToDesk })).toBeVisible();
});

test('a slip reaches the left cloth edge on a wide desk and covers the pencil', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('Use the whole cloth');
  await capture.press('Enter');
  const slip = page.locator('.task-slip');
  const frame = page.locator('.workbench__desk-frame');
  await expect(slip).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  async function dragTo(x: number, y: number) {
    await slip.locator('.task-slip__body').hover();
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 5 });
    await expect(slip).toHaveAttribute('data-dragging', 'true');
    await page.mouse.up();
    await expect(slip).toHaveAttribute('data-dragging', 'false');
  }
  const cloth = (await frame.boundingBox())!;
  await dragTo(cloth.x + 5, cloth.y + cloth.height - 5);
  const placed = (await slip.boundingBox())!;
  const pencil = await page.locator('.workbench__desk').evaluate((desk) => {
    const style = getComputedStyle(desk, '::before');
    const box = desk.getBoundingClientRect();
    const scale = box.width / desk.clientWidth;
    return {
      x: box.left + (parseFloat(style.left) + parseFloat(style.width) / 2) * scale,
      y: box.bottom - (parseFloat(style.bottom) + parseFloat(style.height) / 2) * scale,
    };
  });
  expect(pencil.x).toBeGreaterThan(placed.x);
  expect(pencil.x).toBeLessThan(placed.x + placed.width);
  expect(pencil.y).toBeGreaterThan(placed.y);
  expect(pencil.y).toBeLessThan(placed.y + placed.height);
  expect(placed.x - cloth.x).toBeLessThan(45);
  expect(placed.x).toBeGreaterThanOrEqual(cloth.x);
  expect(cloth.y + cloth.height - placed.y - placed.height).toBeLessThan(45);
  expect(placed.y + placed.height).toBeLessThanOrEqual(cloth.y + cloth.height);
  await page.reload();
  await expect.poll(() => slip.boundingBox()).toEqual(placed);
  await dragTo(cloth.x + cloth.width - 5, cloth.y + 5);
  const right = (await slip.boundingBox())!;
  expect(cloth.x + cloth.width - right.x - right.width).toBeLessThan(45);
  expect(right.y - cloth.y).toBeLessThan(45);
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(slip).toBeInViewport({ ratio: 0.999 });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(() => slip.boundingBox()).toEqual(right);
});
