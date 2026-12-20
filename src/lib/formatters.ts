import type {
  Agent3Output,
  MaterialRequirement,
  PipelineState,
  ProjectSpecs,
  RabItem,
} from '../types/rab';

export function formatRupiah(amount: number, showPrefix = true): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = new Intl.NumberFormat('id-ID').format(safe);
  return showPrefix ? `Rp ${formatted}` : formatted;
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  return `${sign}${formatRupiah(abs)}`;
}

export function formatVolume(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDateId(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function recalculateAgent3(
  current: Agent3Output,
  updatedItems: RabItem[],
  luasTotal: number
): Agent3Output {
  const normalized = updatedItems.map((it) => {
    const volume = Math.max(0.01, Math.round((Number(it.volume) || 0.01) * 100) / 100);
    const materialUnitPrice = Math.max(0, Math.round(Number(it.materialUnitPrice) || 0));
    const laborUnitPrice = Math.max(0, Math.round(Number(it.laborUnitPrice) || 0));
    const unitPrice = materialUnitPrice + laborUnitPrice;
    const totalPrice = Math.round(volume * unitPrice);
    return { ...it, volume, materialUnitPrice, laborUnitPrice, unitPrice, totalPrice };
  });

  const grandTotal = normalized.reduce((s, it) => s + it.totalPrice, 0);
  const costPerM2 = luasTotal > 0 ? Math.round(grandTotal / luasTotal) : 0;

  const divisionMap = new Map<
    string,
    { code: string; name: string; category: RabItem['category']; subtotal: number }
  >();
  for (const it of normalized) {
    const key = it.divisionCode || it.divisionName;
    const prev = divisionMap.get(key);
    if (prev) {
      prev.subtotal += it.totalPrice;
    } else {
      divisionMap.set(key, {
        code: it.divisionCode,
        name: it.divisionName,
        category: it.category,
        subtotal: it.totalPrice,
      });
    }
  }

  const divisionSummaries = Array.from(divisionMap.values()).map((d) => ({
    ...d,
    sharePct: grandTotal > 0 ? Math.round((d.subtotal / grandTotal) * 1000) / 10 : 0,
  }));

  const structureTotal = normalized
    .filter((i) => i.category === 'Struktur')
    .reduce((s, i) => s + i.totalPrice, 0);
  const finishingTotal = normalized
    .filter((i) => i.category === 'Finishing & Arsitektur')
    .reduce((s, i) => s + i.totalPrice, 0);
  const mepOtherTotal = normalized
    .filter((i) => i.category === 'MEP & Persiapan')
    .reduce((s, i) => s + i.totalPrice, 0);
  const safeTotal = grandTotal || 1;

  return {
    ...current,
    items: normalized,
    divisionSummaries,
    grandTotal,
    costPerM2,
    structureTotal,
    finishingTotal,
    mepOtherTotal,
    structureSharePct: Math.round((structureTotal / safeTotal) * 1000) / 10,
    finishingSharePct: Math.round((finishingTotal / safeTotal) * 1000) / 10,
    mepOtherSharePct: Math.round((mepOtherTotal / safeTotal) * 1000) / 10,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",;\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildRabCsv(specs: ProjectSpecs, agent3: Agent3Output, contingencyPct?: number): string {
  const rows: string[] = [];
  rows.push(['RENCANA ANGGARAN BIAYA (RAB) - KONSTRUKSICALC STUDIO'].map(escapeCsvCell).join(';'));
  rows.push(['Nama Proyek', specs.namaProyek].map(escapeCsvCell).join(';'));
  rows.push(['Jenis Bangunan', specs.jenisBangunan].map(escapeCsvCell).join(';'));
  rows.push(['Luas Total (m2)', specs.luasTotal].map(escapeCsvCell).join(';'));
  rows.push(['Jumlah Lantai', specs.jumlahLantai].map(escapeCsvCell).join(';'));
  rows.push(['Lokasi', specs.lokasi].map(escapeCsvCell).join(';'));
  rows.push(['Kelas Material', specs.kelasMaterial].map(escapeCsvCell).join(';'));
  rows.push(['Indeks Biaya Wilayah', agent3.regionalCostIndex].map(escapeCsvCell).join(';'));
  rows.push('');

  rows.push(
    [
      'No',
      'Kode Divisi',
      'Divisi Pekerjaan',
      'Uraian Pekerjaan',
      'Satuan',
      'Volume',
      'Harga Satuan Bahan (Rp)',
      'Harga Satuan Upah (Rp)',
      'Harga Satuan Total (Rp)',
      'Jumlah Harga (Rp)',
      'Referensi AHSP',
    ]
      .map(escapeCsvCell)
      .join(';')
  );

  agent3.items.forEach((it, idx) => {
    rows.push(
      [
        idx + 1,
        it.divisionCode,
        it.divisionName,
        it.name,
        it.unit,
        it.volume,
        it.materialUnitPrice,
        it.laborUnitPrice,
        it.unitPrice,
        it.totalPrice,
        it.ahspReference,
      ]
        .map(escapeCsvCell)
        .join(';')
    );
  });

  rows.push('');
  rows.push(
    ['', '', '', 'REKAPITULASI PER DIVISI', '', '', '', '', '', 'Sub-Total (Rp)', 'Porsi (%)']
      .map(escapeCsvCell)
      .join(';')
  );
  agent3.divisionSummaries.forEach((d) => {
    rows.push(
      ['', d.code, d.name, '', '', '', '', '', '', d.subtotal, d.sharePct]
        .map(escapeCsvCell)
        .join(';')
    );
  });

  rows.push('');
  rows.push(['', '', '', 'TOTAL BIAYA FISIK RAB', '', '', '', '', '', agent3.grandTotal, ''].map(escapeCsvCell).join(';'));
  rows.push(['', '', '', 'BIAYA RATA-RATA PER M2', '', '', '', '', '', agent3.costPerM2, ''].map(escapeCsvCell).join(';'));

  if (typeof contingencyPct === 'number' && contingencyPct > 0) {
    const contVal = Math.round((agent3.grandTotal * contingencyPct) / 100);
    rows.push(
      ['', '', '', `KONTINGENSI (${contingencyPct}%)`, '', '', '', '', '', contVal, '']
        .map(escapeCsvCell)
        .join(';')
    );
    rows.push(
      ['', '', '', 'TOTAL ANGGARAN TERMASUK KONTINGENSI', '', '', '', '', '', agent3.grandTotal + contVal, '']
        .map(escapeCsvCell)
        .join(';')
    );
  }

  // UTF-8 BOM so Microsoft Excel on Windows/Mac renders Indonesian characters & columns cleanly
  return '\uFEFF' + rows.join('\n');
}

export function buildRabTsv(agent3: Agent3Output): string {
  const header = [
    'No',
    'Divisi',
    'Uraian Pekerjaan',
    'Satuan',
    'Volume',
    'Harga Bahan (Rp)',
    'Harga Upah (Rp)',
    'Harga Satuan (Rp)',
    'Jumlah Harga (Rp)',
  ].join('\t');

  const lines = agent3.items.map((it, idx) =>
    [
      idx + 1,
      `${it.divisionCode}. ${it.divisionName}`,
      it.name,
      it.unit,
      it.volume,
      it.materialUnitPrice,
      it.laborUnitPrice,
      it.unitPrice,
      it.totalPrice,
    ].join('\t')
  );

  const footer = [
    '',
    '',
    'TOTAL ESTIMASI RAB',
    '',
    '',
    '',
    '',
    '',
    agent3.grandTotal,
  ].join('\t');

  return [header, ...lines, footer].join('\n');
}

export function buildMaterialsTsv(materials: MaterialRequirement[]): string {
  const header = ['No', 'Material', 'Kategori', 'Spesifikasi', 'Qty', 'Satuan', 'Harga Satuan (Rp)', 'Subtotal (Rp)'].join('\t');
  const lines = materials.map((m, idx) =>
    [idx + 1, m.name, m.category, m.specification, m.quantity, m.unit, m.estimatedUnitPrice, m.subtotal].join('\t')
  );
  return [header, ...lines].join('\n');
}

export function buildFullMarkdownReport(
  specs: ProjectSpecs,
  pipeline: PipelineState,
  contingencyPct: number
): string {
  const lines: string[] = [];
  lines.push(`# Laporan Rencana Anggaran Biaya (RAB) — ${specs.namaProyek}`);
  lines.push('');
  lines.push(`Disusun dengan **KonstruksiCalc Multi-Agent RAB Studio** (Referensi SNI / AHSP PUPR)`);
  lines.push('');
  lines.push('## Parameter Proyek');
  lines.push(`- **Jenis Bangunan:** ${specs.jenisBangunan}`);
  lines.push(`- **Luas Bangunan Total:** ${specs.luasTotal} m²`);
  lines.push(`- **Jumlah Lantai:** ${specs.jumlahLantai} lantai (tinggi plafon ${specs.tinggiPlafon} m)`);
  lines.push(`- **Lokasi Proyek:** ${specs.lokasi}`);
  lines.push(`- **Kelas Spesifikasi Material:** ${specs.kelasMaterial}`);
  if (specs.catatanKhusus) {
    lines.push(`- **Catatan Khusus:** ${specs.catatanKhusus}`);
  }
  lines.push('');

  if (pipeline.agent3) {
    const a3 = pipeline.agent3;
    const contVal = Math.round((a3.grandTotal * contingencyPct) / 100);
    lines.push('## Ringkasan Anggaran');
    lines.push(`- **Total Biaya Fisik RAB:** ${formatRupiah(a3.grandTotal)}`);
    lines.push(`- **Biaya per m²:** ${formatRupiah(a3.costPerM2)}/m²`);
    lines.push(`- **Indeks Biaya Wilayah:** ${a3.regionalCostIndex}`);
    lines.push(`- **Struktur / Finishing / MEP & Persiapan:** ${a3.structureSharePct}% / ${a3.finishingSharePct}% / ${a3.mepOtherSharePct}%`);
    lines.push(`- **Kontingensi (${contingencyPct}%):** ${formatRupiah(contVal)}`);
    lines.push(`- **Total Anggaran Aman:** ${formatRupiah(a3.grandTotal + contVal)}`);
    lines.push('');

    lines.push('## Rekapitulasi per Divisi');
    lines.push('| Kode | Divisi | Sub-Total | Porsi |');
    lines.push('| --- | --- | ---: | ---: |');
    a3.divisionSummaries.forEach((d) => {
      lines.push(`| ${d.code} | ${d.name} | ${formatRupiah(d.subtotal)} | ${d.sharePct}% |`);
    });
    lines.push('');

    lines.push('## Rincian RAB Lengkap');
    lines.push('| No | Divisi | Uraian Pekerjaan | Sat | Volume | Harga Satuan | Jumlah Harga |');
    lines.push('| --- | --- | --- | --- | ---: | ---: | ---: |');
    a3.items.forEach((it, idx) => {
      lines.push(
        `| ${idx + 1} | ${it.divisionCode} | ${it.name} | ${it.unit} | ${formatVolume(it.volume)} | ${formatRupiah(it.unitPrice)} | ${formatRupiah(it.totalPrice)} |`
      );
    });
    lines.push('');
  }

  if (pipeline.agent4) {
    const a4 = pipeline.agent4;
    lines.push('## Rekapitulasi Material Utama');
    lines.push(`Estimasi durasi: **${a4.estimatedDurationWeeks} minggu** (${a4.estimatedDurationMonths} bulan) · Total tenaga kerja: **${formatVolume(a4.totalHok)} HOK**`);
    lines.push('');
    lines.push('| Material | Spesifikasi | Qty | Sat | Subtotal |');
    lines.push('| --- | --- | ---: | --- | ---: |');
    a4.materials.forEach((m) => {
      lines.push(`| ${m.name} | ${m.specification} | ${formatVolume(m.quantity)} | ${m.unit} | ${formatRupiah(m.subtotal)} |`);
    });
    lines.push('');
  }

  if (pipeline.agent5) {
    const a5 = pipeline.agent5;
    lines.push('## Audit & Value Engineering');
    lines.push(a5.executiveSummary);
    lines.push('');
    lines.push(`**Status Harga Pasar:** ${a5.marketBenchmarkStatus} (Rentang: ${formatRupiah(a5.benchmarkLowPerM2)} – ${formatRupiah(a5.benchmarkHighPerM2)}/m²)`);
    lines.push('');
    lines.push('### Opsi Penghematan (Value Engineering)');
    a5.valueEngineeringOptions.forEach((opt, idx) => {
      lines.push(
        `${idx + 1}. **${opt.title}** (${opt.targetArea}) — Estimasi hemat ${formatRupiah(opt.estimatedSavingRp)} (${opt.estimatedSavingPct}%). Usulan: ${opt.proposedApproach}. Dampak struktur: ${opt.structuralImpact}.`
      );
    });
    lines.push('');
    lines.push('### Disclaimer Teknis');
    lines.push(`> ${a5.technicalDisclaimer}`);
  }

  return lines.join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
