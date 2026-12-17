import { evaluateSAR } from './rulesEngine';
import type { DefinitionVersion, SARRecord } from './types';

export function buildScopeTraceability(sar: SARRecord, definition: DefinitionVersion) {
  const evaluation = evaluateSAR(sar.answers, sar.tables, sar.manualCategories, definition);
  const visible = new Set(evaluation.visibleQuestionIds);
  const required = new Set(evaluation.requiredQuestionIds);
  const hard = new Set(evaluation.hardRequiredQuestionIds);
  return definition.questions.filter(q => q.stage === undefined && visible.has(q.id) && !['M0', 'M17'].includes(q.moduleId)).map(q => {
    const answer = sar.answers[q.id];
    const raw = answer?.state === 'inactive' ? undefined : answer?.value;
    const values = Array.isArray(raw) ? raw.map(String) : raw === undefined || raw === null || raw === '' ? [] : [String(raw)];
    return { id: q.id, code: q.code, module: q.moduleId, control: q.text,
      requirement: hard.has(q.id) ? 'Hard required' : required.has(q.id) ? 'Required' : 'Optional',
      reasons: evaluation.questionReasons[q.id] || [],
      response: values.map(v => q.options?.find(o => o.id === v)?.label || v).join(' · ') || 'Unanswered',
      evidence: [answer?.comment, answer?.naReason, answer?.unknownNote].filter(Boolean).join(' · '),
    };
  });
}
