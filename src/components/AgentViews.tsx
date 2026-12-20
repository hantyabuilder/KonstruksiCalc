import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  buildFullMarkdownReport,
  buildMaterialsTsv,
  buildRabCsv,
  buildRabTsv,
  formatRupiah,
  formatVolume,
  triggerFileDownload,
} from '../lib/formatters';
import type {
  Agent1Output,
  Agent2Output,
  Agent3Output,
  Agent4Output,
  Agent5Output,
  PipelineState,
  ProjectSpecs,
  RabItem,
} from '../types/rab';

/* ---------- Shared Copy Helper ---------- */

function useCopyFeedback() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2200);
  };

  return { copiedKey, copy };
}

/* ---------- Agent 1: WBS Planner ---------- */

export function Agent1WbsView({ data }: { data: Agent1Output }) {
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const filteredDivisions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.divisions;
    return data.divisions
      .map((d) => ({
        ...d,
        items: d.items.filter(
          (it) =>
            it.name.toLowerCase().includes(q) ||
            it.specNote.toLowerCase().includes(q) ||
            d.name.toLowerCase().includes(q)
        ),
      }))
      .filter((d) => d.items.length > 0);
  }, [data.divisions, query]);

  const toggleDivision = (code: string) => {
    setCollapsed((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  return (
    <div className="space-y-6">
      {/* Architecture summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-b border-slate-200 pb-5">
        <div className="md:col-span-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Struktur Rincian Pekerjaan (WBS)
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {data.projectSummary}
          </p>
        </div>
        <div className="space-y-2 text-xs text-slate-600">
          <div>
            <span className="font-medium text-slate-900">Sistem Struktur:</span>{' '}
            {data.structuralSystem}
          </div>
          <div>
            <span className="font-medium text-slate-900">Rekomendasi Pondasi:</span>{' '}
            {data.foundationRecommendation}
          </div>
          <div className="font-mono text-slate-500 tabular-nums">
            {data.divisions.length} Divisi · {data.totalItems} Item Pekerjaan
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari item pekerjaan atau divisi..."
            className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            const allClosed = data.divisions.every((d) => collapsed[d.code]);
            const next: Record<string, boolean> = {};
            data.divisions.forEach((d) => {
              next[d.code] = !allClosed;
            });
            setCollapsed(next);
          }}
          className="cursor-pointer self-start sm:self-auto text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
        >
          {data.divisions.every((d) => collapsed[d.code])
            ? 'Buka Semua Divisi'
            : 'Lipat Semua Divisi'}
        </button>
      </div>

      {/* Hierarchical divisions */}
      <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
        {filteredDivisions.map((div) => {
          const isClosed = Boolean(collapsed[div.code]);
          return (
            <div key={div.code}>
              <button
                type="button"
                onClick={() => toggleDivision(div.code)}
                className="flex w-full cursor-pointer items-center justify-between gap-4 bg-slate-50/80 px-4 py-3 text-left transition-colors hover:bg-slate-100"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {isClosed ? (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
                  )}
                  <span className="font-mono text-xs font-semibold text-blue-800 shrink-0">
                    Div. {div.code}
                  </span>
                  <span className="text-sm font-semibold text-slate-900 truncate">
                    {div.name}
                  </span>
                </div>
                <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 shrink-0">
                  <span>{div.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{div.items.length} item</span>
                </div>
              </button>

              {!isClosed && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-t border-slate-200 text-[11px] font-medium text-slate-500">
                        <th className="py-2 pl-4 pr-3 w-20">Kode</th>
                        <th className="py-2 px-3">Uraian Item Pekerjaan</th>
                        <th className="py-2 px-3 w-16 text-center">Sat</th>
                        <th className="py-2 pl-3 pr-4">Catatan Teknis / Spesifikasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {div.items.map((it) => (
                        <tr key={it.code} className="hover:bg-slate-50/60">
                          <td className="py-2.5 pl-4 pr-3 font-mono text-slate-500 whitespace-nowrap">
                            {it.code}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {it.name}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono text-slate-600 whitespace-nowrap">
                            {it.unit}
                          </td>
                          <td className="py-2.5 pl-3 pr-4 text-slate-600 leading-relaxed">
                            {it.specNote}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
        {filteredDivisions.length === 0 && (
          <div className="p-8 text-center text-xs text-slate-500">
            Tidak ada item WBS yang cocok dengan pencarian &ldquo;{query}&rdquo;.
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Agent 2: Quantity Surveyor (BoQ) ---------- */

export function Agent2BoqView({ data }: { data: Agent2Output }) {
  const [query, setQuery] = useState('');

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.items;
    return data.items.filter(
      (it) =>
        it.name.toLowerCase().includes(q) ||
        it.divisionName.toLowerCase().includes(q) ||
        it.formulaNote.toLowerCase().includes(q)
    );
  }, [data.items, query]);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Bill of Quantities (BoQ) & Asumsi Dimensi
          </h3>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            Tapak ≈ {formatVolume(data.buildingFootprintM2)} m² · Dinding ≈{' '}
            {formatVolume(data.estimatedWallAreaM2)} m² · Atap ≈{' '}
            {formatVolume(data.estimatedRoofAreaM2)} m²
          </div>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          {data.methodologyNote}
        </p>

        {/* Technical assumptions grid */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-3 border-t border-slate-100 pt-4">
          {data.assumptions.map((a, idx) => (
            <div key={idx} className="text-xs">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold text-slate-900">{a.component}</span>
                <span className="font-mono text-blue-800 shrink-0">{a.dimension}</span>
              </div>
              <p className="mt-0.5 text-slate-500 leading-relaxed">{a.rationale}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Filter */}
      <div className="relative w-full sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari item BoQ atau rumus volume..."
          className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
        />
      </div>

      {/* BoQ Table */}
      <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="py-2.5 pl-4 pr-2 w-12">No</th>
              <th className="py-2.5 px-3">Divisi / Uraian Pekerjaan</th>
              <th className="py-2.5 px-3 w-16 text-center">Sat</th>
              <th className="py-2.5 px-3 w-24 text-right">Volume</th>
              <th className="py-2.5 pl-3 pr-4">Basis Rumus & Asumsi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredItems.map((it, idx) => (
              <tr key={`${it.code}-${idx}`} className="hover:bg-slate-50/70">
                <td className="py-2.5 pl-4 pr-2 font-mono text-slate-400 tabular-nums">
                  {idx + 1}
                </td>
                <td className="py-2.5 px-3">
                  <div className="text-[11px] text-slate-500">
                    Div. {it.divisionCode} · {it.divisionName}
                  </div>
                  <div className="font-medium text-slate-900">{it.name}</div>
                </td>
                <td className="py-2.5 px-3 text-center font-mono text-slate-600 whitespace-nowrap">
                  {it.unit}
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                  {formatVolume(it.volume)}
                </td>
                <td className="py-2.5 pl-3 pr-4 text-slate-600 leading-relaxed">
                  <span className="font-mono text-[11px] text-slate-700">{it.formulaNote}</span>
                  {it.assumptionBasis && (
                    <span className="text-slate-500"> — {it.assumptionBasis}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredItems.length === 0 && (
          <div className="p-8 text-center text-xs text-slate-500">
            Tidak ada baris BoQ yang sesuai dengan filter.
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Agent 3: AHSP & Complete RAB Table ---------- */

interface Agent3RabViewProps {
  specs: ProjectSpecs;
  pipeline: PipelineState;
  data: Agent3Output;
  contingencyPct: number;
  hasCustomEdits: boolean;
  onUpdateItem: (index: number, patch: Partial<Pick<RabItem, 'materialUnitPrice' | 'laborUnitPrice'>>) => void;
  onResetEdits: () => void;
}

export function Agent3RabView({
  specs,
  pipeline,
  data,
  contingencyPct,
  hasCustomEdits,
  onUpdateItem,
  onResetEdits,
}: Agent3RabViewProps) {
  const [query, setQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState<string>('ALL');
  const [editMode, setEditMode] = useState(false);
  const { copiedKey, copy } = useCopyFeedback();

  const indexedItems = useMemo(() => {
    return data.items.map((item, originalIndex) => ({ item, originalIndex }));
  }, [data.items]);

  const filteredIndexed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indexedItems.filter(({ item }) => {
      if (divisionFilter !== 'ALL' && item.divisionCode !== divisionFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.divisionName.toLowerCase().includes(q) ||
        item.ahspReference.toLowerCase().includes(q)
      );
    });
  }, [indexedItems, query, divisionFilter]);

  // Group filtered rows by division in order
  const groupedDivisions = useMemo(() => {
    const map = new Map<
      string,
      { code: string; name: string; subtotal: number; rows: typeof filteredIndexed }
    >();
    for (const entry of filteredIndexed) {
      const code = entry.item.divisionCode;
      const existing = map.get(code);
      if (existing) {
        existing.rows.push(entry);
        existing.subtotal += entry.item.totalPrice;
      } else {
        map.set(code, {
          code,
          name: entry.item.divisionName,
          subtotal: entry.item.totalPrice,
          rows: [entry],
        });
      }
    }
    return Array.from(map.values());
  }, [filteredIndexed]);

  const maxDivSubtotal = useMemo(
    () => Math.max(1, ...data.divisionSummaries.map((d) => d.subtotal)),
    [data.divisionSummaries]
  );

  const safeSlug = specs.namaProyek
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'proyek';

  const handleDownloadCsv = () => {
    const csv = buildRabCsv(specs, data, contingencyPct);
    triggerFileDownload(`rab-${safeSlug}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  const handleDownloadMd = () => {
    const md = buildFullMarkdownReport(specs, pipeline, contingencyPct);
    triggerFileDownload(`laporan-rab-${safeSlug}.md`, md, 'text/markdown;charset=utf-8;');
  };

  const contingencyAmount = Math.round((data.grandTotal * contingencyPct) / 100);

  return (
    <div className="space-y-6">
      {/* Regional basis header & export actions */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span>Indeks Biaya Wilayah</span>
            <span className="font-mono font-semibold text-slate-900">
              {data.regionalCostIndex.toFixed(2)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{specs.lokasi}</span>
            <span aria-hidden="true">·</span>
            <span>{specs.kelasMaterial}</span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {data.regionalBasisNote}
          </p>
          <p className="mt-1 text-xs text-slate-500">{data.wageZoneSummary}</p>
        </div>

        {/* Export actions */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => copy('rab', buildRabTsv(data))}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            {copiedKey === 'rab' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" />
                <span>Tersalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-slate-500" />
                <span>Salin Tabel RAB</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Unduh CSV</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMd}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Unduh Laporan (.md)</span>
          </button>
        </div>
      </div>

      {/* Cost distribution horizontal bars */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-900">
            Distribusi Biaya per Divisi Pekerjaan
          </h3>
          <span className="text-[11px] text-slate-500">
            Klik divisi untuk memfilter tabel RAB
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2.5">
          {data.divisionSummaries.map((div) => {
            const widthPct = Math.max(2, (div.subtotal / maxDivSubtotal) * 100);
            const selected = divisionFilter === div.code;
            return (
              <button
                key={div.code}
                type="button"
                onClick={() =>
                  setDivisionFilter((prev) => (prev === div.code ? 'ALL' : div.code))
                }
                className={`group cursor-pointer text-left rounded p-1.5 -m-1.5 transition-colors ${
                  selected ? 'bg-blue-50' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span
                    className={`truncate font-medium ${
                      selected ? 'text-blue-800' : 'text-slate-700'
                    }`}
                  >
                    {div.code}. {div.name}
                  </span>
                  <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                    {div.sharePct.toFixed(1)}%
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-all ${
                        div.category === 'Struktur'
                          ? 'bg-slate-800'
                          : div.category === 'Finishing & Arsitektur'
                            ? 'bg-blue-600'
                            : 'bg-slate-400'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums w-24 text-right shrink-0">
                    {formatRupiah(div.subtotal, false)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Table controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari uraian atau kode AHSP..."
              className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
          <select
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            aria-label="Filter divisi pekerjaan"
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">Semua Divisi ({data.items.length} item)</option>
            {data.divisionSummaries.map((d) => (
              <option key={d.code} value={d.code}>
                Div. {d.code} — {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasCustomEdits && (
            <button
              type="button"
              onClick={onResetEdits}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Harga AI</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              editMode
                ? 'border-blue-700 bg-blue-50 text-blue-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>{editMode ? 'Selesai Koreksi' : 'Koreksi Harga Satuan'}</span>
          </button>
        </div>
      </div>

      {/* Main RAB Table */}
      <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-900 text-[11px] font-medium text-white">
              <th className="py-3 pl-4 pr-2 w-12">No</th>
              <th className="py-3 px-3">Uraian Pekerjaan</th>
              <th className="py-3 px-2 w-14 text-center">Sat</th>
              <th className="py-3 px-2 w-20 text-right">Volume</th>
              <th className="py-3 px-2 w-28 text-right">Bahan (Rp)</th>
              <th className="py-3 px-2 w-28 text-right">Upah (Rp)</th>
              <th className="py-3 px-3 w-32 text-right">Harga Satuan (Rp)</th>
              <th className="py-3 pl-3 pr-4 w-36 text-right">Jumlah Harga (Rp)</th>
            </tr>
          </thead>
          <tbody className="text-xs">
            {groupedDivisions.map((group) => (
              <FragmentGroup
                key={group.code}
                group={group}
                editMode={editMode}
                onUpdateItem={onUpdateItem}
              />
            ))}
          </tbody>
          <tfoot className="border-t-2 border-slate-900 bg-slate-50 text-xs">
            <tr>
              <td colSpan={7} className="py-3 pl-4 pr-3 text-right font-semibold text-slate-900">
                TOTAL BIAYA FISIK RAB (A)
              </td>
              <td className="py-3 pl-3 pr-4 text-right font-mono text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
                {formatRupiah(data.grandTotal)}
              </td>
            </tr>
            <tr className="border-t border-slate-200">
              <td colSpan={7} className="py-2 pl-4 pr-3 text-right text-slate-600">
                Estimasi Kontingensi / Biaya Tak Terduga ({contingencyPct}%)
              </td>
              <td className="py-2 pl-3 pr-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                {formatRupiah(contingencyAmount)}
              </td>
            </tr>
            <tr className="border-t border-slate-200 bg-blue-50/60">
              <td colSpan={7} className="py-3 pl-4 pr-3 text-right font-semibold text-blue-900">
                TOTAL ANGGARAN TERMASUK KONTINGENSI
              </td>
              <td className="py-3 pl-3 pr-4 text-right font-mono text-sm font-bold text-blue-900 tabular-nums whitespace-nowrap">
                {formatRupiah(data.grandTotal + contingencyAmount)}
              </td>
            </tr>
          </tfoot>
        </table>
        {groupedDivisions.length === 0 && (
          <div className="p-8 text-center text-xs text-slate-500">
            Tidak ada baris RAB yang cocok dengan filter pencarian.
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">
        Catatan: Angka RAB di atas merupakan biaya fisik langsung (belum termasuk PPN 11%, biaya perizinan PBG/IMB, jasa konsultan perencana/pengawas, atau pembebasan lahan). Anda dapat mengaktifkan tombol &ldquo;Koreksi Harga Satuan&rdquo; untuk menyesuaikan harga sesuai survei toko bangunan lokal.
      </p>
    </div>
  );
}

function FragmentGroup({
  group,
  editMode,
  onUpdateItem,
}: {
  group: {
    code: string;
    name: string;
    subtotal: number;
    rows: { item: RabItem; originalIndex: number }[];
  };
  editMode: boolean;
  onUpdateItem: (
    index: number,
    patch: Partial<Pick<RabItem, 'materialUnitPrice' | 'laborUnitPrice'>>
  ) => void;
}) {
  return (
    <>
      <tr className="border-t border-slate-200 bg-slate-100/90">
        <td className="py-2 pl-4 pr-2 font-mono font-semibold text-blue-800">
          {group.code}
        </td>
        <td colSpan={6} className="py-2 px-3 font-semibold text-slate-900">
          {group.name}
        </td>
        <td className="py-2 pl-3 pr-4 text-right font-mono font-semibold text-slate-800 tabular-nums whitespace-nowrap">
          {formatRupiah(group.subtotal, false)}
        </td>
      </tr>
      {group.rows.map(({ item, originalIndex }, idx) => (
        <tr
          key={`${item.code}-${originalIndex}`}
          className="border-t border-slate-100 hover:bg-blue-50/30 transition-colors"
        >
          <td className="py-2.5 pl-4 pr-2 font-mono text-slate-400 tabular-nums">
            {idx + 1}
          </td>
          <td className="py-2.5 px-3">
            <div className="font-medium text-slate-900">{item.name}</div>
            <div className="text-[11px] text-slate-400">{item.ahspReference}</div>
          </td>
          <td className="py-2.5 px-2 text-center font-mono text-slate-600 whitespace-nowrap">
            {item.unit}
          </td>
          <td className="py-2.5 px-2 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
            {formatVolume(item.volume)}
          </td>
          <td className="py-2.5 px-2 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
            {editMode ? (
              <input
                type="number"
                min={0}
                step={1000}
                aria-label={`Harga bahan ${item.name}`}
                value={item.materialUnitPrice}
                onChange={(e) =>
                  onUpdateItem(originalIndex, {
                    materialUnitPrice: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-24 rounded border border-blue-300 bg-white px-1.5 py-1 text-right font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            ) : (
              formatRupiah(item.materialUnitPrice, false)
            )}
          </td>
          <td className="py-2.5 px-2 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
            {editMode ? (
              <input
                type="number"
                min={0}
                step={1000}
                aria-label={`Harga upah ${item.name}`}
                value={item.laborUnitPrice}
                onChange={(e) =>
                  onUpdateItem(originalIndex, {
                    laborUnitPrice: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-24 rounded border border-blue-300 bg-white px-1.5 py-1 text-right font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            ) : (
              formatRupiah(item.laborUnitPrice, false)
            )}
          </td>
          <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-800 tabular-nums whitespace-nowrap">
            {formatRupiah(item.unitPrice, false)}
          </td>
          <td className="py-2.5 pl-3 pr-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
            {formatRupiah(item.totalPrice, false)}
          </td>
        </tr>
      ))}
    </>
  );
}

/* ---------- Agent 4: Material & Manpower Analyst ---------- */

export function Agent4MaterialView({ data }: { data: Agent4Output }) {
  const { copiedKey, copy } = useCopyFeedback();

  return (
    <div className="space-y-8">
      {/* Header summary */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="max-w-2xl">
          <h3 className="text-sm font-semibold text-slate-900">
            Rekapitulasi Kebutuhan Material & Tenaga Kerja
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {data.procurementSummary}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-slate-500 tabular-nums">
            <span>Durasi {data.estimatedDurationWeeks} minggu ({data.estimatedDurationMonths} bulan)</span>
            <span aria-hidden="true">·</span>
            <span>Total {formatVolume(data.totalHok)} HOK</span>
            <span aria-hidden="true">·</span>
            <span>Puncak {data.peakCrewSize} pekerja/hari</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => copy('materials', buildMaterialsTsv(data.materials))}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          {copiedKey === 'materials' ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>Daftar Tersalin</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-slate-500" />
              <span>Salin Daftar Belanja</span>
            </>
          )}
        </button>
      </div>

      {/* Materials shopping list */}
      <div>
        <h4 className="text-xs font-semibold text-slate-900 mb-3">
          Daftar Belanja Material Utama (Termasuk Estimasi Waste)
        </h4>
        <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 pl-4 pr-2 w-10">No</th>
                <th className="py-2.5 px-3">Material & Spesifikasi</th>
                <th className="py-2.5 px-3 w-20 text-right">Waste</th>
                <th className="py-2.5 px-3 w-24 text-right">Kebutuhan</th>
                <th className="py-2.5 px-2 w-16 text-center">Sat</th>
                <th className="py-2.5 px-3 w-28 text-right">Harga Sat. (Rp)</th>
                <th className="py-2.5 pl-3 pr-4 w-32 text-right">Subtotal (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.materials.map((m, idx) => (
                <tr key={`${m.name}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pl-4 pr-2 font-mono text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">{m.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {m.category} · {m.specification}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-500 tabular-nums">
                    {m.wasteFactorPct}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatVolume(m.quantity)}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-slate-600">
                    {m.unit}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                    {formatRupiah(m.estimatedUnitPrice, false)}
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(m.subtotal, false)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-300 bg-slate-50 text-xs">
              <tr>
                <td colSpan={6} className="py-2.5 pl-4 pr-3 text-right font-semibold text-slate-900">
                  Estimasi Belanja Material Utama
                </td>
                <td className="py-2.5 pl-3 pr-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(data.totalMaterialEstimate)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Manpower HOK */}
      <div>
        <h4 className="text-xs font-semibold text-slate-900 mb-3">
          Kebutuhan Tenaga Kerja (Hari Orang Kerja / HOK)
        </h4>
        <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 pl-4 pr-3">Keahlian / Posisi</th>
                <th className="py-2.5 px-3 text-right">Puncak (Orang)</th>
                <th className="py-2.5 px-3 text-right">Total HOK</th>
                <th className="py-2.5 px-3 text-right">Upah / Hari (Rp)</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Subtotal Upah (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {data.manpower.map((mp, idx) => (
                <tr key={`${mp.role}-${idx}`} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pl-4 pr-3 font-medium text-slate-900">
                    {mp.role}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                    {mp.peakWorkers}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatVolume(mp.hok)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                    {formatRupiah(mp.dailyWage, false)}
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(mp.totalWage, false)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-300 bg-slate-50 text-xs">
              <tr>
                <td colSpan={2} className="py-2.5 pl-4 pr-3 text-right font-semibold text-slate-900">
                  Total Tenaga Kerja
                </td>
                <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                  {formatVolume(data.totalHok)}
                </td>
                <td className="py-2.5 px-3" />
                <td className="py-2.5 pl-3 pr-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatRupiah(data.totalManpowerEstimate)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Phased Construction Schedule (Gantt Bar) */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-semibold text-slate-900">
            Estimasi Jadwal Pelaksanaan (Kurva Fase)
          </h4>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            Minggu 1 – Minggu {data.estimatedDurationWeeks}
          </span>
        </div>
        <div className="rounded-md border border-slate-200 bg-white divide-y divide-slate-100">
          {data.schedule.map((ph, idx) => {
            const totalW = Math.max(1, data.estimatedDurationWeeks);
            const leftPct = Math.min(95, ((ph.startWeek - 1) / totalW) * 100);
            const widthPct = Math.max(4, Math.min(100 - leftPct, (ph.durationWeeks / totalW) * 100));
            const endWeek = ph.startWeek + ph.durationWeeks - 1;
            return (
              <div
                key={`${ph.phase}-${idx}`}
                className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-3 px-4 py-3 items-center"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900">{ph.phase}</div>
                  <div className="text-[11px] text-slate-500 truncate">{ph.keyMilestone}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative h-5 flex-1 rounded bg-slate-100 overflow-hidden">
                    <div
                      className={`absolute top-1 bottom-1 rounded-xs ${
                        idx % 2 === 0 ? 'bg-blue-700' : 'bg-slate-800'
                      }`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={`${ph.phase}: Minggu ${ph.startWeek}–${endWeek}`}
                    />
                  </div>
                  <span className="font-mono text-[11px] text-slate-600 tabular-nums w-20 text-right shrink-0">
                    M{ph.startWeek}–M{endWeek} ({ph.durationWeeks}m)
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Agent 5: Value Engineering & Risk Auditor ---------- */

interface Agent5AuditViewProps {
  agent3: Agent3Output;
  data: Agent5Output;
  contingencyPct: number;
  onChangeContingencyPct: (pct: number) => void;
}

export function Agent5AuditView({
  agent3,
  data,
  contingencyPct,
  onChangeContingencyPct,
}: Agent5AuditViewProps) {
  const minBench = Math.min(data.benchmarkLowPerM2, agent3.costPerM2) * 0.92;
  const maxBench = Math.max(data.benchmarkHighPerM2, agent3.costPerM2) * 1.08;
  const span = Math.max(1, maxBench - minBench);
  const projectPosPct = Math.min(98, Math.max(2, ((agent3.costPerM2 - minBench) / span) * 100));
  const rangeLeftPct = Math.max(0, ((data.benchmarkLowPerM2 - minBench) / span) * 100);
  const rangeRightPct = Math.min(100, ((data.benchmarkHighPerM2 - minBench) / span) * 100);

  const contingencyAmount = Math.round((agent3.grandTotal * contingencyPct) / 100);
  const totalSafeBudget = agent3.grandTotal + contingencyAmount;

  return (
    <div className="space-y-8">
      {/* Executive summary */}
      <div className="border-b border-slate-200 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            Ringkasan Eksekutif & Audit Kewajaran Harga
          </h3>
          <span
            className={`text-xs font-semibold ${
              data.marketBenchmarkStatus === 'Wajar Sesuai Pasar'
                ? 'text-emerald-700'
                : data.marketBenchmarkStatus === 'Di Atas Rata-rata'
                  ? 'text-amber-700'
                  : 'text-blue-700'
            }`}
          >
            Status Pasar: {data.marketBenchmarkStatus}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          {data.executiveSummary}
        </p>

        {/* Rp/m2 Market Benchmark Range Bar */}
        <div className="mt-5 rounded-md border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">
              Posisi Biaya Proyek vs. Rentang Pasar Wilayah
            </span>
            <span className="font-mono font-semibold text-blue-800 tabular-nums">
              Proyek: {formatRupiah(agent3.costPerM2)}/m²
            </span>
          </div>

          <div className="relative mt-4 h-3 rounded-full bg-slate-200">
            {/* Market normal band */}
            <div
              className="absolute top-0 bottom-0 rounded-full bg-emerald-200"
              style={{
                left: `${rangeLeftPct}%`,
                width: `${Math.max(4, rangeRightPct - rangeLeftPct)}%`,
              }}
              title="Rentang pasar wajar"
            />
            {/* Project marker */}
            <div
              className="absolute -top-1.5 h-6 w-1 rounded-full bg-blue-700"
              style={{ left: `calc(${projectPosPct}% - 2px)` }}
              title={`Biaya proyek: ${formatRupiah(agent3.costPerM2)}/m²`}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums">
            <span>Bawah: {formatRupiah(data.benchmarkLowPerM2)}</span>
            <span>Median: {formatRupiah(data.benchmarkMidPerM2)}</span>
            <span>Atas: {formatRupiah(data.benchmarkHighPerM2)}</span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            {data.benchmarkCommentary}
          </p>
        </div>
      </div>

      {/* Top cost drivers */}
      <div>
        <h4 className="text-xs font-semibold text-slate-900 mb-3">
          Pos Pekerjaan Paling Dominan (Cost Drivers)
        </h4>
        <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
          {data.topCostDrivers.map((cd, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-2 px-4 py-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{cd.divisionName}</div>
                <div className="font-mono text-slate-600 tabular-nums mt-0.5">
                  {formatRupiah(cd.amount)} · {cd.sharePct.toFixed(1)}%
                </div>
              </div>
              <p className="text-slate-600 leading-relaxed">{cd.auditNote}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Value Engineering recommendations */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h4 className="text-xs font-semibold text-slate-900">
            Opsi Efisiensi Biaya (Value Engineering)
          </h4>
          <span className="font-mono text-xs text-emerald-700 font-semibold tabular-nums">
            Potensi hemat gabungan s.d. {formatRupiah(data.potentialTotalSavingRp)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.valueEngineeringOptions.map((opt, idx) => (
            <div
              key={idx}
              className="flex flex-col rounded-md border border-slate-200 bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-xs text-slate-500">
                  {opt.targetArea} · Prioritas {opt.priority}
                </div>
                <div className="font-mono text-xs font-semibold text-emerald-700 tabular-nums shrink-0">
                  -{opt.estimatedSavingPct}%
                </div>
              </div>
              <h5 className="mt-1 text-sm font-semibold text-slate-900">{opt.title}</h5>
              <div className="mt-3 space-y-1.5 text-xs text-slate-600 leading-relaxed flex-1">
                <div>
                  <span className="font-medium text-slate-800">Semula:</span>{' '}
                  {opt.currentApproach}
                </div>
                <div>
                  <span className="font-medium text-slate-800">Usulan VE:</span>{' '}
                  {opt.proposedApproach}
                </div>
                <div>
                  <span className="font-medium text-slate-800">Dampak Struktur:</span>{' '}
                  {opt.structuralImpact}
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">Estimasi Penghematan</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(opt.estimatedSavingRp)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Contingency Calculator */}
      <div className="rounded-md border border-slate-200 bg-slate-50/70 p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              Simulasi Dana Kontingensi (Biaya Tak Terduga 5% – 10%)
            </h4>
            <p className="mt-0.5 text-xs text-slate-600">
              Rekomendasi Agen 5:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {data.recommendedContingencyPct}%
              </span>{' '}
              — {data.contingencyRationale}
            </p>
          </div>
          <div className="font-mono text-2xl font-bold text-blue-800 tabular-nums shrink-0">
            {contingencyPct}%
          </div>
        </div>

        <input
          type="range"
          min={5}
          max={10}
          step={0.5}
          value={contingencyPct}
          onChange={(e) => onChangeContingencyPct(Number(e.target.value))}
          aria-label="Persentase kontingensi"
          className="mt-4 w-full accent-blue-700 cursor-pointer"
        />
        <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-500 tabular-nums">
          <span>5% (Konservatif rendah)</span>
          <span>7,5% (Moderat)</span>
          <span>10% (Risiko lapangan tinggi)</span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-200 pt-4 text-xs">
          <div>
            <div className="text-slate-500">RAB Fisik Dasar</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {formatRupiah(agent3.grandTotal)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Cadangan Kontingensi ({contingencyPct}%)</div>
            <div className="mt-0.5 font-mono text-sm font-semibold text-slate-900 tabular-nums">
              {formatRupiah(contingencyAmount)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Total Anggaran Aman Disiapkan</div>
            <div className="mt-0.5 font-mono text-sm font-bold text-blue-900 tabular-nums">
              {formatRupiah(totalSafeBudget)}
            </div>
          </div>
        </div>
      </div>

      {/* Key risks */}
      <div>
        <h4 className="text-xs font-semibold text-slate-900 mb-3">
          Daftar Risiko Utama & Mitigasi
        </h4>
        <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white">
          {data.keyRisks.map((r, idx) => (
            <div key={idx} className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 px-4 py-3 text-xs">
              <div className="flex items-center gap-1.5 w-28 shrink-0 font-semibold">
                <AlertTriangle
                  className={`h-3.5 w-3.5 ${
                    r.impactLevel === 'Tinggi'
                      ? 'text-red-600'
                      : r.impactLevel === 'Sedang'
                        ? 'text-amber-600'
                        : 'text-slate-500'
                  }`}
                />
                <span
                  className={
                    r.impactLevel === 'Tinggi'
                      ? 'text-red-700'
                      : r.impactLevel === 'Sedang'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                  }
                >
                  Risiko {r.impactLevel}
                </span>
              </div>
              <div className="flex-1">
                <div className="font-semibold text-slate-900">{r.risk}</div>
                <p className="mt-0.5 text-slate-600 leading-relaxed">{r.mitigation}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Formal Technical Disclaimer */}
      <div className="rounded-md border border-slate-300 bg-slate-50 p-4 text-xs text-slate-700">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="h-4 w-4 text-slate-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-slate-900">
              Disclaimer Teknis — Estimasi Awal (Engineer&rsquo;s Estimate / EE)
            </div>
            <p className="leading-relaxed text-slate-600">
              {data.technicalDisclaimer}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
