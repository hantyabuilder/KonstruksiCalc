import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  MessageSquare,
  Play,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  ChatAgentTarget,
  ChatMessage,
  PipelineState,
  ProjectSpecs,
} from '../types/rab';

interface MultiAgentChatboxProps {
  messages: ChatMessage[];
  onSendMessage: (text: string, target: ChatAgentTarget) => Promise<void>;
  onClearChat: () => void;
  onApplySpecs: (specs: ProjectSpecs) => void;
  onApplyAndRun: (specs: ProjectSpecs) => void;
  isSending: boolean;
  isPipelineRunning: boolean;
  hasRabResult: boolean;
  compact?: boolean;
  specs: ProjectSpecs;
  pipeline: PipelineState;
}

const TARGET_OPTIONS: { id: ChatAgentTarget; label: string; hint: string }[] = [
  { id: 'auto', label: 'Otomatis', hint: 'Koordinator memilih agen paling tepat' },
  { id: '1', label: '01 WBS', hint: 'Perencana struktur & item pekerjaan' },
  { id: '2', label: '02 Volume', hint: 'Quantity Surveyor & asumsi dimensi' },
  { id: '3', label: '03 AHSP', hint: 'Harga satuan bahan, upah & IKK' },
  { id: '4', label: '04 Material', hint: 'Daftar belanja material, HOK & jadwal' },
  { id: '5', label: '05 Audit VE', hint: 'Efisiensi biaya, risiko & kontingensi' },
];

const INITIAL_PROMPTS = [
  'Estimasi rumah tinggal 2 lantai 150 m² di Bandung, kelas Standar SNI pakai bata ringan',
  'Rencanakan gudang baja WF 400 m² di Semarang dengan anggaran ekonomis',
  'Berapa kisaran biaya bangun ruko 3 lantai per m² di Surabaya saat ini?',
];

const POST_RAB_PROMPTS = [
  'Pos pekerjaan mana yang paling dominan dan opsi hemat yang aman?',
  'Ringkas material utama yang perlu dipesan di tahap awal proyek',
  'Apakah estimasi biaya per m² ini sudah wajar untuk lokasi proyek?',
];

export function MultiAgentChatbox({
  messages,
  onSendMessage,
  onClearChat,
  onApplySpecs,
  onApplyAndRun,
  isSending,
  isPipelineRunning,
  hasRabResult,
  compact = false,
  specs,
  pipeline,
}: MultiAgentChatboxProps) {
  const [input, setInput] = useState('');
  const [target, setTarget] = useState<ChatAgentTarget>('auto');
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Scroll only the internal message container when new messages arrive
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || messages.length === 0) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, isSending]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendMessage(trimmed, target);
  };

  const handleQuickPrompt = async (promptText: string) => {
    if (isSending) return;
    await onSendMessage(promptText, target);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const activeTargetInfo = TARGET_OPTIONS.find((t) => t.id === target) ?? TARGET_OPTIONS[0];
  const promptSuggestions = hasRabResult ? POST_RAB_PROMPTS : INITIAL_PROMPTS;
  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  const completedAgentCount = [
    pipeline.agent1,
    pipeline.agent2,
    pipeline.agent3,
    pipeline.agent4,
    pipeline.agent5,
  ].filter(Boolean).length;

  return (
    <section
      id="multi-agent-chatbox"
      className="rounded-lg border border-slate-200 bg-white overflow-hidden"
      aria-label="Chatbox Tim Multi-Agent AI"
    >
      {/* Header */}
      <div className="border-b border-slate-200 px-5 py-3.5 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-blue-700 shrink-0" />
              <h2 className="text-sm font-semibold text-slate-900">
                Chatbox Tim Multi-Agent AI
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {completedAgentCount > 0
                ? `Terhubung dengan konteks proyek ${specs.namaProyek} (${completedAgentCount}/5 agen selesai).`
                : 'Ceritakan kebutuhan bangunan Anda untuk mengisi form otomatis, atau ajukan pertanyaan teknis RAB.'}
            </p>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Bersihkan</span>
            </button>
          )}
        </div>

        {/* Agent target segmented selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Pilih agen tujuan"
            className="flex items-center gap-1 overflow-x-auto rounded-md bg-slate-100 p-1"
          >
            {TARGET_OPTIONS.map((opt) => {
              const active = target === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTarget(opt.id)}
                  className={`cursor-pointer whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] text-slate-500 whitespace-nowrap truncate">
            {activeTargetInfo.hint}
          </span>
        </div>
      </div>

      {/* Messages area */}
      <div
        ref={scrollContainerRef}
        className={`overflow-y-auto px-5 py-4 space-y-4 bg-slate-50/40 ${
          compact ? 'max-h-[340px] min-h-[200px]' : 'max-h-[420px] min-h-[260px]'
        }`}
      >
        {messages.length === 0 ? (
          <div className="space-y-4">
            <div className="rounded-md border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-700">
              <div className="font-semibold text-slate-900">
                Koordinator · Tim 5 Agen KonstruksiCalc
              </div>
              <p className="mt-1.5 text-slate-600">
                Halo! Anda dapat mengetik deskripsi bangunan langsung di sini (contoh: jenis bangunan, luas m², lantai, kota lokasi, dan material utama). Saya akan membantu merumuskan parameter proyek untuk dieksekusi oleh Agen 1–5, atau menjawab pertanyaan teknis seputar standar SNI/AHSP dan efisiensi biaya.
              </p>
            </div>

            <div>
              <div className="text-[11px] font-medium text-slate-500 mb-2">
                Pertanyaan & perintah cepat:
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {promptSuggestions.map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    disabled={isSending}
                    onClick={() => void handleQuickPrompt(promptText)}
                    className="group cursor-pointer rounded-md border border-slate-200 bg-white px-3 py-2.5 text-left text-xs leading-snug text-slate-700 transition-colors hover:border-blue-600 hover:bg-blue-50/30 disabled:opacity-50"
                  >
                    <span className="group-hover:text-blue-900">{promptText}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] sm:max-w-[75%] rounded-lg bg-slate-900 px-3.5 py-2.5 text-xs leading-relaxed text-white">
                    {msg.targetAgent && msg.targetAgent !== 'auto' && (
                      <div className="mb-1 text-[10px] font-mono text-slate-300">
                        Kepada Agen 0{msg.targetAgent}
                      </div>
                    )}
                    <div className="whitespace-pre-line">{msg.content}</div>
                  </div>
                </div>
              );
            }

            if (msg.isError) {
              return (
                <div
                  key={msg.id}
                  className="flex items-start gap-2.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{msg.content}</span>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[92%] sm:max-w-[85%] space-y-2.5">
                  <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs leading-relaxed text-slate-800">
                    <div className="mb-1.5 flex flex-wrap items-center gap-x-1.5 text-[11px]">
                      <span className="font-semibold text-blue-800">
                        {msg.respondingAgent || 'Koordinator'}
                      </span>
                      {msg.respondingRole && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-slate-500">{msg.respondingRole}</span>
                        </>
                      )}
                    </div>
                    <div className="whitespace-pre-line text-slate-700">{msg.content}</div>

                    {/* Extracted specs actionable panel */}
                    {msg.suggestedSpecs && (
                      <div className="mt-3 rounded-md border border-blue-200 bg-blue-50/50 p-3">
                        <div className="text-[11px] font-semibold text-blue-900">
                          Parameter proyek terdeteksi dari percakapan
                        </div>
                        <div className="mt-1 font-mono text-[11px] text-slate-700 leading-relaxed">
                          {msg.suggestedSpecs.jenisBangunan} · {msg.suggestedSpecs.luasTotal} m² ·{' '}
                          {msg.suggestedSpecs.jumlahLantai} lt · {msg.suggestedSpecs.lokasi} ·{' '}
                          {msg.suggestedSpecs.kelasMaterial}
                        </div>
                        {msg.suggestedSpecs.catatanKhusus && (
                          <div className="mt-1 text-[11px] text-slate-600">
                            Catatan: {msg.suggestedSpecs.catatanKhusus}
                          </div>
                        )}
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onApplySpecs(msg.suggestedSpecs!)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-800 hover:bg-slate-50 transition-colors"
                          >
                            <span>Terapkan ke Form</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={isPipelineRunning}
                            onClick={() => onApplyAndRun(msg.suggestedSpecs!)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded bg-blue-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-800 transition-colors disabled:opacity-50"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>Terapkan & Hitung RAB</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-600">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-700" />
              <span>
                {target === 'auto'
                  ? 'Koordinator sedang mengarahkan pertanyaan ke agen spesialis...'
                  : `Agen 0${target} sedang menyusun jawaban teknis...`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Follow-up suggestions after assistant reply */}
      {!isSending &&
        lastAssistantMsg &&
        !lastAssistantMsg.isError &&
        lastAssistantMsg.suggestedFollowUps &&
        lastAssistantMsg.suggestedFollowUps.length > 0 && (
          <div className="border-t border-slate-100 bg-white px-5 py-2 flex items-center gap-2 overflow-x-auto">
            <span className="text-[11px] text-slate-400 shrink-0">Lanjutan:</span>
            {lastAssistantMsg.suggestedFollowUps.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => void handleQuickPrompt(f)}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700 transition-colors hover:border-blue-500 hover:bg-blue-50 hover:text-blue-800"
              >
                {f}
              </button>
            ))}
          </div>
        )}

      {/* Composer */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="border-t border-slate-200 bg-white p-3 sm:px-5 sm:py-3.5 flex items-end gap-2.5"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isSending}
          placeholder={
            hasRabResult
              ? 'Tanyakan pos biaya, penghematan VE, material, atau ubah spesifikasi...'
              : 'Tulis kebutuhan bangunan Anda atau tanyakan estimasi biaya per m²...'
          }
          className="flex-1 resize-none rounded-md border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          className="inline-flex h-[38px] sm:h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-md bg-blue-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 shrink-0 whitespace-nowrap"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Kirim</span>
        </button>
      </form>
    </section>
  );
}
