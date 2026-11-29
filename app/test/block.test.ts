// Task 17.2 (criterion 10.2): the reach block. Every result golden is drawn as the front face of
// a block extruded upstream, with the water, the high-water mark on the end wall and a staff
// gauge; every value written on it is a printed field's text; no label is on a line.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Mode, Shape } from '../src/solver/index.ts';
import type { AppJob } from '../src/ui/job.ts';
import { runJob, classify } from '../src/ui/state.ts';
import { sectionDrawing, DRAWING_WORDS, type DrawingModel } from '../src/ui/drawing/section.ts';
import { BLOCK_WORDS, DEFAULT_WIDTH, GAUGE_GAP, GAUGE_MARK_GAP, GAUGE_STEP_MAX, TEXT, bandOf, blockLayout, blockView, clipGround, depthFor, frameHeight, hitsBox, redrawBlock } from '../src/ui/drawing/block.ts';
import { overlaps } from '../src/ui/drawing/labels.ts';
import { screenView } from '../src/ui/views/screen.ts';
import { findAll, textOf, type Child, type VNode } from '../src/ui/vnode.ts';
import { goldens, ROOT } from './golden.ts';

const jobOf = (g: { mode: string; shape: string; inputs: Record<string, string> }): AppJob =>
  ({ mode: g.mode as Mode, shape: g.shape as Shape, inputs: { ...g.inputs }, origin: 'typed' });
const all = goldens().filter((g) => g.outcome === 'result' && runJob(jobOf(g)).outcome === 'result');
const drawnOf = (g: (typeof all)[number]): { job: AppJob; m: DrawingModel } => {
  const job = jobOf(g);
  return { job, m: sectionDrawing(job, runJob(job))! };
};
const byId = (id: string) => all.find((g) => g.id === id)!;
const MAIN = byId('nd-irr-000006');
const circle = all.find((g) => g.shape === 'circle' && g.id !== 'cd-circ-000081')!;
const trapezoid = all.find((g) => g.shape === 'trapezoid')!;
const classes = (n: Child) => findAll(n, () => true).map((x) => String(x.attrs.class ?? '').split(' ')).flat();
const count = (n: Child, cls: string) => findAll(n, (x) => String(x.attrs.class ?? '').split(' ').includes(cls)).length;
const svgOf = (v: VNode) => findAll(v, (n) => n.tag === 'svg')[0]!;
const tokensCss = readFileSync(join(ROOT, 'app', 'src', 'ui', 'styles', 'tokens.css'), 'utf-8');
const appCss = readFileSync(join(ROOT, 'app', 'src', 'ui', 'styles', 'app.css'), 'utf-8');
/** The widths tested: a 375 px phone's drawing, and a desktop's. */
const WIDTHS = [343, 640] as const;

describe('the block is drawn: front face, top surface, end wall, water, gauge, mark', () => {
  for (const [what, g] of [['the main example (irregular)', MAIN], ['a circle', circle], ['a trapezoid', trapezoid]] as const) {
    it(`${what}: the parts are all there`, () => {
      const { m } = drawnOf(g);
      const v = blockView(m);
      const svg = svgOf(v);
      expect(svg.attrs.class).toBe('section-drawing reach-block');
      expect(svg.attrs.role).toBe('img');
      expect(svg.attrs['aria-label']).toBe(m.alt);
      for (const part of ['top-shade', 'top-lit', 'cut-face', 'end-wall', 'water', 'water-plane', 'hwm', 'gauge', 'gauge-plate', 'ws-line']) {
        expect(count(svg, part), `${g.id}: ${part}`).toBeGreaterThan(0);
      }
      expect(count(svg, 'water-plane'), 'a level plane for each span').toBe(m.spans.length);
      expect(count(svg, 'water'), 'a body in front for each span').toBe(m.spans.length);
      expect(classes(svg)).not.toContain('grid-line');
    });
  }

  it('the pipe is seen the same way: a bore through the block, in a circle outline', () => {
    const svg = svgOf(blockView(drawnOf(circle).m));
    for (const part of ['bore', 'bore-far', 'pipe', 'end-wall', 'hwm']) expect(count(svg, part), part).toBeGreaterThan(0);
  });

  it('the full pipe keeps its assumed line, dashed, as before', () => {
    const svg = svgOf(blockView(drawnOf(byId('cd-circ-000081')).m));
    expect(count(svg, 'assumed')).toBe(1);
  });

  it('QUICK-2\'s vertical walls stay, one line for each end the water is above', () => {
    const walled = all.filter((g) => g.shape === 'irregular').map(drawnOf).filter(({ m }) => m.walls.length > 0);
    expect(walled.length).toBeGreaterThan(0);
    for (const { m } of walled) expect(count(svgOf(blockView(m)), 'wall')).toBe(m.walls.length);
  });

  it('cut-off water has its own hatch, defined once under the drawing\'s id, in the plane and in front', () => {
    const cut = all.filter((g) => g.shape === 'irregular').map(drawnOf).filter(({ m }) => m.spans.some((s) => s.cutOff));
    expect(cut.length).toBeGreaterThan(0);
    const { m } = cut[0]!;
    const svg = svgOf(blockView(m, { id: 'a1' }));
    const n = m.spans.filter((s) => s.cutOff).length;
    expect(count(svg, 'cut-off')).toBe(2 * n);
    expect(findAll(svg, (x) => x.tag === 'pattern' && x.attrs.id === 'a1-cutoff')).toHaveLength(1);
    for (const x of findAll(svg, (x) => String(x.attrs.class ?? '').includes('cut-off'))) expect(x.attrs.style).toBe('fill:url(#a1-cutoff)');
  });

  it('two drawings on one page share no id', () => {
    const ids = (v: VNode) => findAll(v, (x) => typeof x.attrs.id === 'string').map((x) => x.attrs.id as string);
    const a = ids(blockView(drawnOf(circle).m, { id: 'one' }));
    const b = ids(blockView(drawnOf(circle).m, { id: 'two' }));
    expect(a.length).toBeGreaterThan(0);
    expect(a.filter((x) => b.includes(x))).toEqual([]);
  });
});

describe('the geometry: an oblique extrusion with the water standing level in it', () => {
  it('the end wall is the front face\'s right edge pushed back by the one extrusion, up and to the right', () => {
    for (const g of [MAIN, circle, trapezoid]) for (const w of WIDTHS) {
      const { wall, face, depth: DEPTH } = blockLayout(drawnOf(g).m, w);
      const [a, b, c, d] = wall.quad as [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }, { x: number; y: number }];
      expect([a.x, d.x], g.id).toEqual([face.x1, face.x1]);
      expect(d.y, g.id).toBeCloseTo(face.yBase, 6);
      expect([b.x - a.x, b.y - a.y], g.id).toEqual([expect.closeTo(DEPTH.dx, 6), DEPTH.dy]);
      expect([c.x - d.x, c.y - d.y], g.id).toEqual([expect.closeTo(DEPTH.dx, 6), DEPTH.dy]);
      expect(DEPTH.dx).toBeGreaterThan(0);
      expect(DEPTH.dy).toBeLessThan(0);
    }
  });

  it('the water of each span is a plane at one level: front edge at the water line, back edge one extrusion behind', () => {
    for (const g of [MAIN, circle, trapezoid]) for (const w of WIDTHS) {
      const { m } = drawnOf(g);
      const L = blockLayout(m, w);
      const DEPTH = L.depth;
      const svg = svgOf(blockView(m, { width: w }));
      const planes = findAll(svg, (n) => String(n.attrs.class ?? '').startsWith('water-plane'));
      planes.forEach((p, i) => {
        const xy = String(p.attrs.points).split(' ').map((s) => s.split(',').map(Number) as [number, number]);
        const s = m.spans[i]!;
        const ws = L.f.py(m.waterLevel);
        expect(xy[0]![1], g.id).toBeCloseTo(ws, 0);
        expect(xy[1]![1], g.id).toBeCloseTo(ws, 0);
        expect(xy[0]![0], g.id).toBeCloseTo(L.f.px(s.from), 0);
        expect(xy[1]![0], g.id).toBeCloseTo(L.f.px(s.to), 0);
        expect(xy[2]![1] - xy[1]![1], g.id).toBeCloseTo(DEPTH.dy, 0);
        expect(xy[2]![0] - xy[1]![0], g.id).toBeCloseTo(DEPTH.dx, 0);
      });
    }
  });

  // Criterion 10.8 (2026-11-27): a painted mark, not a dimension line.
  it('the high-water mark is painted on the end wall: a stripe across it at the water\'s level, the symbol at its front end, the figure upright on a plate inside the wall, the wall washed below', () => {
    const failed: string[] = [];
    for (const g of all) for (const w of WIDTHS) {
      const { m } = drawnOf(g);
      const L = blockLayout(m, w);
      const D = L.depth;
      const mark = L.mark!;
      const ws = L.f.py(m.waterLevel);
      const level = m.values.find((v) => v.role === 'ws' || v.role === 'depth')!;
      expect(mark.text, g.id).toBe(level.text);
      // Quickened's own printed field (the drawing never types a value; a few circle cases print a hundredth otherwise than QUICK-2, a known miss).
      expect(mark.text, g.id).toBe(runJob(jobOf(g)).printed[level.field]!.trim());
      // The stripe runs the whole wall, from its front edge to its back edge, at the water's level.
      expect(mark.stripe[0], g.id).toEqual({ x: L.face.x1, y: ws });
      expect(mark.stripe[1].x - mark.stripe[0].x, g.id).toBeCloseTo(D.dx, 6);
      expect(mark.stripe[1].y - mark.stripe[0].y, g.id).toBeCloseTo(D.dy, 6);
      // The symbol's point stands on the stripe's front end.
      expect(Math.max(...mark.symbol.map((p) => p.y)), g.id).toBeLessThanOrEqual(ws);
      expect(mark.symbol.some((p) => p.x === L.face.x1), g.id).toBe(true);
      // The figure: 18 px on a desktop, 14 on a phone, unless the wall is too narrow for that.
      const wanted = w >= 560 ? 18 : 14;
      if (mark.size < wanted) failed.push(`${g.id} at ${w}: the figure is ${mark.size.toFixed(1)} px`);
      // The plate is inside the wall with 6 px to spare: between its two edges, under its top, over its bottom, off the stripe.
      const k = D.dy / D.dx;
      const at = (y0: number, x: number) => y0 + (x - L.face.x1) * k;
      const b = mark.box;
      const wallTop = Math.min(...[...L.wall.quad, ...(L.wall.extension ?? [])].filter((p) => p.x === L.face.x1).map((p) => p.y));
      if (b.x0 < L.face.x1 + 6 - 1e-6 || b.x1 > L.face.x1 + D.dx - 6 + 1e-6) failed.push(`${g.id} at ${w}: the plate is not 6 px inside the wall's edges`);
      if (b.y0 < at(wallTop, b.x0) + 6 - 1e-6) failed.push(`${g.id} at ${w}: the plate is above the wall's top`);
      if (b.y1 > at(L.face.yBase, b.x1) - 6 + 1e-6) failed.push(`${g.id} at ${w}: the plate is below the wall's bottom`);
      const above = b.y1 <= at(ws, b.x1) - 6 + 1e-6;
      const below = b.y0 >= at(ws, b.x0) + 6 - 1e-6;
      if (!above && !below) failed.push(`${g.id} at ${w}: the plate is on the stripe`);
      // The wash is the wall below the stripe.
      expect(mark.wash, g.id).toEqual([mark.stripe[0], mark.stripe[1], { x: L.face.x1 + D.dx, y: L.face.yBase + D.dy }, { x: L.face.x1, y: L.face.yBase }]);
      const svg = svgOf(blockView(m, { width: w }));
      const g1 = findAll(svg, (n) => n.attrs.class === 'hwm')[0]!;
      expect(g1.attrs.transform, g.id).toBeUndefined();
      expect(Number(g1.attrs['font-size']), g.id).toBeCloseTo(mark.size, 1);
      for (const part of ['hwm-wash', 'hwm-stripe', 'hwm-symbol', 'hwm-plate', 'hwm-figure']) expect(count(g1, part), `${g.id}: ${part}`).toBe(1);
      expect(textOf(findAll(g1, (n) => n.tag === 'text')[0]!), g.id).toBe(level.text);
    }
    expect(failed).toEqual([]);
  });

  // Criterion 10.7 (2026-11-27): the flood is what you see.
  it('a surveyed section is drawn in the band round its water, the ground above it cut off with a break line, the flood at least 40 px deep on a desktop and 20 on a phone', () => {
    const failed: string[] = [];
    for (const g of all.filter((x) => x.shape === 'irregular')) for (const w of WIDTHS) {
      const { m } = drawnOf(g);
      const L = blockLayout(m, w);
      const band = bandOf(m.bounds.yMin, m.bounds.yMax, m.waterLevel);
      // The band: up to 6 ft of bank above the water and up to 3 ft below the lowest ground, never above the section's top.
      expect(band.top, g.id).toBeLessThanOrEqual(Math.max(m.waterLevel, Math.min(m.bounds.yMax, m.waterLevel + 6)) + 1e-9);
      expect(band.top, g.id).toBeGreaterThanOrEqual(m.waterLevel);
      expect(m.bounds.yMin - band.bottom, g.id).toBeLessThanOrEqual(3 + 1e-9);
      expect(L.face.top, g.id).toBeCloseTo(L.f.py(band.top), 6);
      // No ground point is drawn above the band; where the ground left it, the cut is flat at the top and has a break line.
      for (const p of L.ground) expect(p.y, g.id).toBeGreaterThanOrEqual(L.face.top - 1e-6);
      const risesOut = m.ground.some((p) => p.y > band.top);
      expect(L.breaks.length > 0, g.id).toBe(risesOut);
      expect(count(svgOf(blockView(m, { width: w })), 'break-line'), g.id).toBe(L.breaks.length);
      L.cut.forEach((c, i) => { if (c) expect([L.ground[i]!.y, L.ground[i + 1]!.y], g.id).toEqual([L.face.top, L.face.top]); });
      // The flood's depth on the drawing.
      const deep = Math.abs(L.f.py(m.waterLevel) - L.f.py(Math.min(...m.ground.map((p) => p.y))));
      if (deep < (w >= 560 ? 40 : 20)) failed.push(`${g.id} at ${w}: the flood is ${deep.toFixed(0)} px deep`);
    }
    expect(failed).toEqual([]);
  });

  it('clipGround cuts the ground at the top, with a point where it crosses, and names the runs cut off', () => {
    const c = clipGround([{ x: 0, y: 10 }, { x: 2, y: 2 }, { x: 4, y: 2 }, { x: 6, y: 10 }], 6);
    expect(c.pts).toEqual([{ x: 0, y: 6 }, { x: 1, y: 6 }, { x: 2, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 6 }, { x: 6, y: 6 }]);
    expect(c.cut).toEqual([true, false, false, false, true]);
    expect(c.runs).toEqual([[0, 1], [5, 6]]);
    expect(clipGround([{ x: 0, y: 1 }, { x: 1, y: 0 }], 5)).toEqual({ pts: [{ x: 0, y: 1 }, { x: 1, y: 0 }], cut: [false], runs: [] });
  });

  it('the staff gauge: marks a unit apart, a figure every fifth unit, the water\'s line across it', () => {
    for (const g of all) for (const w of WIDTHS) {
      const { m } = drawnOf(g);
      const L = blockLayout(m, w);
      // A mark every fifth of the step, or every half or whole step where fifths would be under 4 px apart (10.12).
      const per = Math.round(L.gauge.step / L.gauge.unit);
      expect([1, 2, 5], g.id).toContain(per);
      const perUnitPx = Math.abs(L.f.py(L.gauge.unit) - L.f.py(0));
      if (per > 1) expect(perUnitPx, `${g.id} at ${w}`).toBeGreaterThanOrEqual(GAUGE_MARK_GAP - 1e-9);
      if (per < 5) expect((L.gauge.step / 5) * Math.abs(L.f.py(1) - L.f.py(0)), `${g.id} at ${w}`).toBeLessThan(GAUGE_MARK_GAP);
      const majors = L.gauge.marks.filter((k) => k.major);
      expect(majors.length, g.id).toBeGreaterThan(0);
      for (let i = 1; i < L.gauge.marks.length; i++) expect(L.gauge.marks[i]!.v - L.gauge.marks[i - 1]!.v, g.id).toBeCloseTo(L.gauge.unit, 6);
      for (let i = 1; i < majors.length; i++) expect(majors[i - 1]!.y - majors[i]!.y, g.id).toBeGreaterThanOrEqual(GAUGE_GAP - 0.1);
      const figs = L.labels.filter((l) => l.role === 'gauge').map((l) => l.text);
      expect(figs, g.id).toEqual(majors.map((k) => k.v.toFixed(L.gauge.decimals)));
      // A figure at least every GAUGE_STEP_MAX units wherever that many units are GAUGE_GAP px apart or more.
      const perUnit = Math.abs(L.f.py(1) - L.f.py(0));
      if (GAUGE_STEP_MAX * perUnit >= GAUGE_GAP) expect(L.gauge.step, ` at `).toBeLessThanOrEqual(GAUGE_STEP_MAX);
      const water = findAll(svgOf(blockView(m, { width: w })), (n) => n.attrs.class === 'gauge-water')[0]!;
      expect(Number(water.attrs.y1), g.id).toBeCloseTo(L.f.py(m.waterLevel), 0);
      // Criterion 10.9 (2026-11-27): the figures stand left of the marks, and the water's bar crosses the marks only.
      const figures = L.labels.filter((l) => l.role === 'gauge');
      expect(Number(water.attrs.x1), g.id).toBeGreaterThan(Math.max(...figures.map((l) => l.box.x1)));
      expect(Number(water.attrs.x2), g.id).toBeGreaterThan(L.gauge.x + L.gauge.width);
      for (const l of figures) expect(l.anchor, g.id).toBe('end');
    }
  });
});

describe('the layout is the drawing\'s real width in CSS px, and fills its frame', () => {
  it('the extrusion is 0.2 of the width across and 0.12 up; the frame is 0.6 of the width on a desktop and 0.75 on a phone', () => {
    expect(depthFor(640)).toEqual({ dx: 128, dy: -77 });
    expect(depthFor(343)).toEqual({ dx: 69, dy: -41 });
    expect(frameHeight(640)).toBe(384);
    expect(frameHeight(343)).toBe(257);
  });

  it('the viewBox is the width, fitted in height to what is drawn; the front face is at least 55% of its height', () => {
    const failed: string[] = [];
    const ratios: number[] = [];
    for (const g of all) for (const w of WIDTHS) {
      const L = blockLayout(drawnOf(g).m, w);
      const svg = svgOf(blockView(drawnOf(g).m, { width: w }));
      expect(svg.attrs.viewBox, g.id).toBe(`0 ${L.view.y} ${w} ${L.view.height}`);
      const faceHeight = L.face.yBase - L.face.top;
      // Rows of labels raised to clear one another are content, not frame.
      const raised = Math.max(0, new Set(L.labels.filter((l) => l.stem).map((l) => Math.round(l.y))).size - 1) * 16;
      const share = faceHeight / (L.view.height - raised);
      ratios.push(share);
      if (share < 0.55) failed.push(`${g.id} at ${w}: the face is ${(100 * share).toFixed(0)}% of the frame`);
      // No empty band: something is drawn within 12 px of the top and of the bottom of the viewBox.
      const top = Math.min(L.face.top + L.depth.dy, ...L.labels.map((l) => l.box.y0 - 2), L.gauge.top);
      if (top - L.view.y > 12) failed.push(`${g.id} at ${w}: a band of ${(top - L.view.y).toFixed(0)} px above`);
      const bottom = Math.max(L.face.yBase, ...L.labels.map((l) => l.box.y1 + 2));
      if (L.view.y + L.view.height - bottom > 12) failed.push(`${g.id} at ${w}: a band of ${(L.view.y + L.view.height - bottom).toFixed(0)} px below`);
      // A label raised to a second or third row to clear another adds its line to the height, and nothing else does.
      const rows = new Set(L.labels.filter((l) => l.stem).map((l) => Math.round(l.y))).size;
      expect(L.view.height, g.id).toBeLessThanOrEqual(frameHeight(w) + 12 + Math.max(0, rows - 1) * 16);
    }
    expect(failed).toEqual([]);
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(0.55);
  });

  it('the exaggeration is the largest to two figures that keeps the section in its box; the scale says it', () => {
    for (const g of all.filter((x) => x.shape === 'irregular').slice(0, 20)) {
      const m = drawnOf(g).m;
      const n = blockLayout(m, 640).f.exaggeration;
      expect(n, g.id).toBeGreaterThanOrEqual(1);
      expect(textOf(findAll(blockView(m, { width: 640 }), (x) => x.tag === 'figcaption')[0]!), g.id).toContain(`Vertical scale ×${n}`);
    }
  });

  it('the page draws the block again at the width it measures: the host names the drawing and the width it was laid out in', () => {
    const { m } = drawnOf(MAIN);
    const host = findAll(blockView(m, { id: 'again' }), (n) => n.attrs.class === 'block-host')[0]!;
    expect(host.attrs['data-block']).toBe('again');
    expect(host.attrs['data-width']).toBe(String(DEFAULT_WIDTH));
    expect(svgOf(host).attrs.viewBox).toMatch(new RegExp(`^0 -?\\d+ ${DEFAULT_WIDTH} \\d+$`));
    expect(svgOf(redrawBlock('again', 343)!).attrs.viewBox).toMatch(/^0 -?\d+ 343 \d+$/);
    expect(redrawBlock('never drawn', 343)).toBeNull();
  });
});

describe('every value written on the drawing is a printed field\'s text or the scale', () => {
  it('on every result golden', () => {
    const words = new Set<string>(Object.values(BLOCK_WORDS));
    const failed: string[] = [];
    for (const g of all) {
      const { m } = drawnOf(g);
      const L = blockLayout(m);
      const allowed = new Set<string>([...words]);
      for (const v of m.values) {
        expect(v.text, g.id).toBe(runJob(jobOf(g)).printed[v.field]!.trim());
        allowed.add(v.text);
        allowed.add(`${BLOCK_WORDS.left} ${v.text}`);
        allowed.add(`${BLOCK_WORDS.right} ${v.text}`);
      }
      for (const l of L.labels) if (l.role === 'gauge' || l.role === 'tick') allowed.add(l.text);
      for (const l of L.labels.filter((x) => x.role === 'tick')) expect(l.text, g.id).toMatch(/^-?\d+\+\d{2}$/);
      for (const t of findAll(svgOf(blockView(m)), (n) => n.tag === 'text').map((n) => textOf(n).trim())) {
        if (!allowed.has(t)) failed.push(`${g.id}: ${t}`);
      }
      expect(m.alt, g.id).toContain(m.values.find((v) => v.role === 'ws' || v.role === 'depth')!.text);
    }
    expect(failed).toEqual([]);
  });

  // Criterion 11.3 (2026-11-27): the caption says it without the design's word "block".
  it('the caption says the upstream length is drawn, not computed, gives the scale, and keeps Quickened\'s words in full', () => {
    for (const g of [MAIN, circle, byId('cd-circ-000081')]) {
      const { m } = drawnOf(g);
      const cap = textOf(findAll(blockView(m), (n) => n.tag === 'figcaption')[0]!);
      expect(cap).toMatch(/Vertical scale ×\d+/);
      expect(cap).toContain('The section is drawn extended upstream; that length is drawn, not computed.');
      expect(cap).not.toMatch(/\bblock\b/);
      for (const w of m.words) expect(cap).toContain(w.text);
    }
    expect(Object.values(DRAWING_WORDS).length).toBeGreaterThan(0);
  });
});

describe('labels: never on a line, never over one another, and 13 px at any width', () => {
  it('on every result golden at 343 and 640 px, each label box is inside the drawing, clear of the others and of every line and region it must avoid', () => {
    const failed: string[] = [];
    for (const g of all) for (const w of WIDTHS) {
      const L = blockLayout(drawnOf(g).m, w);
      L.labels.forEach((a, i) => {
        const b = a.box;
        if (b.x0 < 0 || b.y0 < L.view.y || b.x1 > w || b.y1 > L.view.y + L.view.height) failed.push(`${g.id} at ${w}: "${a.text}" leaves the drawing`);
        L.labels.slice(i + 1).forEach((o) => { if (overlaps(b, o.box)) failed.push(`${g.id}: "${a.text}" overlaps "${o.text}"`); });
        if (a.role === 'gauge' || a.role === 'tick') return;
        for (const k of L.keepOut) if (overlaps(b, k)) failed.push(`${g.id}: "${a.text}" is on the gauge or the end wall`);
        for (const [p, q] of L.lines) if (hitsBox(p, q, b)) failed.push(`${g.id}: "${a.text}" sits on a line`);
        if (a.stem) for (const o of L.labels) if (o !== a && hitsBox(a.stem[0], a.stem[1], o.box)) failed.push(`${g.id}: the stake of "${a.text}" crosses "${o.text}"`);
      });
    }
    expect(failed).toEqual([]);
  });

  it('a ground of the canvas colour is drawn under each label that sits on the drawing, after the lines and before the text', () => {
    for (const g of [MAIN, circle, trapezoid]) {
      const { m } = drawnOf(g);
      const svg = svgOf(blockView(m));
      const kids = svg.children as VNode[];
      const grounds = kids.filter((k) => k.attrs.class === 'label-ground');
      const texts = kids.filter((k) => k.tag === 'text');
      const L = blockLayout(m);
      expect(grounds.length, g.id).toBe(L.labels.filter((l) => l.role !== 'gauge').length);
      if (grounds.length === 0) continue;
      const lastLine = Math.max(...kids.map((k, i) => (k.tag === 'line' ? i : -1)));
      expect(kids.indexOf(grounds[0]!), g.id).toBeGreaterThan(lastLine);
      expect(kids.indexOf(texts[0]!), g.id).toBeGreaterThan(kids.indexOf(grounds[grounds.length - 1]!));
      for (const gr of grounds) {
        const x = Number(gr.attrs.x);
        const y = Number(gr.attrs.y);
        expect(L.labels.some((l) => l.box.x0 - 2 === x || Math.abs(l.box.x0 - 2 - x) < 0.06 && Math.abs(l.box.y0 - 2 - y) < 0.06), g.id).toBe(true);
      }
    }
    expect(appCss).toMatch(/\.section-drawing \.label-ground \{[^}]*fill: var\(--canvas\)/);
  });

  it('the type is 13 px in a viewBox in CSS px: between 12 and 14 px at 1280 and at 375, whatever the width', () => {
    expect(TEXT).toBeGreaterThanOrEqual(12);
    expect(TEXT).toBeLessThanOrEqual(14);
    for (const w of WIDTHS) {
      const svg = svgOf(blockView(drawnOf(MAIN).m, { width: w }));
      expect(svg.attrs['font-size']).toBe(String(TEXT));
      // The viewBox is as wide as the drawing, so a unit is a px and the text is as big as its font-size says.
      expect(String(svg.attrs.viewBox).split(' ')[2]).toBe(String(w));
    }
    // The stylesheet leaves the size to the svg's font-size attribute, in every label, the high-water figure included.
    expect(appCss).toMatch(/\.reach-block text \{[^}]*font-size: inherit/);
    expect(appCss).toMatch(/\.reach-block text\.words \{[^}]*font-size: inherit/);
    expect(appCss).toMatch(/text\.hwm-figure \{[^}]*font-size: inherit/);
  });

  it('the gauge\'s E-marks are at least 2 px thick, the figures\' marks 3', () => {
    expect(Number(/\.reach-block \.gauge-mark \{[^}]*stroke-width: ([\d.]+)/.exec(appCss)![1])).toBeGreaterThanOrEqual(2);
    expect(Number(/\.reach-block \.gauge-mark\.major \{[^}]*stroke-width: ([\d.]+)/.exec(appCss)![1])).toBeGreaterThanOrEqual(3);
  });

  // Criterion 10.9 (2026-11-27): read against the station axis, a stake is where its bank is.
  it('a bank\'s stake stands on the front face\'s ground line at its true station, up to a row of labels above the block, its text on a chip just above the head', () => {
    for (const g of all) for (const w of WIDTHS) {
      const { m } = drawnOf(g);
      const L = blockLayout(m, w);
      const banks = L.labels.filter((l) => l.role === 'bank');
      expect(banks.length, g.id).toBe(m.values.filter((v) => v.role === 'bank').length);
      const blockTop = Math.min(...L.ground.map((p) => p.y + L.depth.dy), ...L.wall.quad.map((p) => p.y));
      banks.forEach((l, i) => {
        const v = m.values.filter((x) => x.role === 'bank')[i]!;
        const [foot, head] = l.stem!;
        expect(foot.x, g.id).toBeCloseTo(L.f.px(v.at.x), 6);
        expect(foot.y, g.id).toBeCloseTo(L.f.py(Math.min(v.at.y, m.bounds.yMax, bandOf(m.bounds.yMin, m.bounds.yMax, m.waterLevel).top)), 6);
        expect(head.x, g.id).toBe(foot.x);
        expect(foot.y - head.y, g.id).toBeGreaterThan(0);
        expect(l.box.y1, g.id).toBeLessThanOrEqual(head.y);
        expect(head.y - l.box.y1, `${g.id} at ${w}`).toBeLessThanOrEqual(3);
        expect(l.box.y1, `${g.id} at ${w}: above the block`).toBeLessThanOrEqual(blockTop);
      });
    }
  });

  it('in the caption, the cut-off line is a legend entry with a swatch of the pocket\'s hatch', () => {
    const cut = all.filter((g) => g.shape === 'irregular').map(drawnOf).find(({ m }) => m.words.some((x) => x.text === DRAWING_WORDS.cutOff))!;
    const cap = findAll(blockView(cut.m), (n) => n.tag === 'figcaption')[0]!;
    const line = findAll(cap, (n) => n.tag === 'p' && textOf(n).includes(DRAWING_WORDS.cutOff))[0]!;
    expect(findAll(line, (n) => n.attrs.class === 'swatch cut-off')).toHaveLength(1);
    expect(findAll(findAll(blockView(drawnOf(MAIN).m), (n) => n.tag === 'figcaption')[0]!, (n) => String(n.attrs.class ?? '').startsWith('swatch'))).toHaveLength(0);
  });

  it('the cut-off label has a leader from the pocket of water it names', () => {
    const cut = all.filter((g) => g.shape === 'irregular').map(drawnOf).filter(({ m }) => m.words.some((x) => x.text === DRAWING_WORDS.cutOff));
    expect(cut.length).toBeGreaterThan(0);
    for (const { m } of cut) for (const w of WIDTHS) {
      const L = blockLayout(m, w);
      const word = m.words.find((x) => x.text === DRAWING_WORDS.cutOff)!;
      const l = L.labels.find((x) => x.text === BLOCK_WORDS.cutOff)!;
      expect(l.stem![0]).toEqual({ x: L.f.px(word.at!.x), y: L.f.py(word.at!.y) });
    }
  });
});
describe('where the block is used', () => {
  it('the results screen draws the block, and only the block', () => {
    const job = jobOf(MAIN);
    const node = screenView(job, classify(job, runJob(job)))!.node;
    const svgs = findAll(node, (n) => n.tag === 'svg' && String(n.attrs.class ?? '').startsWith('section-drawing'));
    expect(svgs).toHaveLength(1);
    expect(svgs[0]!.attrs.class).toBe('section-drawing reach-block');
    expect(count(node, 'main-figure')).toBe(1);
    expect(findAll(node, (n) => n.tag === 'symbol' && n.attrs.id === 'ws-mark')).toHaveLength(1);
  });

  it('the print view keeps the 2D front face', () => {
    const print = readFileSync(join(ROOT, 'app', 'src', 'ui', 'views', 'print.ts'), 'utf-8');
    expect(print).toContain('drawingView');
    expect(print).not.toContain('blockView');
  });
});
