import type { AnswerEntry, ConditionNode, DefinitionVersion, ModuleCode, QuestionDefinition, QuestionOption, RuleDefinition, SARRecord } from './types';

export const PATTERN_MODE_KEY = 'SECURITY_PATTERN_MODE';
export const PATTERN_MODE = 'parallel-v1';
export type PatternDimension = 'WHO' | 'HOW' | 'WHERE' | 'WHAT';
export const PATTERN_FRAMES: { stage: number; dimension: PatternDimension; title: string; subtitle: string; core: string[]; context: string[] }[] = [
  { stage: 2, dimension: 'WHO', title: 'Identity pattern', subtitle: 'People, workloads and the identities that connect them.', core: ['P8', 'P11'], context: ['P7', 'P12', 'P29'] },
  { stage: 3, dimension: 'HOW', title: 'Connection pattern', subtitle: 'Transport, system channels and user interaction, side by side.', core: ['PX_TRANSPORT', 'P14', 'P9'], context: ['P13', 'P15', 'P16', 'P17', 'P18'] },
  { stage: 4, dimension: 'WHERE', title: 'Deployment pattern', subtitle: 'Place the pattern across hosting, devices, networks and locations.', core: ['P5', 'PX_DEVICE', 'P10', 'P6', 'PX_LOCATION'], context: ['P24'] },
  { stage: 1, dimension: 'WHAT', title: 'Data & resource pattern', subtitle: 'Choose the information and assets this review needs to protect.', core: ['P20', 'P21', 'P22', 'PX_ASSETS', 'PX_CLOUD_ASSETS'], context: ['P1', 'P19', 'P23', 'P25', 'P26', 'P27', 'P28', 'P2', 'P3', 'P4', 'P30'] },
];

export const PATTERN_LABELS: Record<string, string> = {
  P1: 'Change intent', P2: 'Review history', P3: 'Change extent', P4: 'Changed components',
  P5: 'Hosting platform', P6: 'Platform environment', P7: 'Delivery & operations', P8: 'Human identities', P9: 'User interaction channels', P10: 'Network location', P11: 'Non-human identities', P12: 'Login ownership', P13: 'Connected systems', P14: 'Application & system channels', P15: 'Trust boundary', P16: 'API entry point', P17: 'Connectivity change', P18: 'Staff vendor portal', P19: 'Data handling', P20: 'Data classification', P21: 'Data types', P22: 'Data states', P23: 'Customer record volume', P24: 'Data residency', P25: 'Data movement', P26: 'Regulatory context', P27: 'Infrastructure change', P28: 'AI deployment', P29: 'Vendor access to bank systems', P30: 'Review readiness',
  PX_TRANSPORT: 'Network & transport', PX_DEVICE: 'Device context', PX_LOCATION: 'Physical / access location', PX_ASSETS: 'Resources & assets', PX_CLOUD_ASSETS: 'Cloud resources',
};

const patternCondition = { kind: 'leaf' as const, source: 'answer' as const, key: PATTERN_MODE_KEY, operator: 'equals' as const, value: PATTERN_MODE };
// Keep historical records unchanged; tighten relevance only for the pattern workflow.
export function adaptPatternPreliminary(q: QuestionDefinition): QuestionDefinition {
  const leaf = (key: string, values: string[]): ConditionNode => ({ kind: 'leaf', source: 'answer', key, operator: 'containsAny', value: values });
  let relevant: ConditionNode | undefined;
  if (q.id === 'P24' || q.id === 'P25') relevant = leaf('P19', ['yes']);
  if (q.id === 'P18') relevant = { kind: 'all', conditions: [
    leaf('P8', ['bank_employees', 'privileged_admins', 'executive_board']),
    { kind: 'any', conditions: [leaf('P7', ['vendor_builds_bank_runs', 'vendor_builds_and_runs', 'not_sure']), leaf('P5', ['vendor_saas', 'not_decided']), leaf('P13', ['external_only', 'both'])] },
  ] };
  if (!relevant) return q;
  const legacyMode: ConditionNode = { kind: 'leaf', source: 'answer', key: PATTERN_MODE_KEY, operator: 'notEquals', value: PATTERN_MODE };
  return { ...q, showOnlyIf: { kind: 'all', conditions: [
    ...(q.showOnlyIf ? [q.showOnlyIf] : []),
    { kind: 'any', conditions: [legacyMode, relevant] },
  ] }, showOnlyIfText: q.id === 'P18' ? 'Internal staff and vendor / external-system scope are selected' : 'Data handling is in scope' };
}
function option(id: string, label: string, modules: ModuleCode[], questions: string[], facts?: Record<string, string>): QuestionOption {
  return { id, label, triggersModules: modules, unlocksQuestions: questions, setsFacts: facts };
}
function axis(id: string, stage: 1 | 2 | 3 | 4, options: QuestionOption[]): QuestionDefinition {
  return { id, code: id, moduleId: 'M0', stage, stageTitle: `${PATTERN_FRAMES.find(f => f.stage === stage)!.dimension} — Security pattern`, text: PATTERN_LABELS[id], hint: 'Select every element in scope. Use None or Not determined explicitly.', whyWeAsk: 'Each selected pattern element maps to the security checklist items recorded in the scope traceability sheet.', answerType: 'multi_select', required: true, showOnlyIf: patternCondition,
    options: [...options, { id: 'none', label: 'None in scope', exclusive: true }, { id: 'not_sure', label: 'Not determined', exclusive: true, triggersModules: ['M3'], unlocksQuestions: ['M3_Q1'] }] };
}

export const PATTERN_EXTRA_QUESTIONS: QuestionDefinition[] = [
  axis('PX_TRANSPORT', 3, [
    option('https_tls', 'HTTPS / TLS', ['M4'], ['M4_Q3']),
    option('vpn', 'VPN tunnel', ['M12'], ['M12_Q2']),
    option('ssh', 'SSH tunnel / session', ['M2', 'M12'], ['M2_Q3', 'M12_Q2']),
    option('ipsec', 'IPsec', ['M12'], ['M12_Q2']),
    option('smtp', 'SMTP', ['M5'], ['M5_Q4'], { how_channel: 'email_smtp' }),
    option('sftp', 'SFTP / managed file transfer', ['M6'], ['M6_Q1', 'M6_Q3'], { how_channel: 'file_transfer' }),
    option('ftp', 'FTP / unencrypted file transfer', ['M6', 'M4'], ['M6_Q1', 'M4_Q3'], { how_channel: 'file_transfer' }),
    option('smb_nfs', 'SMB / NFS', ['M6', 'M4'], ['M6_Q1', 'M4_Q1'], { how_channel: 'file_transfer' }),
    option('custom', 'Custom protocol / raw TCP', ['M5'], ['M5_Q5'], { how_channel: 'other_custom' }),
  ]),
  axis('PX_DEVICE', 4, [
    option('corporate', 'Corporate-managed device', ['M2'], ['M2_Q1']),
    option('byod', 'BYOD', ['M2', 'M14'], ['M2_Q8', 'M14_Q2']),
    option('unmanaged', 'Personal unmanaged device', ['M2', 'M14'], ['M2_Q8', 'M14_Q2']),
    option('shared', 'Kiosk / shared device', ['M2'], ['M2_Q8']),
    option('vdi', 'Virtual desktop / VDI / DaaS', ['M2'], ['M2_Q3']),
    option('mobile', 'Mobile device', ['M14'], ['M14_Q1']),
  ]),
  axis('PX_LOCATION', 4, [
    option('office', 'Corporate office', ['M3'], ['M3_Q1']),
    option('branch', 'Branch office', ['M12'], ['M12_Q2']),
    option('home', 'Home / WFH', ['M2'], ['M2_Q1', 'M2_Q8']),
    option('partner', 'Partner site', ['M2', 'M8'], ['M2_Q1', 'M8_Q3']),
    option('dc', 'Data center', ['M3'], ['M3_Q1']),
    option('personal', 'Personal network', ['M2', 'M12'], ['M2_Q8', 'M12_Q2']),
  ]),
  axis('PX_ASSETS', 1, [
    option('application', 'Application', ['M1', 'M3'], ['M1_Q2', 'M3_Q1']),
    option('api', 'API endpoint', ['M5'], ['M5_Q1', 'M5_Q2']),
    option('database', 'Database', ['M4'], ['M4_Q1', 'M4_Q10']),
    option('files', 'File share', ['M4', 'M6'], ['M4_Q1', 'M6_Q1']),
    option('vm', 'VM / compute resource', ['M10'], ['M10_Q1']),
    option('identity', 'Identity system', ['M2'], ['M2_Q1', 'M2_Q7']),
    option('keys', 'Key vault / HSM', ['M4'], ['M4_Q12']),
    option('monitoring', 'Monitoring system', ['M16'], ['M16_Q1']),
    option('network', 'Network device', ['M12'], ['M12_Q1']),
    option('llm', 'LLM / model endpoint', ['M15'], ['M15_Q1']),
    option('backup', 'Backup / recovery service', ['M16'], ['M16_Q3']),
  ]),
  { ...axis('PX_CLOUD_ASSETS', 1, [
    option('bucket', 'Cloud storage bucket', ['M11'], ['M11_Q12']),
    option('image', 'Container image / registry', ['M11'], ['M11_Q10']),
    option('kubernetes', 'Kubernetes cluster', ['M11'], ['M11_Q8']),
    option('containers', 'Managed container service', ['M11'], ['M11_Q9']),
    option('serverless', 'Serverless function', ['M11'], ['M11_Q11']),
    option('saas', 'SaaS workload', ['M8'], ['M8_Q1']),
    option('managed_db', 'Managed cloud database', ['M11'], ['M11_Q14']),
    option('workload_identity', 'Cloud workload identity', ['M2', 'M11'], ['M2_Q2', 'M11_Q2']),
  ]), showOnlyIf: { kind: 'all', conditions: [patternCondition, { kind: 'leaf', source: 'answer', key: 'P5', operator: 'containsAny', value: ['bank_aws', 'other_cloud', 'vendor_saas', 'hybrid', 'not_decided'] }] } },
];

// A visible pattern selection is a review scope decision, never a claim of compliance.
export const PATTERN_ROUTING_RULES: RuleDefinition[] = PATTERN_EXTRA_QUESTIONS.flatMap(q => (q.options || []).filter(o => o.unlocksQuestions?.length).map(o => ({
  id: `PATTERN-${q.id}-${o.id}`, name: `${q.text}: ${o.label}`, description: 'Explicit security-pattern routing.',
  condition: { kind: 'all' as const, conditions: [patternCondition, ...(q.showOnlyIf ? [q.showOnlyIf] : []), { kind: 'leaf' as const, source: 'answer' as const, key: q.id, operator: 'containsAny' as const, value: [o.id] }] },
  includeModules: o.triggersModules, showQuestions: o.unlocksQuestions, requireQuestions: o.unlocksQuestions,
  reasonTemplate: `${PATTERN_FRAMES.find(f => f.stage === q.stage)!.dimension} / ${q.text} / ${o.label}`,
})));

export function patternValue(answers: Record<string, AnswerEntry>, id: string): string[] {
  const entry = answers[id];
  if (!entry || entry.state === 'inactive') return [];
  return Array.isArray(entry.value) ? entry.value.map(String) : typeof entry.value === 'string' && entry.value ? [entry.value] : [];
}

export function patternSelectionRows(sar: SARRecord, definition: DefinitionVersion) {
  const visible = new Set(sar.evaluation?.visibleQuestionIds || []);
  return PATTERN_FRAMES.flatMap(frame => [...frame.core, ...frame.context].flatMap(id => {
    const q = definition.questions.find(q => q.id === id);
    if (!q || !visible.has(id)) return [];
    const selected = patternValue(sar.answers, id);
    return [{ dimension: frame.dimension, axis: PATTERN_LABELS[id] || q.text, id, values: selected.map(value => q.options?.find(o => o.id === value) ? patternOptionLabel(q, q.options.find(o => o.id === value)!) : value), selected, question: q, core: frame.core.includes(id) }];
  }));
}

const patternOptionLabels: Record<string, Record<string, string>> = {
  P1: { new_app: 'New application', enhancement: 'Enhancement', new_integration: 'Integration', data_migration: 'Data migration', infra_cloud_network: 'Infrastructure / network', saas_portal: 'Vendor portal / SaaS', rpa_process: 'RPA workflow', other: 'Other change' },
  P2: { yes: 'Previously reviewed', no: 'First review', not_sure: 'History not known' },
  P3: { minor: 'Minor change', major: 'Major change', not_sure: 'Extent not determined' },
  P5: { bank_dc: 'On-prem', bank_aws: 'Bank cloud / AWS', other_cloud: 'Other cloud / PaaS', vendor_saas: 'Vendor SaaS', hybrid: 'Hybrid', not_decided: 'Not determined' },
  P7: { in_house: 'Bank builds & operates', vendor_builds_bank_runs: 'Vendor builds · bank operates', vendor_builds_and_runs: 'Vendor builds & operates', not_sure: 'Ownership not determined' },
  P8: { bank_employees: 'Internal users', partner_vendor_staff: 'External partner users', customers: 'Customers / end users', corporates_bc: 'Corporates / business correspondents', public_visitors: 'Anonymous / unauthenticated users', executive_board: 'Executives / board members', privileged_admins: 'Privileged administrators', none_headless: 'No human identities' },
  P12: { yes: 'Application-managed logins', no: 'Corporate AD / SSO', not_sure: 'Login ownership not determined' },
  P13: { no: 'No connected systems', internal_only: 'Internal bank systems', external_only: 'External / partner systems', both: 'Internal & external systems' },
  P15: { yes: 'Crosses trust boundaries', no: 'Single network zone', not_sure: 'Boundary not determined' },
  P16: { yes_gateway: 'Enterprise API gateway', yes_directly: 'Direct API entry', no: 'Outbound API calls only' },
  P17: { yes: 'New / changed connectivity', no: 'Existing connectivity', not_sure: 'Connectivity not determined' },
  P18: { yes: 'Vendor portal in scope', no: 'No staff vendor portal' },
  P19: { yes: 'Data handled', no: 'No data handled' },
  P24: { yes: 'Outside India', no: 'India only', not_sure: 'Residency not determined' },
  P25: { yes: 'Migration / copying / transformation', no: 'No data movement' },
  P27: { yes: 'New infrastructure', no: 'Existing infrastructure', not_sure: 'Infrastructure not determined' },
  P28: { yes_third_party: 'External AI / LLM', yes_bank_hosted: 'Bank-hosted AI / Bedrock', no: 'No AI / LLM', not_sure: 'AI deployment not determined' },
  P29: { yes: 'Bank-system access required', no: 'No bank-system access', not_sure: 'Vendor access not determined' },
};

export function patternOptionLabel(q: QuestionDefinition, o: QuestionOption): string {
  return patternOptionLabels[q.id]?.[o.id] || o.label.replace(/\s*\([^)]*\)/g, '').trim();
}
