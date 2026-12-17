import React from 'react';
import { Check, Lock } from 'lucide-react';
import type { FlowGateStatus } from '../shared/rulesEngine';

export function WorkflowNav({ active, gates, onNavigate }: {
  active: string;
  gates: FlowGateStatus;
  onNavigate: (view: 'preliminary' | 'modules' | 'flow' | 'review') => void;
}) {
  const steps = [
    { id: 'preliminary' as const, label: 'Discovery', complete: gates.preliminaryComplete, unlocked: true },
    { id: 'modules' as const, label: 'Security Review Checklist', complete: gates.modulesComplete, unlocked: gates.canAccessModules },
    { id: 'flow' as const, label: 'Security Pattern', complete: gates.modulesComplete, unlocked: gates.canAccessModules },
    { id: 'review' as const, label: 'Review & export', complete: gates.canAccessReview, unlocked: gates.canAccessReview },
  ];
  return <nav className="workflow-nav" aria-label="Review workflow">{steps.map((step, i) => <button
    key={step.id} type="button" aria-current={active === step.id ? 'step' : undefined}
    aria-disabled={!step.unlocked} onClick={() => onNavigate(step.id)}
  ><span className="workflow-number">{step.complete ? <Check size={13} /> : !step.unlocked ? <Lock size={12} /> : i + 1}</span><span>{step.label}</span></button>)}</nav>;
}
