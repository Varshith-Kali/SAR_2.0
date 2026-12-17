import { generateExcelWorkbookXlsx } from '../src/shared/xlsxWriter';
import { unzipSync, strFromU8 } from 'fflate';
import assert from 'node:assert/strict';
import { DEFAULT_DEFINITION_VERSION, GOLDEN_SCENARIO_SUITE } from '../src/shared/definitions';
import { evaluateFlowGates, evaluateSAR, runScenarioSuite } from '../src/shared/rulesEngine';
import { runSarV5ValidationSuite } from '../src/shared/sarV5Engine';
import { runPatternEngineBacktestSuite } from '../src/shared/patternLearningEngine';
import { createBlankSARSession, createPopulatedSampleSARSession, loadBrowserSessionForRequester, saveBrowserSessionForRequester } from '../src/shared/seedData';
import { USER_PERSONAS } from '../src/shared/definitions';
import { escapeHtml, sanitizeSpreadsheetCell, generatePrintableReportHTML } from '../src/shared/exportGenerator';
import { getConfirmedThreadValues } from '../src/shared/checklistChains';
import { PATTERN_EXTRA_QUESTIONS, PATTERN_MODE_KEY, PATTERN_MODE, patternSelectionRows } from '../src/shared/securityPatterns';
import { buildScopeTraceability } from '../src/shared/scopeTraceability';
import { buildCompactSarAiPayload } from '../src/shared/sarAiEngine';
import { normalizeRequestIdentity, requestNumber } from '../src/shared/requestIdentity';

function xlsxContent(sar: Parameters<typeof generateExcelWorkbookXlsx>[0]): string {
  const bytes = generateExcelWorkbookXlsx(sar);
  assert.equal(bytes[0], 0x50); assert.equal(bytes[1], 0x4b);
  const files = unzipSync(bytes);
  assert(files['[Content_Types].xml']);
  assert(files['xl/styles.xml']);
  const xml = Object.values(files).map(bytes => strFromU8(bytes)).join('\n');
  assert(!/<f[ >]/.test(xml), 'User text must never become executable formulas');
  return xml;
}

const scenarios = runScenarioSuite(GOLDEN_SCENARIO_SUITE);
const failed = scenarios.filter(s => !s.passed);
assert.deepEqual(failed.map(s => ({ name: s.scenario.name, missing: s.missingExpectedModules, forbidden: s.unexpectedForbiddenModules, flags: s.flagMismatches, questions: s.questionMismatches })), []);
const v5 = runSarV5ValidationSuite();
assert.equal(v5.allPassed, true, JSON.stringify(v5.results.filter(r => !r.passed)));
const patterns = runPatternEngineBacktestSuite();
assert.equal(patterns.passed, true, JSON.stringify(patterns.gates.filter(g => !g.passed)));

const blank = createBlankSARSession(undefined, 'RITM0094821');
assert.equal(blank.displayId, 'RITM0094821');
assert.equal(blank.basics.ticketNo, blank.displayId);
assert.equal(requestNumber('SAR-RITM7884499'), 'RITM7884499');
assert.equal(requestNumber('SAR-CHG0081940'), 'RITM7884499');
assert.match(createBlankSARSession().displayId, /^RITM\d{7}$/);
const legacyIdentity = createPopulatedSampleSARSession(undefined, 'RITM7884499', 1);
legacyIdentity.displayId = 'SAR-CHG0081940';
legacyIdentity.basics.ticketNo = 'CHG0081940';
assert.equal(normalizeRequestIdentity(legacyIdentity).displayId, 'RITM7884499');
const migratedXml = xlsxContent(legacyIdentity);
assert(migratedXml.includes('RITM7884499'));
assert(!migratedXml.includes('SAR-CHG0081940'));
assert.equal(buildCompactSarAiPayload(legacyIdentity).payload.displayId, 'RITM7884499');
for (const payload of ['=HYPERLINK("https://example.invalid")', '+SUM(1,2)', '@SUM(1,2)', '  =1+1', '\t=1+1']) assert(sanitizeSpreadsheetCell(payload).startsWith("'"), 'Spreadsheet formula-like text must be inert');
assert(!escapeHtml('<img src=x onerror=alert(1)>').includes('<img'), 'HTML-like input must not become markup');
const unsafeRequest = createPopulatedSampleSARSession();
unsafeRequest.basics.projectName = '<script>alert(1)</script>';
assert(!evaluateFlowGates(unsafeRequest).canAccessReview, 'Unsafe request context must block review/export');
unsafeRequest.basics.projectName = 'x'.repeat(201);
assert(!evaluateFlowGates(unsafeRequest).canAccessReview, 'Length limits must be enforced by gates, not just inputs');
const unsafeEvidence = createPopulatedSampleSARSession();
const requiredDetailed = unsafeEvidence.evaluation!.requiredQuestionIds.find(id => id.startsWith('M') && unsafeEvidence.answers[id]);
assert(requiredDetailed);
unsafeEvidence.answers[requiredDetailed].comment = '<script>alert(1)</script>';
assert(!evaluateFlowGates(unsafeEvidence).canAccessReview, 'Unsafe evidence must block review/export');
assert.equal(evaluateFlowGates(blank).canAccessModules, false);
assert.equal(evaluateFlowGates(blank).canSubmit, false);
assert.equal(evaluateFlowGates(blank).canAccessPreliminary, true, 'The merged discovery must open before context is filled');
assert.deepEqual(evaluateFlowGates(blank).missingBasicsFields, ['Project Name', 'Business Requirement & Purpose']);
blank.basics.projectName = 'Minimal discovery request';
blank.basics.businessRequirement = 'Introduce an internal reporting workflow.';
assert.equal(evaluateFlowGates(blank).basicsComplete, true, 'Name and purpose are the only required context');
assert.equal(evaluateFlowGates(blank).canAccessModules, false, 'Context alone must not bypass scope discovery');
const staleCacheSar = { ...blank, evaluation: createPopulatedSampleSARSession().evaluation };
assert.equal(evaluateFlowGates(staleCacheSar).canAccessModules, false, 'A stale evaluation must not unlock detailed review');
const minimalContextSar = createPopulatedSampleSARSession();
minimalContextSar.basics.targetGoLiveDate = '';
minimalContextSar.basics.ticketNo = '';
minimalContextSar.basics.connectedAppIds = [];
minimalContextSar.basics.customConnectedApps = [];
minimalContextSar.basics.preliminaryDataTypes = [];
assert.equal(evaluateFlowGates(minimalContextSar).canAccessModules, true, 'Removed context fields must not block detailed review');
assert.equal(evaluateFlowGates(minimalContextSar).canAccessReview, true);
minimalContextSar.basics.businessRequirement = '';
assert.equal(evaluateFlowGates(minimalContextSar).canSubmit, false, 'Clearing required context must prevent submission');
for (let i = 0; i < 6; i++) {
  const sar = createPopulatedSampleSARSession(undefined, 'RITM0094821', i);
  sar.evaluation = evaluateSAR(sar.answers, sar.tables, sar.manualCategories);
  assert.equal(evaluateFlowGates(sar).preliminaryComplete, true, `Sample ${i}: discovery incomplete`);
  const details = DEFAULT_DEFINITION_VERSION.questions.filter(q => q.stage === undefined && sar.evaluation!.requiredQuestionIds.includes(q.id));
  // Every required detailed control must be reachable through an unlocked section.
  for (const q of details) assert(sar.evaluation.activeModules.some(m => m.code === q.moduleId));
  const xml = xlsxContent(sar);
  assert(xml.includes('<worksheet'));
  assert(xml.includes('P1'));
  assert(generatePrintableReportHTML(sar).includes(sar.basics.projectName.replace(/&/g, '&amp;')));
}

// Changing discovery must remove stale child facts and restore them on re-selection.
const active = { P1: ['new_app'], P19: 'yes', P20: 'sensitive', P21: ['pii'] };
assert.equal(evaluateSAR(active).flags.pii_or_pci_in_scope, true);

// Every new selectable pattern element must open and require its declared controls.
let patternCases = 0;
const patternBase: Record<string, unknown> = { [PATTERN_MODE_KEY]: PATTERN_MODE, P1: ['new_app'], P5: ['bank_aws'], P8: ['bank_employees'], P19: 'yes', P20: 'internal', P13: 'internal_only' };
for (const axis of PATTERN_EXTRA_QUESTIONS) patternBase[axis.id] = ['none'];
const baseEvaluation = evaluateSAR(patternBase);
const internalPattern = { ...patternBase, P7: 'in_house', P5: ['bank_dc'], P13: 'internal_only' };
assert(!evaluateSAR(internalPattern).visibleQuestionIds.includes('P18'), 'Internal-only pattern must not ask about a staff vendor portal');
const vendorPortalPattern = { ...internalPattern, P5: ['vendor_saas'], P18: 'yes' };
assert(evaluateSAR(vendorPortalPattern).requiredQuestionIds.includes('P18'), 'Staff vendor scope needs an explicit portal choice');
assert(evaluateSAR(vendorPortalPattern).visibleQuestionIds.includes('M8_Q4'), 'A selected staff portal opens its SSO control');
const stalePortal = evaluateSAR({ ...internalPattern, P18: 'yes' });
assert(!stalePortal.visibleQuestionIds.includes('P18'));
assert(!stalePortal.requiredQuestionIds.includes('M8_Q4'), 'Hidden portal answer must not retain portal controls');
const noDataPattern = evaluateSAR({ ...internalPattern, P19: 'no', P24: 'yes', P25: 'yes' });
assert(!noDataPattern.visibleQuestionIds.includes('P24'));
assert(!noDataPattern.visibleQuestionIds.includes('P25'));
assert(!noDataPattern.requiredQuestionIds.includes('M4_Q9'), 'Hidden residency answer must not require cross-border review');
const unknownPattern = evaluateSAR({ ...patternBase, PX_CLOUD_ASSETS: ['not_sure'] });
assert(unknownPattern.requiredQuestionIds.includes('M3_Q1'), 'Explicit unknown opens architecture clarification rather than asserting no scope');
assert(!baseEvaluation.requiredQuestionIds.includes('P30'), 'Readiness is optional');
for (const value of ['yes_third_party', 'yes_bank_hosted', 'not_sure']) {
  const ai = evaluateSAR({ ...patternBase, P28: value });
  assert(ai.visibleQuestionIds.includes('P28'), 'AI scope must remain a visible discovery choice');
  assert(ai.activeModules.some(m => m.code === 'M15'), `AI ${value} must open the AI checklist`);
  assert(ai.visibleQuestionIds.includes('M15_Q1'));
}
const noAi = evaluateSAR({ ...patternBase, P28: 'no' });
assert(!noAi.activeModules.some(m => m.code === 'M15'), 'No AI scope must not open the AI checklist');
const bankAi = evaluateSAR({ ...patternBase, P28: 'yes_bank_hosted' });
assert(!bankAi.visibleQuestionIds.includes('M15_Q3'), 'Bank-hosted AI must not ask external-provider training questions');
for (const axis of PATTERN_EXTRA_QUESTIONS) for (const option of axis.options || []) {
  const evaluation = evaluateSAR({ ...patternBase, [axis.id]: [option.id] });
  for (const module of option.triggersModules || []) assert(evaluation.activeModules.some(m => m.code === module), `${axis.id}/${option.id}: missing ${module}`);
  for (const id of option.unlocksQuestions || []) {
    assert(evaluation.visibleQuestionIds.includes(id), `${axis.id}/${option.id}: hidden ${id}`);
    assert(evaluation.requiredQuestionIds.includes(id), `${axis.id}/${option.id}: optional ${id}`);
    assert(DEFAULT_DEFINITION_VERSION.questions.some(q => q.id === id), `Invalid control mapping: ${id}`);
  }
  patternCases++;
}
const kubernetes = evaluateSAR({ ...patternBase, PX_CLOUD_ASSETS: ['kubernetes'] });
assert(kubernetes.requiredQuestionIds.includes('M11_Q8'));
assert(!baseEvaluation.requiredQuestionIds.includes('M11_Q8'), 'Unselected Kubernetes must not require its controls');
const switchedToOnPrem = evaluateSAR({ ...patternBase, P5: ['bank_dc'], PX_CLOUD_ASSETS: ['kubernetes'] });
assert(!switchedToOnPrem.visibleQuestionIds.includes('PX_CLOUD_ASSETS'));
assert(!switchedToOnPrem.requiredQuestionIds.includes('M11_Q8'), 'Stale cloud assets must not leak into on-prem scope');
const patternSar = createPopulatedSampleSARSession();
for (const [id, value] of Object.entries(patternBase)) patternSar.answers[id] = { ...patternSar.answers.P1, questionId: id, value };
patternSar.answers.PX_CLOUD_ASSETS.value = ['kubernetes'];
patternSar.evaluation = evaluateSAR(patternSar.answers, patternSar.tables, patternSar.manualCategories);
const patternXml = xlsxContent(patternSar);
for (const sheet of ['1_Security_Pattern', '2_Discovery_Routing', '3_Security_Checklist', '4_Pattern_Checklist_Map']) assert(patternXml.includes(`name="${sheet}"`));
assert.equal((patternXml.match(/<sheet name=/g) || []).length, 4);
assert(patternSelectionRows(patternSar, DEFAULT_DEFINITION_VERSION).some(r => r.id === 'PX_CLOUD_ASSETS' && r.values.includes('Kubernetes cluster')));
assert(buildScopeTraceability(patternSar, DEFAULT_DEFINITION_VERSION).some(r => r.id === 'M11_Q8' && r.requirement !== 'Optional' && r.reasons.some(reason => /kubernetes/i.test(reason))));
assert.deepEqual(buildCompactSarAiPayload(patternSar).payload.responses.PX_CLOUD_ASSETS, ['kubernetes'], 'AI context must contain the pattern selections');
assert(generatePrintableReportHTML(patternSar).includes('Selected Security Pattern'));
const minimalChangePattern = evaluateSAR({ ...patternBase, P1: ['enhancement'], P2: 'yes', P3: 'minor', P4: ['ui'], PX_ASSETS: ['database'] });
assert(minimalChangePattern.requiredQuestionIds.includes('M4_Q1'), 'An explicitly selected database must not be narrowed out');
const hidden = evaluateSAR({ ...active, P19: 'no' });
assert(!hidden.visibleQuestionIds.includes('P21'));
assert.equal(hidden.flags.pii_or_pci_in_scope, false);
assert.equal(evaluateSAR(active).flags.pii_or_pci_in_scope, true);

class MemoryStorage {
  values = new Map<string, string>();
  get length() { return this.values.size; }
  key(index: number) { return [...this.values.keys()][index] || null; }
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}
Object.defineProperty(globalThis, 'window', { configurable: true, value: {
  sessionStorage: new MemoryStorage(), localStorage: new MemoryStorage(), location: { search: '' },
} });
saveBrowserSessionForRequester(USER_PERSONAS[0], patternSar);
const restoredPattern = loadBrowserSessionForRequester(USER_PERSONAS[0]);
assert.equal(restoredPattern.answers[PATTERN_MODE_KEY].value, PATTERN_MODE);
assert.deepEqual(restoredPattern.answers.PX_CLOUD_ASSETS.value, ['kubernetes']);
assert(restoredPattern.evaluation?.requiredQuestionIds.includes('M11_Q8'));
const contextSar = createPopulatedSampleSARSession(undefined, 'RITM0094821');
assert.deepEqual(getConfirmedThreadValues(contextSar.answers, 'P8_THREADS', 'bank_employees'), {}, 'Unanswered access must not inherit confirmed defaults');
for (const [key, value] of Object.entries({
  P8_THREADS: { bank_employees: { platform: 'web_browser', mfaEnforced: 'no' } },
  P13_APP_FLOWS: { conn_app_test: { protocol: 'file_transfer', encrypted: 'no' } },
  P5_APP_HOSTING: { primary_app: { platform: 'hybrid', zone: 'dmz_zone' } },
})) {
  contextSar.answers[key] = { ...contextSar.answers.P1, questionId: key, value };
}
saveBrowserSessionForRequester(USER_PERSONAS[0], contextSar);
const restored = loadBrowserSessionForRequester(USER_PERSONAS[0], 'RITM0094821');
for (const key of ['P8_THREADS', 'P13_APP_FLOWS', 'P5_APP_HOSTING']) {
  assert.deepEqual(restored.answers[key]?.value, contextSar.answers[key].value, `${key} must survive reload`);
}
assert.equal(getConfirmedThreadValues(restored.answers, 'P8_THREADS', 'bank_employees').mfaEnforced, 'no');
assert.equal(getConfirmedThreadValues(restored.answers, 'P13_APP_FLOWS', 'conn_app_test').encrypted, 'no');
assert.equal(getConfirmedThreadValues(restored.answers, 'P5_APP_HOSTING', 'primary_app').platform, 'hybrid');
Reflect.deleteProperty(globalThis, 'window');
console.log(`PASS: ${scenarios.length} legacy scenarios, ${v5.totalCount} v5 validations, ${patterns.gates.length} pattern backtests, ${patternCases} parallel option mappings, four-sheet export/traceability, scope-switch cleanup, merged-context gates and persistence.`);
