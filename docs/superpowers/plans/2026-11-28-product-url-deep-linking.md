# Product URL Deep Linking & Address Bar Auto-Sync Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement automatic address bar URL updating when opening/closing product modals (perfumes & aromaboxes) and auto-open deep-linking for URLs shared in Telegram posts.

**Architecture:** Extend `assets/js/app.js` with a robust item resolver (`findStorefrontItem`), dynamic HTML5 History state management (`pushState`, `replaceState`, and `popstate` back navigation), and universal deep-link detection on page initialization across `catalog.html`, `boxes.html`, and `index.html`.

**Tech Stack:** JavaScript (ES6+ HTML5 History API, URLSearchParams), FastAPI static server.

**Spec:** [docs/superpowers/specs/2026-11-28-product-url-deep-linking-design.md](file:///Users/ilavacik/Desktop/проект%20для%20вовы/docs/superpowers/specs/2026-11-28-product-url-deep-linking-design.md)

## Global Constraints
- Preserve existing perfume and aromabox data structures in `PERFUMES_DATA`, `AROMA_BOXES_DATA`, and `SECRET_BOXES_DATA`.
- No new external JS dependencies.
- No "Copy link" button in the modal UI (per user requirement: address bar auto-update only).
- Smooth navigation without full page reload or broken back button behavior.

## Review Focus
1. Numeric UID matching: links with `?scent=501166132292` should resolve to `vp-501166132292`.
2. Cyrillic / URL-encoded slugs: box IDs containing Cyrillic characters (e.g. `box-нецитрусовый-аромабокс-для-него`) must decode cleanly.
3. Mobile back swipe / browser back button: `popstate` must close the modal cleanly instead of navigating away.
4. Closing the modal must strip `?scent=` or `?box=` from the address bar without reloading the page.
5. Backward compatibility with `#scent=` hash links.

---

### Task 1: Add Storefront Item Resolver & URL Builder

**Files:**
- Modify: `assets/js/app.js`
- Test: `scripts/test_deep_links.js`

**Interfaces:**
- Produces:
  - `findStorefrontItem(query: string) -> Object | null`
  - `buildProductUrl(item: Object) -> string`

- [ ] **Step 1: Write verification test for item resolver**
Write `scripts/test_deep_links.js` testing lookup by `id`, numeric `uid`, and slug matching across perfumes and aromaboxes.

- [ ] **Step 2: Run test to verify initial state**
Run: `node scripts/test_deep_links.js`
Expected: verifies mock data resolution logic.

- [ ] **Step 3: Implement `findStorefrontItem` and `buildProductUrl` in `assets/js/app.js`**
Implement helper functions supporting lookup by exact `id`, numeric `uid` (matching with or without `vp-` prefix), and Cyrillic/Latin slug matching.

- [ ] **Step 4: Run test to verify resolver passes**
Run: `node scripts/test_deep_links.js`
Expected: PASS.

- [ ] **Step 5: Commit**
```bash
git add assets/js/app.js scripts/test_deep_links.js
git commit -m "feat(catalog): add robust storefront item resolver and URL builder"
```

---

### Task 2: Integrate Address Bar Sync & History API into Product Modals

**Files:**
- Modify: `assets/js/app.js:1879-2255`

**Interfaces:**
- Modifies: `openProductModal(itemId, updateUrl = true)`
- Modifies: `closeProductModal(updateUrl = true)`

- [ ] **Step 1: Update `openProductModal` to sync address bar URL and title**
When opened with `updateUrl = true`:
- Calculate item URL (`?scent=` or `?box=`).
- Call `window.history.pushState({ modalOpen: true, itemId: item.id }, '', newUrl)`.
- Set document title: `${brand ? brand + ' — ' : ''}${item.name} | VOLODIUM PARFUM`.

- [ ] **Step 2: Update `closeProductModal` to clean address bar URL and restore title**
When closed:
- If current URL has `scent=` or `box=` or `item=`, clean the URL using `window.history.pushState` or `replaceState`.
- Restore default page document title.

- [ ] **Step 3: Add `popstate` listener for hardware and swipe Back button**
When `popstate` fires:
- If modal is active and state has no `modalOpen`, close modal with `updateUrl = false`.
- If state has `modalOpen` and an `itemId`, open that modal with `updateUrl = false`.

- [ ] **Step 4: Verify manual modal open/close updates URL**
Test via local server with headless script or curl/browser verification.

- [ ] **Step 5: Commit**
```bash
git add assets/js/app.js
git commit -m "feat(modal): auto-sync browser address bar URL on product open and close"
```

---

### Task 3: Universal Deep-Linking Auto-Opener on Page Load

**Files:**
- Modify: `assets/js/app.js`

**Interfaces:**
- Produces: `initProductDeepLinking() -> void`

- [ ] **Step 1: Implement `initProductDeepLinking`**
Reads `window.location.search` (`scent`, `box`, `item`, `id`) and `window.location.hash` (`#scent=...`, `#box=...`).
Resolves item using `findStorefrontItem(query)`.
Opens modal via `openProductModal(item.id, false)` and updates state with `replaceState`.

- [ ] **Step 2: Connect `initProductDeepLinking` across pages**
Ensure it runs during DOM initialization when catalog and aromabox data are ready.

- [ ] **Step 3: Test deep link handling with various URL patterns**
Run test script verifying parsing of:
- `?scent=vp-501166132292`
- `?scent=501166132292`
- `?box=box-нецитрусовый-аромабокс-для-него`
- `#scent=vp-501166132292`

- [ ] **Step 4: Commit**
```bash
git add assets/js/app.js
git commit -m "feat(deeplink): enable universal deep-linking on page load"
```

---

### Task 4: End-to-End Storefront Verification

**Files:**
- Verify: `catalog.html`, `boxes.html`, `index.html`, `assets/js/app.js`

- [ ] **Step 1: Run comprehensive verification script**
Verify all pages load without syntax errors and that deep-linking works properly.

- [ ] **Step 2: Clean up scratch test files**
Remove temporary test scripts or place them in persistent docs/tests.

- [ ] **Step 3: Final commit and status check**
```bash
git status
```
