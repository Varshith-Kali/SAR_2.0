# SAR security-pattern workflow

Baseline repository: GitHub `ec8b5b0`. Local assessment definition: `def-v1.7.0`.

## Product flow

Discovery is a security-pattern canvas. Project name appears above the multiline business purpose, followed by WHO → HOW → WHERE → WHAT groups; hosting is selected inside WHERE. All applicable choices, including scope qualifiers, are inside their respective group; there is no separate routing-context panel or question strip above the pattern. The canvas scrolls horizontally, and Previous / Next follows the flow. All groups share the canvas natural height; horizontal scrolling never sets or recalculates its height. Tiles retain their compact size. CSS snapping is disabled so manual scrolling stops freely between groups. Mandatory lane labels use a red asterisk; naturally sized lane cards distinguish short and long lists.

WHO contains human and non-human identities. HOW contains transport, application/system channels and user interaction. WHERE contains device, network, environment and physical location. WHAT contains classification, data types/states and resources. Cloud resources appear only for cloud/SaaS/hybrid/undecided hosting. Additional context preserves review intent, prior review/change extent, counterparty/boundary, gateway, data residency, migration, regulatory, infrastructure, AI and vendor routing.

Detailed review remains one required checklist item at a time, with optional controls, evidence, per-user/per-application details and inventories available on demand. Architecture displays the selected pattern. Review & export starts with Excel download, followed by AI summary, checklist previews and consistency checks. It has no PDF or submission-lock action.

## Single source of scope

`src/shared/securityPatterns.ts` defines the flow, lane labels, shared option display labels, five new selection axes, and their routing rules. The added axes cover transport, devices, physical/access locations, general resources and cloud resources. They supplement the canonical P1–P30 definitions; selections are stored as ordinary answer entries and evaluated by the same rules engine.

All 50 added choices have checked module/control mappings, including explicit None and Not determined choices. Selected elements unlock their controls and require the relevant checks; a pattern selection never asserts that a security control is implemented. Examples: SFTP opens file-transfer checks; unmanaged devices open access/client checks; Kubernetes opens cluster controls; key vault/HSM opens secrets-management checks.

The active UI sets `SECURITY_PATTERN_MODE=parallel-v1`. This enables the new required axes. Legacy records without this marker remain compatible. Existing option IDs are retained, while shared compact labels keep the screen, summaries and visual export consistent. No independent Yes/No facts are silently guessed from an unrelated selection.

Hidden child answers do not contribute stale facts. Switching from cloud to on-prem suppresses stored cloud-only resource triggers. Explicit pattern scope is not discarded by the old minor-enhancement narrowing shortcut. Gates recompute from current answers and validate selected option IDs/exclusive choices. Only project name and purpose are required request context. New contradictions detect data-bearing assets with no data handling, and LLM assets with AI declared out of scope.

## Export and summaries

The native Office Open XML `.xlsx` workbook contains four sheets:

1. `1_Security_Pattern`: grouped WHO/HOW/WHERE/WHAT matrix, compact option labels, maroon/gold highlights for selected cells, project purpose and frozen headers.
2. `2_Discovery_Routing`: canonical routing selections and project/AI context for audit.
3. `3_Security_Checklist`: detailed control responses and populated firewall/API/integration inventories.
4. `4_Pattern_Checklist_Map`: each visible control, required level, actual routing reasons, response and evidence/open note.

The workbook keeps all four sheets; the final page previews discovery responses, checklist responses and linkage, without repeating the pattern board. The printable report includes the selected pattern. AI compact context automatically includes the new axes through the definition catalog and reevaluates current scope. New sample fixtures explicitly populate the new pattern fields; no sample values are applied to real blank requests.

## Code map

| Area | Responsibility |
| --- | --- |
| `src/App.tsx` | Record state, answer history, four-step navigation, persistence and submission/export handlers |
| `src/components/PreliminaryChecklistView.tsx` | Parallel canvas, flow navigation, selections and completeness feedback |
| `src/components/RequestContextFields.tsx` | Name and spacious multiline business purpose |
| `src/components/WorkflowNav.tsx` | Discovery, Security review, Architecture, Review & submit |
| `src/components/DetailedModulesView.tsx` | One control at a time, required-first queue, evidence and optional checks |
| `src/components/ArchitectureContextEditor.tsx` | Explicit per-user/application detail confirmation |
| `src/components/SecurityPatternSummary.tsx` | Shared selected-pattern view in architecture and final review |
| `src/components/ArchitectureFlowView.tsx` | Shared red-header pattern flow, edit links and compact navigation; duplicate legacy topology removed |
| `src/components/ReviewAndSubmitView.tsx` | Four-view workbook preview, consistency checks, AI, exports and attestation |
| `src/shared/securityPatterns.ts` | Canonical pattern lanes, labels and routing additions |
| `src/shared/definitions.ts` | P1–P30, PX pattern axes, M0–M17, conditions, rules, personas, CMDB fixtures and scenarios |
| `src/shared/rulesEngine.ts` | Topological scope, flags, activation, requirements, contradictions and gates |
| `src/shared/scopeTraceability.ts` | Freshly evaluated control-to-pattern linkage |
| `src/shared/exportGenerator.ts` | Four-sheet Excel XML and printable report |
| `src/shared/sarAiEngine.ts` | Compact context, key redaction, streaming and response validation |
| `src/shared/checklistChains.ts` | Follow-ups and architecture/access context resolvers |
| `src/shared/sarV5Engine.ts` | v5 questionnaire, cloud and threat mappings |
| `src/shared/patternLearningEngine.ts` | Submitted-record fingerprints, similarity and in-memory corpus |
| `src/shared/seedData.ts` | Blank/example sessions, sanitization, expiry and integrity |
| `src/discovery.css`, `src/index.css` | Responsive pattern canvas and shared Kylro-inspired palette |
| `server.ts` | Express/Vite, evaluation APIs, AI proxy and rate limits |
| `scripts/verify-scope.ts` | Legacy, pattern-option, scope-switch, persistence, export and gate regressions |

## Required, optional and exceptional paths

| State | Behavior |
| --- | --- |
| Missing name or purpose | Review access remains blocked; Build focuses the missing request field. |
| Missing applicable required selection | Draft autosaves, navigation remains free, and Build points to the incomplete group with highlighted lanes. |
| Explicit None / No | Declares that element out of scope; it does not imply a control is compliant. |
| Explicit Not determined | Retains clarification controls using the option's declared routing; it is not treated as None. |
| Optional readiness left blank | Does not block progression; the choices remain inside WHAT. |
| Internal staff with vendor/external-system scope | Staff vendor-portal selection is required. Purely internal scope skips it. |
| Data handling not selected yet or explicitly No | Residency and migration qualifiers remain hidden; their saved answers cannot add stale controls. |
| Headless / no human identities | Existing conditional rules suppress user-channel and login qualifiers. |
| Changed parent choice | Hidden children stop contributing facts, requirements and exported routing records. |
| Required detailed control unanswered | Review access stays gated. The Excel handler independently enforces the same gate, including keyboard command actions. Detailed UI defaults to the required queue; optional controls are opt-in. |
| Hard-required detailed answer remains unknown | Existing hard-required final-submission checks remain active. |

Architecture uses the selected-pattern component, compact maroon group headers, connected nodes and option chips. Per-user/platform detail editors remain available only as supporting detail in the security review; the duplicate architecture board is removed.

## Current limits

This repository is a session-based application with fixture personas/catalog data, not a durable authenticated multi-user case system. Drafts use browser sessionStorage with expiry and integrity checks. The pattern corpus is in memory. ServiceNow and CMDB are not live enterprise integrations. AI requires an in-memory provider key and was not exercised against a live provider. Excel output is a native zipped Office Open XML `.xlsx` workbook; printable PDF output is HTML intended for browser printing.

A GitHub commit and push were requested for this revision; deployment is not included. Validation commands: `npm test`, `npm run lint`, `npm run build`. The production build enforces chunk and startup budgets with no oversized-chunk warning.

Request identity uses `RITM` plus seven digits across draft creation/restore, review, Excel and AI context. The CardVault example is `RITM7884499`. Local blank identifiers do not provision real ServiceNow requests. Legacy demo identity is normalized on restore.


## Loading and XLSX implementation

Later screens and the AI settings dialog load through React lazy/Suspense. XLSX generation is a dynamic import invoked by the gated Excel action. Unused client submission/revision handlers were removed, so the client no longer eagerly imports the pattern-learning engine through those actions. The existing server submission APIs remain intact.

`exportGenerator.ts` builds a neutral four-sheet row/cell model shared with previews; `xlsxWriter.ts` serializes it into native Office Open XML with the maintained `fflate` ZIP package. No legacy SpreadsheetML exporter or renamed XML download remains. All cell values are inline strings, text is escaped, formula-like prefixes remain neutralized, and merges, styles, column widths and frozen rows are retained. Six sample archives are checked independently and the production download was opened in native Excel.

Express 5 route syntax is used for API fallback and SPA fallback. Hashed assets are immutable-cached; HTML revalidates so new releases load the current chunk graph. Dependencies were refreshed from their official npm registry packages; `npm outdated` and `npm audit` are checked. Provider/model branding is omitted from user-facing summary and settings labels; the configured backend model behavior is unchanged.
