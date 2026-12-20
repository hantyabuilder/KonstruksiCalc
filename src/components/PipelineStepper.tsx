import { AlertCircle, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { AGENT_STEPS } from '../lib/presets';
import type { AgentStatus, AgentStepId } from '../types/rab';

interface PipelineStepperProps {
  statuses: Record<AgentStepId, AgentStatus>;
  activeTab: AgentStepId;
  onSelectTab: (id: AgentStepId) => void;
}

const STATUS_LABEL: Record<AgentStatus, string> = {
  idle: 'Menunggu',
  running: 'Memproses',
  completed: 'Selesai',
  error: 'Gagal',
};

export function PipelineStepper({
  statuses,
  activeTab,
  onSelectTab,
}: PipelineStepperProps) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
      <div className="grid min-w-[680px] grid-cols-5 divide-x divide-slate-200">
        {AGENT_STEPS.map((step) => {
          const status = statuses[step.id];
          const isActive = activeTab === step.id;

          return (
            <button
              key={step.id}
              type="button"
              onClick={() => onSelectTab(step.id)}
              className={`group relative cursor-pointer px-4 py-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                isActive ? 'bg-blue-50/70' : 'bg-white hover:bg-slate-50'
              }`}
            >
              {/* Bottom active indicator bar */}
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 bottom-0 h-0.5 transition-colors ${
                  isActive ? 'bg-blue-700' : 'bg-transparent group-hover:bg-slate-200'
                }`}
              />

              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                  0{step.id}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-medium whitespace-nowrap ${
                    status === 'completed'
                      ? 'text-emerald-700'
                      : status === 'running'
                        ? 'text-blue-700'
                        : status === 'error'
                          ? 'text-red-700'
                          : 'text-slate-400'
                  }`}
                >
                  {status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {status === 'running' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {status === 'error' && <AlertCircle className="h-3.5 w-3.5" />}
                  {status === 'idle' && <Circle className="h-3 w-3" />}
                  <span>{STATUS_LABEL[status]}</span>
                </span>
              </div>

              <div
                className={`mt-1.5 text-xs font-semibold truncate ${
                  isActive ? 'text-blue-900' : 'text-slate-900'
                }`}
              >
                {step.shortTitle}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 truncate">
                {step.role.split('&')[0].trim()}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
