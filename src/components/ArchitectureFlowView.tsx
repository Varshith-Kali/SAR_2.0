import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SecurityPatternSummary } from './SecurityPatternSummary';
import type { DefinitionVersion, SARRecord } from '../shared/types';

interface ArchitectureFlowViewProps {
  sar: SARRecord;
  definition: DefinitionVersion;
  onJumpToPreliminaryStage: (stage: number) => void;
  onBackToModules: () => void;
  onProceedToReview: () => void;
}

export const ArchitectureFlowView: React.FC<ArchitectureFlowViewProps> = ({ sar, definition, onJumpToPreliminaryStage, onBackToModules, onProceedToReview }) => (
  <main className="review-screen architecture-screen mx-auto space-y-4">
    <section className="review-screen-header compact-review-header">
      <div className="min-w-0"><span className="view-eyebrow">Security Pattern</span><h1>{sar.basics.projectName || 'Security Pattern'}</h1></div>
      <div className="compact-header-actions">
        <button type="button" onClick={onBackToModules} className="sar-glass-btn"><ArrowLeft size={14} /> Security Review Checklist</button>
        <button type="button" onClick={onProceedToReview} className="sar-glass-primary-btn">Review &amp; export <ArrowRight size={14} /></button>
      </div>
    </section>
    <SecurityPatternSummary sar={sar} definition={definition} onEdit={sar.status === 'submitted' ? undefined : onJumpToPreliminaryStage} />
  </main>
);
