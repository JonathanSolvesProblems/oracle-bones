# Requirements Document

## Introduction

Quickened is the browser app wrapped around the rebuilt solver. It covers what a person does
with QUICK-2: pick a mode and a shape, enter a channel, read the answer, print it, pass it on.
What QUICK-2 computes, accepts and refuses is defined by the `quick2-solver` spec and its
bugfix specs (`circle-outputs`, `circle-short-chord`). This spec covers everything around it:
which screen state each answer gets, where each value on the page comes from, and what the
product says about its own limits. It restates no value the solver computes.

Revised on 2026-11-26, after the solver was built, and again that day with the person's
decisions on the two worked examples, the station error, the plain-words limits and the exact
values by field. Today `solve()` computes the three regular
modes (Critical Depth, Channel Capacity, Normal Depth) on the four regular shapes, and Normal
Depth on the irregular section. It answers `not built` for Step-Backwater and for Critical Depth
and Channel Capacity on the irregular section.

The app has its own identity, drawn from channels and survey sheets. It is not a retro
terminal, and it must not look like a federal site.

### How criteria cite their source

- _(solver N.M)_: a criterion of `.kiro/specs/quick2-solver/requirements.md`, which cites the
  observation behind it. _(solver design: section)_ is a section of its design.
- _(circle-short-chord N.M)_: a criterion of that bugfix spec.
- _(observed: id)_: a recorded case or capture.
- _(ledger Q-NNN)_: an open question in `results/ledger.json`.
- _(product)_: `.kiro/steering/product.md`.
- _(person, 2026-11-26)_: the person's request that started this revision.
- _(this spec)_: a choice this spec makes about the app itself, not about QUICK-2.

## Glossary

- **Solver**: `solve(job)` in `app/src/solver/index.ts`, the function the oracle comparator
  calls through `app/src/oracle/entry.ts`.
- **Result**: what `solve()` returns: `outcome` (`result`, `rejected` or `error`), `printed`,
  `message`, `held`, `flags` and `raw` _(solver design: Data model)_.
- **Pair**: a mode and a shape as QUICK-2's menus offer them. The main menu offers Critical
  Depth, Channel Capacity, Normal Depth and Step-Backwater _(observed:
  oracle/goldens/captures/obs-menudrop-000001/screen-01.txt)_. The shape menu offers V - Ditch,
  Rectangular, Trapezoidal, Circular and Irregular Channel _(observed: cd-vdit-000001)_.
  Step-Backwater asks for no shape and goes to the ground-points editor _(solver 11.1)_.
- **Built pair**: a pair for which `solve()` does not answer outcome `error` with message
  `not built`.
- **Engineer's inputs**: what the user supplies: the section (a shape's dimensions, or the
  ground points), the bank stations, Manning's n, the discharge or depth, and the slope.
- **QUICK-2's method**: what comes from the program and not from the user: its constants
  (`app/src/solver/constants.ts`), its depth search and where the search stops, and its print
  formats.
- **QUICK-2's text**: a label, message or printed field as QUICK-2 shows it. **Quickened's
  text** is everything the app writes in its own words.
- **Flag sentence**: the `text` of a flag in a Result, as `app/src/solver/flags.ts` gives it.
- **Notice**: the text of criterion 2.3.
- **Plain decimal**: an optional `-`, then digits with at most one `.`, with at least one digit
  (`12`, `.035`, `-1`, `0.00`). It is the only kind of value any recorded case has typed
  _(solver design: Parsing and holds)_.
- **The worked examples** (Requirement 8): the **main example**, the inputs of the recorded case
  nd-irr-000006, the Grapevine section at the 1-percent flood estimate of 1,200 cfs; and the
  **cut-off example**, the inputs of nd-irr-000010, the same section at a test discharge of
  3,000 cfs. The two differ only in the discharge.
- **Exact by field line**: the fixed-form line `- **Exact by field (case-id):** field value;
  field value` (or `none`) that each haunting in `results/hauntings.md` has for each case it
  names.
- **Station error**: the ground-points editor's message for a station that does not increase,
  which QUICK-2 writes over its key line on row 24 _(solver 10.3, 10.4)_.

## Requirements

### Requirement 1: Enter a channel

**User Story:** As a permit reviewer, I want the same inputs I know, so that I can check an
answer quickly.

#### Acceptance Criteria

1. WHEN a user picks a built pair THE SYSTEM SHALL show one field for each prompt QUICK-2 asks, in QUICK-2's prompt order and with QUICK-2's label for it, as `regularPrompts(mode, shape)` and `ND_IRREGULAR_PROMPTS` in `app/src/solver/forms.ts` give the order. _(solver 3.3, 4.1 to 4.4)_
2. WHEN an input is one the original rejects THE SYSTEM SHALL reject it as `solve()` reports it, in the screen state Requirement 6 gives that outcome. WHEN the rejection is a held prompt THE SYSTEM SHALL mark that one field, keep every typed value, show no result, and say in Quickened's text that QUICK-2 stays on this input and shows no message. _(solver 1.1, 1.2, 8.5, 8.6; solver design: Property 2)_ Amended 2026-11-27 (practitioner): the wording, from "keeps this prompt", under criterion 11.3.
3. WHEN the site has loaded once in a browser THE SYSTEM SHALL work offline: with the network cut, every page loads and every built pair computes, as the Playwright run shows with the browser context set offline after the first load.
4. WHEN the V - Ditch or the Rectangular form is shown THE SYSTEM SHALL show the fields QUICK-2 prints without asking for them, Bottom Width `0.0` on the V - Ditch and both side slopes `0.0` on the rectangle, as values the user cannot edit. _(solver 4.1, 4.2)_
5. WHEN a calculation is asked for THE SYSTEM SHALL pass each field's text to `solve()` exactly as typed, keyed by the oracle contract's input names, without trimming, rounding or reformatting it. _(solver design: The contract; solver 9.1)_
6. WHEN Normal Depth and Irregular Channel are picked THE SYSTEM SHALL take from 1 to 40 ground points as rows of a station and an elevation, then the LEFT and RIGHT bank stations, the LEFT, CHANNEL and RIGHT Manning's n, the Discharge and the Slope, in that order and with QUICK-2's labels. _(solver 3.1 to 3.3, 10.1; observed: nd-irr-000026, one ground point)_
7. WHEN a user pastes text into the ground points THE SYSTEM SHALL read each non-empty line as one row, a station and an elevation separated by a tab, a comma, a semicolon or spaces, skip a first line that holds no number (a header), accept LF or CRLF line ends, and replace the rows that were there with the pasted rows, in order. _(person, 2026-11-26)_ Amended 2026-11-27 (practitioner): the separators other than a tab, and the header line, so that what a profile tool, Excel, a CSV file or HEC-RAS copies loads as it is.
8. WHEN pasted text has more than 40 rows, or a line that is not two plain decimals, THE SYSTEM SHALL load nothing, keep the rows that were there, and say either the line number that failed, with its text, or how many rows the paste had and that QUICK-2 takes at most 40. _(solver 3.2; this spec)_
9. WHEN a field is empty or holds text that is not a plain decimal THE SYSTEM SHALL not call `solve()`, mark the field, and say that what QUICK-2 does with such text has not been observed. _(ledger Q-004, Q-019)_
10. WHEN ground points have been entered THE SYSTEM SHALL show them as QUICK-2's editor takes them, each as typed, from `enter(sectionKeys(inputs))` in `app/src/solver/groundPoints.ts`, and WHERE a row was not taken as typed (an elevation of 0, a negative elevation) THE SYSTEM SHALL name the row and the rule. WHERE a station is not greater than the one before it THE SYSTEM SHALL show in that row's note QUICK-2's error text up to and including its "!", from the solver's `stationErrorText` and labelled as QUICK-2's message, and then say in Quickened's text that QUICK-2 does not take the row and goes on taking keys; the job is computed from the rows QUICK-2 took. _(solver 9.1, 10.3 to 10.7)_ Amended 2026-11-26 (person): QUICK-2 prints the station error and goes on taking keys, and no recorded case ends a job on it, so the station error is shown on its row, not as a refusal (criterion 6.10).
11. THE SYSTEM SHALL be usable with a keyboard alone, and the Playwright run's axe check SHALL report no WCAG 2.2 level A or AA violation on any page, at either width. _(this spec)_
12. THE SYSTEM SHALL make no request to any origin other than its own, so that a reviewer's inputs stay on the machine; the Playwright run fails on any such request. _(this spec)_
13. WHEN the service worker of a newer build takes over a page that a worker already controlled THE SYSTEM SHALL say so on that page in one line, with a control that reloads it, and SHALL NOT reload the page by itself, so that no typed value is lost. The first worker to control a page is not a newer build. The Playwright run proves it with two builds of the same source served in turn: the line appears on the open page of the first, a typed value is kept and no navigation happens, and the control loads the second. _(person, 2026-11-26)_ Added 2026-11-26 (person): the worker serves the cache first, and a browser profile that had opened the earlier build was shown "No headline run has been recorded yet" after the new one was deployed. Amended 2026-11-27 (person: a returning visitor must get the new build when sent a link): WHEN the page has had no action but moving between pages THE SYSTEM SHALL reload it into the newer build by itself, on the same page; the line and its control stay for a page where anything was typed or picked. WHEN the newer build's worker replaces a build from before this amendment (a cache named without "quickened-3-") it SHALL reload the open pages itself, since those pages cannot (withdrawn 2026-12-02, below); the worker SHALL fill its cache from the server, past the browser's own cache. The Playwright server sends GitHub Pages' header, max-age=600. The Playwright run proves both, the second with a page holding a typed value, so that its reload can only be the worker's (that test now proves the opposite, below). Amended 2026-12-02 (person: a page left open must not lose what was typed on it): THE SYSTEM's worker SHALL NOT reload a page itself. Neither the worker nor a page of a build from before the 2026-11-27 amendment can tell whether anything was typed on that page, so such a page keeps the one line and its control. The Playwright run proves it with a page of such a build holding a typed value: the newer build's worker takes it over and its cache replaces the old one, the value is kept, no navigation happens, and the control loads the newer build.

### Requirement 2: Read the answer

**User Story:** As a permit reviewer, I want the printed answer, so that it matches what I would
have got from QUICK-2.

#### Acceptance Criteria

1. WHEN `solve()` returns outcome `result` THE SYSTEM SHALL show each field of `printed` under QUICK-2's label for it, as the field's window text with leading and trailing spaces removed and nothing else changed (a leading `%` included), and SHALL show no output field's value from any other source. _(solver 8.1; solver design: Printing)_
2. WHEN a job's inputs are, key for key and text for text, the inputs of a case named in a haunting of `results/hauntings.md` THE SYSTEM SHALL put each value of that case's Exact by field line beside the printed field it names, as the line writes it and labelled as exact under the assumption the entry states; keep the printed value as the default and the first one read; and link the entry on the limits page. A case whose line reads `none` gets the link and no exact value. _(oracle law, rule 5; results/hauntings.md)_
3. THE SYSTEM SHALL show the notice "Quickened is an independent rebuild of QUICK-2 v1.0. It is not a FEMA product and is not accepted by FEMA: FEMA's list of accepted models names QUICK-2, not Quickened. Use it as a cross-check." on every results screen, whatever the outcome, and on the print view. _(product)_
4. WHEN a result is of a kind a haunting describes, by its flag or by its pair, and its inputs are not those of a case the haunting names THE SYSTEM SHALL link that haunting and show no exact value, since Quickened computes none. _(results/hauntings.md; this spec)_
5. THE SYSTEM SHALL label the engineer's inputs as the engineer's on the form, the results screen and the print view, and label every output field as computed by QUICK-2's method. _(person, 2026-11-26)_
6. WHEN a result is shown THE SYSTEM SHALL list the values that come from QUICK-2's method for that pair: the Manning constant, g, the exponent on the hydraulic radius, π on the circle, the search's first trial, step and stop, the Max Discharge depth on the circle, and the vertical end walls on the irregular section. Each value SHALL be read from its export in `constants.ts`, not typed again, and the list SHALL say that these are QUICK-2's choices, not the engineer's. _(solver design: Constants, The depth search, Normal Depth, irregular section)_
7. WHEN a result is shown THE SYSTEM SHALL draw the entered channel's cross section with the water surface. On the irregular section it draws the ground points as QUICK-2's editor took them, the two bank stations, and water across every wet span at the result's water-surface elevation. On a regular shape it draws the shape at its entered dimensions, with water at the depth at which the printed Area and Top Width are computed. The drawn water-surface width, printed in the Top Width field's format, SHALL equal the printed Top Width, and every value written on the drawing SHALL be a printed field's text, except the scale, which is labelled as Quickened's. _(person, 2026-11-26; solver 9.7; haunting H-004)_ Amended 2026-11-26 (person): each text on the drawing SHALL stand on a ground of the paper colour that covers its box, drawn over every line of the drawing and under every text, so that no line crosses a label, on the irregular section, the circle and the trapezoid alike; on the main example the ground line crossed the bank stations and "El. 594.37".
8. WHEN a result carries the `extended_section` flag THE SYSTEM SHALL draw a vertical wall at each end of the section that the water surface is above, from the ground up to the water, labelled as QUICK-2's assumption. _(solver 3.12, 3.13; haunting H-002)_
9. THE SYSTEM SHALL show each heading of the results screen as a heading at the phone width: at 375 px a printed table's caption takes the table's width and at most two lines, as the Playwright run measures. _(person, 2026-11-26)_ Added 2026-11-26 (person): at 375 px "Computed by QUICK-2's method" broke one word to a line, since the phone layout made the table a block and left its caption shrunk to its longest word.

### Requirement 3: Keep old jobs

**User Story:** As a permit reviewer, I want my old job files to open, so that years of work are
not stranded.

No recorded case has saved or opened an `.XSC` file yet, and the ledger has no question about
its format. These criteria hold once the Exhumer has recorded cases in which the original writes
and reads such files, with the files kept in the cases' captures. Their tasks come last.

#### Acceptance Criteria

1. WHEN a user opens an `.XSC` file that the original wrote in a recorded case THE SYSTEM SHALL load its cross section, and the loaded job SHALL give, through `solve()`, the printed fields of that case's golden.
2. WHEN a file cannot be read THE SYSTEM SHALL say which part failed (the line or byte offset and what was expected there) and load nothing.
3. WHEN a user saves THE SYSTEM SHALL write a file the original program can open, proved by a harness case that opens the saved file in the original and prints the same fields as the golden of the job that was saved.

### Requirement 4: Pass the job on

**User Story:** As a permit reviewer, I want the result in my file and in my next tool, so that
the work does not stop at this page.

#### Acceptance Criteria

1. WHEN a user prints THE SYSTEM SHALL produce a page with the engineer's inputs as QUICK-2 echoed them, the output fields, every flag sentence, the cross-section drawing, the date of printing as yyyy-mm-dd, Quickened's version and build commit, and the Requirement 2.3 notice.
2. WHEN a user exports THE SYSTEM SHALL write the HEC-2 file that the original writes to `HEC2.DAT`, with matching contents proved by the harness. No recorded case has written `HEC2.DAT` yet, so this criterion holds once the Exhumer has recorded one; its tasks come last.
3. THE SYSTEM SHALL offer Print only when the outcome is `result`, as QUICK-2 adds "Print <F5>" only after a result. _(solver 4.6)_
4. WHEN a print is made THE SYSTEM SHALL fit the job on one US Letter page in portrait, for a regular shape and for an irregular section of 40 ground points, with the ground points four station and elevation pairs to a row, as QUICK-2's editor shows them. The job is everything criterion 4.1 lists. A worked example's sources and their limits (criterion 4.5) may follow on a second page under their own head. _(solver 3.1; this spec)_ Amended 2026-11-26 (person): the main example's print ran to three pages; the job now fits one page, and only an example's sources may run onto a second.
5. WHEN the printed job is either worked example THE SYSTEM SHALL print its data sources (criterion 8.7) and its discharge sentence (8.8 or 8.9) with it, under their own head, on the page after the job when they do not fit on its page. Amended 2026-11-26 (person): the sources and their limits may run onto a second page, as criterion 4.4 says.
6. THE SYSTEM SHALL print no navigation, no buttons and no image other than the cross-section drawing and the water-surface mark (design: Visual design).

### Requirement 5: Show the proof

**User Story:** As a judge, or a reviewer deciding whether to trust Quickened, I want the
side-by-side view, so that I can see the original and the rebuild agree, and where they do not.

#### Acceptance Criteria

1. THE SYSTEM SHALL show a proof page with, for each case of a committed list, the recorded oracle screen (the capture of the last step of the golden's transcript, as text) beside the rebuild's answer, computed in the browser by `solve()` from the golden's inputs, with each printed field marked as the same or different. The list SHALL hold at least one result for each built pair and every case the solver design names as a known difference (cc-circ-000035, nd-circ-000020). _(solver design: Circle)_ Amended 2026-11-26 (person): a case is marked by criterion 5.10, and each printed field's row carries QUICK-2's label for it.
2. THE SYSTEM SHALL state the case count and the date of the run, read from `results/headline.md`. WHEN that file does not exist THE SYSTEM SHALL say that no headline run has been recorded yet and show no count. _(exhume-loop task 5.1, not yet done)_
3. THE SYSTEM SHALL state limits inside the product, including behaviours not exercised, on a limits page built from `results/hauntings.md` and `results/ledger.json`: every haunting (H-NNN) with its title, cases, what QUICK-2 printed, the exact answer and the difference, as the file words them; every entry of the file's Limits section by its **Limits page:** paragraph, verbatim; every pair not built yet; and every open question of the ledger under a heading that says these behaviours have not been observed, each with its plain sentences from `results/limits-plain.md` first and the ledger's id and text, verbatim, under them. Amended 2026-11-26 (person): "verbatim" is the file's words; a code span is shown by criterion 5.8, and the known-miss classes' entries by criterion 5.9.
4. WHEN `results/hauntings.md`, `results/limits-plain.md`, `results/ledger.json` or `results/headline.md` changes THE SYSTEM SHALL show the change at the next build with no edit to the app's source: the pages are fed from the files, not copied from them.
5. THE SYSTEM SHALL link the limits page and the proof page from every page.
6. WHEN a haunting has no Exact by field line for a case its Case or Cases line names, more than one for a case, a line for a case it does not name, or a line that is malformed (a field that is not in the case golden's `printed`, a value that is not a decimal number with an optional exponent such as `1.5575E+11`, or text that is neither field-value pairs nor `none`) THE SYSTEM's build SHALL fail, naming the haunting and the line.
7. WHEN an open question of `results/ledger.json` has no entry in `results/limits-plain.md`, or an entry names a question that is not open, THE SYSTEM's tests SHALL fail, naming the question.
8. WHEN a text the limits page shows from `results/hauntings.md`, `results/limits-plain.md` or `results/ledger.json` holds a markdown code span THE SYSTEM SHALL show the span's value in the figures face, without the backquotes, also where the span crosses a line break of the file; and no backquote SHALL be left on the page. The words are still the file's, verbatim (criterion 5.3). _(person, 2026-11-26)_ Added 2026-11-26 (person): the page showed a value as `` `596.37` `` with its marks, and H-008 a mark after SUBCRITICAL.
9. THE SYSTEM SHALL show the Limits entries of the classes of `results/known-misses.json` under their own heading, which says that Quickened's answer differs from QUICK-2's, between the hauntings and the entries where Quickened gives no answer, and not among those. Under each entry it SHALL say how many of the headline run's cases the class holds, counted from the class's cases whose golden has the headline batch's seed (the `--seed` of the `Batch:` line of `results/headline.md`), and under the heading how many of the headline run's cases these classes hold together; that number SHALL be the run's cases less its matches, or the tests fail. A class with no Limits entry of that title fails the build. _(person, 2026-11-26; results/known-misses.json)_ Added 2026-11-26 (person): the five classes were under "Where Quickened gives no answer", and they are answers that differ.
10. THE SYSTEM SHALL mark a proof page case same or different by the comparator's rule (`oracle.compare.compare_one`): the same outcome, then every printed field the same with leading and trailing blanks left out, and no field printed by one program only. WHEN the case is a rejection THE SYSTEM SHALL show QUICK-2's message and Quickened's beside it, each with leading and trailing blanks left out, marked same or different by that comparison and marked as not counted; the held prompt likewise. Each printed field's row SHALL carry QUICK-2's label for the field (Depth, WS ELEV, Top Wid), from `screenLabel` and `screenRowHeading` as on the results screen, not the contract's key. The cases the page marks different SHALL be exactly the page's cases that `results/known-misses.json` holds, or the tests fail. _(person, 2026-11-26; oracle/compare.py)_ Added 2026-11-26 (person): the page marked cd-circ-000043, -000049, -000050 and -000039 different because QUICK-2's message ends in blanks and Quickened's does not.
11. WHEN a haunting's **Flag:** line names the cases that raise its flag THE SYSTEM's tests SHALL fail unless the cases it names, the haunting's own case apart, are exactly the goldens for which the rebuild raises that flag, computed as `app/test/flags.test.ts` computes them, and unless the count it gives of the headline batch's irregular results is the one the goldens give. The limits page shows the line as the file words it (criterion 5.3). _(person, 2026-11-26; results/hauntings.md H-001)_ Added 2026-11-26 (person): H-001's line named only the two cases before the headline batch; the batch adds six.
12. THE SYSTEM's repository SHALL hold the held-out record as its own file, `results/held-out.md`, so that the README and the submission page can quote it whole and never in part: one table with exactly the columns Round, Committed, Right and What was predicted, one row for each prediction round of `results/attempts.md` in order, the misses included, and one row for each rule where a round's grade scores two (A-017 and A-018). Round is the attempt's id; Committed is the 7-character hash of the commit that fixed the predictions before their cases ran, or both hashes where an amendment was committed apart (A-011, A-013); Right is "n of m"; the last column is one plain line. Under the table, two sentences: that the full-pipe number came from the person's prompt, and that the shape menu below it is still unexplained. A test fails when a row's count or commit is not found under a heading of `results/attempts.md` that names its round (its own section, or the section that grades it). _(person, 2026-11-26; results/attempts.md)_ Added 2026-11-26 (person). Note 2026-11-26: A-015 gave A-014's score as a table and a sentence, not as "n of m"; a dated count line, "1 of 3", was added under A-015 so the test can find it.

### Requirement 6: Every outcome has a screen state

**User Story:** As a permit reviewer, I want to see plainly whether QUICK-2 gave an answer,
refused the input, or gave nothing, so that I never mistake a refusal for a result.

#### Acceptance Criteria

1. WHEN `solve()` returns outcome `result` THE SYSTEM SHALL show the results state of Requirement 2, with every flag sentence under the form.
2. WHEN `solve()` returns outcome `rejected` with a held prompt THE SYSTEM SHALL show the held state of criterion 1.2.
3. WHEN `solve()` returns outcome `rejected` with a message THE SYSTEM SHALL show the message as QUICK-2's text, with leading and trailing spaces removed and nothing else changed (a station error is shown as criterion 6.10 says), labelled as QUICK-2's own message, and show no result. _(solver 3.4, 3.5, 9.6, 10.3, 10.4; circle-short-chord 2.4)_
4. WHEN `solve()` returns outcome `error` with one or more flags THE SYSTEM SHALL show no result and show each flag sentence. _(solver 2.8 to 2.10; circle-short-chord 2.6 (c), 2.7)_
5. WHEN `solve()` returns outcome `error` with message `not built` THE SYSTEM SHALL show the not-built state of Requirement 7.
6. WHEN `solve()` returns outcome `error` with any other message and no flag THE SYSTEM SHALL show the message labelled as Quickened's, and say that there is no result.
7. WHEN a Result carries flags THE SYSTEM SHALL show each flag's sentence under the form, verbatim as the solver gives it and in the solver's order, and mark the fields the flag names. _(solver design: Odd behaviours and their flags)_
8. WHEN a result carries the `cut_off_area_counted` flag THE SYSTEM SHALL say beside Area, Top Wid and Wet Per that QUICK-2 counts the low ground cut off from the channel as flowing, and draw the cut-off water so that it can be told apart from the water connected to the channel. _(solver 9.7; haunting H-001)_ Amended 2026-11-27 (criterion 10.12): on the screen the sentence is written once, in the first of those rows, and all three carry the flag's number; the print sheet keeps it as one numbered note the three rows point to.
9. THE SYSTEM SHALL show exactly one of the states of criteria 1.2, 1.9 and 6.1 to 6.6 at a time, and the notice in each of them.
10. WHEN the message is a station error THE SYSTEM SHALL show as QUICK-2's message the error text up to and including its "!", and say in Quickened's text that QUICK-2 writes this message over its key line and leaves the rest of that line on the screen. The split SHALL come from a function the solver exports, not from a pattern written in the app, and the Result's `message` SHALL stay whole, as the comparator reads it. _(solver 10.3, 10.4; observed: oracle/goldens/captures/obs-irrelev-000001/screen-09.txt, row 24)_ Note 2026-11-26 (person): `solve()` returns no station error today. QUICK-2 prints it and goes on taking keys, and the solver models that, so this state cannot be reached from the form; the station error a user sees is the row note of criterion 1.10. The state stays built and tested, for a Result that carries the message.

### Requirement 7: Modes not built yet

**User Story:** As a permit reviewer, I want to see that Step-Backwater exists in QUICK-2 and is
not in Quickened yet, so that I do not think it was left out or hidden.

#### Acceptance Criteria

1. THE SYSTEM SHALL offer every pair QUICK-2's menus offer: the four modes, the five shapes for Critical Depth, Channel Capacity and Normal Depth, and Step-Backwater with no shape choice. _(observed: obs-menudrop-000001, cd-vdit-000001; solver 11.1)_
2. WHEN a pair is not built THE SYSTEM SHALL mark it as not built yet in the menu before it is picked, and SHALL NOT hide it or leave it out.
3. WHEN a user picks a pair that is not built THE SYSTEM SHALL say, inside the product, that Quickened does not compute it yet; say what QUICK-2 asks for in that mode where it has been observed (for Step-Backwater: a starting slope or elevation, the ground points, the bank stations, the three n values and the discharge, first cross section only); say that it has not been observed where it has not (Critical Depth and Channel Capacity on the irregular section); link the limits page; and show no form that could be calculated. _(solver 11.1, 11.2)_
4. THE SYSTEM SHALL decide which pairs are built from the solver, not from a list kept in the app, so that a pair the solver builds later shows as built with no change to the app.

### Requirement 8: The worked examples

**User Story:** As a visitor, I want to load a real case in one click, so that I can see what
Quickened does without typing 40 ground points; and as a reviewer, I want that case to be the
one I would really run.

#### Acceptance Criteria

1. THE SYSTEM SHALL offer, on the first screen, two controls, each loading one worked example into the Normal Depth, Irregular Channel form with one activation: first the main example, labelled as the Grapevine section at the 1-percent flood estimate of 1,200 cfs; and beside it the cut-off example, labelled as the same section at a test discharge of 3,000 cfs, there to show how QUICK-2 counts cut-off low ground. _(person, 2026-11-26)_
2. WHEN the main example is loaded THE SYSTEM SHALL fill the form with the inputs of the golden nd-irr-000006, key for key and text for text: the 40 ground points of the Grapevine section, bank stations 179.49 and 230.77, n .06, .04 and .06, discharge 1200 and slope .0035. _(observed: nd-irr-000006)_
3. WHEN the main example is calculated THE SYSTEM SHALL show the printed fields of nd-irr-000006, and no exact value, since no haunting names that case. _(solver 9.4)_
4. WHEN the cut-off example is loaded THE SYSTEM SHALL fill the form with the inputs of the golden nd-irr-000010, key for key and text for text, which are the main example's with discharge 3000. _(observed: nd-irr-000010)_
5. WHEN the cut-off example is calculated THE SYSTEM SHALL show the printed fields of nd-irr-000010, the cut-off statement of criterion 6.8, and the exact values of H-001's Exact by field line beside their fields by criterion 2.2. _(solver 9.7; haunting H-001)_
6. WHEN any input of a loaded example is edited THE SYSTEM SHALL say that the job is no longer the recorded case, and stop showing any exact value that criterion 2.2 gave it.
7. WHEN either example is loaded THE SYSTEM SHALL name its data sources on the page, read from `realdata/huntington-section-01.json` where the file holds them: Grapevine Branch, Cabell County, West Virginia, a Zone A stream on FIRM panel 54011C; NHD flowline 58000967; the ground points from the USGS 3DEP 1 m lidar DEM (project WV_FEMAR3_Southcentral_2018_D19) through the USGS Elevation Point Query Service; the bank stations as suggested from the lidar profile, not a field determination; the slope as an estimate from the 3DEP thalweg profile, not a survey; Manning's n from Chow (1959) as reproduced in the HEC-RAS Hydraulic Reference Manual, Table 3-1, normal column, an assumption made without seeing the site; and the file's caveats. _(solver 9, introduction)_
8. WHEN the main example is loaded THE SYSTEM SHALL say that its discharge, 1,200 cfs, is the USGS StreamStats 1-percent AEP flood estimate for the site (regression region GC2081, drainage area 2.70 mi², 90% prediction interval 624 to 2,310 cfs), a regional regression estimate, with the citation the file gives for it. _(solver 9, introduction; realdata/huntington-section-01.json)_
9. WHEN the cut-off example is loaded THE SYSTEM SHALL say that its discharge, 3,000 cfs, is a test value, chosen to fill the cut-off low ground; that it is not a flood estimate; and that it is above the 1-percent estimate's 90% prediction interval (624 to 2,310 cfs). _(ledger: Q-021, answered by nd-irr-000010; realdata/huntington-section-01.json)_ Amended 2026-11-26 (person): the criterion named a range, 595.75 to 596.42 ft, that neither the ledger nor the realdata file records; Q-021 names 595.75 to 597.93 as the range to test, and the file's caveat a bench near 595 to 596 ft. The range is dropped.
10. THE SYSTEM SHALL open the first screen, above the worked examples, with a short opening in plain words: what the page does and for whom (a floodplain reviewer checking one cross section the way QUICK-2 does); that Quickened was rebuilt from the running program, with its year, and not from its source; the headline count of `results/headline.md` (criterion 5.2), or that no headline run has been recorded, with a link to the proof page; a link to the limits page; and the notice of criterion 2.3. No number in it SHALL be typed: the count comes from `results/headline.md` and the year from the `purpose` of `realdata/huntington-section-01.json` ("QUICK-2 (1995)"), the one file the build reads that records it. At the phone width both example controls SHALL be inside the first screen, as the Playwright run measures at 375 x 812. _(person, 2026-11-26; product)_ Added 2026-11-26 (person): a visitor saw the name, two example buttons and the mode list, and nothing about what Quickened is.

### Requirement 9: Identity and marks

**User Story:** As a permit reviewer, I want a tool that cannot be mistaken for FEMA's, so that a
printout in a permit file says only what is true.

#### Acceptance Criteria

1. THE SYSTEM SHALL use no FEMA logo, seal or mark, no other federal seal, no U.S. Web Design System code, class names or styles, and no "official website of the United States government" banner; a test over the built site fails on any of them. _(product)_
2. THE SYSTEM SHALL use the word FEMA only in the notice, in the names of data sources (Zone A, FIRM panel 54011C), and to say that FEMA published QUICK-2; a test lists every sentence of the built site that contains it and fails on one not on the allowed list. _(product)_
3. THE SYSTEM SHALL NOT show the mascot: no file from `art/`, no image with the same content as a file in `art/`, and not the name Kotsu, anywhere in the built site, its results screen or its print view. _(product; mascot steering)_
4. THE SYSTEM SHALL take every colour, type size and spacing value of its own pages from the tokens of the design's Visual design section; a test over the stylesheets fails on a literal colour or size outside the token file.
5. THE SYSTEM SHALL contain no FEMA binary and no Microsoft runtime; a test over the built site fails on any `.EXE`, `.COM` or `.DLL` file and on any file with the hash of a file in `oracle/vendor/`. _(product)_

### Requirement 10: The reach block

**User Story:** As a permit reviewer, I want the answer drawn as the flood standing in the
section, on a page that says what it is, so that I can read it at a glance and trust where it
came from.

Source: the design direction and charter written outside Kiro (`.design/DIRECTION.md`,
`.design/CHARTER.md`, commit 334c6f4), which the person asked for on 2026-11-27. The build is
Kiro's. The solver is not touched.

#### Acceptance Criteria

1. THE SYSTEM SHALL take its palette, light and under `prefers-color-scheme: dark`, from the table of `.design/CHARTER.md`, and its type sizes from the charter's scale (12, 16, 21, 28, 37, 50 and 66 px); every figure other than QUICK-2's recorded screens SHALL be set in IBM Plex Sans Condensed with tabular figures, and IBM Plex Mono SHALL appear only inside those recorded screens; no colour SHALL be blue; the print view SHALL stay black on white; axe SHALL find no violation in either theme. _(person, design direction)_
2. THE SYSTEM SHALL draw each result on screen as a reach block, as charter laws 7 to 10 describe: the section as the front face of a block extruded upstream in an oblique projection, the top surface shaded by slope, the cut face hatched, the water a level plane between its edges and a body in front, cut-off water with its own hatch, QUICK-2's vertical walls and a full pipe's assumed line as before; the high-water mark on the block's end wall at the water's level, skewed to the wall, with the printed figure lettered above it; the elevation axis a staff gauge; every value written on the drawing a printed field's text; no label on a line and every label at least 12 px on a 375 px screen; the print view SHALL keep the 2D front face. _(person, design direction)_
3. THE SYSTEM SHALL open the first screen with the main example's reach block, computed live on load and large, beside a short opening that says what QUICK-2 is (FEMA's 1995 DOS program, on FEMA's list of accepted models for one cross section in Zone A, linked to that list), that it does not start on a locked-down modern computer, and that Quickened gives its answers in a browser, checked against the original (the headline count read from `results/headline.md`, linked to the proof page); then the two examples as buttons, then the calculator; no empty ruled page; and every page SHALL end in a footer with the source repository, the limits and proof pages, and the notice. _(person, design direction)_
4. THE SYSTEM SHALL name the user's inputs "Your inputs, as Quickened read them" and the computed values "Computed by Quickened with QUICK-2's method", on every screen and in the print view, and no heading SHALL say that QUICK-2 read or computed the user's inputs. _(person, design direction)_
5. WHEN an example or Calculate has run, THE SYSTEM SHALL scroll to the result's heading and not past it; once a section has been pasted or loaded, the ground-point table SHALL collapse to a summary row ("40 ground points, 0 to 500") that opens on demand; on the proof page QUICK-2's recorded screens SHALL scale to fit the width and the field tables SHALL never break a word or a value. _(person, design direction)_ Amended 2026-11-27 (design round 2): scaled to fit, a phone's screens were 5 px; below 560 px they SHALL keep 12 px and scroll sideways inside their own frame, which takes the keyboard's focus, and at every width their line height SHALL be 1 so the box-drawing characters join.
6. THE SYSTEM SHALL keep what is written for the repository (run ids, golden, ledger wording, decision numbers, "the person", attempt ids) on the limits and proof pages inside a closed details element under each entry, so that the plain sentence stands alone; the limits page SHALL define "haunting" where it first uses the word; H-009's table SHALL be a table; no entry SHALL end in a dangling "as recorded:". _(person, design direction)_

Criteria 7 to 12 were added on 2026-11-27, outside Kiro, from the critique of the redesign by an AI reviewer given only screenshots, which scored it 6 out of 10 (`tmp/critic-round1.md`, not in the repository): the block, the gauge and the silt water were credited; the flood was too thin to see and the shell around it was generic.

7. WHERE the section is surveyed (irregular) THE SYSTEM SHALL draw it in the band round its water: from a quarter of the drawn height below the lowest ground (between 0.5 and 3 ft) to as much dry bank above the water as the water is deep (between 2 and 6 ft), or the section's top if lower; ground that rises out of the band SHALL be cut off at its top, the cut hatched like the front face and marked on the front face's edge with a break line, as engineering drawings show a cut-off section. On every irregular result golden the flood SHALL be at least 40 px deep at 640 px and 20 px at 343 px. The gauge and the caption follow the band; the regular shapes and the pipe are drawn as before. _(design round 2)_
8. THE SYSTEM SHALL paint the high-water mark on the end wall: a stripe across the whole wall at the water's level, the water-surface symbol at its front end, and the printed figure upright, in ink, on an enamel plate inside the wall with 6 px to spare, 18 px on a desktop and 14 px on a phone (smaller only where the wall is too narrow for the figure); the plate goes above the stripe where the wall has room there, and below it otherwise; the wall below the stripe SHALL be washed in the water's colour. _(design round 2)_
9. THE SYSTEM SHALL label the bank stations, the cut-off water and QUICK-2's wall in one row above the block, each label on a stake that rises from its true station on the front face (a bank's ground, the pocket of cut-off water, the wall's top), its text on a chip just above the stake's head; where stakes are too close for their labels, a label SHALL rise to the next row or stand beside its stake, and no label SHALL meet another or another's stake. The gauge's figures SHALL stand left of its marks, and the water's bar SHALL cross the marks only. _(design round 2)_
10. WHEN a result is shown below 960 px THE SYSTEM SHALL show it straight after the examples, before the calculator; the loaded example's sources SHALL follow the result, closed under the heading "Where this example comes from", with the line saying the job is no longer the recorded case outside the closed part. _(design round 2)_ Amended 2026-12-02 (review): the result SHALL come first in the page itself below 960 px, not only on screen, so that the keyboard and a screen reader go from the examples into the result; the Playwright run proves it by pressing Tab from the last example. One column means wherever the two-page layout (960 px and up) does not apply, paper included, and only the calculator with a result is drawn again when the width crosses it.
11. THE SYSTEM SHALL draw in each example's button a small drawing of its section (its front face in the band of criterion 7, with its water), made from the same model as the result's drawing, and SHALL show the loaded example as pressed until an input is changed. _(design round 2)_
12. THE SYSTEM SHALL keep the four modes on one row from 480 px, "not built yet" under its mode at 12 px; give both results tables one column grid on a desktop, with QUICK-2's labels on one line; write the cut-off sentence of criterion 6.8 once on the screen; stop running text on the limits and proof pages at 72 characters a line; and stand the water-surface symbol on the main figure's baseline. _(design round 2)_ Amended the same day after a second blind critique of the built round (5 out of 10): the ground is drawn in ink on paper (the charter's ground and cut-face colours, light as paper, the hatch in ink), so the water is the only fill; the top surface and the water's planes are drawn from the lowest up, so no far edge shows through higher ground; on a phone the title comes first and the main example's block straight after it; the mode names line up at the top of their tabs and the shapes sit in two even columns; the loaded example keeps the paper, marked by a rule of the water's colour; the gauge's marks are never under 4 px apart; QUICK-2's recorded screens draw their box-drawing characters in Plex Mono's own Pi subset.

### Requirement 11: A practitioner's first try

**User Story:** As a floodplain reviewer trying the site on a phone, I want to paste a section
I already have and read the answer in my own words, so that checking it takes a minute.

Source: a practitioner who works out advisory flood heights tried the live site on a phone on
2026-11-27. Entering an irregular cross-section one station at a time was the drawback, and some
of the terminology was not clear. The practitioner's profile tool copies its 40 stations as two
columns, distance then elevation. The solver is not touched. The practitioner is Joe Trimboli,
MSc GIS-SME, named here and on the site with his OK of 2026-11-27.

#### Acceptance Criteria

1. WHEN the irregular form is shown and no ground point has been entered THE SYSTEM SHALL show a paste panel as the first thing under "The section", open: a heading "Paste the section", the line "Up to 40 stations, distance then elevation, as copied from a profile tool, Excel or HEC-RAS.", the text box and a "Load stations" control; WHERE the browser offers `navigator.clipboard.readText` THE SYSTEM SHALL add "Paste from clipboard", which reads the clipboard into the box and loads it in one tap, and WHEN the browser refuses SHALL say so in one line and keep the box. Once rows are loaded the panel SHALL close to the summary row of criterion 10.5 and one control, "Paste again". The Playwright run SHALL show at 390 px that the 40 stations of `realdata/huntington-section-01.tsv` load 40 rows from the box and from the clipboard control, and that the same stations as comma-separated values with a "Distance,Elevation" header load 40 rows. _(practitioner, 2026-11-27)_
2. WHEN text of more than one line, or a station and an elevation on one line, is pasted into a station or elevation cell of the table THE SYSTEM SHALL load its rows from that cell's row down, the way a spreadsheet does, keep the rows below them, and read the text by the rules of criteria 1.7 and 1.8; a paste of one number per line SHALL fill that cell's column only; rows that would run past row 40, or a bad line, SHALL load nothing and open the paste panel with the text and the reason. The Playwright run SHALL show at 390 px that the 40 stations pasted into the first station cell load 40 rows. _(practitioner, 2026-11-27)_
3. THE SYSTEM SHALL use on the calculate page, the results and the print view the words a floodplain reviewer uses, and keep QUICK-2's own field labels as they are: the method list is headed "How QUICK-2 computes this"; the links to the limits page are headed "Where QUICK-2 differs from the exact answer"; a link from the drawing reads "Limits, note H-001"; the exact column is headed "Exact answer" and its caption says in plain words that it is the hydraulically exact value, shown beside the value QUICK-2 prints, which stays the answer; the held state is headed "QUICK-2 stopped at this input"; and no sentence on those screens, nor on the proof page's rule and rows, SHALL say haunting, pair, held prompt, golden, oracle, harness, ledger, comparator or behaviour case. "Haunting" is defined and used on the limits page only. _(practitioner, 2026-11-27)_
4. THE SYSTEM SHALL have a story page, `#/story`, linked from the top line and the footer of every page and from the opening, that says how Quickened was made: the problem; the method of asking the original program, with the count of recorded cases; the predictions committed before runs; the headline run beside the rebuild made with no recorded answers; who made it, for which competition, that most of the code was written in Kiro, that every prompt is published and that work done outside Kiro is marked in the build log; where it falls short; the license, and that QUICK-2 itself is not in the repository. Every number SHALL be read from its file at build time, and each claim SHALL link to the file or folder of the source repository that holds it. _(practitioner, 2026-11-27: the project has to be transparent, and its story is part of the result)_ Amended 2026-11-27, after his OK: the page SHALL name him, quote his cleared message of 2026-11-20 whole and in the gallery's words, link his two QUICK-2 guides, his Quick2af and the TPE page the worked example's section was cut like, and say what the name Quickened means.

## Open points

- `results/headline.md` does not exist yet (exhume-loop task 5.1). Its format is not fixed, so
  the proof page's reader for criterion 5.2 is written against the fields the design names, and
  changes if task 5.1 writes something else.
- The `.XSC` and `HEC2.DAT` formats are not observed, and the ledger has no question for them
  (Requirements 3 and 4.2).
- `results/limits-plain.md` has to follow the ledger: when the Exhumer answers or opens a
  question, criterion 5.7 fails until the file's entry is removed or written. Who writes new
  entries is not settled.
- Exact values for inputs other than a haunting's recorded cases (criterion 2.4) would need the
  solver to compute an exact answer, which no spec asks of it.
- Step-Backwater beyond the first section is not observed (solver Requirement 11), so
  Requirement 7 describes only the first section.
