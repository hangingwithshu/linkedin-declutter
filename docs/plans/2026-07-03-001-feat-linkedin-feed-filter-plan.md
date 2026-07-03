---
title: LinkedIn Feed Filter - Plan
type: feat
date: 2026-07-03
topic: linkedin-feed-filter
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: ce-brainstorm
execution: code
---

# LinkedIn Feed Filter - Plan

## Goal Capsule

- **Objective:** Ship a working Manifest V3 Chrome extension that hides LinkedIn feed posts carrying algorithmic-suggestion or Promoted/Sponsored labels, implementing the four units below.
- **Product authority:** Solo personal-use tool; the user is the sole stakeholder and decision-maker.
- **Execution profile:** Small, single-session-sized build. No CI/build pipeline. `node --test` covers the pure label-matching logic; everything DOM-dependent is verified by manual QA against the Acceptance Examples below.
- **Stop conditions:** Surface a blocker if LinkedIn's live DOM structure diverges meaningfully from the assumptions in Open Questions below (e.g., no discoverable label/header element per post).
- **Open blockers:** None — all planning-time forks were resolved during this session.

## Product Contract

*Product Contract preservation: unchanged from the requirements-only version — no R/A/F/AE IDs were revised during planning.*

### Summary

A Chrome extension that filters the LinkedIn feed by removing posts labeled with algorithmic-suggestion text (Recommended for you, Suggested for you, Because you follow X, etc.) or Promoted/Sponsored, matched against an editable pattern list. A toolbar toggle turns filtering on and off, and filtered posts are removed with no visible trace.

### Problem Frame

LinkedIn's own "Not interested" feedback on individual posts doesn't reliably stop the "Recommended for you" section from resurfacing similar content. The user still scrolls past a steady stream of algorithmically-suggested posts they find low-value on every session.

### Key Decisions

- **Match on label text, not DOM structure.** LinkedIn's internal CSS classes and data attributes churn more often on redesigns than the visible label wording does; the extension detects a post's category from the label text rendered in its header.
- **Pattern list lives in editable config, not hardcoded logic.** Label wording is the piece most likely to drift over time; keeping patterns in a separate list means a wording change is a one-line edit instead of a re-inspection of the filtering code.
- **Full packaged extension, not a userscript or ad-blocker filter.** Chosen deliberately for direct control over the toolbar toggle and future iteration, despite more setup than a Tampermonkey script or uBlock cosmetic filter.
- **Filtering is label-scoped, not content-scoped.** The extension detects LinkedIn's own suggestion/promoted labels; it does not attempt to classify post content as AI-written or low-quality by any other signal.

### Requirements

**Detection & Filtering**
- R1. The extension hides any feed post whose visible label text matches an entry in the suggestion-pattern list (e.g., "Recommended for you," "Suggested for you," "Because you follow X").
- R2. The extension hides any feed post visibly labeled Promoted or Sponsored.
- R3. The extension does not hide "People you may know," "Add to your feed," or other non-post suggestion widgets.
- R4. Filtering applies to posts loaded via infinite scroll during a session, not only posts present on initial page load.

**Pattern List**
- R5. The set of label strings that trigger filtering lives in a config the user can edit directly, separate from the detection logic.

**Toggle Control**
- R6. A toolbar icon click toggles filtering on and off.
- R7. Turning filtering off stops filtering new content going forward; posts already removed from the page stay removed until the user manually refreshes.

**Hide Behavior**
- R8. A filtered post is removed from the page with no placeholder, counter, or other visible trace.

### Key Flows

- F1. Feed filtering
  - **Trigger:** A post (existing or newly loaded via scroll) renders in the feed.
  - **Actors:** The extension's content script.
  - **Steps:** Read the post's visible label text; check it against the pattern list; if labeled Promoted/Sponsored or matching a suggestion pattern, remove the post from the DOM.
  - **Outcome:** Matching posts never appear to the user; non-matching posts render normally.
  - **Covers:** R1, R2, R4, R8.

- F2. Toggle control
  - **Trigger:** User clicks the toolbar icon.
  - **Actors:** The extension's toolbar action, content script.
  - **Steps:** Flip the on/off state; while off, skip the filtering check on newly rendered posts.
  - **Outcome:** Filtering pauses for new content; already-removed posts require a refresh to reappear.
  - **Covers:** R6, R7.

### Acceptance Examples

- AE1. Given filtering is on and the user scrolls to load new posts, when a new post's label matches the pattern list, then the post is removed before it renders visibly in the feed. Covers R1, R4.
- AE2. Given filtering is on, when the user clicks the toolbar icon, then filtering turns off, newly loaded posts stop being filtered, and posts already hidden stay hidden until a manual page refresh. Covers R6, R7.
- AE3. Given a post is labeled "Promoted," when the page renders it, then it is removed with no placeholder left in its place. Covers R2, R8.

### Scope Boundaries

- "People you may know" / "Add to your feed" widgets are out of scope — these are person/page suggestions, not posts, and stay untouched.
- A visible hidden-post indicator (in-feed placeholder or toolbar badge count of *hidden posts*) is out of scope — filtering itself is fully silent by design. (The toolbar's own on/off state indicator, decided during planning, is a different concern — see Planning Contract.)
- Detecting AI-generated or low-quality writing by content analysis, independent of LinkedIn's own labels, is out of scope — filtering is keyed to LinkedIn's suggestion/promoted labels only.
- Browsers other than Chrome are out of scope.

### Dependencies / Assumptions

- Assumes the user's LinkedIn interface language is English; the pattern list is written for English label text and won't match other languages without separate entries.
- Assumes LinkedIn continues to render the suggestion/promoted category as visible label text on each post. If LinkedIn removed the label text entirely, label matching would stop working and the pattern-list mitigation would no longer help on its own.

---

## Output Structure

```
linkedin-declutter/
├── manifest.json
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
├── src/
│   ├── patterns.js
│   ├── matcher.js
│   ├── content.js
│   └── background.js
└── test/
    └── matcher.test.js
```

---

## Planning Contract

### Key Technical Decisions

- **Content script files load as plain classic scripts sharing one global scope, not ES modules.** Chrome's `content_scripts` manifest entry has no module-type field — only `background.service_worker` supports `"type": "module"`. `patterns.js` and `matcher.js` are listed ahead of `content.js` in the `content_scripts` `js` array, so all three execute in the same shared scope in that order, and `content.js` calls `isFilterableLabel` as a plain global function with no `import` statement. Each file also carries a small `typeof module !== 'undefined'` guard so the same file additionally works as a plain CommonJS module under `node --test`, with no `package.json`, bundler, or build step needed anywhere in the project.
- **Toggle state is shared across all LinkedIn tabs via `chrome.storage.local`, not per-tab.** Confirmed during planning: a single global flag matches the user's mental model of one toggle, and `chrome.storage.onChanged` lets every open tab's content script react without a custom broadcast mechanism.
- **Re-enabling filtering only affects new content going forward, not a retroactive sweep.** Confirmed during planning, symmetric with R7's off-behavior — no need to track or restore which posts were skipped while off.
- **The toolbar icon reflects on/off state via a badge.** Confirmed during planning. This is a small addition beyond the brainstorm's "no visible indicators" decision, which was specifically about in-feed hidden-post counts; a toggle button with no state feedback is a real usability gap for a personal tool the user has to remember the state of.
- **Label matching is case-insensitive substring matching, scoped strictly to each post's label/header region, not the full post body.** Substring matching is required for patterns like "Because you follow X" without hardcoding every name; scoping to the header region (rather than the whole post) prevents false positives from a real connection's post body happening to mention a pattern word (e.g., "our sponsored event").
- **The `MutationObserver` watches `document.body` with `subtree: true`, not the feed container directly.** LinkedIn's client-side routing can swap out the specific feed container node when the user navigates away and back (e.g., visiting a profile) without a hard page reload. Observing `body` survives that container swap; observing the feed container directly would silently stop working after in-app navigation.
- **`content.js` runs one explicit scan of already-present feed posts before attaching the `MutationObserver`, using the same per-post filtering function the observer callback uses.** A `MutationObserver` only reports mutations that occur after `observe()` is called — it never reports nodes already in the DOM at attach time. Without this initial scan, any post LinkedIn had already rendered by the time the content script attaches at `document_idle` would never be filtered, which would violate R4's "not only posts present on initial page load."
- **Post removal happens synchronously inside the observer callback (and the initial scan), not on a delayed pass.** Removing the node as soon as it's discovered minimizes the visible flash before removal, without needing a separate CSS pre-hide mechanism.
- **The pattern-matching logic (`src/matcher.js`) is a pure, DOM-free function.** Isolating it from DOM-scanning glue means it's unit-testable with Node's built-in test runner (`node --test`) with no browser, bundler, or mocking framework — the one piece of this extension where automated testing is proportionate to the effort.
- **Exact LinkedIn DOM selectors are not specified in this plan.** The post-wrapper and label/header element selectors can't be determined without inspecting the live rendered page, and may vary by account or LinkedIn A/B test. This is an implementation-time discovery — see Open Questions.

### High-Level Technical Design

**Component and state flow** — how the toggle propagates from the toolbar click to every open tab:

```mermaid
flowchart TB
  A[Toolbar icon click] --> B[Service worker: background.js]
  B --> C[chrome.storage.local: filteringEnabled]
  B --> F[Update toolbar badge: ON / OFF]
  C --> D[Content script: content.js\nin every open LinkedIn tab]
  D --> E[MutationObserver on document.body]
```

**Per-post filtering decision** — the logic the content script runs for every observed feed node:

```mermaid
flowchart TB
  A[Node found: initial scan OR MutationObserver] --> B{Is it a feed post container?}
  B -- "no (e.g. People you may know widget)" --> Z[Skip — leave visible]
  B -- yes --> C[Read label/header text region]
  C --> D{filteringEnabled?}
  D -- no --> Z
  D -- yes --> E{isFilterableLabel against pattern list?}
  E -- no --> Z
  E -- yes --> F[Remove post container from DOM]
```

The same per-post check (B through F) runs twice: once as an initial synchronous scan over posts already in the DOM, and once inside the `MutationObserver` callback for posts added afterward — see the Planning Contract KTD on the initial-scan pass. These diagrams are directional guidance for the implementer, not implementation specification — the exact DOM traversal to identify "is it a feed post container" is resolved during implementation per the Open Questions below.

### Sources & Research

- [`chrome.action` reference](https://developer.chrome.com/docs/extensions/reference/api/action) — confirms `chrome.action.onClicked` only fires when no `default_popup` is set, which shaped U1's manifest decision to omit `default_popup` and U4's direct-toggle-on-click approach.
- [`chrome.storage` reference](https://developer.chrome.com/docs/extensions/reference/api/storage) — confirms `chrome.storage.onChanged` fires across all contexts (service worker and every content script) subscribed to the same storage area, which is what makes the shared-toggle KTD work without a custom message-broadcast mechanism.
- [Content scripts manifest reference](https://developer.chrome.com/docs/extensions/reference/manifest/content-scripts) — the `matches`/`run_at` field shapes used in U1's manifest.

---

## Implementation Units

### U1. Extension scaffold and manifest

- **Goal:** Set up the Manifest V3 skeleton — `manifest.json`, icon assets, directory layout — establishing permissions and declarative content-script injection.
- **Requirements:** R1–R8 (foundational for all).
- **Dependencies:** None.
- **Files:** `manifest.json`, `icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`.
- **Approach:** MV3 manifest with a `content_scripts` entry matching `https://www.linkedin.com/*` at `run_at: document_idle`, whose `js` array lists `src/patterns.js`, `src/matcher.js`, then `src/content.js` in that order (classic scripts sharing one global scope — no ES module syntax, no bundler); `permissions: ["storage"]`; a `background.service_worker` pointing at `src/background.js` (no `"type": "module"` needed since it has nothing to import); an `action` key with no `default_popup` set (required so `chrome.action.onClicked` fires directly on icon click) and default icons pointing at the `icons/` assets. Create simple placeholder icon PNGs (solid-color squares at 16/48/128px) so the manifest's icon paths resolve to real files.
- **Patterns to follow:** None — greenfield.
- **Test scenarios:** Test expectation: none — pure configuration and scaffolding, no runtime behavior to unit test.
- **Verification:** Extension loads with no errors or warnings via `chrome://extensions` → Developer mode → Load unpacked, pointed at the repo root.

### U2. Pattern list and label matcher

- **Goal:** Implement the editable suggestion-label pattern list and the pure function that decides whether a label counts as filterable.
- **Requirements:** R1, R2, R5.
- **Dependencies:** None.
- **Files:** `src/patterns.js`, `src/matcher.js`, `test/matcher.test.js`.
- **Approach:** `src/patterns.js` declares a global array of lowercase label substrings (e.g., `"recommended for you"`, `"suggested for you"`, `"because you follow"`, `"promoted"`, `"sponsored"`). `src/matcher.js` declares a global function `isFilterableLabel(labelText, patterns)` doing a case-insensitive substring check of `labelText` against each pattern, returning a boolean. Both files end with a `if (typeof module !== 'undefined') { module.exports = { ... } }` guard, so the same file works unmodified as a global-scope classic script when loaded by the content script (per the shared-scope KTD above) and as a plain CommonJS module when `require`'d by `node --test` — no `package.json`, bundler, or build step needed anywhere in the project.
- **Patterns to follow:** None.
- **Test scenarios:**
  - Happy path: `isFilterableLabel("Recommended for you", patterns)` returns `true`.
  - Happy path: `isFilterableLabel("Jane Doe and 3 others liked this", patterns)` returns `false` (organic post, no match).
  - Edge: `isFilterableLabel("PROMOTED", patterns)` returns `true` (case-insensitivity).
  - Edge: `isFilterableLabel("Suggested for you because you follow Jane", patterns)` returns `true` (substring match within a longer label).
  - Edge: `isFilterableLabel("", patterns)` returns `false` (empty label).
- **Verification:** `node --test test/matcher.test.js` passes with all scenarios above green.

### U3. Content script — feed scanning and filtering

- **Goal:** Scan LinkedIn feed post nodes for their label text, scoped to each post's label/header region, and hide the whole post container when it matches the pattern list or reads Promoted/Sponsored — while explicitly leaving non-post suggestion widgets alone.
- **Requirements:** R1, R2, R3, R4, R8.
- **Dependencies:** U1 (manifest/injection), U2 (matcher).
- **Files:** `src/content.js`.
- **Approach:** On injection, read the current `filteringEnabled` flag from `chrome.storage.local` (default `true`). Define one per-post filtering function that: identifies whether a node is a feed-post container, reads only its label/header text region (not the full post body), and — when `filteringEnabled` is true — removes the container from the DOM if `isFilterableLabel` (loaded globally from `matcher.js`/`patterns.js` per the shared-scope KTD) returns true for that label. Run this function once as an initial synchronous scan over every feed-post container already in the DOM, then attach a `MutationObserver` to `document.body` with `subtree: true` and run the same function on each added node going forward (KTD: observing `body`, not the feed container, survives LinkedIn's in-app navigation; the initial scan plus the observer together satisfy R4, since the observer alone would miss posts already rendered before it attaches). Explicitly recognize and skip "People you may know" / "Add to your feed" widget containers, which have a different DOM shape from posts, so R3 holds. Subscribe to `chrome.storage.onChanged` for `filteringEnabled`; while disabled, skip the filtering check for newly-observed nodes only (no retroactive sweep, per the confirmed re-enable behavior — the initial scan runs once at load time only, not on every toggle).
- **Technical design:** See the "Per-post filtering decision" diagram in the High-Level Technical Design section above. The exact selectors for "feed post container" and "label/header region" are an implementation-time discovery — see Open Questions.
- **Patterns to follow:** Uses the global `isFilterableLabel` from `matcher.js` rather than reimplementing matching logic inline; relies solely on the pattern list in `patterns.js` (which already includes `"promoted"` and `"sponsored"`) rather than a separate hardcoded check, so R5's "detection logic stays separate from the editable pattern list" holds without a duplicate code path.
- **Execution note:** These scenarios are verified manually against a live LinkedIn feed rather than by an automated test file — introducing a headless-browser harness (e.g., Playwright) to automate them would be disproportionate to a personal single-user tool. The Verification row below is the manual checklist.
- **Test scenarios:**
  - Happy path: Given filtering is on and a post labeled "Recommended for you" scrolls into view, when the observer processes it, then the post container is removed from the DOM before it renders visibly. Covers AE1.
  - Happy path: Given a post labeled "Promoted," when it renders, then it is removed with no placeholder left in its place. Covers AE3.
  - Edge: Given a "People you may know" widget (a non-post suggestion card) renders in the feed, when the observer processes it, then it is left untouched. Covers R3.
  - Edge: Given a real connection's post whose body text happens to mention a pattern word (e.g., "our sponsored event") but whose label region does not, when the observer processes it, then it is NOT removed — matching is scoped to the label/header region only.
  - Edge: Given filtering is toggled off, when new posts subsequently load via scroll, then they are not filtered and remain visible in `content.js`'s handling (the toggle's on/off state itself is set in U4). Covers R7, AE2.
  - Integration: Given the user navigates from the feed to a profile page and back via LinkedIn's in-app routing (no hard reload), when new posts subsequently load in the feed, then filtering continues to apply to them, validating that the `document.body`-level observer survives the feed container being swapped.
- **Verification:** Manual QA on a live LinkedIn feed confirms AE1 (a scroll-loaded suggestion-labeled post is removed before it's visible), AE3 (a Promoted post is removed with no placeholder), and R3 (a "People you may know" widget remains visible and untouched).

### U4. Toggle control — service worker and shared state

- **Goal:** Wire the toolbar icon click to flip the shared, all-tabs on/off state, and reflect that state visually on the icon.
- **Requirements:** R6, R7.
- **Dependencies:** U1 (manifest `action` key with no popup, so `onClicked` fires).
- **Files:** `src/background.js`.
- **Approach:** The service worker registers `chrome.action.onClicked`, which reads the current `filteringEnabled` boolean from `chrome.storage.local` (default `true`), flips it, writes it back, and updates the action's badge (e.g., `setBadgeText({text: "OFF"})` with a muted background color when disabled, cleared when enabled) so the state is visible without opening anything. On service worker startup, sync the badge to whatever state is currently stored, so the badge is correct even after Chrome restarts the worker.
- **Technical design:** See the "Component and state flow" diagram above; the logic itself is a few lines and doesn't need a separate per-unit sketch.
- **Patterns to follow:** None.
- **Execution note:** These scenarios are verified manually against a live LinkedIn feed with two tabs open, rather than by an automated test file — a mocking harness for `chrome.action`/`chrome.storage` would be disproportionate to a personal tool. The Verification row below is the manual checklist.
- **Test scenarios:**
  - Happy path: Given filtering is currently on, when the user clicks the toolbar icon, then `filteringEnabled` flips to `false` in storage and the badge shows "OFF". Covers AE2.
  - Happy path: Given filtering is currently off, when the user clicks the toolbar icon again, then `filteringEnabled` flips to `true` and the badge clears.
  - Edge: Given filtering was on and posts are already hidden, when the user toggles filtering off, then those already-hidden posts stay hidden (no restoration) — verified via storage state only, since the DOM-level behavior itself is U3's scenario. Covers R7.
  - Integration: Given two LinkedIn tabs are open, when the user toggles filtering in one tab, then the other tab's content script picks up the change via `chrome.storage.onChanged` and applies it to its own newly-loaded posts, confirming the shared (not per-tab) toggle state.
- **Verification:** Manual QA confirms AE2 (clicking the toolbar icon toggles filtering, the badge reflects the current on/off state, and posts already hidden before toggling off stay hidden after toggling off).

---

## Open Questions

### Deferred to Implementation

- Exact CSS selectors for LinkedIn's feed post wrapper and its label/header element — can't be determined without inspecting the live rendered LinkedIn feed via browser DevTools during implementation, and may vary by account or A/B test. Default assumption: each feed item exposes a reasonably stable `data-*` attribute or ARIA `role` that identifies it as a feed item, distinct from sidebar/widget markup.
- No automated detection is built for the case where LinkedIn's markup changes enough to break selector matching (already flagged as a known-risk assumption in Dependencies above). Default: the user notices firsthand when filtering visibly stops working and updates the selectors or patterns manually — building failure-detection tooling for a personal single-user extension isn't proportionate to the risk.

---

## Verification Contract

| Check | Command / Method | Applies to |
|---|---|---|
| Label-matching unit tests | `node --test test/matcher.test.js` | U2 |
| Extension loads cleanly | `chrome://extensions` → Load unpacked, confirm no errors/warnings | U1 |
| Suggestion/promoted posts hidden on scroll | Manual QA on live `linkedin.com` feed, per AE1 | U3 |
| Toggle flips state + badge updates | Manual QA, click toolbar icon, per AE2 | U4 |
| Promoted post removed with no trace | Manual QA, per AE3 | U3 |
| Non-post widgets untouched | Manual QA, confirm "People you may know" stays visible, per R3 | U3 |

---

## Definition of Done

- All four implementation units (U1–U4) are complete.
- `node --test test/matcher.test.js` passes, covering every scenario listed in U2.
- Manual QA on a live LinkedIn feed confirms AE1, AE2, and AE3, plus R3 (non-post widgets untouched).
- No console errors in either the service worker (`chrome://extensions` → service worker → Inspect) or the content script's page console.
- No leftover debug `console.log` statements or dead code from selector-discovery experimentation during implementation.
