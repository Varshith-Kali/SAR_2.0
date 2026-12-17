# Native XLSX and production loading verification

Latest production build: main chunk approximately 383 KB (previously 577 KB); initial static JS graph 769 KB / 229 KB gzip. No chunk exceeds 500 KB, with the normal Vite warning threshold unchanged. Build manifest checks verify review, checklist, architecture, AI settings and XLSX writer are deferred. The writer is approximately 14 KB and is fetched on export.

Native Chrome production checks: page reload, lazy-loaded review, RITM identity, `.xlsx` filename/button and successful download (`RITM7884499_Rev1_SAR_Pattern_Review.xlsx`, about 29 KB). The provider/model badge was absent. The downloaded file opened in desktop Excel without repair or format mismatch prompts. All four worksheet tabs were present; pattern highlights/merged headers and checklist sheet content were observed.

Six completed scenarios generate genuine zipped Office Open XML with exactly four sheets. Tests compare row/cell counts against the shared workbook model, verify frozen rows, and reject formula nodes. Independent Python ZIP and XML parsing passed for all six artifacts. The existing six scope scenarios, thirty v5 validations, five pattern backtests, fifty added-option mappings, identity migration, security/gate checks and persistence tests pass.

Express 5 production smoke checks passed: health, production HTML, hashed JS and immutable cache headers, SPA deep links, unknown API 404 and dynamic external/bank/no-AI scope. Latest available direct dependencies were installed; obsolete unused build dependencies were removed. Live-provider AI was not invoked. These checks do not imply a penetration-test guarantee.

Prior revision evidence follows.

---

# RITM identity and final visual refinement

The restored CardVault demo displays `RITM7884499` in Chrome and downloads `RITM7884499_Rev1_SAR_Pattern_Review.xls`. The actual downloaded workbook parsed successfully with four worksheets and no old CHG/SAR-prefixed identifier. Migration is applied at draft restore and all record-taking export functions. AI context uses the same identity. Blank drafts generate an RITM-shaped local identifier; these local identifiers are not a live ServiceNow provisioning integration.

Choice text was increased to 12px, desktop lanes to 220px and mobile lanes to 190px. Lane headers stay associated with the scrolling flow, panel borders remain neutral, and the Excel package uses maroon accents. Scope gate evaluation is memoized during scroll-only group changes. Request identity migration, blank identifier shape, export identity and AI identity are covered by regression tests.

# Current visual and security verification — 17 December 2026

Verified with native Chrome on the 1536px desktop display and Chrome responsive mode at 390 × 655. The black SAR ASSIST wordmark, stacked request fields, compact lane cards and red mandatory asterisks were visible. Gold borders were removed from primary panels and hover states.

Desktop horizontal scrolling by a small increment stopped between lanes and stayed there in a later screenshot. The same check passed at 390px. Group navigation still intentionally moves to its group; manual scrolling has no CSS snapping or active-group height observer. The canvas frame stayed at the same vertical position during these checks. Different option counts use natural-height, bordered lane cards rather than stretched options.

The mobile final page starts with the Excel package and has no repeated pattern board, PDF tile or submission lock. A real mobile-mode Download Excel click completed: `SAR-CHG0081940_Rev1_SAR_Pattern_Review (1).xls`, 128213 bytes. The downloaded file parsed as SpreadsheetML with exactly four expected sheets, valid row/merged-header column bounds and no formula attributes. Native Excel rendering was not tested. Desktop navigation through detailed checklist, architecture and export showed the same CardVault scope; the detailed page displayed one checklist item at a time.

A native Chrome missing-name check confirmed review access remains blocked. It exposed a misleading “0 discovery selections remaining” toast when only request context was missing; navigation now identifies the missing request field separately. The original demo name was restored.

The Excel action now independently reevaluates mandatory completion before downloading, including command-palette invocation. Gate tests cover missing context, stale evaluations, unsafe/overlong request text, unsafe evidence, formula-like text and markup escaping. Production dependency audit reported zero known advisories. This is not a penetration test or a guarantee against all vulnerabilities. Live-provider AI and physical phones were not tested.

The following notes describe prior revisions and are retained only as historical evidence.

---

# Verification status — current export-only revision

Latest changes: Review & export starts with the Excel package; the repeated pattern summary, PDF tile and submission/revision-lock actions are removed. The workbook still includes the selected pattern. Its final two worksheets are named `3_Security_Checklist` and `4_Pattern_Checklist_Map`. User-facing workflow labels use checklist items.

Discovery no longer measures or applies the active group's height. All groups share natural canvas height, so horizontal scrolling cannot trigger active-group expansion/contraction. Hosting, AI and optional readiness choices are inside their respective groups. A shared 4px WebKit scrollbar rule covers every scrolling surface; other engines use thin native scrollbars.

Automated tests include six legacy scenarios, thirty v5 validations, five pattern backtests, fifty parallel-option mappings, stale-parent cleanup, request gates, persistence and four-sheet exports. Added cases cover external, bank-hosted, unknown and absent AI; bank-hosted AI does not open external-provider training questions.

Browser access became unavailable during the latest verification attempt. The prior revision's representative viewport measurements below are historical evidence, not verification of the current export page or stable-height change. Current browser visual and download verification remains pending. Native Excel and live-provider AI were not tested.

---

# UI verification — 17 December 2026

Discovery uses a parallel WHO / HOW / WHERE / WHAT security-pattern canvas, replacing the preliminary question carousel. Horizontal scrolling belongs to the canvas; the page scrolls vertically on smaller screens. Compact choices retain their natural height.

| Viewport | Page horizontal overflow | Clipped choice content | Business-purpose height |
| --- | ---: | ---: | ---: |
| 1920 × 915 | None | 0 | 92px |
| 1280 × 720 | None | 0 | 92px |
| 768 × 1024 | None | 0 | 92px |
| 390 × 844 | None | 0 | 110px |
| 360 × 667 | None | 0 | 110px |

Measurements used rendered document widths and choice scroll/client dimensions. All four pattern navigation controls were exercised on mobile. Navigation to a narrow, initially unpopulated WHAT group no longer changes WHERE context prematurely. Pattern navigation positions the canvas below the sticky header without returning to the request form.

Latest compact-layout checks: the promotional heading is removed, name and purpose are stacked at every tested width, and all applicable qualifiers are in their dimension's parallel lanes rather than a separate routing-context panel. Optional supporting readiness details are collapsed. The active-group canvas measured 456px high on desktop and 471px on mobile for WHO, instead of inheriting the height of the longer WHAT group. Architecture/review headings measured 18px on desktop and 16px on mobile. The logo uses a maroon background with white lines in light and dark themes.

Architecture has one red-header pattern board and no legacy topology board. Review shows the same shared pattern component. Review layouts at 768px, 390px and 360px had no document horizontal overflow. The HOW edit link returned to HOW in discovery. Clearing the project name and pressing Build focused the project field and displayed the missing-name alert. Clearing all asset selections blocked review, marked the lane invalid and scrolled it into view; restoring them reopened the detailed review. No console errors were recorded in these checks.

A fresh browser intake entered only project name and business purpose, then selected an on-prem internal gateway pattern: internal users, service identity, corporate SSO, TLS, REST, browser access, corporate device/LAN/office, production, internal audit-log data and an application asset. Discovery reported zero missing required selections and opened a tailored review with 17 required controls across seven areas. The detailed review displayed one control at a time. No ticket, target date or CMDB input was required.

Review/architecture share the selected-pattern summary. Four workbook preview tabs and an actual browser Excel download were checked. The downloaded SpreadsheetML file parsed successfully with four named worksheets, and row/merged-header column bounds were valid. Native Excel rendering was not tested. Browser console inspection found no errors in the fresh test session.

Automated verification includes six legacy scope scenarios, thirty v5 validations, five pattern backtests, fifty parallel-option mapping checks, stale cloud-selection suppression, explicit minor-change scope, two-field request gates, persistence, AI context, printable pattern summary and four-sheet exports. Run npm test, npm run lint and npm run build. The production build retains the large-main-chunk warning.

No deployment, live-provider AI generation or GitHub push was performed. These are representative viewport checks, not an exhaustive device/browser compatibility claim.

## Current theme and naming update

Workflow labels, related headings, navigation actions and command shortcuts now use Security Review Checklist and Security Pattern. The explanatory discovery-scope note is removed from the pattern page. Discovery renders the same shared application footer as the other sections.

Dark mode uses charcoal surfaces, neutral text, crimson headers and soft crimson selection accents. Desktop Chrome inspection confirmed the updated navigation, pattern cards, absence of the removed note and visible Discovery footer. This update did not repeat mobile browser verification. Type checks, checklist/mapping tests, six native XLSX scenarios and the production build budget passed. Earlier entries above describe historical revisions.

## Mobile verification — compact Discovery navigation

Discovery dimension tiles now use 6px vertical padding. On mobile their icon and label sit on one line with a 44px minimum touch target, instead of the taller stacked layout.

Chrome responsive emulation checked 390px and 360px widths (655–667px viewport height). Light and dark themes were inspected across Discovery, Security Review Checklist, Security Pattern and Review & export. Renamed workflow labels wrap within their tabs; the shared footer is visible in all four sections. Checklist section progression and Discovery WHO → HOW → WHERE → WHAT → Build checklist navigation were exercised with the completed CardVault reference scenario.

A partial manual horizontal scroll stayed at its intermediate position after a later observation, without snapping back. Dimension navigation settled on the selected group, and the canvas retained its height. The page scrolls vertically on mobile while the pattern canvas and workbook preview scroll horizontally inside their containers.

The mobile Excel action downloaded RITM7884499_Rev1_SAR_Pattern_Review (1).xlsx (29,975 bytes). The browser console showed no application errors; its sole warning was WindowMode detection. Type checks, scope/mapping tests, six XLSX scenarios and the production chunk budget passed. These are representative emulated-mobile checks, not physical-device or exhaustive browser certification.

## Discovery header overlap fix

The dimension name and subtitle now share one sticky caption. Previously only the name was sticky, so it collided with the right-aligned subtitle as the group scrolled off screen. Desktop and 360px Chrome emulation checks exercised the WHERE/WHAT boundary and partial trailing headers without text overlap. Free horizontal scrolling is unchanged. Type checks, all scope/mapping and XLSX tests, and the production build budget passed.
