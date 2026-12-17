# SAR Assist — Security Architecture Review Platform

An enterprise-grade **Security Architecture Review (SAR) intake and assessment platform** built with React, TypeScript, Tailwind CSS, and Express. It guides engineering and security teams through structured security reviews, dynamic scope evaluation, AI-assisted executive summaries, and audit-ready Excel exports.

The visual intake uses Kylro-inspired maroon, gold and warm-neutral styling. Discovery is a horizontally scrollable WHO / HOW / WHERE / WHAT pattern canvas with compact parallel selection lanes and a spacious business-purpose field. Detailed review presents one required checklist item at a time. The four-sheet workbook contains a pattern matrix, routing record, detailed checklist and traceability map. See [the platform review](docs/PLATFORM_REVIEW.md) for architecture and current limits. Run `npm test` for regression checks.

---

## Features

- **4-Step Guided Review Flow**
  - **1. Discovery** — Project / request name and business purpose integrated above the WHAT / WHO / HOW / WHERE scoping questions. Build a parallel security pattern across identities, transports, channels, devices, locations, data and assets. No separate Request Basics, CMDB selection, date or ticket requirement.
  - **2. Security Review** — Relevant M1–M16 modules unlocked by discovery; one required checklist item at a time, with optional checks, context and evidence available on demand.
  - **3. Architecture** — Four-column topology preview from discovery and detailed context, with missing details explicitly marked unconfirmed.
  - **4. Review & Export** — Consistency checks, AI summary, Excel download, checklist previews and AI summary; PDF and submission-lock actions are currently hidden.

- **Deterministic Rules & Scope Engine** — Evaluates answers in topological order to dynamically unlock/hide modules and conditional follow-up questions (`showOnlyIf`, `requireIf`, `hardRequireIf`), filter options by hosting topology (`on_prem`, `cloud`, `saas`), and detect cross-answer contradictions (`CHK-01`–`CHK-09`).

- **Project-Tagged AI SAR Summary** — Generates an executive SAR summary via OpenAI (`store: false`, ephemeral in-memory session key) explicitly tagged to the **Project / Request Name** and covering all answered Preliminary and Security Checklist domains.

- **Audit-Ready Exports**
  - `.xlsx` 4-Sheet Workbook — Security Pattern Matrix; Discovery Routing and AI context; Security Checklist and Inventories; Pattern-to-Checklist Traceability

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, Tailwind CSS v4, Motion |
| Backend | Express, tsx (ESM) |
| Bundler | Vite |
| AI Integration | OpenAI API (Streaming SSE, ephemeral client-supplied key) |

---

## Getting Started

### Prerequisites
- Node.js 20+
- npm or pnpm

### Install & Run

```bash
npm install
npm run dev
```

Application runs at **http://localhost:3000**

### Production Build & Type Check

```bash
npm test
npm run lint
npm run build
npm start
```

---

## Project Structure

```
sar-assist/
├── src/
│   ├── App.tsx                              # Root application state, 4-step router, session persistence
│   ├── main.tsx                             # React DOM entry point
│   ├── index.css                            # Tailwind CSS v4 & adaptive theme styles
│   ├── components/
│   │   ├── RequestContextFields.tsx            # Project name and purpose embedded in discovery
│   │   ├── PreliminaryChecklistView.tsx     # Step 1: Preliminary Discovery (Stages 1–4)
│   │   ├── DetailedModulesView.tsx          # Step 2: Security Checklist (M1–M16)
│   │   ├── ArchitectureFlowView.tsx         # Step 3: Selected security pattern (WHAT · WHO · HOW · WHERE)
│   │   ├── ReviewAndSubmitView.tsx          # Step 4: Excel package, AI summary, checklist previews
│   │   ├── RepeaterTableEditors.tsx         # Structured editors for Firewalls, APIs & Integrations
│   │   ├── ApiConfigDialog.tsx              # Ephemeral OpenAI API key configuration dialog
│   │   └── CyberScrollTrace.tsx             # Hardware-synced scroll trace rail & navigation helpers
│   ├── hooks/
│   │   └── useLlmConfig.ts                  # Ephemeral in-memory LLM configuration hook
│   └── shared/
│       ├── types.ts                         # TypeScript interfaces and domain types
│       ├── definitions.ts                   # Canonical P1–P30 & M1–M17 question definitions
│       ├── checklistChains.ts               # Multi-dimensional thread & follow-up chain definitions
│       ├── rulesEngine.ts                   # Deterministic DAG evaluator, flow gates & secret redaction
│       ├── sarAiEngine.ts                   # Project-tagged AI summary prompt & streaming pipeline
│       ├── sarV5Engine.ts                   # Control library mapping & validation engine
│       ├── patternLearningEngine.ts         # Architecture pattern classification engine
│       ├── exportGenerator.ts               # Four-sheet workbook data; native XLSX writer loads on demand
│       ├── seedData.ts                      # Sample SAR scenarios & browser session storage helpers
│       └── llmConfig.ts                     # Ephemeral key validation helpers
├── index.html                               # Application HTML entry point
├── server.ts                                # Express API & Vite middleware server
├── vite.config.ts                           # Vite bundler configuration
├── tsconfig.json                            # TypeScript compiler configuration
└── package.json                             # Scripts and dependencies
```

---

## License

MIT


Current final page: Excel export package first, AI summary and checklist previews below. PDF and final submission/record lock are not exposed in this release. Hosting and AI scope choices are contained inside the discovery pattern lanes.

Request IDs use `RITM` followed by seven digits throughout the app and Excel, for example `RITM7884499`. Existing local demo drafts are migrated on restore. Locally generated draft IDs are placeholders and do not create a ServiceNow record.

Loading performance: later workflow screens and AI settings are lazy-loaded. The XLSX writer loads only on download. `npm run build` enforces a 500 KB maximum per JavaScript chunk and checks the initial-load budget. Run `npm test` for scope and six native XLSX export scenarios.
