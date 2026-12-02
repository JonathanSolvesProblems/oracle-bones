// Criteria 10.10 to 10.12 (2026-11-27, the second design round), measured in the browser.
import { expect, test } from '@playwright/test';
import { calculate, fieldInputs, fill, golden, open, pick } from './helpers.ts';

test('on a phone the result comes straight after the examples, the sources closed under it', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone order');
  await open(page);
  await page.locator('button.example').nth(0).click();
  await expect(page.locator('#results svg.section-drawing')).toBeVisible();
  const top = async (sel: string) => (await page.locator(sel).first().boundingBox())!.y;
  const examples = await top('section.examples');
  const result = await top('#results');
  const form = await top('section.field-notes');
  expect(result).toBeGreaterThan(examples);
  expect(result).toBeLessThan(form);
  const sources = page.locator('#results .example-sources details');
  await expect(sources).toHaveCount(1);
  await expect(sources).not.toHaveAttribute('open', /.*/);
  await expect(page.locator('#results .example-sources summary')).toBeVisible();
});

test('on a phone the tab order is the order on screen: from the examples into the result, not the calculator', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone order');
  // 2026-12-02 review: the result was moved first on screen by CSS order only, so the keyboard and a
  // screen reader went from the examples to the calculator, then back up to the result.
  await open(page);
  const examples = page.locator('button.example');
  await examples.nth(0).click();
  await expect(page.locator('#results svg.section-drawing')).toBeVisible();
  const resultsFirst = () => page.evaluate(() => {
    const notes = document.querySelector('section.field-notes')!;
    return (document.getElementById('results')!.compareDocumentPosition(notes) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  });
  expect(await resultsFirst(), 'the result is before the calculator in the page').toBe(true);
  await examples.last().focus();
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('#results')), 'Tab from the last example goes into the result').toBe(true);
  // Turned to a width of two pages, the result is the right page again, after the calculator, and back.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect.poll(resultsFirst).toBe(false);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(resultsFirst).toBe(true);
});

test('printed from a desktop, a held screen still puts its message before the calculator, as paper is one column', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the desktop width');
  // 2026-12-02 code review: the order follows the screen's width, and paper is narrower than 960 px.
  const g = golden('nd-circ-000008');
  await open(page);
  await pick(page, g.mode, g.shape);
  await fill(page, fieldInputs(g));
  await calculate(page);
  await expect(page.locator('#results .state-held')).toBeVisible();
  const resultsFirst = () => page.evaluate(() => {
    const notes = document.querySelector('section.field-notes')!;
    return (document.getElementById('results')!.compareDocumentPosition(notes) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  });
  expect(await resultsFirst()).toBe(false);
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  expect(await resultsFirst(), 'while printing, the message comes first').toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  expect(await resultsFirst()).toBe(false);
});

test('the loaded example is pressed and shows its section', async ({ page }) => {
  await open(page);
  const buttons = page.locator('button.example');
  await expect(buttons.locator('svg.thumb')).toHaveCount(2);
  await buttons.nth(1).click();
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(buttons.nth(0)).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#field-discharge').fill('3001');
  await expect(buttons.nth(1)).toHaveAttribute('aria-pressed', 'false');
});

test('on a desktop the four modes are one row, each on one line, inside the left page', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the desktop row');
  await open(page);
  const notes = (await page.locator('section.field-notes').boundingBox())!;
  const boxes = await page.locator('.modes .choice').evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    const label = e.querySelector('span, label') ?? e;
    return { top: r.top, right: r.right, labelHeight: label.getBoundingClientRect().height };
  }));
  expect(boxes).toHaveLength(4);
  for (const b of boxes) {
    expect(Math.abs(b.top - boxes[0]!.top)).toBeLessThan(1);
    expect(b.right).toBeLessThanOrEqual(notes.x + notes.width + 1);
  }
  const notBuilt = await page.locator('.modes .not-built').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  expect(notBuilt).toBeGreaterThanOrEqual(12);
});

test('from 960 px up, no results label runs into its value, and no width scrolls sideways', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'widths set here');
  // 2026-12-02 review: at 960 to about 1200 px the mode row's width took the left column past its
  // 5fr share and the one-line labels ran over the printed values; 1280, the only width measured
  // before, was fine.
  for (const width of [960, 1024, 1100, 1200, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await page.locator('button.example').nth(1).click();
    await expect(page.locator('#results table.printed')).toHaveCount(2);
    const overlaps = await page.locator('#results table.printed tbody tr').evaluateAll((rows) => rows.flatMap((row) => {
      const th = row.querySelector('th'); const td = row.querySelector('td[data-field]');
      if (!th || !td) return [];
      const text = (el: Element) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
      return text(th).right > text(td).left - 2 ? [`${th.textContent?.trim()}: ${Math.round(text(th).right)} > ${Math.round(text(td).left)}`] : [];
    }));
    expect(overlaps, `labels over values at ${width} px`).toEqual([]);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sideways, `sideways scroll at ${width} px`).toBeLessThanOrEqual(0);
  }
  for (const width of [375, 480, 486]) {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sideways, `sideways scroll at ${width} px`).toBeLessThanOrEqual(0);
  }
});

test('on a desktop both results tables share one column grid, QUICK-2\'s labels on one line, and the cut-off line is written once', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the desktop tables');
  await open(page);
  await page.locator('button.example').nth(1).click();
  await expect(page.locator('#results table.printed')).toHaveCount(2);
  const grid = await page.locator('#results table.printed').evaluateAll((tables) => tables.map((t) => {
    const row = t.querySelector('tbody tr')!;
    const th = row.querySelector('th')!.getBoundingClientRect();
    const td = row.querySelector('td[data-field]')!.getBoundingClientRect();
    // A label on one line: it does not wrap, and nothing of it is cut off.
    const wrapped = [...t.querySelectorAll<HTMLElement>('tbody th')].filter((x) => getComputedStyle(x).whiteSpace !== 'nowrap' || x.scrollWidth > x.clientWidth + 1)
      .map((x) => x.textContent);
    return { value: td.left, labelRight: th.right, wrapped };
  }));
  expect(Math.abs(grid[0]!.value - grid[1]!.value)).toBeLessThan(1);
  for (const g of grid) expect(g.wrapped).toEqual([]);
  const text = await page.locator('#results').innerText();
  expect(text.split('Includes low ground cut off from the channel, which QUICK-2 counts as flowing.').length - 1).toBe(1);
});
