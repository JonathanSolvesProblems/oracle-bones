// The calculator page: on a desktop, the field notes on the left page (picker and form) and the
// sketch and results on the right page; on a phone, one column (quickened-app design: Desktop
// layout, Phone layout).
import type { Mode, Shape } from '../../solver/index.ts';
import { formFor } from '../forms.ts';
import type { GroundView } from '../ground.ts';
import type { Row } from '../job.ts';
import { h, type Child, type VNode } from '../vnode.ts';
import { formView } from './form.ts';
import { notBuiltModel, notBuiltView } from './notBuilt.ts';
import { picker, pickerModel, shapeChoice, STEP_BACKWATER_SHAPE } from './picker.ts';

export interface CalculatorState {
  mode: Mode | null;
  shape: Shape | null;
  values: Record<string, string>;
  rows: Row[];
  marked: ReadonlySet<string>;
  /** How the ground-point table is shown (criterion 10.5); absent: typed by hand. */
  ground?: GroundView;
}

export interface CalculatePageParts {
  /** Above the rows of the ground points (the paste control). */
  aboveRows?: Child | null;
  rowNotes?: Readonly<Record<number, Child>>;
  belowRows?: Child | null;
  /** Shown in place of the form for a pair that is not built. */
  notBuilt?: Child | null;
  /** The right-hand page: the screen state. */
  results?: Child | null;
  /** First: the opening and the main example's block (criteria 8.10, 10.3). */
  hero?: Child | null;
  /** After the hero, before the calculator: the worked-example controls (criterion 8.1). */
  examples?: Child | null;
  /** The loaded example's sources block (criterion 8.7): under the result when there is one, else under the form. */
  afterForm?: Child | null;
  /**
   * One column (below 960 px): the results come before the field notes in the page itself, so the
   * reading and tab order is the order on screen (criterion 10.10, amended 2026-12-02).
   */
  oneColumn?: boolean;
}

export const PICK_PROMPT = 'Pick a mode and the shape of the cross section.';
export const CALCULATE_HEADING = 'Calculate a section of your own';

export function calculatePage(s: CalculatorState, parts: CalculatePageParts = {}): VNode {
  const picked = s.mode !== null && (s.shape !== null || !shapeChoice(s.mode));
  const form = picked ? formFor(s.mode!, s.shape!) : null;
  let left: Child;
  if (!picked) left = h('p', { class: 'prompt' }, PICK_PROMPT);
  else if (!form) left = parts.notBuilt ?? notBuiltView(notBuiltModel(s.mode!, s.shape ?? STEP_BACKWATER_SHAPE));
  else {
    left = formView({
      form, values: s.values, rows: s.rows, marked: s.marked,
      aboveRows: parts.aboveRows, rowNotes: parts.rowNotes, belowRows: parts.belowRows, ground: s.ground,
    });
  }
  // Before a calculation the right page is empty and hidden: there is no ruled notepad (criterion 10.3). On a phone
  // the result comes first, straight after the examples, and the example's sources under it (criterion 10.10).
  const results = parts.results ?? null;
  const notes = h('section', { class: 'field-notes', 'aria-label': 'Field notes' },
    h('h2', { class: 'calculate-heading' }, CALCULATE_HEADING),
    picker(pickerModel(s.mode, s.shape)),
    left,
    results ? null : parts.afterForm ?? null);
  const sketch = h('section', { class: 'sketch', 'aria-label': 'Results', id: 'results', tabindex: '-1' }, results, results ? parts.afterForm ?? null : null);
  return h('div', { class: 'calculate' },
    parts.hero ?? null,
    parts.examples ?? null,
    h('div', { class: results ? 'spread' : 'spread solo' }, ...(parts.oneColumn ? [sketch, notes] : [notes, sketch])));
}
