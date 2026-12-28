import { devices, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Phones get an on-screen Super Famicom pad; desktops and tablets do not
 * (player.spec.ts asserts its absence). The profile makes touch the primary
 * pointer, which is what the player keys the pad on.
 */
test.use({ ...devices['Pixel 7'] });

interface TouchPoint {
  id: number;
  x: number;
  y: number;
}

async function playDemo(page: Page) {
  await page.goto('/#/play/gothicvania');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('runtime-status')).toHaveText(/live|playing/i, {
    timeout: 90_000,
  });
}

async function centre(page: Page, testId: string, id = 0): Promise<TouchPoint> {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} is not laid out`);
  return { id, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('touch controls', () => {
  test('shows the pad on phones and fits the narrowest screen', async ({ page }) => {
    await page.goto('/#/play/gothicvania');

    const pad = page.getByTestId('touch-pad');
    await expect(pad).toBeVisible();
    await expect(page.getByRole('group', { name: 'D-pad' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Face buttons' })).toBeVisible();
    for (const name of ['A', 'B', 'X', 'Y', 'L', 'R', 'Start', 'Select']) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    }

    // Still a phone in landscape.
    await page.setViewportSize({ width: 915, height: 412 });
    await expect(pad).toBeVisible();

    // The narrowest phone: the shoulders keep a single row above the pad.
    await page.setViewportSize({ width: 320, height: 568 });
    await expect(pad).toBeVisible();
    const row = await pad.locator(':scope > div').first().boundingBox();
    const l = await page.getByTestId('pad-l').boundingBox();
    const r = await page.getByTestId('pad-r').boundingBox();
    expect(row && l && r).toBeTruthy();
    expect(Math.abs(l!.y - r!.y)).toBeLessThan(2);
    expect(l!.x).toBeGreaterThanOrEqual(row!.x);
    expect(r!.x + r!.width).toBeLessThanOrEqual(row!.x + row!.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  });

  test('holds and rolls real touches without scrolling the page', async ({ page }) => {
    test.slow();
    await playDemo(page);

    const right = page.getByTestId('pad-right');
    const down = page.getByTestId('pad-down');
    const a = page.getByTestId('pad-a');
    await right.scrollIntoViewIfNeeded();
    const scrollY = await page.evaluate(() => window.scrollY);

    const firstFinger = await centre(page, 'pad-right', 1);
    const downPoint = await centre(page, 'pad-down', 1);
    const aPoint = await centre(page, 'pad-a', 2);

    const client = await page.context().newCDPSession(page);
    // CDP semantics: `touchEnd` releases the points it lists; `[]` releases the rest.
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: TouchPoint[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints });

    await touch('touchStart', [firstFinger]);
    await expect(right).toHaveAttribute('data-active');
    await expect(down).not.toHaveAttribute('data-active');

    // A second finger holds A while the D-pad finger is still down.
    await touch('touchStart', [firstFinger, aPoint]);
    await expect(a).toHaveAttribute('data-active');
    await expect(right).toHaveAttribute('data-active');

    // Rolling the first finger to the bottom arm changes direction...
    await touch('touchMove', [downPoint, aPoint]);
    await expect(right).not.toHaveAttribute('data-active');
    await expect(down).toHaveAttribute('data-active');
    await expect(a).toHaveAttribute('data-active');

    // ...and lifting it leaves A held.
    await touch('touchEnd', [downPoint]);
    await expect(down).not.toHaveAttribute('data-active');
    await expect(a).toHaveAttribute('data-active');

    await touch('touchEnd', []);
    await expect(a).not.toHaveAttribute('data-active');

    expect(await page.evaluate(() => window.scrollY)).toBe(scrollY);
    await expect(page.getByTestId('runtime-status')).toHaveText(/live|playing/i);
  });
});
