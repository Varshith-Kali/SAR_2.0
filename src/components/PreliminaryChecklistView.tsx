import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, Layers, MapPin, Network, Users } from 'lucide-react';
import type { DefinitionVersion, ModuleCode, QuestionDefinition, QuestionOption, RequestBasicsData, SARRecord } from '../shared/types';
import { evaluateFlowGates } from '../shared/rulesEngine';
import { PATTERN_FRAMES, PATTERN_LABELS, PATTERN_MODE, PATTERN_MODE_KEY, patternValue, patternOptionLabel } from '../shared/securityPatterns';
import { RequestContextFields } from './RequestContextFields';

interface Props {
  sar: SARRecord; definition: DefinitionVersion; activeStage: number;
  onChangeStage: (stage: number) => void;
  onUpdateBasics: (patch: Partial<RequestBasicsData>) => void;
  onAnswerQuestion: (id: string, value: unknown, extra?: { comment?: string; naReason?: string; unknownOwner?: string; unknownNote?: string }) => void;
  onOpenDetailedModule: (code: ModuleCode) => void;
  scopeChangeNotice?: { added: ModuleCode[]; removed: ModuleCode[]; previousAnswer?: { questionId: string; value: unknown } } | null;
  onUndoScopeChange?: () => void; onDismissScopeNotice?: () => void;
}

const icons = { WHO: Users, HOW: Network, WHERE: MapPin, WHAT: Layers };


export const PreliminaryChecklistView: React.FC<Props> = ({ sar, definition, activeStage, onChangeStage, onUpdateBasics, onAnswerQuestion, onOpenDetailedModule }) => {
  const reduceMotion = useReducedMotion();
  const [showMissing, setShowMissing] = useState(false);
  const stageShell = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const frameIndex = Math.max(0, PATTERN_FRAMES.findIndex(f => f.stage === activeStage));
  const frame = PATTERN_FRAMES[frameIndex];
  const visible = new Set(sar.evaluation?.visibleQuestionIds || []);
  const required = new Set(sar.evaluation?.requiredQuestionIds || []);
  const gates = useMemo(() => evaluateFlowGates(sar, definition), [sar, definition]);
  const modules = (sar.evaluation?.activeModules || []).filter(m => m.code !== 'M0' && m.code !== 'M17');
  const question = (id: string) => definition.questions.find(q => q.id === id);
  const missingCodes = new Set(gates.missingPreliminaryCodes);
  const complete = (id: string) => !missingCodes.has(question(id)?.code || id);
  const missing = definition.questions.filter(q => q.stage !== undefined && missingCodes.has(q.code));

  useEffect(() => {
    if (sar.answers[PATTERN_MODE_KEY]?.value !== PATTERN_MODE && sar.status !== 'submitted') onAnswerQuestion(PATTERN_MODE_KEY, PATTERN_MODE);
  }, [sar.id, sar.answers[PATTERN_MODE_KEY]?.value, sar.status]);

  useEffect(() => {
    const target = canvas.current?.querySelector<HTMLElement>(`[data-pattern-dimension="${frame.dimension}"]`);
    if (target) canvas.current?.scrollTo({ left: target.offsetLeft, behavior: 'instant' });
  }, [sar.id]);


  function choose(q: QuestionDefinition, o: QuestionOption) {
    if (sar.status === 'submitted') return;
    const previous = patternValue(sar.answers, q.id);
    if (q.answerType !== 'multi_select') { onAnswerQuestion(q.id, o.id); return; }
    const exclusive = (opt: QuestionOption) => opt.exclusive || ['none', 'none_headless', 'none_of_these', 'not_sure', 'not_decided', 'none_or_not_sure'].includes(opt.id);
    const next = previous.includes(o.id) ? previous.filter(id => id !== o.id)
      : exclusive(o) ? [o.id] : [...previous.filter(id => !q.options?.some(opt => opt.id === id && exclusive(opt))), o.id];
    onAnswerQuestion(q.id, next);
  }
  function navigate(index: number) {
    setShowMissing(false);
    onChangeStage(PATTERN_FRAMES[index].stage);
    const target = canvas.current?.querySelector<HTMLElement>(`[data-pattern-dimension="${PATTERN_FRAMES[index].dimension}"]`);
    if (target) canvas.current?.scrollTo({ left: target.offsetLeft, behavior: reduceMotion ? 'instant' : 'smooth' });
    stageShell.current?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
  }
  function build() {
    if (!gates.canAccessModules) {
      if (!gates.basicsComplete) {
        const input = document.getElementById(!sar.basics.projectName?.trim() ? 'project-name' : 'business-purpose');
        input?.focus();
        input?.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'instant' : 'smooth' });
      } else {
        const first = missing[0];
        const index = PATTERN_FRAMES.findIndex(f => [...f.core, ...f.context].includes(first?.id));
        if (index >= 0) {
          navigate(index);
          {
            const lane = canvas.current?.querySelector<HTMLElement>(`[data-pattern-axis="${first.id}"]`);
            if (lane) canvas.current?.scrollTo({ left: lane.offsetLeft, behavior: reduceMotion ? 'instant' : 'smooth' });
          }
        }
      }
      setShowMissing(true);
      return;
    }
    onOpenDetailedModule(modules[0]?.code || 'M1');
  }
  function renderLane(id: string, context = false) {
    const q = question(id);
    if (!q || !visible.has(id)) return null;
    const selected = patternValue(sar.answers, id);
    const isMissing = showMissing && !complete(id);
    return <section className={`pattern-lane ${context ? 'pattern-context-lane' : ''} ${isMissing ? 'pattern-lane-missing' : ''}`} key={id} data-pattern-axis={id}>
      <div className="pattern-lane-heading"><h3>{PATTERN_LABELS[id] || q.text}{required.has(id) && <b className="pattern-required" aria-label="Mandatory">*</b>}</h3>{!required.has(id) && <span>Optional</span>}</div>
      <div className="pattern-choices" role="group" aria-label={PATTERN_LABELS[id] || q.text} aria-invalid={isMissing || undefined} aria-describedby={isMissing ? `missing-${id}` : undefined}>{q.options?.map(o => <button type="button" key={o.id} title={`${o.label}${o.triggersModules?.length ? ` · Review links: ${o.triggersModules.join(', ')}` : ''}`} aria-label={patternOptionLabel(q, o)} aria-pressed={selected.includes(o.id)} disabled={sar.status === 'submitted'} onClick={() => choose(q, o)}><span className="pattern-tick">{selected.includes(o.id) && <Check size={12} strokeWidth={2.5} />}</span><span>{patternOptionLabel(q, o)}</span></button>)}</div>
      {isMissing && <span id={`missing-${id}`} className="pattern-field-error">Select an option. Use an explicit none or unknown where offered.</span>}
    </section>;
  }

  return <main className="pattern-studio">
    <RequestContextFields basics={sar.basics} readOnly={sar.status === 'submitted'} onChange={onUpdateBasics} />
    <nav className="pattern-flow-nav" aria-label="Security pattern flow">{PATTERN_FRAMES.map((f, i) => {
      const Icon = icons[f.dimension];
      const ids = [...f.core, ...f.context].filter(id => visible.has(id) && required.has(id));
      return <React.Fragment key={f.stage}><button type="button" aria-current={i === frameIndex ? 'step' : undefined} onClick={() => navigate(i)}><Icon size={18} /><span><strong>{f.dimension}</strong><small>{f.title}</small></span><span className="pattern-nav-count">{ids.filter(complete).length}/{ids.length}</span></button>{i < PATTERN_FRAMES.length - 1 && <ArrowRight className="pattern-nav-arrow" size={15} />}</React.Fragment>;
    })}</nav>
    <div ref={stageShell} className="pattern-stage-shell">
        <div className="pattern-help"><span>Select everything in scope. Scroll freely sideways between groups.</span><span><b className="pattern-required">*</b> Mandatory · Use “None” or “Not determined” where offered.</span></div>
        <div ref={canvas} className="pattern-canvas" role="region" aria-label="Parallel security pattern canvas" tabIndex={0} onScroll={event => {
          const groups = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-pattern-dimension]'));
          const left = event.currentTarget.scrollLeft;
          const atEnd = left + event.currentTarget.clientWidth >= event.currentTarget.scrollWidth - 4;
          const nearest = atEnd ? groups.length - 1 : groups.reduce((best, group, index) => group.offsetLeft <= left + 4 ? index : best, 0);
          if (PATTERN_FRAMES[nearest] && nearest !== frameIndex) onChangeStage(PATTERN_FRAMES[nearest].stage);
        }}>
          {PATTERN_FRAMES.map(f => {
            const entry = f.dimension === 'WHAT' ? ['P1', 'P19'] : f.dimension === 'HOW' ? ['P13'] : [];
            const ids = [...entry, ...f.core, ...f.context.filter(id => !entry.includes(id))].filter(id => visible.has(id));
            return <section key={f.dimension} className="pattern-dimension-group" data-pattern-dimension={f.dimension}><div className="pattern-dimension-heading"><span className="pattern-dimension-caption"><strong>{f.dimension}</strong><span>{f.title}</span></span></div><div className="pattern-board">{ids.map(id => renderLane(id))}</div></section>;
          })}
        </div>
    </div>
    {showMissing && (!gates.basicsComplete || missing.length > 0) && <div className="pattern-missing" role="alert"><strong>Complete the pattern before building the review.</strong><p>{[...gates.missingBasicsFields, ...missing.map(q => PATTERN_LABELS[q.id] || q.text)].join(' · ')}</p></div>}
    <section className="pattern-scope-strip" aria-label="Unlocked security areas"><span className="pattern-live-dot" /><strong>{modules.length} relevant areas</strong><div aria-live="polite">{modules.map(m => <span key={m.code}>{m.shortTitle}</span>)}</div></section>
    <footer className="pattern-controls"><button type="button" className="pattern-back" disabled={frameIndex === 0} onClick={() => navigate(frameIndex - 1)}><ArrowLeft size={15} /> Previous pattern</button><span>{frameIndex + 1} of 4 · {missing.length + gates.missingBasicsFields.length} required entries remaining</span>{frameIndex < PATTERN_FRAMES.length - 1 ? <button type="button" className="sar-glass-primary-btn" onClick={() => navigate(frameIndex + 1)}>Next pattern <ArrowRight size={15} /></button> : <button type="button" className="sar-glass-primary-btn" onClick={build}>Build checklist <ArrowRight size={15} /></button>}</footer>
  </main>;
};
