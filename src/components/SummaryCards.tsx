import { formatCompactRupiah, formatRupiah, formatVolume } from '../lib/formatters';
import type { Agent3Output, Agent4Output, Agent5Output } from '../types/rab';

interface SummaryCardsProps {
  agent3: Agent3Output | null;
  agent4: Agent4Output | null;
  agent5: Agent5Output | null;
  contingencyPct: number;
}

export function SummaryCards({
  agent3,
  agent4,
  agent5,
  contingencyPct,
}: SummaryCardsProps) {
  const grandTotal = agent3?.grandTotal ?? 0;
  const costPerM2 = agent3?.costPerM2 ?? 0;
  const structurePct = agent3?.structureSharePct ?? 0;
  const finishingPct = agent3?.finishingSharePct ?? 0;
  const mepPct = agent3?.mepOtherSharePct ?? 0;
  const contingencyAmount = Math.round((grandTotal * contingencyPct) / 100);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-lg border border-slate-200 bg-white">
      {/* KPI 1: Total Estimasi Biaya */}
      <div className="p-4 sm:p-5">
        <div className="text-xs font-medium text-slate-500">Total Estimasi Biaya</div>
        <div className="mt-2 font-mono text-lg sm:text-xl font-semibold tracking-tight text-slate-900 tabular-nums">
          {agent3 ? formatRupiah(grandTotal) : '—'}
        </div>
        <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
          {agent3
            ? `+ ${contingencyPct}% kontingensi: ${formatCompactRupiah(grandTotal + contingencyAmount)}`
            : 'Fisik bangunan (excl. PPN)'}
        </div>
      </div>

      {/* KPI 2: Biaya per m2 */}
      <div className="p-4 sm:p-5">
        <div className="text-xs font-medium text-slate-500">Biaya per m²</div>
        <div className="mt-2 font-mono text-lg sm:text-xl font-semibold tracking-tight text-blue-800 tabular-nums">
          {agent3 ? `${formatRupiah(costPerM2)}` : '—'}
        </div>
        <div className="mt-1 text-[11px] text-slate-500">
          {agent5
            ? `${agent5.marketBenchmarkStatus} · IKK ${agent3?.regionalCostIndex.toFixed(2)}`
            : agent3
              ? `Indeks Biaya Wilayah ${agent3.regionalCostIndex.toFixed(2)}`
              : 'Menunggu hasil Agen 3'}
        </div>
      </div>

      {/* KPI 3: Struktur vs Finishing */}
      <div className="p-4 sm:p-5">
        <div className="text-xs font-medium text-slate-500">Struktur / Finishing</div>
        <div className="mt-2 font-mono text-lg sm:text-xl font-semibold tracking-tight text-slate-900 tabular-nums">
          {agent3 ? `${structurePct.toFixed(0)}% / ${finishingPct.toFixed(0)}%` : '—'}
        </div>
        {agent3 ? (
          <div className="mt-2">
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="bg-slate-900 transition-all"
                style={{ width: `${Math.min(100, structurePct)}%` }}
                title={`Struktur: ${structurePct}%`}
              />
              <div
                className="bg-blue-600 transition-all"
                style={{ width: `${Math.min(100, finishingPct)}%` }}
                title={`Finishing: ${finishingPct}%`}
              />
              <div
                className="bg-slate-400 transition-all"
                style={{ width: `${Math.min(100, mepPct)}%` }}
                title={`MEP & Persiapan: ${mepPct}%`}
              />
            </div>
            <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
              MEP & Persiapan {mepPct.toFixed(0)}%
            </div>
          </div>
        ) : (
          <div className="mt-1 text-[11px] text-slate-500">Proporsi biaya konstruksi</div>
        )}
      </div>

      {/* KPI 4: Estimasi Durasi Kerja */}
      <div className="p-4 sm:p-5">
        <div className="text-xs font-medium text-slate-500">Estimasi Durasi Kerja</div>
        <div className="mt-2 font-mono text-lg sm:text-xl font-semibold tracking-tight text-slate-900 tabular-nums">
          {agent4 ? `${agent4.estimatedDurationWeeks} Minggu` : '—'}
        </div>
        <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
          {agent4
            ? `≈ ${agent4.estimatedDurationMonths} bulan · ${formatVolume(agent4.totalHok)} HOK`
            : 'Menunggu hasil Agen 4'}
        </div>
      </div>
    </div>
  );
}
