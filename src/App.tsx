/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Loader2,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { TopBar } from './components/TopBar';
import { ProjectFormPanel } from './components/ProjectFormPanel';
import { PipelineStepper } from './components/PipelineStepper';
import { SummaryCards } from './components/SummaryCards';
import { MultiAgentChatbox } from './components/MultiAgentChatbox';
import {
  Agent1WbsView,
  Agent2BoqView,
  Agent3RabView,
  Agent4MaterialView,
  Agent5AuditView,
} from './components/AgentViews';
import { HistoryView, ReferenceView } from './components/HistoryAndReferenceViews';
import { recalculateAgent3 } from './lib/formatters';
import { AGENT_STEPS, DEFAULT_SPECS, STARTER_SCENARIOS } from './lib/presets';
import type {
  Agent1Output,
  Agent2Output,
  Agent3Output,
  Agent4Output,
  Agent5Output,
  AgentStatus,
  AgentStepId,
  AppView,
  ChatAgentTarget,
  ChatMessage,
  ChatResponsePayload,
  PipelineState,
  ProjectSpecs,
  RabItem,
  SavedRabRecord,
} from './types/rab';

const STORAGE_KEY = 'konstruksicalc_rab_history_v1';
const CHAT_STORAGE_KEY = 'konstruksicalc_chat_history_v1';

const INITIAL_STATUSES: Record<AgentStepId, AgentStatus> = {
  1: 'idle',
  2: 'idle',
  3: 'idle',
  4: 'idle',
  5: 'idle',
};

const INITIAL_ERRORS: Record<AgentStepId, string | null> = {
  1: null,
  2: null,
  3: null,
  4: null,
  5: null,
};

const INITIAL_PIPELINE: PipelineState = {
  agent1: null,
  agent2: null,
  agent3: null,
  agent4: null,
  agent5: null,
};

function loadHistory(): SavedRabRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(records: SavedRabRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 15)));
  } catch {
    // Ignore storage quota errors silently
  }
}

function loadChatHistory(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

function saveChatHistory(messages: ChatMessage[]): void {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-30)));
  } catch {
    // Ignore storage quota errors silently
  }
}

async function postAgentStep<T>(
  step: AgentStepId,
  payload: Record<string, unknown>,
  signal: AbortSignal
): Promise<T> {
  const res = await fetch(`/api/rab/agent/${step}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Agen ${step} gagal dijalankan (HTTP ${res.status}).`);
  }
  return data as T;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('studio');
  const [specs, setSpecs] = useState<ProjectSpecs>(DEFAULT_SPECS);
  const [pipeline, setPipeline] = useState<PipelineState>(INITIAL_PIPELINE);
  const [originalAgent3, setOriginalAgent3] = useState<Agent3Output | null>(null);
  const [hasCustomEdits, setHasCustomEdits] = useState(false);

  const [statuses, setStatuses] = useState<Record<AgentStepId, AgentStatus>>(INITIAL_STATUSES);
  const [errors, setErrors] = useState<Record<AgentStepId, string | null>>(INITIAL_ERRORS);
  const [activeTab, setActiveTab] = useState<AgentStepId>(3);
  const [contingencyPct, setContingencyPct] = useState<number>(7.5);
  const [formError, setFormError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [runningStep, setRunningStep] = useState<AgentStepId | null>(null);

  const [history, setHistory] = useState<SavedRabRecord[]>(() => loadHistory());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => loadChatHistory());
  const [isChatSending, setIsChatSending] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const hasAnyResult = Boolean(
    pipeline.agent1 || pipeline.agent2 || pipeline.agent3 || pipeline.agent4 || pipeline.agent5
  );

  const validateClientSpecs = (s: ProjectSpecs): string | null => {
    if (!s.luasTotal || s.luasTotal < 15 || s.luasTotal > 50000) {
      return 'Luas bangunan total harus antara 15 m² hingga 50.000 m².';
    }
    if (!s.jumlahLantai || s.jumlahLantai < 1 || s.jumlahLantai > 20) {
      return 'Jumlah lantai harus antara 1 hingga 20.';
    }
    if (!s.tinggiPlafon || s.tinggiPlafon < 2.4 || s.tinggiPlafon > 15) {
      return 'Tinggi plafon harus antara 2,4 m hingga 15 m.';
    }
    if (!s.lokasi.trim()) {
      return 'Lokasi kota atau provinsi proyek wajib diisi.';
    }
    return null;
  };

  const runPipelineFrom = async (startStep: AgentStepId, overrideSpecs?: ProjectSpecs) => {
    const activeSpecs = overrideSpecs ?? specs;
    const validationErr = validateClientSpecs(activeSpecs);
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    setFormError(null);
    setActiveView('studio');
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRunning(true);

    // Prepare working copy of pipeline preserving steps before startStep
    const working: PipelineState = {
      agent1: startStep > 1 ? pipeline.agent1 : null,
      agent2: startStep > 2 ? pipeline.agent2 : null,
      agent3: startStep > 3 ? pipeline.agent3 : null,
      agent4: startStep > 4 ? pipeline.agent4 : null,
      agent5: null,
    };

    if (startStep === 1) {
      setPipeline(INITIAL_PIPELINE);
      setOriginalAgent3(null);
      setHasCustomEdits(false);
    } else if (startStep <= 3) {
      setOriginalAgent3(null);
      setHasCustomEdits(false);
      setPipeline(working);
    } else {
      setPipeline(working);
    }

    setStatuses((prev) => {
      const next = { ...prev };
      for (let i = startStep; i <= 5; i++) {
        next[i as AgentStepId] = 'idle';
      }
      return next;
    });
    setErrors((prev) => {
      const next = { ...prev };
      for (let i = startStep; i <= 5; i++) {
        next[i as AgentStepId] = null;
      }
      return next;
    });

    const stepRunners: Record<AgentStepId, () => Promise<void>> = {
      1: async () => {
        const res = await postAgentStep<Agent1Output>(
          1,
          { specs: activeSpecs },
          controller.signal
        );
        working.agent1 = res;
        setPipeline({ ...working });
      },
      2: async () => {
        const res = await postAgentStep<Agent2Output>(
          2,
          { specs: activeSpecs, agent1: working.agent1 },
          controller.signal
        );
        working.agent2 = res;
        setPipeline({ ...working });
      },
      3: async () => {
        const res = await postAgentStep<Agent3Output>(
          3,
          { specs: activeSpecs, agent2: working.agent2 },
          controller.signal
        );
        working.agent3 = res;
        setOriginalAgent3(res);
        setHasCustomEdits(false);
        setPipeline({ ...working });
      },
      4: async () => {
        const res = await postAgentStep<Agent4Output>(
          4,
          { specs: activeSpecs, agent3: working.agent3 },
          controller.signal
        );
        working.agent4 = res;
        setPipeline({ ...working });
      },
      5: async () => {
        const res = await postAgentStep<Agent5Output>(
          5,
          { specs: activeSpecs, agent3: working.agent3, agent4: working.agent4 },
          controller.signal
        );
        working.agent5 = res;
        setContingencyPct(res.recommendedContingencyPct);
        setPipeline({ ...working });
      },
    };

    try {
      for (let s = startStep; s <= 5; s++) {
        const stepId = s as AgentStepId;
        if (controller.signal.aborted) break;

        setRunningStep(stepId);
        setActiveTab(stepId);
        setStatuses((prev) => ({ ...prev, [stepId]: 'running' }));
        setErrors((prev) => ({ ...prev, [stepId]: null }));

        try {
          await stepRunners[stepId]();
          if (controller.signal.aborted) break;
          setStatuses((prev) => ({ ...prev, [stepId]: 'completed' }));
        } catch (err: unknown) {
          if (controller.signal.aborted) {
            setStatuses((prev) => ({ ...prev, [stepId]: 'idle' }));
            break;
          }
          const msg =
            err instanceof Error
              ? err.message
              : `Terjadi kendala saat menjalankan Agen ${stepId}.`;
          setStatuses((prev) => ({ ...prev, [stepId]: 'error' }));
          setErrors((prev) => ({ ...prev, [stepId]: msg }));
          setIsRunning(false);
          setRunningStep(null);
          return;
        }
      }

      if (!controller.signal.aborted && working.agent3) {
        // Jump to complete RAB table when pipeline finishes
        setActiveTab(3);
        const record: SavedRabRecord = {
          id: `rab-${Date.now()}`,
          createdAt: new Date().toISOString(),
          specs: { ...activeSpecs },
          pipeline: { ...working },
        };
        setHistory((prev) => {
          const next = [record, ...prev].slice(0, 15);
          saveHistory(next);
          return next;
        });
      }
    } finally {
      setIsRunning(false);
      setRunningStep(null);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    setIsRunning(false);
    setRunningStep(null);
  };

  const handleNewProject = () => {
    handleCancel();
    setSpecs(DEFAULT_SPECS);
    setPipeline(INITIAL_PIPELINE);
    setOriginalAgent3(null);
    setHasCustomEdits(false);
    setStatuses(INITIAL_STATUSES);
    setErrors(INITIAL_ERRORS);
    setFormError(null);
    setContingencyPct(7.5);
    setActiveTab(3);
    setActiveView('studio');
  };

  const handleApplyScenario = (scenarioSpecs: ProjectSpecs) => {
    setSpecs(scenarioSpecs);
    setFormError(null);
  };

  const handleApplyAndRun = (nextSpecs: ProjectSpecs) => {
    setSpecs(nextSpecs);
    setFormError(null);
    void runPipelineFrom(1, nextSpecs);
  };

  const handleSendChatMessage = async (text: string, targetAgent: ChatAgentTarget) => {
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
      targetAgent,
    };

    const nextWithUser = [...chatMessages, userMsg];
    setChatMessages(nextWithUser);
    saveChatHistory(nextWithUser);
    setIsChatSending(true);

    try {
      const res = await fetch('/api/rab/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          targetAgent,
          specs,
          pipeline: hasAnyResult ? pipeline : null,
          history: chatMessages.slice(-8).map((m) => ({
            role: m.role,
            content: m.content,
            respondingAgent: m.respondingAgent,
          })),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Gagal terhubung ke agen AI (HTTP ${res.status}).`);
      }

      const payload = data as ChatResponsePayload;
      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: payload.reply,
        timestamp: new Date().toISOString(),
        respondingAgent: payload.respondingAgent,
        respondingRole: payload.respondingRole,
        suggestedSpecs: payload.hasSuggestedSpecs ? payload.suggestedSpecs : undefined,
        suggestedFollowUps: payload.suggestedFollowUps,
      };

      const nextAll = [...nextWithUser, assistantMsg];
      setChatMessages(nextAll);
      saveChatHistory(nextAll);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Terjadi kendala saat menghubungi tim agen AI.';
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: msg,
        timestamp: new Date().toISOString(),
        isError: true,
      };
      const nextAll = [...nextWithUser, errMsg];
      setChatMessages(nextAll);
      saveChatHistory(nextAll);
    } finally {
      setIsChatSending(false);
    }
  };

  const handleClearChat = () => {
    setChatMessages([]);
    saveChatHistory([]);
  };

  const scrollToChatbox = () => {
    const el = document.getElementById('multi-agent-chatbox');
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleUpdateRabItem = (
    index: number,
    patch: Partial<Pick<RabItem, 'materialUnitPrice' | 'laborUnitPrice'>>
  ) => {
    if (!pipeline.agent3) return;
    const nextItems = pipeline.agent3.items.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item
    );
    const updatedAgent3 = recalculateAgent3(pipeline.agent3, nextItems, specs.luasTotal);
    setPipeline((prev) => ({ ...prev, agent3: updatedAgent3 }));
    setHasCustomEdits(true);
  };

  const handleResetRabEdits = () => {
    if (!originalAgent3) return;
    setPipeline((prev) => ({ ...prev, agent3: originalAgent3 }));
    setHasCustomEdits(false);
  };

  const handleLoadRecord = (record: SavedRabRecord) => {
    handleCancel();
    setSpecs(record.specs);
    setPipeline(record.pipeline);
    setOriginalAgent3(record.pipeline.agent3);
    setHasCustomEdits(false);
    setStatuses({
      1: record.pipeline.agent1 ? 'completed' : 'idle',
      2: record.pipeline.agent2 ? 'completed' : 'idle',
      3: record.pipeline.agent3 ? 'completed' : 'idle',
      4: record.pipeline.agent4 ? 'completed' : 'idle',
      5: record.pipeline.agent5 ? 'completed' : 'idle',
    });
    setErrors(INITIAL_ERRORS);
    setContingencyPct(record.pipeline.agent5?.recommendedContingencyPct ?? 7.5);
    setActiveTab(record.pipeline.agent3 ? 3 : 1);
    setActiveView('studio');
  };

  const handleDeleteRecord = (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveHistory(next);
      return next;
    });
  };

  const activeStepMeta = AGENT_STEPS.find((s) => s.id === activeTab)!;
  const activeStepStatus = statuses[activeTab];
  const activeStepError = errors[activeTab];

  const runningStepLabel = runningStep
    ? `Agen ${runningStep}/5: ${AGENT_STEPS[runningStep - 1].shortTitle}`
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeView={activeView}
        onChangeView={setActiveView}
        historyCount={history.length}
        onNewProject={handleNewProject}
      />

      <main className="flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeView === 'history' && (
          <HistoryView
            records={history}
            onLoad={handleLoadRecord}
            onDelete={handleDeleteRecord}
            onGoToStudio={() => setActiveView('studio')}
          />
        )}

        {activeView === 'reference' && <ReferenceView />}

        {activeView === 'studio' && (
          <div className="space-y-6">
            {/* Compact Studio Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900 text-balance">
                  KonstruksiCalc Multi-Agent RAB Studio
                </h1>
                <p className="mt-1 text-sm text-slate-600 max-w-3xl">
                  Penyusunan Rencana Anggaran Biaya (RAB) bangunan secara berurutan oleh 5 agen spesialis sesuai standar konstruksi Indonesia (SNI / AHSP PUPR).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {hasAnyResult && (
                  <span className="text-xs text-slate-500">
                    {specs.namaProyek} · {specs.luasTotal} m² · {specs.lokasi}
                  </span>
                )}
                <button
                  type="button"
                  onClick={scrollToChatbox}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:border-blue-600 hover:text-blue-800 whitespace-nowrap"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-blue-700" />
                  <span>Chat Agen AI</span>
                </button>
              </div>
            </div>

            {/* 5-Stage Multi-Agent Pipeline Stepper */}
            <PipelineStepper
              statuses={statuses}
              activeTab={activeTab}
              onSelectTab={setActiveTab}
            />

            {/* Main 2-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] xl:grid-cols-[360px_1fr] gap-6 items-start">
              {/* Left Panel: Project Parameters */}
              <ProjectFormPanel
                specs={specs}
                onChange={setSpecs}
                onSubmit={() => runPipelineFrom(1)}
                onCancel={handleCancel}
                isRunning={isRunning}
                runningStepLabel={runningStepLabel}
                formError={formError}
              />

              {/* Right Panel: KPI Summary, Prominent Chatbox on Homepage, & Active Agent Output */}
              <section className="min-w-0 space-y-5">
                {/* On initial homepage load, put Multi-Agent AI Chatbox right at the top! */}
                {!hasAnyResult && !isRunning && (
                  <MultiAgentChatbox
                    messages={chatMessages}
                    onSendMessage={handleSendChatMessage}
                    onClearChat={handleClearChat}
                    onApplySpecs={handleApplyScenario}
                    onApplyAndRun={handleApplyAndRun}
                    isSending={isChatSending}
                    isPipelineRunning={isRunning}
                    hasRabResult={Boolean(pipeline.agent3)}
                    specs={specs}
                    pipeline={pipeline}
                  />
                )}

                <SummaryCards
                  agent3={pipeline.agent3}
                  agent4={pipeline.agent4}
                  agent5={pipeline.agent5}
                  contingencyPct={contingencyPct}
                />

                {/* Active Tab Content Surface */}
                <div className="rounded-lg border border-slate-200 bg-white">
                  {/* Tab Panel Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        {activeStepMeta.title}
                      </h2>
                      <p className="text-xs text-slate-500">{activeStepMeta.role}</p>
                    </div>
                    {activeStepStatus === 'completed' && !isRunning && (
                      <button
                        type="button"
                        onClick={() => runPipelineFrom(activeTab)}
                        className="inline-flex cursor-pointer items-center gap-1.5 self-start sm:self-auto text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Hitung Ulang dari Tahap {activeTab}</span>
                      </button>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="p-5 sm:p-6">
                    {/* Error state */}
                    {activeStepStatus === 'error' && activeStepError && (
                      <div className="rounded-md border border-red-200 bg-red-50 p-5">
                        <div className="flex items-start gap-3">
                          <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-semibold text-red-900">
                              Tahap {activeTab} ({activeStepMeta.shortTitle}) Terhenti
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-red-700">
                              {activeStepError}
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => runPipelineFrom(activeTab)}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 transition-colors"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                                <span>Coba Lagi Agen {activeTab}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => runPipelineFrom(1)}
                                className="inline-flex cursor-pointer items-center rounded-md border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-800 hover:bg-red-50 transition-colors"
                              >
                                Mulai Ulang dari Agen 1
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Running skeleton state */}
                    {activeStepStatus === 'running' && (
                      <div className="space-y-5">
                        <div className="flex items-center gap-3 rounded-md border border-blue-200 bg-blue-50/70 px-4 py-3">
                          <Loader2 className="h-4 w-4 animate-spin text-blue-700 shrink-0" />
                          <div className="text-xs text-blue-900">
                            <span className="font-semibold">
                              Agen {activeTab} sedang bekerja:
                            </span>{' '}
                            {activeStepMeta.runningMessage}
                          </div>
                        </div>

                        <div className="space-y-2.5 animate-pulse">
                          <div className="h-4 w-2/3 rounded bg-slate-200" />
                          <div className="h-3 w-full rounded bg-slate-100" />
                          <div className="h-3 w-5/6 rounded bg-slate-100" />
                          <div className="pt-4 space-y-2">
                            <div className="h-9 w-full rounded bg-slate-200" />
                            {Array.from({ length: 7 }).map((_, i) => (
                              <div key={i} className="h-8 w-full rounded bg-slate-100" />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Completed agent views */}
                    {activeStepStatus !== 'running' && activeStepStatus !== 'error' && (
                      <>
                        {activeTab === 1 && pipeline.agent1 && (
                          <Agent1WbsView data={pipeline.agent1} />
                        )}
                        {activeTab === 2 && pipeline.agent2 && (
                          <Agent2BoqView data={pipeline.agent2} />
                        )}
                        {activeTab === 3 && pipeline.agent3 && (
                          <Agent3RabView
                            specs={specs}
                            pipeline={pipeline}
                            data={pipeline.agent3}
                            contingencyPct={contingencyPct}
                            hasCustomEdits={hasCustomEdits}
                            onUpdateItem={handleUpdateRabItem}
                            onResetEdits={handleResetRabEdits}
                          />
                        )}
                        {activeTab === 4 && pipeline.agent4 && (
                          <Agent4MaterialView data={pipeline.agent4} />
                        )}
                        {activeTab === 5 && pipeline.agent5 && pipeline.agent3 && (
                          <Agent5AuditView
                            agent3={pipeline.agent3}
                            data={pipeline.agent5}
                            contingencyPct={contingencyPct}
                            onChangeContingencyPct={setContingencyPct}
                          />
                        )}

                        {/* Empty state when this specific tab hasn't been produced yet */}
                        {((activeTab === 1 && !pipeline.agent1) ||
                          (activeTab === 2 && !pipeline.agent2) ||
                          (activeTab === 3 && !pipeline.agent3) ||
                          (activeTab === 4 && !pipeline.agent4) ||
                          (activeTab === 5 && !pipeline.agent5)) && (
                          <EmptyStudioState
                            hasAnyResult={hasAnyResult}
                            activeTab={activeTab}
                            isRunning={isRunning}
                            onSelectScenario={handleApplyScenario}
                            onStartCalculation={() => runPipelineFrom(1)}
                          />
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Once pipeline runs or finishes, keep Multi-Agent AI Chatbox docked right below results */}
                {(hasAnyResult || isRunning) && (
                  <MultiAgentChatbox
                    messages={chatMessages}
                    onSendMessage={handleSendChatMessage}
                    onClearChat={handleClearChat}
                    onApplySpecs={handleApplyScenario}
                    onApplyAndRun={handleApplyAndRun}
                    isSending={isChatSending}
                    isPipelineRunning={isRunning}
                    hasRabResult={Boolean(pipeline.agent3)}
                    compact
                    specs={specs}
                    pipeline={pipeline}
                  />
                )}

                {/* Compact persistent disclaimer footer inside Studio when results exist */}
                {pipeline.agent3 && activeTab !== 5 && (
                  <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 flex items-start gap-2.5">
                    <ShieldAlert className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <span className="font-semibold text-slate-800">
                        Disclaimer Estimasi Awal (Engineer&rsquo;s Estimate / EE):
                      </span>{' '}
                      Hasil ini perlu divalidasi ulang menggunakan gambar kerja detail (DED) dan survei harga toko bangunan lokal sebelum penandatanganan kontrak borongan.
                    </p>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="mx-auto flex flex-col sm:flex-row max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500">
          <span>KonstruksiCalc Multi-Agent RAB Studio · Acuan SNI / AHSP PUPR</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveView('reference')}
              className="cursor-pointer hover:text-slate-800 transition-colors"
            >
              Referensi Divisi SNI
            </button>
            <button
              type="button"
              onClick={() => setActiveView('history')}
              className="cursor-pointer hover:text-slate-800 transition-colors"
            >
              Riwayat Proyek
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ---------- Empty State with Architectural Scenarios ---------- */

function EmptyStudioState({
  hasAnyResult,
  activeTab,
  isRunning,
  onSelectScenario,
  onStartCalculation,
}: {
  hasAnyResult: boolean;
  activeTab: AgentStepId;
  isRunning: boolean;
  onSelectScenario: (specs: ProjectSpecs) => void;
  onStartCalculation: () => void;
}) {
  if (hasAnyResult) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm font-medium text-slate-700">
          Hasil tahap 0{activeTab} belum tersedia.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {isRunning
            ? 'Pipeline sedang memproses tahap sebelumnya secara berurutan.'
            : 'Jalankan pipeline Multi-Agent untuk menghasilkan rincian pada tahap ini.'}
        </p>
      </div>
    );
  }

  return (
    <div className="blueprint-surface rounded-md border border-dashed border-slate-300 p-6 sm:p-8">
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-800">
          <Building2 className="h-4 w-4" />
          <span>Alur Penyusunan RAB 5 Agen Spesialis</span>
        </div>
        <h3 className="mt-2 text-lg font-bold tracking-tight text-slate-900">
          Siap Menyusun Estimasi RAB Berbasis SNI & AHSP
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Lengkapi parameter bangunan di panel sebelah kiri lalu klik{' '}
          <span className="font-semibold text-slate-900">Hitung RAB Multi-Agent</span>.
          Kelima agen akan bekerja berurutan dari perencanaan WBS hingga audit Value Engineering.
        </p>
      </div>

      {/* 5-step process overview */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        {AGENT_STEPS.map((s) => (
          <div key={s.id} className="rounded border border-slate-200 bg-white/95 p-3">
            <div className="font-mono text-[11px] font-semibold text-blue-800">
              Tahap 0{s.id}
            </div>
            <div className="mt-1 text-xs font-semibold text-slate-900">{s.shortTitle}</div>
            <p className="mt-1 text-[11px] leading-snug text-slate-500">
              {s.role.replace('&', 'dan')}
            </p>
          </div>
        ))}
      </div>

      {/* Quick starter scenarios */}
      <div className="mt-6 border-t border-slate-200 pt-5">
        <div className="text-xs font-semibold text-slate-800 mb-2.5">
          Atau pilih contoh proyek siap uji untuk mengisi formulir otomatis:
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {STARTER_SCENARIOS.map((sc) => (
            <button
              key={sc.label}
              type="button"
              onClick={() => onSelectScenario(sc.specs)}
              className="group cursor-pointer rounded-md border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-blue-600 hover:bg-blue-50/30"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 group-hover:text-blue-800">
                  {sc.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-blue-700 shrink-0" />
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500">
                {sc.subtitle}
              </div>
            </button>
          ))}
        </div>

        <div className="mt-5">
          <button
            type="button"
            onClick={onStartCalculation}
            className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
          >
            <span>Jalankan Estimasi dengan Parameter Saat Ini</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
