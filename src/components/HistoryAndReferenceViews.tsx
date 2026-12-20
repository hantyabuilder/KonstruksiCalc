import { ArrowUpRight, FolderOpen, Trash2 } from 'lucide-react';
import { formatDateId, formatRupiah } from '../lib/formatters';
import { REGIONAL_INDEX_REFERENCE, SNI_REFERENCE_DIVISIONS } from '../lib/presets';
import type { SavedRabRecord } from '../types/rab';

interface HistoryViewProps {
  records: SavedRabRecord[];
  onLoad: (record: SavedRabRecord) => void;
  onDelete: (id: string) => void;
  onGoToStudio: () => void;
}

export function HistoryView({
  records,
  onLoad,
  onDelete,
  onGoToStudio,
}: HistoryViewProps) {
  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Riwayat Estimasi RAB
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Proyek yang pernah Anda hitung tersimpan lokal di browser ini untuk dibuka kembali atau dibandingkan.
        </p>
      </div>

      {records.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-14 text-center">
          <FolderOpen className="mx-auto h-7 w-7 text-slate-400" />
          <h2 className="mt-3 text-sm font-semibold text-slate-900">
            Belum Ada Riwayat Proyek
          </h2>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Setiap penyusunan RAB yang selesai di Studio RAB akan otomatis tersimpan di daftar ini.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-5 cursor-pointer rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
          >
            Buka Studio RAB
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-3">Nama Proyek</th>
                <th className="py-3 px-3">Spesifikasi</th>
                <th className="py-3 px-3">Lokasi</th>
                <th className="py-3 px-3 text-right">Total RAB</th>
                <th className="py-3 px-3 text-right">Biaya / m²</th>
                <th className="py-3 pl-3 pr-5 text-right w-40">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {records.map((rec) => {
                const a3 = rec.pipeline.agent3;
                return (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="font-semibold text-slate-900">
                        {rec.specs.namaProyek}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {formatDateId(rec.createdAt)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-600">
                      {rec.specs.jenisBangunan} · {rec.specs.luasTotal} m² ·{' '}
                      {rec.specs.jumlahLantai} lt · {rec.specs.kelasMaterial}
                    </td>
                    <td className="py-3.5 px-3 text-slate-600">{rec.specs.lokasi}</td>
                    <td className="py-3.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {a3 ? formatRupiah(a3.grandTotal) : '—'}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono text-blue-800 tabular-nums whitespace-nowrap">
                      {a3 ? formatRupiah(a3.costPerM2) : '—'}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onLoad(rec)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                        >
                          <span>Buka</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(rec.id)}
                          aria-label={`Hapus ${rec.specs.namaProyek}`}
                          className="cursor-pointer rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ReferenceView() {
  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          Referensi Struktur Divisi SNI / AHSP
        </h1>
        <p className="mt-1 text-sm text-slate-600 max-w-3xl">
          Panduan ringkas sembilan divisi pekerjaan konstruksi gedung di Indonesia, porsi biaya tipikal, serta perkiraan indeks kemahalan konstruksi (IKK) antar wilayah yang dijadikan acuan awal kelima agen.
        </p>
      </div>

      <section>
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Struktur 9 Divisi Pekerjaan Gedung
        </h2>
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-2 w-16">Divisi</th>
                <th className="py-3 px-3 w-64">Nama Divisi</th>
                <th className="py-3 px-3 w-28 text-right">Porsi Tipikal</th>
                <th className="py-3 px-3">Cakupan Pekerjaan Utama</th>
                <th className="py-3 pl-3 pr-5 w-60">Acuan Standar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {SNI_REFERENCE_DIVISIONS.map((div) => (
                <tr key={div.code} className="hover:bg-slate-50/70">
                  <td className="py-3 pl-5 pr-2 font-mono font-semibold text-blue-800">
                    {div.code}
                  </td>
                  <td className="py-3 px-3 font-semibold text-slate-900">
                    {div.name}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                    {div.typicalShare}
                  </td>
                  <td className="py-3 px-3 text-slate-600 leading-relaxed">
                    {div.scope}
                  </td>
                  <td className="py-3 pl-3 pr-5 font-mono text-[11px] text-slate-500">
                    {div.keyStandard}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Gambaran Indeks Kemahalan Konstruksi (IKK) per Wilayah
        </h2>
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 pl-5 pr-3">Wilayah</th>
                <th className="py-3 px-3 w-36 text-right">Rentang Indeks</th>
                <th className="py-3 pl-3 pr-5">Catatan Faktor Biaya</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {REGIONAL_INDEX_REFERENCE.map((row) => (
                <tr key={row.region} className="hover:bg-slate-50/70">
                  <td className="py-3 pl-5 pr-3 font-semibold text-slate-900">
                    {row.region}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-blue-800 tabular-nums whitespace-nowrap">
                    {row.index}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-slate-600">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="rounded-md border border-slate-300 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
        Angka porsi divisi dan indeks wilayah pada halaman ini bersifat indikatif untuk kebutuhan perencanaan awal (Engineer&rsquo;s Estimate). Nilai aktual sangat bergantung pada desain arsitektur-struktur detail (DED), kondisi tanah lokasi, akses mobilisasi material, serta harga satuan setempat saat pengadaan.
      </div>
    </div>
  );
}
