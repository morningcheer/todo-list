import samples from '../../src/ui/i18n/overview-prototype.zh-CN.json' with { type: 'json' };
import { expect, test } from '@playwright/test';
import { copy } from '../../src/ui/i18n/zh-CN';
const labels = copy.workbench;

test('a wide or tall desk keeps seals round', async ({ page }) => {
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  await capture.fill('Proofs');
  await capture.press('Enter');
  const seal = page.getByRole('button', { name: labels.completeTask('Proofs') });
  await expect(seal).toBeVisible();
  for (const [width, height] of [
    [1440, 620],
    [900, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(
        async () => {
          const box = (await seal.boundingBox())!;
          return Math.abs(box.width - box.height);
        },
        { timeout: 1500 },
      )
      .toBeLessThan(1);
  }
});

test('sixteen tasks allow local fan-out and raising a buried slip without moving it', async ({
  page,
  browserName,
}, info) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.clock.setFixedTime(new Date('2026-12-15T10:00:00Z'));
  const title = (index: number) => samples.titles[index - 1]!;
  const snap = async (name: string) => {
    await page.mouse.move(1, 1);
    await page.screenshot({
      scale: 'css',
      path: info.outputPath(browserName + '-1200-' + name + '.png'),
    });
  };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  for (let i = 1; i <= 16; i++) {
    await capture.fill(title(i));
    await capture.press('Enter');
    await expect(capture).toHaveValue('');
  }
  const body = (n: number) => page.getByRole('button', { name: title(n), exact: true });
  const first = await body(1).boundingBox(),
    other = await body(5).boundingBox();
  const pin = page.getByRole('button', { name: labels.openStack(title(14), 2) });
  await expect(pin).toBeVisible({ timeout: 1500 });
  await page.evaluate(() => document.fonts.ready);
  await snap('stacks');
  await pin.click();
  await expect(body(1)).toBeHidden();
  await expect(body(14)).toBeHidden();
  await snap('fan');
  expect(await body(5).boundingBox()).toEqual(other);
  await page.keyboard.press('Escape');
  await expect(pin).toBeFocused();
  await pin.press('Enter');
  await page.getByRole('button', { name: labels.raiseSlip(title(1)) }).click();
  await expect(page.getByRole('button', { name: labels.openStack(title(1), 2) })).toBeVisible();
  expect(await body(1).boundingBox()).toEqual(first);
  await page.reload();
  await expect(page.getByRole('button', { name: labels.openStack(title(1), 2) })).toBeVisible();
});

test('a large manual stack supports cloth dismissal and keyboard paging', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const capture = page.getByRole('textbox', { name: labels.captureTitle });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  for (let i = 0; i < 6; i++) {
    const title = 'Sketch ' + i;
    await capture.fill(title);
    await capture.press('Enter');
    await expect(capture).toHaveValue('');
    if (!i) continue;
    const origin = (await button(title).boundingBox())!;
    const target = (await button('Sketch ' + (i - 1)).boundingBox())!;
    await page.mouse.move(origin.x + 26, origin.y + 18);
    await page.mouse.down();
    await page.mouse.move(target.x + 26, target.y + 18, { steps: 5 });
    await page.mouse.up();
    await expect(button(labels.openStack(title, i + 1))).toBeVisible();
  }
  const pin = button(labels.openStack('Sketch 5', 6));
  await pin.click();
  await page.locator('.stack-cover').click({ position: { x: 600, y: 220 } });
  await expect(pin).toHaveAttribute('aria-expanded', 'false');
  await pin.press('Enter');
  await button(labels.nextStack).press('Enter');
  await expect(button(labels.raiseSlip('Sketch 0'))).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(button('Sketch 0')).toBeFocused();
});
