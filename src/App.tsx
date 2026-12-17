import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Lock,
  Menu,
  Moon,
  RotateCcw,
  Search,
  ShieldCheck,
  Shuffle,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import { ApiConfigDialog } from './components/ApiConfigDialog';
import { ArchitectureFlowView } from './components/ArchitectureFlowView';
import { DetailedModulesView } from './components/DetailedModulesView';
import {
  smoothScrollToY,
} from './components/CyberScrollTrace';
import { PreliminaryChecklistView } from './components/PreliminaryChecklistView';
import { WorkflowNav } from './components/WorkflowNav';
import { ReviewAndSubmitView } from './components/ReviewAndSubmitView';
import { useLLMConfig } from './hooks/useLlmConfig';
import {
  DEFAULT_DEFINITION_VERSION,
  USER_PERSONAS,
} from './shared/definitions';
import {
  generateExcelWorkbookXML,
  sanitizeFilename,
} from './shared/exportGenerator';
import { PROVIDER_MODELS } from './shared/llmConfig';
import { globalPatternLearningStore } from './shared/patternLearningEngine';
import {
  evaluateFlowGates,
  evaluateSAR,
  redactSensitivePatterns,
} from './shared/rulesEngine';
import {
  clearBrowserSessionForRequester,
  computeBrowserSha256,
  fillRandomSampleSessionForRequester,
  loadBrowserSessionForRequester,
  purgeLegacyPersistentStorage,
  saveBrowserSessionForRequester,
} from './shared/seedData';
import {
  AnswerEntry,
  DefinitionVersion,
  ModuleCode,
  RepeaterTablesData,
  RequestBasicsData,
  SARRecord,
  SarAiSummaryResult,
  UserPersona,
} from './shared/types';

type ActiveView =
  | 'basics'
  | 'preliminary'
  | 'modules'
  | 'flow'
  | 'review';

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  tone: 'default' | 'success' | 'warning';
  actionLabel?: string;
  onAction?: () => void;
}

const IST_TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function getFormattedISTTime(): string {
  return IST_TIME_FORMATTER.format(new Date()) + ' IST';
}

function scrollToPageTop(): void {
  if (typeof window === 'undefined') return;
  smoothScrollToY(0, 200);
}

export default function App() {
  const [currentPersona] = useState<UserPersona>(USER_PERSONAS[0]);
  const [activeSar, setActiveSar] = useState<SARRecord>(() =>
    loadBrowserSessionForRequester(USER_PERSONAS[0])
  );
  // Restore legacy sessions into the merged discovery workflow and enforce gates.
  const [activeView, setActiveView] = useState<ActiveView>(() => {
    const gates = evaluateFlowGates(activeSar);
    if (!gates.canAccessModules) return 'preliminary';
    if (activeSar.lastActiveScreen === 'review' && !gates.canAccessReview) return 'modules';
    if (
      activeSar.lastActiveScreen === 'modules' ||
      activeSar.lastActiveScreen === 'preliminary' ||
      activeSar.lastActiveScreen === 'flow' ||
      activeSar.lastActiveScreen === 'review' ||
      activeSar.lastActiveScreen === 'basics'
    ) {
      return activeSar.lastActiveScreen === 'basics' ? 'preliminary' : activeSar.lastActiveScreen;
    }
    return 'preliminary';
  });
  const [activePrelimStage, setActivePrelimStage] = useState<number>(2);
  const [activeModuleCode, setActiveModuleCode] = useState<ModuleCode>('M1');
  const [sampleVariantCounter, setSampleVariantCounter] = useState<number>(0);

  const [activeDefinition] = useState<DefinitionVersion>(
    DEFAULT_DEFINITION_VERSION
  );
  const [definitions] = useState<DefinitionVersion[]>([
    DEFAULT_DEFINITION_VERSION,
  ]);

  const [lastSavedTime, setLastSavedTime] = useState<string>(() => getFormattedISTTime());
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem('sar_theme_mode') === 'dark';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [isScrolled, setIsScrolled] = useState<boolean>(false);

  // Modals, Notices & In-App Pop-Up Toasts
  const { config: llmConfig, save: saveLlmConfig, clear: clearLlmConfig } = useLLMConfig();
  const [llmConfigOpen, setLlmConfigOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [scopeChangeNotice, setScopeChangeNotice] = useState<{
    added: ModuleCode[];
    removed: ModuleCode[];
    previousAnswer?: { questionId: string; value: unknown };
  } | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const llmProviderLabel = llmConfig
    ? (() => {
        const found = PROVIDER_MODELS.openai.find((m) => m.id === llmConfig.model);
        return found ? `OpenAI · ${found.label}` : 'OpenAI';
      })()
    : null;

  const pushToast = useCallback(
    (
      title: string,
      message: string,
      tone: 'default' | 'success' | 'warning' = 'default',
      actionLabel?: string,
      onAction?: () => void
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        { id, title, message, tone, actionLabel, onAction },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Toggle dark class on root html and persist preference in sessionStorage
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.sessionStorage.setItem('sar_theme_mode', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  // Purge any legacy localStorage keys on mount so only ephemeral sessionStorage is used
  useEffect(() => {
    purgeLegacyPersistentStorage();
  }, []);

  // Global keyboard shortcut Cmd/Ctrl + K for Command Palette
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Pattern navigation owns its canvas scroll; only review screens reset the page.
  useEffect(() => {
    if (activeView !== 'preliminary') scrollToPageTop();
  }, [activeView, activeModuleCode]);

  // Track scroll position for seamless top header borderless blending (RAF throttled for 120fps smoothness)
  useEffect(() => {
    let rafId: number | null = null;
    let lastScrolled = window.scrollY > 8;
    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const currentScrolled = window.scrollY > 8;
        if (currentScrolled !== lastScrolled) {
          lastScrolled = currentScrolled;
          setIsScrolled(currentScrolled);
        }
      });
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const activeSarRef = useRef<SARRecord>(activeSar);
  activeSarRef.current = activeSar;
  const saveTimerRef = useRef<number | null>(null);

  const getPinnedDefinition = useCallback(
    (sar: SARRecord): DefinitionVersion => {
      return (
        definitions.find((d) => d.versionId === sar.pinnedVersionId) || activeDefinition
      );
    },
    [definitions, activeDefinition]
  );

  const pinnedDefinition = useMemo(
    () => getPinnedDefinition(activeSar),
    [getPinnedDefinition, activeSar.pinnedVersionId]
  );

  const activeFlowGates = useMemo(
    () => evaluateFlowGates(activeSar, pinnedDefinition),
    [activeSar, pinnedDefinition]
  );

  // Flush any pending debounced sessionStorage write on page hide/unload
  useEffect(() => {
    const flushPendingSave = () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        saveBrowserSessionForRequester(currentPersona, activeSarRef.current);
      }
    };
    window.addEventListener('pagehide', flushPendingSave);
    window.addEventListener('beforeunload', flushPendingSave);
    return () => {
      flushPendingSave();
      window.removeEventListener('pagehide', flushPendingSave);
      window.removeEventListener('beforeunload', flushPendingSave);
    };
  }, [currentPersona]);

  // Persist current requester's progress in browser storage safely (debounced option for rapid typing)
  const persistSessionSar = useCallback(
    (nextSar: SARRecord, personaOverride?: UserPersona, debounceStorage = false) => {
      const targetPersona = personaOverride || currentPersona;
      activeSarRef.current = nextSar;
      setActiveSar(nextSar);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      if (debounceStorage) {
        saveTimerRef.current = window.setTimeout(() => {
          saveTimerRef.current = null;
          saveBrowserSessionForRequester(targetPersona, activeSarRef.current);
          setLastSavedTime(getFormattedISTTime());
        }, 160);
      } else {
        saveBrowserSessionForRequester(targetPersona, nextSar);
        setLastSavedTime(getFormattedISTTime());
      }
    },
    [currentPersona]
  );

  // Fill realistic sample details in every step & jump to 2-Sheet Excel Review
  const handleFillRandomSample = () => {
    const nextVariant = sampleVariantCounter + 1;
    setSampleVariantCounter(nextVariant);
    const populated = fillRandomSampleSessionForRequester(currentPersona, nextVariant);
    activeSarRef.current = populated;
    setActiveSar(populated);
    setActivePrelimStage(2);
    setActiveModuleCode('M1');
    setScopeChangeNotice(null);
    setMobileMenuOpen(false);
    setActiveView('preliminary');
    setLastSavedTime(getFormattedISTTime());
    pushToast(
      `All Steps Populated (${populated.displayId})`,
      'Loaded an example. Explore its discovery, security review, architecture and reports.',
      'success'
    );
  };

  // Reset / Clear Current Temporary Browser Session
  const handleResetCurrentSession = () => {
    const fresh = clearBrowserSessionForRequester(currentPersona);
    activeSarRef.current = fresh;
    setActiveSar(fresh);
    setActivePrelimStage(2);
    setActiveModuleCode('M1');
    setScopeChangeNotice(null);
    setMobileMenuOpen(false);
    setActiveView('preliminary');
    setLastSavedTime(getFormattedISTTime());
    pushToast(
      'Session Reset',
      'Cleared temporary browser progress. Ready for a fresh ServiceNow SAR intake.',
      'success'
    );
  };

  const handleNavigatePhase = (sar: SARRecord, explicitScreen?: string) => {
    setMobileMenuOpen(false);
    scrollToPageTop();
    const gates = evaluateFlowGates(sar, getPinnedDefinition(sar));

    if (sar.status === 'submitted') {
      setActiveView('review');
      return;
    }

    const targetScreen = explicitScreen || sar.lastActiveScreen || 'preliminary';
    if (targetScreen !== 'preliminary' && !gates.basicsComplete) {
      pushToast('Complete request context', gates.missingBasicsFields.join(' · '), 'warning');
      setActiveView('preliminary');
      return;
    }

    if (targetScreen === 'review') {
      if (gates.canAccessReview) {
        setActiveView('review');
      } else if (gates.canAccessModules) {
        pushToast(
          'Step 4 Locked',
          `${gates.missingDetailedQuestions.length} checklist questions remaining before Review & Export.`,
          'warning'
        );
        setActiveModuleCode(gates.missingDetailedQuestions[0]?.moduleId || 'M1');
        setActiveView('modules');
      } else if (gates.canAccessPreliminary) {
        pushToast(
          'Step 4 Locked',
          `Complete Preliminary Discovery (${gates.missingPreliminaryCodes.length} remaining) first.`,
          'warning'
        );
        setActivePrelimStage(gates.maxUnlockedStage);
        setActiveView('preliminary');
      } else {
        pushToast(
          'Project context required',
          `Complete ${gates.missingBasicsFields.length} required fields in Request context first.`,
          'warning'
        );
        setActiveView('preliminary');
      }
      return;
    }

    if (targetScreen === 'flow') {
      if (gates.canAccessModules) {
        setActiveView('flow');
      } else if (gates.canAccessPreliminary) {
        pushToast(
          'Step 3 Locked',
          `Complete Preliminary Discovery (${gates.missingPreliminaryCodes.length} remaining) to view Architecture Flow.`,
          'warning'
        );
        setActivePrelimStage(gates.maxUnlockedStage);
        setActiveView('preliminary');
      } else {
        pushToast(
          'Project context required',
          `Complete ${gates.missingBasicsFields.length} required fields in Request context first.`,
          'warning'
        );
        setActiveView('preliminary');
      }
      return;
    }

    if (targetScreen === 'modules') {
      if (gates.canAccessModules) {
        const activeModCodes = new Set(
          (sar.evaluation?.activeModules || []).map((m) => m.code)
        );
        const preferredMod =
          sar.lastActiveModule && activeModCodes.has(sar.lastActiveModule)
            ? sar.lastActiveModule
            : (sar.evaluation?.activeModules || []).find((m) => m.code !== 'M0')?.code || 'M1';
        setActiveModuleCode(preferredMod);
        setActiveView('modules');
      } else if (gates.canAccessPreliminary) {
        pushToast(
          'Step 2 Locked',
          `Complete Preliminary Discovery (${gates.missingPreliminaryCodes.length} remaining) to unlock Checklist.`,
          'warning'
        );
        setActivePrelimStage(gates.maxUnlockedStage);
        setActiveView('preliminary');
      } else {
        pushToast(
          'Project context required',
          `Complete ${gates.missingBasicsFields.length} required fields in Request context first.`,
          'warning'
        );
        setActiveView('preliminary');
      }
      return;
    }

    if (targetScreen === 'preliminary') {
      if (gates.canAccessPreliminary) {
        const requestedStage =
          Math.max(1, Math.min(4, sar.lastActiveStage || 1, gates.maxUnlockedStage));
        setActivePrelimStage(requestedStage);
        setActiveView('preliminary');
      } else {
        pushToast(
          'Complete project context',
          `Complete ${gates.missingBasicsFields.length} required fields in Request context first.`,
          'warning'
        );
        setActiveView('preliminary');
      }
      return;
    }

    setActiveView('preliminary');
  };

  const handleUpdateBasics = (patch: Partial<RequestBasicsData>) => {
    const currentSar = activeSarRef.current;
    const nextBasics = { ...currentSar.basics, ...patch };
    const now = new Date().toISOString();

    const nextSar: SARRecord = {
      ...currentSar,
      basics: nextBasics,
      answers: currentSar.answers,
      evaluation: currentSar.evaluation,
      updatedBy: currentPersona.name,
      updatedAt: now,
      lastActiveScreen: 'preliminary',
    };
    persistSessionSar(nextSar, undefined, true);
  };

  const handleAnswerQuestion = (
    questionId: string,
    value: unknown,
    extra?: { comment?: string; naReason?: string; unknownOwner?: string; unknownNote?: string }
  ) => {
    const currentSar = activeSarRef.current;
    const def = getPinnedDefinition(currentSar);
    const prevModules = new Set(currentSar.evaluation?.activeModules.map((m) => m.code) || []);
    const previousAnswerVal = currentSar.answers[questionId]?.value;
    const existing = currentSar.answers[questionId];

    const sanitizedValue =
      typeof value === 'string' ? redactSensitivePatterns(value).slice(0, 2000) : value;
    const rawComment = extra?.comment !== undefined ? extra.comment : existing?.comment;
    const sanitizedComment = rawComment
      ? redactSensitivePatterns(rawComment).slice(0, 1000)
      : undefined;
    const sanitizedNaReason = extra?.naReason
      ? redactSensitivePatterns(extra.naReason).slice(0, 600)
      : undefined;
    const sanitizedUnknownOwner = extra?.unknownOwner
      ? redactSensitivePatterns(extra.unknownOwner).slice(0, 120)
      : undefined;
    const sanitizedUnknownNote = extra?.unknownNote
      ? redactSensitivePatterns(extra.unknownNote).slice(0, 600)
      : undefined;

    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const historyItem = {
      value: sanitizedValue,
      comment: sanitizedComment,
      naReason: sanitizedNaReason,
      unknownOwner: sanitizedUnknownOwner,
      unknownNote: sanitizedUnknownNote,
      updatedBy: currentPersona.name,
      updatedAt: now,
    };

    // Coalesce rapid keystrokes within 1.5s on the same question so typing doesn't bloat history
    const prevHistory = existing?.history || [];
    const lastHistoryItem = prevHistory[prevHistory.length - 1];
    const isRapidTyping =
      lastHistoryItem &&
      nowMs - new Date(lastHistoryItem.updatedAt).getTime() < 1500;
    const nextHistory = existing
      ? isRapidTyping
        ? [...prevHistory.slice(0, -1), historyItem]
        : [...prevHistory.slice(-19), historyItem]
      : [historyItem];

    const draftAnswers: Record<string, AnswerEntry> = {
      ...currentSar.answers,
      [questionId]: {
        questionId,
        value: sanitizedValue,
        state: 'active' as const,
        comment: sanitizedComment,
        naReason: sanitizedNaReason,
        unknownOwner: sanitizedUnknownOwner,
        unknownNote: sanitizedUnknownNote,
        updatedBy: currentPersona.name,
        updatedAt: now,
        history: nextHistory,
      },
    };

    // Single-pass topological evaluation determines all active modules and visible questions
    const nextEvaluation = evaluateSAR(
      draftAnswers,
      currentSar.tables,
      currentSar.manualCategories,
      def
    );
    const activeModSet = new Set(nextEvaluation.activeModules.map((m) => m.code));
    const visibleQSet = new Set(nextEvaluation.visibleQuestionIds);
    const qDefMap = new Map(def.questions.map((q) => [q.id, q]));

    const nextAnswers: Record<string, AnswerEntry> = {};
    for (const [qId, ans] of Object.entries(draftAnswers)) {
      const qDef = qDefMap.get(qId);
      if (!qDef) {
        nextAnswers[qId] = ans;
        continue;
      }
      const shouldBeActive =
        qDef.stage !== undefined
          ? visibleQSet.has(qId)
          : activeModSet.has(qDef.moduleId) && visibleQSet.has(qId);
      const targetState = shouldBeActive ? 'active' : 'inactive';
      nextAnswers[qId] = ans.state === targetState ? ans : { ...ans, state: targetState };
    }

    const addedMods = Array.from(activeModSet).filter((c) => !prevModules.has(c));
    const removedMods = Array.from(prevModules).filter((c) => !activeModSet.has(c));

    // Keep activeModuleCode valid if dynamic scope changes removed the selected module
    let nextActiveModuleCode = activeModuleCode;
    if (!activeModSet.has(activeModuleCode)) {
      const firstActiveChecklist = nextEvaluation.activeModules.find(
        (m) => m.code !== 'M0' && m.code !== 'M17'
      );
      nextActiveModuleCode = firstActiveChecklist?.code || 'M1';
      setActiveModuleCode(nextActiveModuleCode);
    }

    if (addedMods.length > 0 || removedMods.length > 0) {
      setScopeChangeNotice({
        added: addedMods,
        removed: removedMods,
        previousAnswer: { questionId, value: previousAnswerVal },
      });
      const summaryParts: string[] = [];
      if (addedMods.length > 0) summaryParts.push(`${addedMods.length} section(s) added`);
      if (removedMods.length > 0) {
        summaryParts.push(`${removedMods.length} section(s) removed (answers preserved)`);
      }
      if (activeView !== 'preliminary') pushToast(
        'Checklist Scope Updated',
        summaryParts.join(' · '),
        'default',
        'Undo',
        () => {
          setScopeChangeNotice(null);
          handleAnswerQuestion(questionId, previousAnswerVal);
        }
      );
    }

    const nextSar: SARRecord = {
      ...currentSar,
      answers: nextAnswers,
      evaluation: nextEvaluation,
      updatedBy: currentPersona.name,
      updatedAt: now,
      lastActiveScreen: activeView,
      lastActiveStage: activePrelimStage,
      lastActiveModule: nextActiveModuleCode,
    };

    const shouldDebounceStorage =
      extra?.comment !== undefined ||
      (typeof value === 'string' && qDefMap.get(questionId)?.answerType === 'long_text');
    persistSessionSar(nextSar, undefined, shouldDebounceStorage);
  };

  const handleUndoScopeChange = () => {
    if (!scopeChangeNotice?.previousAnswer) return;
    const { questionId, value } = scopeChangeNotice.previousAnswer;
    setScopeChangeNotice(null);
    handleAnswerQuestion(questionId, value);
    pushToast('Scope Change Reverted', 'Restored your previous response.', 'default');
  };

  const handleUpdateTables = (tables: RepeaterTablesData) => {
    const currentSar = activeSarRef.current;
    const def = getPinnedDefinition(currentSar);
    const nextEval = evaluateSAR(currentSar.answers, tables, currentSar.manualCategories, def);
    const nextSar: SARRecord = {
      ...currentSar,
      tables,
      evaluation: nextEval,
      updatedBy: currentPersona.name,
      updatedAt: new Date().toISOString(),
    };
    persistSessionSar(nextSar);
  };

  const handleOverrideContradiction = (warningId: string, justification: string) => {
    const nextOverrides = {
      ...activeSar.contradictionOverrides,
      [warningId]: {
        warningId,
        acknowledgedBy: currentPersona.name,
        acknowledgedAt: new Date().toISOString(),
        justification,
      },
    };
    const nextSar: SARRecord = {
      ...activeSar,
      contradictionOverrides: nextOverrides,
      updatedAt: new Date().toISOString(),
    };
    persistSessionSar(nextSar);
    pushToast(
      'Explanation Recorded',
      `Explanation saved for review.`,
      'success'
    );
  };

  const handleSaveAiSummary = useCallback(
    (aiSummary: SarAiSummaryResult) => {
      setActiveSar((prev) => {
        const nextSar: SARRecord = {
          ...prev,
          aiSummary,
          updatedBy: currentPersona.name,
          updatedAt: new Date().toISOString(),
        };
        saveBrowserSessionForRequester(currentPersona, nextSar);
        return nextSar;
      });
      setLastSavedTime(getFormattedISTTime());
    },
    [currentPersona]
  );

  const handleSubmitSAR = async () => {
    const def = getPinnedDefinition(activeSar);
    const gates = evaluateFlowGates(activeSar, def);
    if (!gates.canSubmit) {
      const msg =
        gates.blockingReasons[0] ||
        'Submission blocked: Please complete all mandatory questions first.';
      pushToast('Submission Blocked', msg, 'warning');
      return;
    }

    const now = new Date().toISOString();
    const sha256 = await computeBrowserSha256(activeSar);
    const activeModuleCodes = activeSar.evaluation?.activeModules.map((m) => m.code) || [
      'M0',
      'M17',
    ];

    const lockedSar: SARRecord = {
      ...activeSar,
      status: 'submitted',
      submittedAt: now,
      submittedBy: currentPersona.name,
      updatedAt: now,
      submissionSha256: sha256,
      lastActiveScreen: 'submitted',
      reports: [
        ...activeSar.reports,
        {
          id: `rep-${Date.now()}`,
          revisionNo: activeSar.revisionNo,
          generatedAt: now,
          generatedBy: currentPersona.name,
          sha256,
          versionId: activeSar.pinnedVersionId,
          summaryText: `Official Revision ${activeSar.revisionNo} Package`,
        },
      ],
      revisionHistory: [
        ...activeSar.revisionHistory,
        {
          revisionNo: activeSar.revisionNo,
          submittedAt: now,
          submittedBy: currentPersona.name,
          sha256,
          basics: JSON.parse(JSON.stringify(activeSar.basics)),
          answers: JSON.parse(JSON.stringify(activeSar.answers)),
          tables: JSON.parse(JSON.stringify(activeSar.tables)),
          activeModuleCodes,
        },
      ],
    };

    persistSessionSar(lockedSar);

    // Synchronously learn the submitted SAR pattern in the background (strictly status === 'submitted')
    globalPatternLearningStore.ingestSubmittedSar(lockedSar, def);
    fetch('/api/patterns/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sar: lockedSar }),
    }).catch(() => {
      // Offline/local fallback already updated via globalPatternLearningStore
    });

    pushToast(
      `${lockedSar.displayId} Submitted Successfully`,
      `Your Security Architecture Review has been locked (SHA-256: ${sha256.slice(0, 12)}...) and is ready for Excel export.`,
      'success'
    );
  };

  const handleReopenAsRevision = (reason: string) => {
    const prevRev = activeSar.revisionNo;
    const reopened: SARRecord = {
      ...activeSar,
      revisionNo: prevRev + 1,
      status: 'draft',
      updatedAt: new Date().toISOString(),
      updatedBy: currentPersona.name,
      lastActiveScreen: 'preliminary',
      changeSummaryBanner: `Reopened from Revision ${prevRev}. Reason: "${reason}". Prior Revision ${prevRev} snapshot is preserved for comparison.`,
    };
    persistSessionSar(reopened);
    pushToast(
      `Reopened as Revision ${reopened.revisionNo}`,
      `Previous Revision ${prevRev} snapshot preserved for comparison.`,
      'default'
    );
  };

  const handleExportExcel = (sar: SARRecord) => {
    const def = getPinnedDefinition(sar);
    const gates = evaluateFlowGates(sar, def);
    if (!gates.canAccessReview) {
      pushToast('Complete mandatory checklist items', gates.blockingReasons.join(' '), 'warning');
      if (gates.missingDetailedQuestions.length) {
        setActiveModuleCode(gates.missingDetailedQuestions[0].moduleId);
        setActiveView('modules');
      } else setActiveView('preliminary');
      return;
    }
    const xml = generateExcelWorkbookXML(sar, def);
    const blob = new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeFilename(
      `${sar.displayId}_Rev${sar.revisionNo}_SAR_Pattern_Review.xls`
    );
    a.click();
    URL.revokeObjectURL(url);

    pushToast(
      'Security Pattern Workbook Exported',
      `Downloaded ${sar.displayId} Excel report with four linked sheets: security pattern, discovery selections, security checklist and checklist map.`,
      'success'
    );
  };

  const readinessLabel =
    activeSar.status === 'submitted'
      ? '100% Locked'
      : `${activeSar.evaluation?.completionPercentage || 0}% Ready`;

  return (
    <div className={`app-shell ${activeView === 'preliminary' ? 'app-discovery' : ''} min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]`}>
      {/* TOP NAVIGATION BAR (Streamlined & Clean with Seamless Continuous Checked Pattern) */}
      <header
        className={`sar-navbar sticky top-0 z-40 bg-studio-grid bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md transition-all duration-200 ${
          isScrolled
            ? 'border-b border-zinc-200/80 dark:border-zinc-800 shadow-2xs'
            : 'border-b border-transparent'
        }`}
      >
        <div className="w-full max-w-[1560px] mx-auto flex items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 lg:px-6 py-2.5 sm:py-3">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigatePhase(activeSar, 'basics')}
              className="font-display text-base sm:text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2.5"
            >
              <span
                aria-hidden="true"
                className="sar-brand-logo w-9 h-9 sm:w-10 sm:h-10 rounded-full inline-flex items-center justify-center shrink-0"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5.5 h-5.5 sm:w-6 sm:h-6"
                >
                  <rect
                    x="1.35"
                    y="1.35"
                    width="21.3"
                    height="21.3"
                    rx="1"
                    stroke="currentColor"
                    strokeWidth="1.85"
                  />
                  <rect
                    x="4.4"
                    y="4.4"
                    width="15.2"
                    height="15.2"
                    rx="0.6"
                    stroke="currentColor"
                    strokeWidth="1.45"
                  />
                  <rect x="6.7" y="6.7" width="10.6" height="2.45" rx="0.35" fill="currentColor" />
                  <rect x="6.7" y="10.75" width="7.1" height="2.45" rx="0.35" fill="currentColor" />
                  <rect x="6.7" y="14.8" width="3.45" height="2.45" rx="0.35" fill="currentColor" />
                </svg>
              </span>
              <span>SAR ASSIST</span>
            </button>
          </div>

          {/* Zone 2: Actions & Controls — Configure LLM, Sample & Excel, Reset Blank & Theme Toggle */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Configure LLM Button */}
            <button
              type="button"
              onClick={() => setLlmConfigOpen(true)}
              title={llmProviderLabel ?? 'Configure OpenAI LLM API Key (Session Memory Only)'}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {llmConfig ? (
                <>
                  <Check className="w-3 h-3 text-zinc-900 dark:text-zinc-100 shrink-0" />
                  <span className="hidden xl:inline">{llmProviderLabel}</span>
                  <span className="xl:hidden">LLM</span>
                </>
              ) : (
                <>
                  <Zap className="w-3 h-3 text-zinc-700 dark:text-zinc-300 shrink-0" />
                  <span className="hidden sm:inline">Configure LLM</span>
                  <span className="sm:hidden">LLM</span>
                </>
              )}
            </button>

            {/* Load Example Button */}
            <button
              type="button"
              onClick={handleFillRandomSample}
              title="Load a complete reference SAR example"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-900 dark:text-white bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Load Example</span>
              <span className="xl:hidden">Example</span>
            </button>

            {/* Reset Form Button — Always Visible */}
            <button
              type="button"
              onClick={handleResetCurrentSession}
              title="Clear form and start a fresh blank SAR request"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-300 dark:border-zinc-700 rounded-full shadow-2xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Form</span>
            </button>

            {/* Dark / Light Theme Toggle — Always Visible with High Contrast */}
            <button
              type="button"
              aria-label="Toggle dark or light theme"
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
              className="inline-flex items-center justify-center p-2 rounded-full border border-zinc-300 dark:border-zinc-700 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-100 transition-all cursor-pointer shrink-0"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-zinc-100" />
              ) : (
                <Moon className="w-4 h-4 text-zinc-800" />
              )}
            </button>

            {/* Mobile & Tablet Drawer Menu Toggle (< sm) */}
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="sm:hidden p-2 rounded-full border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* RESPONSIVE MOBILE QUICK ACTIONS DRAWER (< sm) */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.16 }}
              className="sm:hidden border-t border-zinc-200 dark:border-zinc-800 bg-studio-grid bg-white/95 dark:bg-zinc-900/95 px-4 py-3.5 space-y-3 overflow-hidden"
            >
              {/* Status & Timestamp Row */}
              <div className="flex items-center justify-between text-xs font-mono pb-2.5 border-b border-zinc-100 dark:border-zinc-800">
                <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {activeSar.displayId} · {readinessLabel}
                  </span>
                </span>
                <span className="text-zinc-500 dark:text-zinc-400">{lastSavedTime}</span>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLlmConfigOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-full border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 cursor-pointer"
                >
                  <Zap className="w-3 h-3" />
                  <span>{llmProviderLabel ?? 'Configure LLM'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleFillRandomSample}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700 rounded-full cursor-pointer"
                >
                  <Shuffle className="w-3 h-3" />
                  <span>Load Example</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetCurrentSession}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-zinc-950 dark:bg-white dark:text-zinc-950 rounded-full cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Form</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <WorkflowNav active={activeView} gates={activeFlowGates} onNavigate={view => handleNavigatePhase(activeSar, view)} />

      {/* MAIN VIEWPORT WITH SUBTLE COMPOSITOR ANIMATION */}
      <div className="app-main flex-1">
        <AnimatePresence mode="wait" onExitComplete={scrollToPageTop}>
          <motion.div
            className="view-transition"
            key={activeView}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.12, ease: [0.2, 0, 0, 1] }}
            onAnimationStart={scrollToPageTop}
            style={{ willChange: 'opacity, transform' }}
          >
            {activeView === 'preliminary' && (
              <PreliminaryChecklistView
                sar={activeSar}
                definition={getPinnedDefinition(activeSar)}
                activeStage={activePrelimStage}
                onUpdateBasics={handleUpdateBasics}
                onChangeStage={setActivePrelimStage}
                onAnswerQuestion={handleAnswerQuestion}
                onOpenDetailedModule={(mCode) => {
                  scrollToPageTop();
                  if (mCode === 'M0') {
                    setActiveView('preliminary');
                  } else {
                    if (!activeFlowGates.canAccessModules) {
                      pushToast('Complete your scope', 'Answer the required discovery questions to build your review.', 'warning');
                      return;
                    }
                    setActiveModuleCode(mCode);
                    setActiveView('modules');
                    pushToast(
                      'Security Checklist Ready',
                      'Opened your tailored security checklist sections.',
                      'success'
                    );
                  }
                }}
                scopeChangeNotice={scopeChangeNotice}
                onUndoScopeChange={handleUndoScopeChange}
                onDismissScopeNotice={() => setScopeChangeNotice(null)}
              />
            )}

            {activeView === 'modules' && (
              <DetailedModulesView
                sar={activeSar}
                definition={getPinnedDefinition(activeSar)}
                activeModule={activeModuleCode}
                onSelectModule={(mCode) => {
                  scrollToPageTop();
                  if (mCode === 'M0') {
                    setActiveView('preliminary');
                  } else {
                    setActiveModuleCode(mCode);
                  }
                }}
                onAnswerQuestion={handleAnswerQuestion}
                onUpdateTables={handleUpdateTables}
                onBackToPreliminary={() => {
                  scrollToPageTop();
                  setActivePrelimStage(4);
                  setActiveView('preliminary');
                }}
                onProceedToReview={() => {
                  scrollToPageTop();
                  setActiveView('flow');
                  pushToast(
                    'Architecture Flow Ready',
                    'Synthesized 1-view WHAT · WHO · HOW · WHERE flow from your Preliminary Checklist.',
                    'success'
                  );
                }}
              />
            )}

            {activeView === 'flow' && (
              <ArchitectureFlowView
                sar={activeSar}
                definition={getPinnedDefinition(activeSar)}
                onJumpToPreliminaryStage={(stage) => {
                  scrollToPageTop();
                  setActivePrelimStage(stage);
                  setActiveView('preliminary');
                }}
                onBackToModules={() => {
                  scrollToPageTop();
                  setActiveView('modules');
                }}
                onProceedToReview={() => {
                  scrollToPageTop();
                  if (!activeFlowGates.canAccessReview) {
                    pushToast(
                      'Step 4 Locked',
                      `Answer remaining ${activeFlowGates.missingDetailedQuestions.length} checklist questions before Review & Export.`,
                      'warning'
                    );
                    if (activeFlowGates.missingDetailedQuestions[0]) {
                      setActiveModuleCode(activeFlowGates.missingDetailedQuestions[0].moduleId);
                    }
                    setActiveView('modules');
                    return;
                  }
                  setActiveView('review');
                }}
              />
            )}

            {activeView === 'review' && (
              <ReviewAndSubmitView
                sar={activeSar}
                definition={getPinnedDefinition(activeSar)}
                llmConfig={llmConfig}
                onOpenLlmConfig={() => setLlmConfigOpen(true)}
                onSaveAiSummary={handleSaveAiSummary}
                onNotify={pushToast}
                onBackToFlow={() => {
                  scrollToPageTop();
                  setActiveView('flow');
                }}
                onJumpToBasics={() => {
                  scrollToPageTop();
                  setActiveView('preliminary');
                }}
                onJumpToPreliminary={(stage) => {
                  scrollToPageTop();
                  setActivePrelimStage(stage);
                  setActiveView('preliminary');
                }}
                onJumpToModule={(mCode) => {
                  scrollToPageTop();
                  setActiveModuleCode(mCode);
                  setActiveView('modules');
                }}
                onOverrideContradiction={handleOverrideContradiction}
                onExportExcel={handleExportExcel}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* OPENAI API CONFIGURATION MODAL (Session-Memory-Only Key Storage · GPT-5.5) */}
      <ApiConfigDialog
        open={llmConfigOpen}
        onOpenChange={setLlmConfigOpen}
        current={llmConfig}
        onSave={saveLlmConfig}
        onClear={clearLlmConfig}
        onNotify={pushToast}
      />

      {/* SINGLE-LINE FOOTER */}
      <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-6 py-4 mt-12">
        <div className="max-w-[1360px] mx-auto text-center text-xs font-medium text-zinc-600 dark:text-zinc-400">
          ISG&apos;s Security Architecture Checklist
        </div>
      </footer>

      {/* IN-APP POP-UP TOAST NOTIFICATIONS (Bottom-Right Animated Stack) */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] sm:w-full pointer-events-none"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto rounded-xl border border-zinc-800 dark:border-zinc-700 bg-zinc-900/95 dark:bg-zinc-900 text-zinc-100 p-3.5 shadow-xl backdrop-blur-xs flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {toast.tone === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : toast.tone === 'warning' ? (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <Bell className="w-4 h-4 text-zinc-300 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-display text-xs font-bold text-white">{toast.title}</div>
                  <div className="text-[11px] text-zinc-300 mt-0.5 leading-snug">
                    {toast.message}
                  </div>
                  {toast.actionLabel && toast.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        toast.onAction?.();
                        dismissToast(toast.id);
                      }}
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{toast.actionLabel}</span>
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-zinc-400 hover:text-white p-0.5 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* COMMAND PALETTE (Ctrl / Cmd + K) */}
      <AnimatePresence>
        {commandPaletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-zinc-950/60 backdrop-blur-xs flex items-start justify-center pt-16 sm:pt-20 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -8 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl max-w-xl w-full p-4 shadow-2xl"
            >
              <div className="flex items-center gap-2 pb-3 mb-3 border-b border-zinc-200 dark:border-zinc-800">
                <Search className="w-4 h-4 text-zinc-900 dark:text-zinc-100 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder="Jump to phase, discovery stage, or checklist section..."
                  className="w-full text-sm bg-transparent focus:outline-none text-zinc-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(false)}
                  className="p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-3 text-xs">
                <div>
                  <div className="text-[11px] font-semibold text-zinc-400 uppercase px-2 mb-1">
                    Active Intake Actions &amp; Views
                  </div>
                  {[
                    {
                      label: 'Edit project name and purpose in discovery',
                      action: () => setActiveView('preliminary'),
                    },
                    {
                      label: 'Jump to Step 1: Discovery',
                      action: () => handleNavigatePhase(activeSar, 'preliminary'),
                    },
                    {
                      label: 'Jump to Step 2: Checklist',
                      action: () => handleNavigatePhase(activeSar, 'modules'),
                    },
                    {
                      label: 'Jump to Step 3: Architecture Flow (WHAT · WHO · HOW · WHERE)',
                      action: () => handleNavigatePhase(activeSar, 'flow'),
                    },
                    {
                      label: 'Jump to Step 4: Review & Export Screen',
                      action: () => handleNavigatePhase(activeSar, 'review'),
                    },
                    {
                      label: 'Download Pattern Excel Workbook (.xls)',
                      action: () => handleExportExcel(activeSar),
                    },
                    {
                      label: 'Reset Temporary Browser Session',
                      action: () => handleResetCurrentSession(),
                    },
                  ]
                    .filter((item) => item.label.toLowerCase().includes(cmdQuery.toLowerCase()))
                    .map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          item.action();
                          setCommandPaletteOpen(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-between cursor-pointer"
                      >
                        <span>{item.label}</span>
                        <span className="font-mono text-[10px] text-zinc-400">Run →</span>
                      </button>
                    ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
