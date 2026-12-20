import { Loader2, Play, Square } from 'lucide-react';
import {
  BUILDING_TYPES,
  INDONESIAN_LOCATIONS,
  MATERIAL_CLASSES,
  QUICK_AREA_PRESETS,
} from '../lib/presets';
import type { BuildingType, MaterialClass, ProjectSpecs } from '../types/rab';

interface ProjectFormPanelProps {
  specs: ProjectSpecs;
  onChange: (next: ProjectSpecs) => void;
  onSubmit: () => void;
  onCancel: () => void;
  isRunning: boolean;
  runningStepLabel: string | null;
  formError: string | null;
}

export function ProjectFormPanel({
  specs,
  onChange,
  onSubmit,
  onCancel,
  isRunning,
  runningStepLabel,
  formError,
}: ProjectFormPanelProps) {
  const isCustomFloor = specs.jumlahLantai >= 4;

  const update = <K extends keyof ProjectSpecs>(key: K, value: ProjectSpecs[K]) => {
    onChange({ ...specs, [key]: value });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isRunning) onSubmit();
  };

  return (
    <aside className="rounded-lg border border-slate-200 bg-white lg:sticky lg:top-20">
      <div className="border-b border-slate-200 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">Parameter Proyek</h2>
        <p className="mt-1 text-xs text-slate-500">
          Masukkan spesifikasi bangunan sebagai basis kerja kelima agen.
        </p>
      </div>

      <form onSubmit={handleFormSubmit} className="space-y-4 p-5">
        <div>
          <label
            htmlFor="namaProyek"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Nama Proyek
          </label>
          <input
            id="namaProyek"
            type="text"
            value={specs.namaProyek}
            disabled={isRunning}
            onChange={(e) => update('namaProyek', e.target.value)}
            placeholder="Misal: Rumah Tinggal 2 Lantai"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor="jenisBangunan"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Jenis Bangunan
          </label>
          <select
            id="jenisBangunan"
            value={specs.jenisBangunan}
            disabled={isRunning}
            onChange={(e) => update('jenisBangunan', e.target.value as BuildingType)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50 disabled:text-slate-500"
          >
            {BUILDING_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="luasTotal"
              className="text-xs font-medium text-slate-700"
            >
              Luas Bangunan Total (m²)
            </label>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              ≈ {(specs.luasTotal / Math.max(1, specs.jumlahLantai)).toFixed(0)} m²/lt
            </span>
          </div>
          <input
            id="luasTotal"
            type="number"
            min={15}
            max={50000}
            step={1}
            required
            disabled={isRunning}
            value={specs.luasTotal || ''}
            onChange={(e) => update('luasTotal', Number(e.target.value))}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50 disabled:text-slate-500"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {QUICK_AREA_PRESETS.map((area) => {
              const active = specs.luasTotal === area;
              return (
                <button
                  key={area}
                  type="button"
                  disabled={isRunning}
                  onClick={() => update('luasTotal', area)}
                  className={`cursor-pointer rounded px-2 py-1 font-mono text-xs tabular-nums transition-colors ${
                    active
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  } disabled:opacity-50`}
                >
                  {area}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Jumlah Lantai
            </span>
            <div className="grid grid-cols-4 gap-1 rounded-md bg-slate-100 p-1">
              {[1, 2, 3, 4].map((fl) => {
                const active = fl === 4 ? isCustomFloor : specs.jumlahLantai === fl;
                return (
                  <button
                    key={fl}
                    type="button"
                    disabled={isRunning}
                    onClick={() => update('jumlahLantai', fl)}
                    className={`cursor-pointer rounded py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-blue-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {fl === 4 ? '4+' : fl}
                  </button>
                );
              })}
            </div>
            {isCustomFloor && (
              <input
                type="number"
                min={4}
                max={20}
                disabled={isRunning}
                value={specs.jumlahLantai}
                onChange={(e) =>
                  update('jumlahLantai', Math.min(20, Math.max(4, Number(e.target.value) || 4)))
                }
                aria-label="Jumlah lantai kustom"
                className="mt-2 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="tinggiPlafon"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Tinggi Plafon (m)
            </label>
            <input
              id="tinggiPlafon"
              type="number"
              min={2.4}
              max={15}
              step={0.1}
              disabled={isRunning}
              value={specs.tinggiPlafon || ''}
              onChange={(e) => update('tinggiPlafon', Number(e.target.value))}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="lokasi"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Lokasi Kota / Provinsi Proyek
          </label>
          <input
            id="lokasi"
            type="text"
            list="lokasi-indonesia-list"
            required
            disabled={isRunning}
            value={specs.lokasi}
            onChange={(e) => update('lokasi', e.target.value)}
            placeholder="Contoh: Bandung, Jawa Barat"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50 disabled:text-slate-500"
          />
          <datalist id="lokasi-indonesia-list">
            {INDONESIAN_LOCATIONS.map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
          <p className="mt-1 text-[11px] text-slate-500">
            Menyesuaikan indeks harga material (IKK) dan upah tukang daerah.
          </p>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 mb-1.5">
            Kelas Spesifikasi Material
          </span>
          <div className="grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1">
            {MATERIAL_CLASSES.map((mc) => {
              const active = specs.kelasMaterial === mc.value;
              return (
                <button
                  key={mc.value}
                  type="button"
                  disabled={isRunning}
                  onClick={() => update('kelasMaterial', mc.value as MaterialClass)}
                  className={`cursor-pointer rounded px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-blue-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mc.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {MATERIAL_CLASSES.find((m) => m.value === specs.kelasMaterial)?.desc}
          </p>
        </div>

        <div>
          <label
            htmlFor="catatanKhusus"
            className="block text-xs font-medium text-slate-700 mb-1.5"
          >
            Catatan Khusus <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <textarea
            id="catatanKhusus"
            rows={3}
            disabled={isRunning}
            value={specs.catatanKhusus}
            onChange={(e) => update('catatanKhusus', e.target.value)}
            placeholder="Contoh: Pondasi tiang pancang/bore pile, rangka atap baja ringan vs WF, menggunakan bata ringan AAC..."
            className="w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-50 disabled:text-slate-500"
          />
        </div>

        {formError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {formError}
          </div>
        )}

        <div className="pt-1 flex flex-col gap-2">
          <button
            type="submit"
            disabled={isRunning}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-blue-600/80"
          >
            {isRunning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="truncate">{runningStepLabel || 'Menyusun RAB...'}</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Hitung RAB Multi-Agent</span>
              </>
            )}
          </button>

          {isRunning && (
            <button
              type="button"
              onClick={onCancel}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Hentikan Proses</span>
            </button>
          )}
        </div>
      </form>
    </aside>
  );
}
