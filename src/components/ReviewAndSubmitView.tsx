import React, { useCallback, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  GitCompare,
  Loader2,
  Settings,
  Sparkles,
  Table2,
  Zap,
} from 'lucide-react';
import { buildScopeTraceability } from '../shared/scopeTraceability';
import {
  buildTwoSheetWorkbookData,
  formatAnswerForDisplay,
} from '../shared/exportGenerator';
import { type LlmConfig } from '../shared/llmConfig';
import {
  buildCompactSarAiPayload,
  type SarSummaryStreamEvent,
} from '../shared/sarAiEngine';
import {
  ContradictionOverride,
  DefinitionVersion,
  ModuleCode,
  SARRecord,
  SarAiSummaryResult,
} from '../shared/types';

interface ReviewAndSubmitViewProps {
  sar: SARRecord;
  definition: DefinitionVersion;
  llmConfig: LlmConfig | null;
  onOpenLlmConfig: () => void;
  onSaveAiSummary: (summary: SarAiSummaryResult) => void;
  onNotify?: (
    title: string,
    message: string,
    tone?: 'default' | 'success' | 'warning'
  ) => void;
  onJumpToBasics: () => void;
  onJumpToPreliminary: (stage: number) => void;
  onJumpToModule: (moduleCode: ModuleCode) => void;
  onBackToFlow?: () => void;
  onOverrideContradiction: (warningId: string, justification: string) => void;
  onExportExcel: (sar: SARRecord) => void;
}

export const ReviewAndSubmitView: React.FC<ReviewAndSubmitViewProps> = ({
  sar,
  definition,
  llmConfig,
  onOpenLlmConfig,
  onSaveAiSummary,
  onNotify,
  onJumpToBasics,
  onJumpToPreliminary,
  onJumpToModule,
  onBackToFlow,
  onOverrideContradiction,
  onExportExcel,
}) => {
  const [activeExcelSheet, setActiveExcelSheet] = useState<'sheet1' | 'sheet2' | 'mapping'>('sheet2');
  const traceability = useMemo(() => buildScopeTraceability(sar, definition), [sar, definition]);
  const [overrideDrafts, setOverrideDrafts] = useState<Record<string, string>>({});
  // AI Summary generation state
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const compactAiBundle = useMemo(
    () => buildCompactSarAiPayload(sar, definition),
    [sar, definition]
  );

  const workbookData = useMemo(
    () => buildTwoSheetWorkbookData(sar, definition),
    [sar, definition]
  );

  const handleGenerateAiSummary = useCallback(async () => {
    if (!llmConfig || !llmConfig.apiKey) {
      const msg =
        'OpenAI API key is not configured. Please enter your ephemeral OpenAI API key for GPT-5.5 (never stored anywhere) to generate the AI summary.';
      setAiError(msg);
      onNotify?.('Configure OpenAI API Key', msg, 'warning');
      onOpenLlmConfig();
      return;
    }

    setAiGenerating(true);
    setAiError(null);

    const processEventLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) return;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) return;

      let evt: SarSummaryStreamEvent;
      try {
        evt = JSON.parse(jsonStr) as SarSummaryStreamEvent;
      } catch {
        return;
      }

      if (evt.type === 'done') {
        onSaveAiSummary(evt.data);
        onNotify?.(
          'AI SAR Summary Generated (GPT-5.5)',
          'Synthesized crisp executive SAR summary covering all key areas via OpenAI GPT-5.5.',
          'success'
        );
      } else if (evt.type === 'error') {
        throw new Error(evt.message || 'AI summary stream returned an error.');
      }
    };

    try {
      const res = await fetch('/api/sar-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: llmConfig,
          payload: compactAiBundle.payload,
          sar,
          forceRefresh: Boolean(sar.aiSummary),
        }),
      });

      if (!res.ok || !res.body) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || `Failed to generate AI SAR Summary (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let lineBuffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        lineBuffer += decoder.decode(value, { stream: true });
        const lines = lineBuffer.split('\n');
        lineBuffer = lines.pop() ?? '';

        for (const line of lines) {
          processEventLine(line);
        }
      }

      lineBuffer += decoder.decode();
      if (lineBuffer.trim()) {
        for (const line of lineBuffer.split('\n')) {
          processEventLine(line);
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to generate AI SAR Summary.';
      setAiError(msg);
      onNotify?.('AI Summary Error', msg, 'warning');
    } finally {
      setAiGenerating(false);
    }
  }, [llmConfig, compactAiBundle.payload, sar, onSaveAiSummary, onNotify, onOpenLlmConfig]);

  const handleCopyAiSummary = () => {
    if (!sar.aiSummary) return;
    const s = sar.aiSummary;
    const taggedProject = s.projectName || sar.basics.projectName || sar.displayId;
    const stageLines =
      s.stageHighlights && s.stageHighlights.length > 0
        ? [
            ``,
            `3. CHECKLIST DOMAIN SCOPE & KEY SECURITY CHECKLIST AREAS (${taggedProject})`,
            ...s.stageHighlights.flatMap((h) => [
              `• ${h.stageTitle}: ${h.summary}`,
              ...h.keySelections.map((k) => `   - ${k}`),
            ]),
          ]
        : [];
    const text = [
      `SAR ASSIST — AI SECURITY ARCHITECTURE REVIEW SUMMARY (${sar.displayId} · Rev ${sar.revisionNo})`,
      `Tagged Project / Request Name: ${taggedProject}`,
      `Business Unit: ${s.businessUnit || sar.basics.businessUnit || 'N/A'} | Target Go-Live: ${sar.basics.targetGoLiveDate || 'TBD'}`,
      `Model: OpenAI · ${s.model.toUpperCase()} | Overall Risk Posture: ${s.overallRiskPosture}`,
      ``,
      `1. EXECUTIVE SUMMARY — WHAT THIS SAR REVIEW IS ABOUT (${taggedProject})`,
      s.executiveSummary,
      ``,
      `2. REVIEW SCOPE, ARCHITECTURE, ACCESS MODEL & SECURITY CHECKLIST`,
      s.changeScopeAndArchitecture,
      ...stageLines,
      ``,
      `4. PRIORITY FOCUS AREAS FOR ISG SECURITY REVIEWER SIGN-OFF`,
      ...s.recommendedReviewerFocus.map((f, i) => `${i + 1}. ${f}`),
    ].join('\n');

    navigator.clipboard?.writeText(text);
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2000);
    onNotify?.('AI Summary Copied', `Copied AI SAR Summary tagged to "${taggedProject}".`, 'success');
  };

  const handleJumpToContradictionQuestion = (qId?: string, fallbackMod?: ModuleCode) => {
    if (qId) {
      const qDef = definition.questions.find((q) => q.id === qId);
      if (qDef && typeof qDef.stage === 'number') {
        onJumpToPreliminary(qDef.stage);
        return;
      }
      if (qDef && qDef.moduleId) {
        onJumpToModule(qDef.moduleId);
        return;
      }
    }
    if (fallbackMod) {
      onJumpToModule(fallbackMod);
    } else {
      onJumpToPreliminary(1);
    }
  };

  const evalRes = sar.evaluation;
  const isSubmitted = sar.status === 'submitted';
  const contradictions = evalRes?.contradictions || [];

  const priorSnapshot =
    sar.revisionHistory.length > 0
      ? sar.revisionHistory[sar.revisionHistory.length - 1]
      : undefined;

  const revisionDiffs = useMemo(() => {
    const diffs: { code: string; label: string; before: string; after: string }[] = [];
    if (priorSnapshot && sar.revisionNo > priorSnapshot.revisionNo) {
      if (priorSnapshot.basics.projectName !== sar.basics.projectName) {
        diffs.push({
          code: 'M0.Name',
          label: 'Project Name',
          before: priorSnapshot.basics.projectName,
          after: sar.basics.projectName,
        });
      }
      for (const q of definition.questions) {
        const prevVal = priorSnapshot.answers[q.id]?.value;
        const curVal = sar.answers[q.id]?.value;
        if (JSON.stringify(prevVal) !== JSON.stringify(curVal)) {
          diffs.push({
            code: q.code,
            label: q.text,
            before: formatAnswerForDisplay(q, prevVal),
            after: formatAnswerForDisplay(q, curVal),
          });
        }
      }
    }
    return diffs;
  }, [priorSnapshot, sar.revisionNo, sar.basics.projectName, sar.answers, definition.questions]);

  const answeredPrelimCount = workbookData.preliminaryRows.length;
  const answeredSecurityCount = workbookData.securityQuestionnaireRows.length;
  const totalInventoryRows =
    sar.tables.firewall_rules.length +
    sar.tables.api_endpoints.length +
    sar.tables.integrations.length;

  return (
    <div id="sec-rev-origin" className="review-screen submission-screen max-w-7xl mx-auto px-4 sm:px-6 xl:pl-14 py-6 space-y-5 sm:space-y-6">
      {/* =====================================================================
          EXCEL EXPORT PACKAGE
      ===================================================================== */}
      <section
        id="sec-rev-export"
        className="sar-glass-card rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 sm:p-6 space-y-5 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-1">
              <Download className="w-3.5 h-3.5" />
              <span>Excel export</span>
            </div>
            <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-950 dark:text-white">
              Export Security Architecture Review Package
            </h1>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
              Generate clean, audit-ready deliverables populated strictly with your answered questions, checklist responses, and architecture inventories.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onBackToFlow && <button type="button" className="sar-glass-btn px-3 py-2 rounded-lg text-xs" onClick={onBackToFlow}>Back to architecture</button>}
            <span className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-mono text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
              {sar.displayId}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
              {answeredPrelimCount + answeredSecurityCount} Total Responses Captured
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-5">
          {/* CARD 1: 2-SHEET EXCEL WORKBOOK EXPORT */}
          <div className="group relative rounded-2xl border border-zinc-200 dark:border-zinc-800 hover:border-emerald-600/60 dark:hover:border-emerald-500/60 bg-gradient-to-b from-zinc-50/70 to-white dark:from-zinc-900/90 dark:to-zinc-900 p-5 flex flex-col justify-between gap-4 transition-all shadow-2xs hover:shadow-md">
            <div className="space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/15 border border-emerald-600/20 dark:border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400 shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-emerald-600/10 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 font-mono text-[10px] font-bold uppercase tracking-wider">
                        Microsoft Excel · .XLS
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                        4 Worksheets
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white mt-1">
                      Security Pattern & Checklist Workbook
                    </h3>
                  </div>
                </div>
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Four linked sheets: a selected security-pattern matrix, routing selections, security checklist and inventories, and pattern-to-checklist traceability.
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div className="p-2.5 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/70">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Sheets 1–2 · Discovery
                  </div>
                  <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                    {answeredPrelimCount} Answered Items
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    Pattern selections + request context
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/70">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Sheet 3 · Security Checklist
                  </div>
                  <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                    {answeredSecurityCount} Answered Checklist Items
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    M1–M16 + {totalInventoryRows} Inventory Rows
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {sar.displayId}_Rev{sar.revisionNo}_SAR_Pattern_Review.xls
              </span>
              <button
                type="button"
                onClick={() => onExportExcel(sar)}
                className="sar-glass-primary-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Excel (.xls)</span>
              </button>
            </div>
          </div>


        </div>
      </section>

      {/* SCREEN #11: REVISION CHANGE SUMMARY BANNER */}
      {sar.changeSummaryBanner && (
        <div className="p-5 rounded-xl border border-zinc-900 bg-zinc-50 dark:bg-zinc-900 dark:border-zinc-700">
          <div className="flex items-start gap-3">
            <GitCompare className="w-5 h-5 text-zinc-900 dark:text-zinc-200 shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="font-display font-bold text-sm text-zinc-900 dark:text-white">
                Revision {sar.revisionNo} Active — Change Summary &amp; Diff Tracking
              </div>
              <p className="text-xs text-zinc-700 dark:text-zinc-300 mt-1">
                {sar.changeSummaryBanner}
              </p>
              {revisionDiffs.length > 0 && (
                <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-1.5">
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-200">
                    Modified Fields Since Revision {priorSnapshot?.revisionNo} ({revisionDiffs.length}):
                  </div>
                  {revisionDiffs.map((d) => (
                    <div key={d.code} className="text-xs">
                      <strong>{d.label}:</strong>{' '}
                      <span className="line-through text-zinc-400">{d.before}</span> →{' '}
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {d.after}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          AI SECURITY ARCHITECTURE REVIEW SUMMARY (OpenAI · GPT-5.5)
      ===================================================================== */}
      <div
        id="sec-rev-ai-summary"
        className="rounded-xl border-2 border-zinc-900 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden shadow-sm"
      >
        {/* Top Header Ribbon */}
        <div className="bg-zinc-950 text-white px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-emerald-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold tracking-wider uppercase text-emerald-400">
                  AI SECURITY ARCHITECTURE REVIEW SUMMARY
                </span>
                <span className="px-2 py-0.5 rounded bg-zinc-800 text-[11px] font-mono text-zinc-200">
                  OpenAI · {llmConfig ? llmConfig.model.toUpperCase() : 'GPT-5.5'}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Synthesizes your application architecture, trust boundaries, stage-by-stage responses, and security review priorities.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenLlmConfig}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                llmConfig
                  ? 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
                  : 'border-amber-500/60 bg-amber-950/60 text-amber-200 hover:bg-amber-900/60'
              }`}
              title="Open OpenAI API Configuration (Session Memory Only)"
            >
              {llmConfig ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>OpenAI · {llmConfig.model.toUpperCase()}</span>
                  <Settings className="w-3.5 h-3.5 text-zinc-400 ml-0.5" />
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>Configure LLM Key</span>
                </>
              )}
            </button>

            {sar.aiSummary && (
              <button
                type="button"
                onClick={handleCopyAiSummary}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer transition-colors"
              >
                {copiedSummary ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedSummary ? 'Copied' : 'Copy Summary'}</span>
              </button>
            )}

            <button
              type="button"
              disabled={aiGenerating}
              onClick={handleGenerateAiSummary}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-75 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              {aiGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating AI Summary...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {sar.aiSummary ? 'Regenerate AI SAR Summary' : 'Generate AI SAR Summary'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Subtle Loading Indicator Banner while Generating */}
        {aiGenerating && (
          <div className="px-5 py-3 bg-emerald-950/90 text-emerald-100 border-b border-emerald-800/70 flex items-center gap-3 text-xs">
            <Loader2 className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
            <span className="font-medium">
              Synthesizing executive SAR summary across all answered Preliminary Discovery and Detailed Security Checklist sections...
            </span>
          </div>
        )}

        {/* Error Banner */}
        {aiError && (
          <div className="px-5 py-3.5 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{aiError}</span>
            </div>
            <button
              type="button"
              onClick={onOpenLlmConfig}
              className="px-3 py-1 rounded bg-amber-900 text-white font-semibold cursor-pointer shrink-0"
            >
              Open LLM Settings
            </button>
          </div>
        )}

        {/* Body Content: Either Generated AI Summary or Ready-to-Generate State */}
        {sar.aiSummary ? (
          <div className="p-5 sm:p-6 space-y-4">
            {/* Project / Request Name Tag Header */}
            <div className="flex flex-wrap items-center gap-3 pb-3.5 border-b border-zinc-200/80 dark:border-zinc-800">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 font-mono text-[10px] font-bold uppercase tracking-wider border border-emerald-500/20">
                    Tagged to Project / Request Name
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    {sar.displayId} · Rev {sar.revisionNo}
                  </span>
                </div>
                <div className="text-base sm:text-lg font-display font-bold text-zinc-900 dark:text-white leading-snug">
                  {sar.aiSummary.projectName || sar.basics.projectName || sar.displayId}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700">
                  {sar.aiSummary.businessUnit || sar.basics.businessUnit || 'Business Unit N/A'}
                </span>
                <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                  Scope: {Object.keys(compactAiBundle.payload.responses).length} Answered Checklist Qs · {evalRes?.activeModules.length ?? compactAiBundle.payload.activeModules.length} Sections
                </span>
                {sar.aiSummary.generatedAt && (
                  <span className="font-mono text-[11px] text-zinc-400">
                    Generated {sar.aiSummary.generatedAt.slice(0, 10)}
                  </span>
                )}
              </div>
            </div>

            {/* Top Executive Narrative Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 p-4 sm:p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                    1. What This SAR Review Is About — {sar.aiSummary.projectName || sar.basics.projectName || sar.displayId}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold ${
                      sar.aiSummary.overallRiskPosture === 'Critical' ||
                      sar.aiSummary.overallRiskPosture === 'High'
                        ? 'bg-red-100 text-red-900 dark:bg-red-950/60 dark:text-red-300'
                        : sar.aiSummary.overallRiskPosture === 'Elevated'
                        ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    Posture: {sar.aiSummary.overallRiskPosture}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
                  {sar.aiSummary.executiveSummary}
                </p>
              </div>

              <div className="lg:col-span-6 p-4 sm:p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                    2. Review Scope, Architecture, Access Model &amp; Checklist
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    Tag: {sar.aiSummary.projectName || sar.basics.projectName || sar.displayId}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                  {sar.aiSummary.changeScopeAndArchitecture}
                </p>
              </div>
            </div>

            {/* 3. Checklist Domain Scope & Key Selections (All Filled Checklist Questions) */}
            {sar.aiSummary.stageHighlights && sar.aiSummary.stageHighlights.length > 0 && (
              <div className="p-4 sm:p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                    3. Checklist Scope &amp; Major Security Checklist Areas ({sar.aiSummary.projectName || sar.basics.projectName || sar.displayId})
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    Synthesized from all answered Preliminary &amp; Detailed Checklist questions
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {sar.aiSummary.stageHighlights.map((hl, idx) => (
                    <div
                      key={`${hl.stageTitle}-${idx}`}
                      className="p-3.5 rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-800/30 space-y-1.5"
                    >
                      <div className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
                        {hl.stageTitle}
                      </div>
                      {hl.summary && (
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {hl.summary}
                        </p>
                      )}
                      {hl.keySelections && hl.keySelections.length > 0 && (
                        <ul className="space-y-1 pt-1">
                          {hl.keySelections.map((sel, sIdx) => (
                            <li
                              key={sIdx}
                              className="text-[11px] text-zinc-800 dark:text-zinc-200 flex items-start gap-1.5 leading-snug"
                            >
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold shrink-0">•</span>
                              <span>{sel}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Priority Focus Areas for ISG Security Reviewer Sign-Off */}
            {sar.aiSummary.recommendedReviewerFocus && sar.aiSummary.recommendedReviewerFocus.length > 0 && (
              <div className="p-4 sm:p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                    4. Priority Verification Focus for ISG Security Reviewer Sign-Off
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">
                    {sar.aiSummary.recommendedReviewerFocus.length} Reviewer Checkpoints
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {sar.aiSummary.recommendedReviewerFocus.map((focusItem, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white dark:bg-zinc-900/70 border border-zinc-200/70 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 leading-snug"
                    >
                      <span className="w-5 h-5 rounded-full bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{focusItem}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* =====================================================================
          CHECKLIST WORKBOOK PREVIEW
          Sheet 2: Routing Questions and Options (Responses)
          Sheet 3: Security Checklist Responses
      ===================================================================== */}

      <div id="sec-rev-workbook" className="rounded-xl border-2 border-zinc-900 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden shadow-md">
        {/* Excel Top Ribbon Bar */}
        <div className="bg-zinc-950 text-white px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-zinc-800">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-emerald-700 flex items-center justify-center text-white shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-emerald-400">
                  SAR ASSIST · SECURITY PATTERN WORKBOOK PREVIEW
                </span>
                <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-300 truncate max-w-[260px]">
                  {sar.displayId}_Rev{sar.revisionNo}_SAR_Pattern_Review.xls
                </span>
                <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-emerald-300">
                  Date Generated: {workbookData.dateGenerated}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                Four linked sheets · selected pattern · {answeredPrelimCount} routing selections · {answeredSecurityCount} checklist responses · checklist traceability
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {([['sheet1', '2. Discovery routing'], ['sheet2', '3. Security checklist'], ['mapping', '4. Checklist map']] as const).map(([id, label]) => <button type="button" className="workbook-pattern-tab" key={id} aria-pressed={activeExcelSheet === id} onClick={() => setActiveExcelSheet(id)}>{label}</button>)}
            <button type="button" onClick={() => onExportExcel(sar)} className="sar-glass-primary-btn px-3 py-2 rounded-lg text-xs">Export workbook</button>
          </div>
        </div>

        {/* Excel Formula Bar Simulation */}
        <div className="bg-zinc-100 dark:bg-zinc-800/90 px-4 py-1.5 border-b border-zinc-300 dark:border-zinc-700 flex items-center gap-3 text-xs font-mono">
          <span className="px-2 py-0.5 rounded bg-white dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold">
            {{ sheet1: 'Discovery routing', sheet2: 'Security checklist', mapping: 'Checklist map' }[activeExcelSheet]}
          </span>
          <span className="text-zinc-400">fx</span>
          <span className="text-zinc-700 dark:text-zinc-200 truncate">
            {`${sar.displayId} · ${workbookData.dateGenerated} · Selected pattern and checklist records`}
          </span>
        </div>

        {/* Spreadsheet Grid Content */}
        {activeExcelSheet === 'mapping' ? <div className="overflow-x-auto"><table className="scope-trace-table"><thead><tr><th>Area / checklist item</th><th>Requirement</th><th>Pattern & routing linkage</th><th>Response</th></tr></thead><tbody>{traceability.map(row => <tr key={row.id}><td><strong>{row.module} / {row.code}</strong><p>{row.control}</p></td><td>{row.requirement}</td><td>{row.reasons.join(' · ')}</td><td>{row.response}</td></tr>)}</tbody></table></div> : activeExcelSheet === 'sheet1' ? (
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {/* Section 1A: Project & Request Basics Table */}
            <div className="p-4 bg-zinc-50/70 dark:bg-zinc-950/40">
              <div className="bg-zinc-900 text-white px-3.5 py-2 rounded-t-lg text-xs font-mono font-bold tracking-wide flex items-center justify-between">
                <span>SECTION 1A: PROJECT &amp; REQUEST BASICS</span>
                <span className="text-emerald-400">Date Generated: {workbookData.dateGenerated}</span>
              </div>
              <div className="overflow-x-auto border border-t-0 border-zinc-300 dark:border-zinc-700 rounded-b-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-zinc-800 text-white font-mono text-[11px]">
                      <th className="py-2 px-3 border-r border-zinc-700 w-48">Category</th>
                      <th className="py-2 px-3 border-r border-zinc-700 w-64">Field</th>
                      <th className="py-2 px-3">Requester Response</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 bg-white dark:bg-zinc-900">
                    {workbookData.metadataRows.map((row, idx) => (
                      <tr
                        key={row.field}
                        className={
                          idx % 2 === 0
                            ? 'bg-white dark:bg-zinc-900'
                            : 'bg-zinc-50/80 dark:bg-zinc-800/40'
                        }
                      >
                        <td className="py-2 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-400 border-r border-zinc-200 dark:border-zinc-800">
                          {row.category}
                        </td>
                        <td className="py-2 px-3 font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100/70 dark:bg-zinc-800/60 border-r border-zinc-200 dark:border-zinc-800">
                          {row.field}
                        </td>
                        <td className="py-2 px-3 font-medium text-zinc-900 dark:text-zinc-100">
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 1B: Preliminary Discovery Responses */}
            <div className="p-4">
              <div className="bg-zinc-900 text-white px-3.5 py-2.5 rounded-t-lg text-xs font-mono font-bold tracking-wide flex flex-wrap items-center justify-between gap-2">
                <span>
                  SECTION 1B: PRELIMINARY DISCOVERY RESPONSES ({answeredPrelimCount} ANSWERED QUESTIONS)
                </span>
                <span className="text-emerald-400">
                  Date Generated: {workbookData.dateGenerated}
                </span>
              </div>
              <div className="overflow-x-auto border border-t-0 border-zinc-300 dark:border-zinc-700 rounded-b-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-zinc-800 text-white font-mono text-[11px]">
                      <th className="py-2.5 px-3 border-r border-zinc-700 w-56">
                        Discovery Stage
                      </th>
                      <th className="py-2.5 px-3 border-r border-zinc-700 w-24 text-center">
                        Question ID
                      </th>
                      <th className="py-2.5 px-3 border-r border-zinc-700 min-w-[300px]">
                        Preliminary Discovery Question
                      </th>
                      <th className="py-2.5 px-3 min-w-[340px] bg-emerald-950 text-emerald-200">
                        Requester Response
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {workbookData.preliminaryRows.map((r, idx) => (
                      <tr
                        key={r.code}
                        className={
                          idx % 2 === 0
                            ? 'bg-white dark:bg-zinc-900'
                            : 'bg-zinc-50/70 dark:bg-zinc-800/30'
                        }
                      >
                        <td className="py-2.5 px-3 font-medium text-zinc-700 dark:text-zinc-300 border-r border-zinc-200 dark:border-zinc-800 align-top">
                          {r.stageLabel}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[11px] text-zinc-600 dark:text-zinc-400 text-center border-r border-zinc-200 dark:border-zinc-800 align-top">
                          {r.code}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-zinc-900 dark:text-zinc-100 border-r border-zinc-200 dark:border-zinc-800 align-top leading-relaxed">
                          {r.questionText}
                        </td>
                        <td className="py-2.5 px-3 font-semibold bg-emerald-50/90 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200 align-top leading-relaxed">
                          {r.selectedResponse}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          /* SHEET 2: Security Checklist (Requester Responses Only) */
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {/* Section 2A: Detailed Security Checklist Responses */}
            <div className="p-4">
              <div className="bg-zinc-900 text-white px-3.5 py-2.5 rounded-t-lg text-xs font-mono font-bold tracking-wide flex flex-wrap items-center justify-between gap-2">
                <span>
                  SECTION 2A: DETAILED SECURITY CHECKLIST RESPONSES ({answeredSecurityCount} ANSWERED CHECKLIST ITEMS)
                </span>
                <span className="text-emerald-400">
                  Date Generated: {workbookData.dateGenerated}
                </span>
              </div>
              <div className="overflow-x-auto border border-t-0 border-zinc-300 dark:border-zinc-700 rounded-b-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-zinc-800 text-white font-mono text-[11px]">
                      <th className="py-2.5 px-3 border-r border-zinc-700 w-56">
                        Security Domain
                      </th>
                      <th className="py-2.5 px-3 border-r border-zinc-700 w-24 text-center">
                        Question ID
                      </th>
                      <th className="py-2.5 px-3 border-r border-zinc-700 min-w-[300px]">
                        Security Checklist Question
                      </th>
                      <th className="py-2.5 px-3 min-w-[340px] bg-emerald-950 text-emerald-200">
                        Requester Response
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {workbookData.securityQuestionnaireRows.map((r, idx) => (
                      <tr
                        key={r.code}
                        className={
                          idx % 2 === 0
                            ? 'bg-white dark:bg-zinc-900'
                            : 'bg-zinc-50/70 dark:bg-zinc-800/30'
                        }
                      >
                        <td className="py-2.5 px-3 font-medium text-zinc-700 dark:text-zinc-300 border-r border-zinc-200 dark:border-zinc-800 align-top">
                          {r.moduleTitle}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[11px] text-zinc-600 dark:text-zinc-400 text-center border-r border-zinc-200 dark:border-zinc-800 align-top">
                          {r.code}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-zinc-900 dark:text-zinc-100 border-r border-zinc-200 dark:border-zinc-800 align-top leading-relaxed">
                          {r.questionText}
                        </td>
                        <td className="py-2.5 px-3 font-semibold bg-emerald-50/90 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200 align-top leading-relaxed">
                          {r.selectedResponse}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 2B: Network Firewall Matrix on Sheet 2 (Only if populated) */}
            {sar.tables.firewall_rules.length > 0 && (
              <div className="p-4 bg-zinc-50/60 dark:bg-zinc-950/40">
                <div className="border border-zinc-300 dark:border-zinc-700 rounded-lg overflow-hidden bg-white dark:bg-zinc-900">
                  <div className="bg-zinc-900 text-white px-3.5 py-2 text-xs font-mono font-bold">
                    SECTION 2B: NETWORK &amp; FIREWALL PORT MATRIX ({sar.tables.firewall_rules.length} RULES)
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-zinc-800 text-white font-mono text-[11px]">
                          <th className="py-2 px-3 border-r border-zinc-700">Environment &amp; Direction</th>
                          <th className="py-2 px-3 border-r border-zinc-700">Port / Protocol</th>
                          <th className="py-2 px-3 border-r border-zinc-700">Source IP / CIDR</th>
                          <th className="py-2 px-3 border-r border-zinc-700">Destination IP / CIDR</th>
                          <th className="py-2 px-3">Business Purpose</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {sar.tables.firewall_rules.map((f) => (
                          <tr key={f.id}>
                            <td className="py-2 px-3 font-semibold border-r border-zinc-200 dark:border-zinc-800">
                              {f.environment} ({f.direction})
                            </td>
                            <td className="py-2 px-3 font-mono border-r border-zinc-200 dark:border-zinc-800">
                              {f.port} / {f.protocol}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] border-r border-zinc-200 dark:border-zinc-800">
                              {f.source}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] border-r border-zinc-200 dark:border-zinc-800">
                              {f.destination}
                            </td>
                            <td className="py-2 px-3 text-zinc-600 dark:text-zinc-400">
                              {f.purpose}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Section 2C: API Endpoints & System Integrations on Sheet 2 (Only if populated) */}
            {(sar.tables.api_endpoints.length > 0 || sar.tables.integrations.length > 0) && (
              <div className="p-4 bg-zinc-50/60 dark:bg-zinc-950/40">
                <div className="border border-zinc-300 dark:border-zinc-700 rounded-lg overflow-hidden bg-white dark:bg-zinc-900">
                  <div className="bg-zinc-900 text-white px-3.5 py-2 text-xs font-mono font-bold">
                    SECTION 2C: API ENDPOINTS &amp; SYSTEM INTEGRATIONS ({sar.tables.api_endpoints.length + sar.tables.integrations.length} ROWS)
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-zinc-800 text-white font-mono text-[11px]">
                          <th className="py-2 px-3 border-r border-zinc-700">Integration Type</th>
                          <th className="py-2 px-3 border-r border-zinc-700">Authentication / Channel</th>
                          <th className="py-2 px-3 border-r border-zinc-700">Endpoint URI / Counterparty System</th>
                          <th className="py-2 px-3 border-r border-zinc-700">Network Exposure / Data Shared</th>
                          <th className="py-2 px-3">Classification / Frequency</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                        {sar.tables.api_endpoints.map((a) => (
                          <tr key={a.id}>
                            <td className="py-2 px-3 font-semibold border-r border-zinc-200 dark:border-zinc-800">
                              API Endpoint ({a.method})
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] border-r border-zinc-200 dark:border-zinc-800">
                              {a.authType}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] border-r border-zinc-200 dark:border-zinc-800">
                              {a.name}
                            </td>
                            <td className="py-2 px-3 border-r border-zinc-200 dark:border-zinc-800">
                              {a.exposure}
                            </td>
                            <td className="py-2 px-3 text-zinc-600 dark:text-zinc-400">
                              {a.dataClassification}
                            </td>
                          </tr>
                        ))}
                        {sar.tables.integrations.map((i) => (
                          <tr key={i.id}>
                            <td className="py-2 px-3 font-semibold border-r border-zinc-200 dark:border-zinc-800">
                              System Integration ({i.direction})
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] border-r border-zinc-200 dark:border-zinc-800">
                              {i.channel}
                            </td>
                            <td className="py-2 px-3 font-semibold border-r border-zinc-200 dark:border-zinc-800">
                              {i.counterparty}
                            </td>
                            <td className="py-2 px-3 border-r border-zinc-200 dark:border-zinc-800">
                              {i.dataShared}
                            </td>
                            <td className="py-2 px-3 text-zinc-600 dark:text-zinc-400">
                              {i.frequency}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2 p-3 border-t border-[var(--border-hairline)]">
          {([['sheet1', '2. Discovery routing'], ['sheet2', '3. Security checklist'], ['mapping', '4. Checklist map']] as const).map(([id, label]) => <button type="button" className="workbook-pattern-tab" key={id} aria-pressed={activeExcelSheet === id} onClick={() => setActiveExcelSheet(id)}>{label}</button>)}
        </div>
      </div>

      {/* 1. CONTRADICTION & CONSISTENCY CHECKS */}
      {contradictions.length > 0 && (
        <div className="p-6 rounded-xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-600" />
              <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white">
                Consistency Checks ({contradictions.length})
              </h2>
            </div>
            <span className="text-xs font-mono text-zinc-500">
              Update your answer or record an explanation to proceed
            </span>
          </div>

          <div className="space-y-3">
            {contradictions.map((c) => {
              const existingOverride: ContradictionOverride | undefined =
                sar.contradictionOverrides[c.id];
              return (
                <div
                  key={c.id}
                  className="p-4 rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-950/20"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono font-bold text-amber-800 dark:text-amber-300">
                        {c.severity.toUpperCase()}
                      </div>
                      <h3 className="font-display font-semibold text-sm text-zinc-900 dark:text-white mt-0.5">
                        {c.title}
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-1">
                        {c.explanation}
                      </p>
                    </div>
                    {!isSubmitted && (
                      <button
                        type="button"
                        onClick={() =>
                          handleJumpToContradictionQuestion(c.involvedQuestions[0], c.moduleCode)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer shrink-0 hover:bg-zinc-50 transition-colors"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Review Question</span>
                      </button>
                    )}
                  </div>

                  {existingOverride ? (
                    <div className="mt-3 pt-2.5 border-t border-amber-200/70 dark:border-amber-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        <strong>Explanation Recorded:</strong>{' '}
                        &ldquo;{existingOverride.justification}&rdquo;
                      </span>
                    </div>
                  ) : (
                    !isSubmitted && (
                      <div className="mt-3 pt-3 border-t border-amber-200/70 dark:border-amber-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          value={overrideDrafts[c.id] || ''}
                          onChange={(e) =>
                            setOverrideDrafts({ ...overrideDrafts, [c.id]: e.target.value })
                          }
                          placeholder="Enter alternative security measure or architectural reason to override this warning..."
                          className="flex-1 px-3 py-1.5 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-zinc-900 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const note =
                              (overrideDrafts[c.id] || '').trim() ||
                              'Compensating network segmentation verified with SAR analyst.';
                            onOverrideContradiction(c.id, note);
                          }}
                          className="px-3.5 py-1.5 rounded bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
                        >
                          Acknowledge &amp; Override
                        </button>
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}



    </div>
  );
};
