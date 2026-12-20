import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const app = express();
app.use(express.json({ limit: '4mb' }));

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'Kunci GEMINI_API_KEY belum tersedia di environment server. Periksa panel Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const ALLOWED_BUILDING_TYPES = new Set([
  'Rumah Tinggal',
  'Ruko / Komersial',
  'Gudang / Pabrik Baja',
  'Gedung Kantor / Fasilitas Publik',
]);

const ALLOWED_MATERIAL_CLASSES = new Set([
  'Ekonomis',
  'Standar SNI',
  'Premium',
]);

interface NormalizedSpecs {
  namaProyek: string;
  jenisBangunan: string;
  luasTotal: number;
  jumlahLantai: number;
  tinggiPlafon: number;
  lokasi: string;
  kelasMaterial: string;
  catatanKhusus: string;
}

function validateSpecs(raw: unknown): NormalizedSpecs {
  if (!raw || typeof raw !== 'object') {
    throw Object.assign(new Error('Parameter proyek tidak valid.'), { status: 400 });
  }
  const s = raw as Record<string, unknown>;
  const jenisBangunan = String(s.jenisBangunan ?? '').trim();
  const kelasMaterial = String(s.kelasMaterial ?? '').trim();
  const lokasi = String(s.lokasi ?? '').trim().slice(0, 120);
  const namaProyek = String(s.namaProyek ?? '').trim().slice(0, 120) || `Proyek ${jenisBangunan}`;
  const catatanKhusus = String(s.catatanKhusus ?? '').trim().slice(0, 1000);

  const luasTotal = Number(s.luasTotal);
  const jumlahLantai = Number(s.jumlahLantai);
  const tinggiPlafon = Number(s.tinggiPlafon ?? 3.5);

  if (!ALLOWED_BUILDING_TYPES.has(jenisBangunan)) {
    throw Object.assign(new Error('Jenis bangunan tidak dikenali.'), { status: 400 });
  }
  if (!ALLOWED_MATERIAL_CLASSES.has(kelasMaterial)) {
    throw Object.assign(new Error('Kelas spesifikasi material tidak dikenali.'), { status: 400 });
  }
  if (!Number.isFinite(luasTotal) || luasTotal < 15 || luasTotal > 50000) {
    throw Object.assign(new Error('Luas bangunan total harus antara 15 m² sampai 50.000 m².'), { status: 400 });
  }
  if (!Number.isInteger(jumlahLantai) || jumlahLantai < 1 || jumlahLantai > 20) {
    throw Object.assign(new Error('Jumlah lantai harus bilangan bulat antara 1 sampai 20.'), { status: 400 });
  }
  if (!Number.isFinite(tinggiPlafon) || tinggiPlafon < 2.4 || tinggiPlafon > 15) {
    throw Object.assign(new Error('Tinggi plafon harus antara 2,4 m sampai 15 m.'), { status: 400 });
  }
  if (!lokasi) {
    throw Object.assign(new Error('Lokasi kota atau provinsi proyek wajib diisi.'), { status: 400 });
  }

  return {
    namaProyek,
    jenisBangunan,
    luasTotal,
    jumlahLantai,
    tinggiPlafon,
    lokasi,
    kelasMaterial,
    catatanKhusus,
  };
}

function classifyError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; code?: string | number; message?: string };
  const rawMsg = err?.message || 'Terjadi kesalahan pada server.';
  const upper = rawMsg.toUpperCase();

  if (err?.status === 400 || upper.includes('API_KEY_INVALID') || upper.includes('INVALID_ARGUMENT')) {
    if (upper.includes('API_KEY')) {
      return {
        status: 400,
        message: 'Kunci API Gemini tidak valid. Periksa kembali konfigurasi di panel Settings > Secrets.',
      };
    }
    return { status: 400, message: rawMsg };
  }
  if (err?.status === 403 || upper.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Akses ke Gemini API ditolak. Periksa izin kunci API Anda di panel Settings > Secrets.',
    };
  }
  if (err?.status === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('RATE_LIMIT')) {
    return {
      status: 429,
      message: 'Batas kuota Gemini API sementara tercapai (429). Tunggu beberapa saat lalu coba ulangi agen ini.',
    };
  }
  if (err?.status === 404 || upper.includes('NOT_FOUND')) {
    return {
      status: 404,
      message: `Model Gemini tidak ditemukan (${MODEL_NAME}).`,
    };
  }

  return {
    status: err?.status && err.status >= 400 && err.status < 600 ? err.status : 500,
    message: rawMsg,
  };
}

function extractJsonText(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

async function callGeminiJson<T>(
  systemInstruction: string,
  userPrompt: string,
  schema: Record<string, unknown>,
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high' = 'medium'
): Promise<T> {
  const ai = getAiClient();
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
        store: false,
      });

      const text = interaction.output_text;
      if (!text || !text.trim()) {
        throw new Error('Respons JSON dari Gemini kosong. Silakan coba ulangi.');
      }

      const cleaned = extractJsonText(text);
      return JSON.parse(cleaned) as T;
    } catch (err: unknown) {
      lastError = err;
      const e = err as { status?: number; message?: string };
      const msg = (e?.message || '').toUpperCase();
      const retryable =
        attempt === 0 &&
        (e?.status === 500 ||
          e?.status === 503 ||
          e?.status === 429 ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('SYNTAXERROR') ||
          err instanceof SyntaxError);
      if (!retryable) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 900 * (attempt + 1)));
    }
  }

  throw lastError;
}

// ---------- JSON Schemas ----------

const AGENT_1_SCHEMA = {
  type: 'object',
  properties: {
    projectSummary: { type: 'string' },
    structuralSystem: { type: 'string' },
    foundationRecommendation: { type: 'string' },
    divisions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          code: { type: 'string' },
          name: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Struktur', 'Finishing & Arsitektur', 'MEP & Persiapan'],
          },
          description: { type: 'string' },
          items: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                name: { type: 'string' },
                unit: { type: 'string' },
                specNote: { type: 'string' },
                category: {
                  type: 'string',
                  enum: ['Struktur', 'Finishing & Arsitektur', 'MEP & Persiapan'],
                },
              },
              required: ['code', 'name', 'unit', 'specNote', 'category'],
            },
          },
        },
        required: ['code', 'name', 'category', 'description', 'items'],
      },
    },
  },
  required: ['projectSummary', 'structuralSystem', 'foundationRecommendation', 'divisions'],
};

const AGENT_2_SCHEMA = {
  type: 'object',
  properties: {
    methodologyNote: { type: 'string' },
    buildingFootprintM2: { type: 'number' },
    estimatedWallAreaM2: { type: 'number' },
    estimatedRoofAreaM2: { type: 'number' },
    assumptions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          component: { type: 'string' },
          dimension: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['component', 'dimension', 'rationale'],
      },
    },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          code: { type: 'string' },
          divisionCode: { type: 'string' },
          divisionName: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Struktur', 'Finishing & Arsitektur', 'MEP & Persiapan'],
          },
          name: { type: 'string' },
          unit: { type: 'string' },
          volume: { type: 'number' },
          formulaNote: { type: 'string' },
          assumptionBasis: { type: 'string' },
        },
        required: [
          'code',
          'divisionCode',
          'divisionName',
          'category',
          'name',
          'unit',
          'volume',
          'formulaNote',
          'assumptionBasis',
        ],
      },
    },
  },
  required: [
    'methodologyNote',
    'buildingFootprintM2',
    'estimatedWallAreaM2',
    'estimatedRoofAreaM2',
    'assumptions',
    'items',
  ],
};

const AGENT_3_SCHEMA = {
  type: 'object',
  properties: {
    regionalBasisNote: { type: 'string' },
    regionalCostIndex: { type: 'number' },
    wageZoneSummary: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          code: { type: 'string' },
          divisionCode: { type: 'string' },
          divisionName: { type: 'string' },
          category: {
            type: 'string',
            enum: ['Struktur', 'Finishing & Arsitektur', 'MEP & Persiapan'],
          },
          name: { type: 'string' },
          unit: { type: 'string' },
          volume: { type: 'number' },
          materialUnitPrice: { type: 'number' },
          laborUnitPrice: { type: 'number' },
          ahspReference: { type: 'string' },
        },
        required: [
          'code',
          'divisionCode',
          'divisionName',
          'category',
          'name',
          'unit',
          'volume',
          'materialUnitPrice',
          'laborUnitPrice',
          'ahspReference',
        ],
      },
    },
  },
  required: ['regionalBasisNote', 'regionalCostIndex', 'wageZoneSummary', 'items'],
};

const AGENT_4_SCHEMA = {
  type: 'object',
  properties: {
    procurementSummary: { type: 'string' },
    estimatedDurationWeeks: { type: 'integer' },
    peakCrewSize: { type: 'integer' },
    materials: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          category: { type: 'string' },
          specification: { type: 'string' },
          quantity: { type: 'number' },
          unit: { type: 'string' },
          estimatedUnitPrice: { type: 'number' },
          wasteFactorPct: { type: 'number' },
        },
        required: [
          'name',
          'category',
          'specification',
          'quantity',
          'unit',
          'estimatedUnitPrice',
          'wasteFactorPct',
        ],
      },
    },
    manpower: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          role: { type: 'string' },
          hok: { type: 'number' },
          dailyWage: { type: 'number' },
          peakWorkers: { type: 'integer' },
        },
        required: ['role', 'hok', 'dailyWage', 'peakWorkers'],
      },
    },
    schedule: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          phase: { type: 'string' },
          startWeek: { type: 'integer' },
          durationWeeks: { type: 'integer' },
          keyMilestone: { type: 'string' },
        },
        required: ['phase', 'startWeek', 'durationWeeks', 'keyMilestone'],
      },
    },
  },
  required: [
    'procurementSummary',
    'estimatedDurationWeeks',
    'peakCrewSize',
    'materials',
    'manpower',
    'schedule',
  ],
};

const AGENT_5_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { type: 'string' },
    marketBenchmarkStatus: {
      type: 'string',
      enum: ['Di Bawah Rata-rata', 'Wajar Sesuai Pasar', 'Di Atas Rata-rata'],
    },
    benchmarkLowPerM2: { type: 'number' },
    benchmarkMidPerM2: { type: 'number' },
    benchmarkHighPerM2: { type: 'number' },
    benchmarkCommentary: { type: 'string' },
    topCostDrivers: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          divisionName: { type: 'string' },
          amount: { type: 'number' },
          sharePct: { type: 'number' },
          auditNote: { type: 'string' },
        },
        required: ['divisionName', 'amount', 'sharePct', 'auditNote'],
      },
    },
    valueEngineeringOptions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          targetArea: { type: 'string' },
          currentApproach: { type: 'string' },
          proposedApproach: { type: 'string' },
          estimatedSavingPct: { type: 'number' },
          estimatedSavingRp: { type: 'number' },
          structuralImpact: { type: 'string' },
          priority: {
            type: 'string',
            enum: ['Tinggi', 'Sedang', 'Opsional'],
          },
        },
        required: [
          'title',
          'targetArea',
          'currentApproach',
          'proposedApproach',
          'estimatedSavingPct',
          'estimatedSavingRp',
          'structuralImpact',
          'priority',
        ],
      },
    },
    recommendedContingencyPct: { type: 'number' },
    contingencyRationale: { type: 'string' },
    keyRisks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          risk: { type: 'string' },
          impactLevel: {
            type: 'string',
            enum: ['Tinggi', 'Sedang', 'Rendah'],
          },
          mitigation: { type: 'string' },
        },
        required: ['risk', 'impactLevel', 'mitigation'],
      },
    },
    technicalDisclaimer: { type: 'string' },
  },
  required: [
    'executiveSummary',
    'marketBenchmarkStatus',
    'benchmarkLowPerM2',
    'benchmarkMidPerM2',
    'benchmarkHighPerM2',
    'benchmarkCommentary',
    'topCostDrivers',
    'valueEngineeringOptions',
    'recommendedContingencyPct',
    'contingencyRationale',
    'keyRisks',
    'technicalDisclaimer',
  ],
};

// ---------- Agent Route Handlers ----------

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'KonstruksiCalc Multi-Agent RAB Studio' });
});

app.post('/api/rab/agent/1', async (req: Request, res: Response) => {
  try {
    const specs = validateSpecs(req.body?.specs);

    const systemInstruction = `Anda adalah Agen 1: Architectural & Structural WBS Planner bersertifikat di Indonesia.
Tugas Anda adalah menyusun Work Breakdown Structure (WBS) proyek konstruksi secara sistematis dari bawah ke atas mengacu pada standar struktur & pekerjaan konstruksi Indonesia (SNI & AHSP Bidang Cipta Karya Kementerian PUPR).

Aturan wajib:
1. Susun TEPAT 9 divisi berurutan dengan kode I s/d IX:
   - I. Pekerjaan Persiapan (category: "MEP & Persiapan")
   - II. Pekerjaan Tanah & Pondasi (category: "Struktur")
   - III. Struktur Beton Bertulang / Baja (category: "Struktur") — sesuaikan apakah dominan beton bertulang atau struktur baja WF sesuai jenis bangunan & catatan khusus!
   - IV. Pasangan Dinding & Plesteran (category: "Finishing & Arsitektur")
   - V. Kusen, Pintu & Jendela (category: "Finishing & Arsitektur")
   - VI. Atap & Plafon (category: "Finishing & Arsitektur")
   - VII. Lantai & Keramik (category: "Finishing & Arsitektur")
   - VIII. Mekanikal, Elektrikal & Plumbing (MEP) (category: "MEP & Persiapan")
   - IX. Pengecatan & Finishing (category: "Finishing & Arsitektur")
2. Tiap divisi berisi 3 sampai 5 item pekerjaan spesifik & realistis (total sekitar 32–38 item agar BoQ tajam, lengkap, dan akurat).
3. Gunakan satuan standar konstruksi Indonesia: ls, m', m2, m3, kg, titik, unit, set.
4. Sesuaikan seluruh spesifikasi dengan Jenis Bangunan, Jumlah Lantai, Kelas Material, dan Catatan Khusus pengguna.
5. Gunakan Bahasa Indonesia teknis yang rapi dan profesional.`;

    const prompt = `Susun WBS lengkap untuk proyek berikut:
- Nama Proyek: ${specs.namaProyek}
- Jenis Bangunan: ${specs.jenisBangunan}
- Luas Bangunan Total: ${specs.luasTotal} m2
- Jumlah Lantai: ${specs.jumlahLantai} lantai
- Tinggi Plafon per Lantai: ${specs.tinggiPlafon} m
- Lokasi Proyek: ${specs.lokasi}
- Kelas Spesifikasi Material: ${specs.kelasMaterial}
- Catatan Khusus: ${specs.catatanKhusus || 'Tidak ada catatan khusus; gunakan praktik standar SNI Indonesia.'}`;

    const raw = await callGeminiJson<{
      projectSummary: string;
      structuralSystem: string;
      foundationRecommendation: string;
      divisions: Array<{
        code: string;
        name: string;
        category: string;
        description: string;
        items: Array<{
          code: string;
          name: string;
          unit: string;
          specNote: string;
          category: string;
        }>;
      }>;
    }>(systemInstruction, prompt, AGENT_1_SCHEMA, 'low');

    const totalItems = raw.divisions.reduce((acc, d) => acc + (d.items?.length ?? 0), 0);
    res.json({ ...raw, totalItems });
  } catch (error) {
    const info = classifyError(error);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/rab/agent/2', async (req: Request, res: Response) => {
  try {
    const specs = validateSpecs(req.body?.specs);
    const agent1 = req.body?.agent1;
    if (!agent1 || !Array.isArray(agent1.divisions)) {
      return res.status(400).json({ error: 'Output Agen 1 (WBS) diperlukan untuk menjalankan Agen 2.' });
    }

    const compactWbs = agent1.divisions.map(
      (d: { code: string; name: string; category: string; items: Array<{ code: string; name: string; unit: string; specNote: string; category: string }> }) => ({
        divisionCode: d.code,
        divisionName: d.name,
        category: d.category,
        items: d.items.map((it) => ({
          code: it.code,
          name: it.name,
          unit: it.unit,
          specNote: it.specNote,
          category: it.category,
        })),
      })
    );

    const footprintEst = Math.round((specs.luasTotal / specs.jumlahLantai) * 100) / 100;

    const systemInstruction = `Anda adalah Agen 2: Quantity Surveyor (QS) & Volume Estimator profesional di Indonesia.
Tugas Anda adalah menghitung volume fisik (Bill of Quantities / BoQ) untuk SETIAP item pekerjaan dari WBS Agen 1 berdasarkan luas bangunan total, luas tapak per lantai, jumlah lantai, tinggi plafon, dan rasio standar teknis konstruksi Indonesia (SNI).

Aturan teknis perhitungan:
1. Hitung SEMUA item dari WBS Agen 1 (jangan menghilangkan atau menggabung item).
2. Gunakan angka volume positif yang realistis dan konsisten secara geometri:
   - Luas tapak lantai dasar ≈ ${footprintEst} m2.
   - Pondasi & galian sesuai tapak dan jumlah lantai (1 lantai: batu kali/footplat ringan; 2-3+ lantai: footplat/bore pile/pile cap sesuai catatan).
   - Volume beton struktur bangunan tinggal/kantor umumnya ~0.18–0.32 m3 per m2 luas lantai; rasio besi beton 90–145 kg/m3 beton (atau baja WF ~28–45 kg/m2 untuk gudang baja).
   - Luas dinding ≈ 2.2–3.2 × luas lantai bersih dikurangi bukaan; plesteran & acian ≈ 2× luas dinding bersih.
   - Lantai keramik/granit ≈ 0.85–0.98 × luas total (dikurangi ketebalan dinding & void).
   - Plafon ≈ 0.85–0.95 × luas total.
   - Atap ≈ 1.15–1.35 × luas tapak lantai dasar (untuk atap miring).
   - Pengecatan dinding dalam/luar ≈ luas acian.
3. Sertakan 5–7 asumsi dimensi struktur utama (misal sloof, kolom praktis/struktur, balok induk, ketebalan pelat lantai, rasio pembesian, tebal dinding).
4. Pastikan setiap volume dibulatkan rapi (maks 2 desimal) dan memiliki formulaNote yang menjelaskan logika rumus ringkasnya.
5. Gunakan Bahasa Indonesia teknis.`;

    const prompt = `Hitung BoQ lengkap dari WBS berikut.
Spesifikasi Proyek:
- Jenis Bangunan: ${specs.jenisBangunan}
- Luas Total: ${specs.luasTotal} m2 (${specs.jumlahLantai} lantai, tapak ≈ ${footprintEst} m2)
- Tinggi Plafon: ${specs.tinggiPlafon} m
- Kelas Material: ${specs.kelasMaterial}
- Lokasi: ${specs.lokasi}
- Catatan Khusus: ${specs.catatanKhusus || 'Standar SNI'}

WBS Agen 1:
${JSON.stringify(compactWbs)}`;

    const raw = await callGeminiJson<{
      methodologyNote: string;
      buildingFootprintM2: number;
      estimatedWallAreaM2: number;
      estimatedRoofAreaM2: number;
      assumptions: Array<{ component: string; dimension: string; rationale: string }>;
      items: Array<{
        code: string;
        divisionCode: string;
        divisionName: string;
        category: string;
        name: string;
        unit: string;
        volume: number;
        formulaNote: string;
        assumptionBasis: string;
      }>;
    }>(systemInstruction, prompt, AGENT_2_SCHEMA, 'medium');

    const normalizedItems = raw.items.map((it) => ({
      ...it,
      volume: Math.max(0.01, Math.round(Number(it.volume) * 100) / 100),
    }));

    res.json({
      ...raw,
      buildingFootprintM2: Number(raw.buildingFootprintM2) || footprintEst,
      estimatedWallAreaM2: Number(raw.estimatedWallAreaM2) || Math.round(specs.luasTotal * 2.4),
      estimatedRoofAreaM2: Number(raw.estimatedRoofAreaM2) || Math.round(footprintEst * 1.25),
      items: normalizedItems,
    });
  } catch (error) {
    const info = classifyError(error);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/rab/agent/3', async (req: Request, res: Response) => {
  try {
    const specs = validateSpecs(req.body?.specs);
    const agent2 = req.body?.agent2;
    if (!agent2 || !Array.isArray(agent2.items)) {
      return res.status(400).json({ error: 'Output Agen 2 (BoQ) diperlukan untuk menjalankan Agen 3.' });
    }

    const compactBoq = agent2.items.map(
      (it: {
        code: string;
        divisionCode: string;
        divisionName: string;
        category: string;
        name: string;
        unit: string;
        volume: number;
      }) => ({
        code: it.code,
        divisionCode: it.divisionCode,
        divisionName: it.divisionName,
        category: it.category,
        name: it.name,
        unit: it.unit,
        volume: it.volume,
      })
    );

    const systemInstruction = `Anda adalah Agen 3: AHSP & Regional Cost Estimator (Ahli Analisa Harga Satuan Pekerjaan Indonesia).
Tugas Anda adalah menetapkan Harga Satuan Pekerjaan (HSP) realistis tahun 2025/2026 yang dipisah menjadi komponen Harga Satuan Bahan (materialUnitPrice) dan Harga Satuan Upah (laborUnitPrice) dalam Rupiah (Rp), mengacu pada:
- Indeks Kemahalan Konstruksi (IKK) dan standar upah harian kota/provinsi lokasi proyek.
- Kelas Spesifikasi Material (Ekonomis/Subsidi, Standar SNI, atau Premium).
- Standar AHSP Bidang Cipta Karya Kementerian PUPR (Permen PUPR terbaru).

Patokan kewajaran biaya konstruksi total per m2 di Indonesia (Jabodetabek / Jawa Tengah-Timur basis ≈ 1.00):
- Rumah Tinggal: Ekonomis Rp 3.2jt–4.2jt/m2 | Standar SNI Rp 4.5jt–6.2jt/m2 | Premium Rp 6.8jt–10.5jt/m2
- Ruko / Komersial: Ekonomis Rp 3.8jt–4.8jt/m2 | Standar SNI Rp 5.2jt–7.2jt/m2 | Premium Rp 7.8jt–12jt/m2
- Gudang / Pabrik Baja: Ekonomis Rp 2.6jt–3.6jt/m2 | Standar SNI Rp 3.8jt–5.2jt/m2 | Premium Rp 5.5jt–7.8jt/m2
- Gedung Kantor / Fasilitas Publik: Ekonomis Rp 4.5jt–5.8jt/m2 | Standar SNI Rp 6.2jt–8.8jt/m2 | Premium Rp 9.5jt–15jt/m2
Kalikan dengan IKK lokasi (mis. Jabodetabek ~1.05–1.12, Bandung/Surabaya/Semarang/Yogyakarta ~0.92–1.00, Bali/Makassar/Balikpapan ~1.08–1.22, Papua ~1.45–1.90).

Aturan penting:
1. Kembalikan SEMUA item dari BoQ Agen 2 dengan kode, nama, satuan, dan volume yang sama persis.
2. Pastikan materialUnitPrice dan laborUnitPrice dalam Rupiah penuh (bilangan bulat, tanpa titik/desimal ribuan). Jangan memberi harga 0 pada keduanya.
3. Berikan ahspReference yang masuk akal (contoh: "AHSP PUPR 4.1.1.7", "AHSP 4.4.1.1", "Taksiran Harga Pasar Lokal").
4. Gunakan Bahasa Indonesia profesional.`;

    const prompt = `Tentukan Harga Satuan Bahan & Upah wilayah untuk BoQ berikut:
- Jenis Bangunan: ${specs.jenisBangunan}
- Luas Total: ${specs.luasTotal} m2 (${specs.jumlahLantai} lantai)
- Lokasi Proyek: ${specs.lokasi}
- Kelas Spesifikasi: ${specs.kelasMaterial}
- Catatan Khusus: ${specs.catatanKhusus || 'Standar SNI'}

Daftar Item BoQ Agen 2:
${JSON.stringify(compactBoq)}`;

    const raw = await callGeminiJson<{
      regionalBasisNote: string;
      regionalCostIndex: number;
      wageZoneSummary: string;
      items: Array<{
        code: string;
        divisionCode: string;
        divisionName: string;
        category: string;
        name: string;
        unit: string;
        volume: number;
        materialUnitPrice: number;
        laborUnitPrice: number;
        ahspReference: string;
      }>;
    }>(systemInstruction, prompt, AGENT_3_SCHEMA, 'medium');

    // Deterministic server-side arithmetic normalization so every column adds up exactly
    const items = raw.items.map((it) => {
      const volume = Math.max(0.01, Math.round(Number(it.volume) * 100) / 100);
      const materialUnitPrice = Math.max(0, Math.round(Number(it.materialUnitPrice) || 0));
      const laborUnitPrice = Math.max(0, Math.round(Number(it.laborUnitPrice) || 0));
      const unitPrice = materialUnitPrice + laborUnitPrice;
      const totalPrice = Math.round(volume * unitPrice);
      const category =
        it.category === 'Struktur' || it.category === 'Finishing & Arsitektur' || it.category === 'MEP & Persiapan'
          ? it.category
          : 'MEP & Persiapan';
      return {
        ...it,
        category,
        volume,
        materialUnitPrice,
        laborUnitPrice,
        unitPrice,
        totalPrice,
      };
    });

    const grandTotal = items.reduce((sum, it) => sum + it.totalPrice, 0);
    const costPerM2 = specs.luasTotal > 0 ? Math.round(grandTotal / specs.luasTotal) : 0;

    // Group divisions preserving order
    const divisionMap = new Map<string, { code: string; name: string; category: string; subtotal: number }>();
    for (const it of items) {
      const key = it.divisionCode || it.divisionName;
      const existing = divisionMap.get(key);
      if (existing) {
        existing.subtotal += it.totalPrice;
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

    const structureTotal = items
      .filter((it) => it.category === 'Struktur')
      .reduce((s, it) => s + it.totalPrice, 0);
    const finishingTotal = items
      .filter((it) => it.category === 'Finishing & Arsitektur')
      .reduce((s, it) => s + it.totalPrice, 0);
    const mepOtherTotal = items
      .filter((it) => it.category === 'MEP & Persiapan')
      .reduce((s, it) => s + it.totalPrice, 0);

    const safeTotal = grandTotal || 1;
    res.json({
      regionalBasisNote: raw.regionalBasisNote,
      regionalCostIndex: Math.round((Number(raw.regionalCostIndex) || 1) * 100) / 100,
      wageZoneSummary: raw.wageZoneSummary,
      items,
      divisionSummaries,
      grandTotal,
      costPerM2,
      structureTotal,
      finishingTotal,
      mepOtherTotal,
      structureSharePct: Math.round((structureTotal / safeTotal) * 1000) / 10,
      finishingSharePct: Math.round((finishingTotal / safeTotal) * 1000) / 10,
      mepOtherSharePct: Math.round((mepOtherTotal / safeTotal) * 1000) / 10,
    });
  } catch (error) {
    const info = classifyError(error);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/rab/agent/4', async (req: Request, res: Response) => {
  try {
    const specs = validateSpecs(req.body?.specs);
    const agent3 = req.body?.agent3;
    if (!agent3 || !Array.isArray(agent3.divisionSummaries)) {
      return res.status(400).json({ error: 'Output Agen 3 (RAB) diperlukan untuk menjalankan Agen 4.' });
    }

    const totalMaterialBudgetApprox = Math.round(
      (agent3.items || []).reduce(
        (s: number, it: { volume: number; materialUnitPrice: number }) =>
          s + (Number(it.volume) || 0) * (Number(it.materialUnitPrice) || 0),
        0
      )
    );
    const totalLaborBudgetApprox = Math.round(
      (agent3.items || []).reduce(
        (s: number, it: { volume: number; laborUnitPrice: number }) =>
          s + (Number(it.volume) || 0) * (Number(it.laborUnitPrice) || 0),
        0
      )
    );

    const systemInstruction = `Anda adalah Agen 4: Material & Manpower Breakdown Analyst di industri konstruksi Indonesia.
Tugas Anda adalah mengonversi total RAB dari Agen 3 menjadi:
1. Daftar Rekapitulasi Belanja Material Utama (12–16 item utama siap belanja, termasuk faktor waste realistis 3–10%): contoh Semen PC 50kg (sak), Pasir Pasang (m3), Pasir Beton (m3), Batu Split 1-2 (m3), Besi Beton Ulir/Polos (kg atau batang 12m), Kawat Bendrat (kg), Bata Ringan AAC / Bata Merah (m3 atau buah), Semen Mortar Perekat (sak), Keramik/Granit Lantai & Dinding (dus), Cat Dasar & Finishing Interior/Eksterior (pail 20kg/kg), Rangka Atap Baja Ringan / WF, Penutup Atap, Gypsum/Rangka Plafon, Pipa PVC & Kabel NYM/NYMHY.
2. Kebutuhan Tenaga Kerja dalam Hari Orang Kerja (HOK) berdasarkan jenis keahlian (Pekerja/Kenek, Tukang Batu, Tukang Besi, Tukang Kayu/Bekisting, Tukang Cat, Tukang Listrik & Plumbing, Mandor) dengan upah harian wajar sesuai lokasi proyek. Total nilai upah HOK idealnya mendekati pagu upah pada RAB Agen 3.
3. Estimasi durasi proyek (dalam minggu) beserta jadwal pelaksanaan 6–7 fase pekerjaan utama berurutan/overlap realistis (mulai dari startWeek: 1).

Pastikan semua angka realistis, positif, dan mudah digunakan oleh pemilik proyek maupun pelaksana lapangan. Gunakan Bahasa Indonesia.`;

    const prompt = `Lakukan rekapitulasi kebutuhan material belanja, tenaga kerja (HOK), dan jadwal fase proyek berdasarkan hasil RAB berikut:
- Jenis Bangunan: ${specs.jenisBangunan}
- Luas Total: ${specs.luasTotal} m2 (${specs.jumlahLantai} lantai)
- Lokasi: ${specs.lokasi}
- Kelas Material: ${specs.kelasMaterial}
- Catatan Khusus: ${specs.catatanKhusus || 'Standar SNI'}
- Grand Total RAB Agen 3: Rp ${Math.round(agent3.grandTotal).toLocaleString('id-ID')}
- Estimasi Porsi Bahan dari RAB: Rp ${totalMaterialBudgetApprox.toLocaleString('id-ID')}
- Estimasi Porsi Upah dari RAB: Rp ${totalLaborBudgetApprox.toLocaleString('id-ID')}
- Ringkasan Divisi:
${JSON.stringify(agent3.divisionSummaries)}`;

    const raw = await callGeminiJson<{
      procurementSummary: string;
      estimatedDurationWeeks: number;
      peakCrewSize: number;
      materials: Array<{
        name: string;
        category: string;
        specification: string;
        quantity: number;
        unit: string;
        estimatedUnitPrice: number;
        wasteFactorPct: number;
      }>;
      manpower: Array<{
        role: string;
        hok: number;
        dailyWage: number;
        peakWorkers: number;
      }>;
      schedule: Array<{
        phase: string;
        startWeek: number;
        durationWeeks: number;
        keyMilestone: string;
      }>;
    }>(systemInstruction, prompt, AGENT_4_SCHEMA, 'low');

    const materials = raw.materials.map((m) => {
      const quantity = Math.max(1, Math.round(Number(m.quantity) * 10) / 10);
      const estimatedUnitPrice = Math.max(0, Math.round(Number(m.estimatedUnitPrice) || 0));
      return {
        ...m,
        quantity,
        estimatedUnitPrice,
        wasteFactorPct: Math.min(20, Math.max(0, Number(m.wasteFactorPct) || 5)),
        subtotal: Math.round(quantity * estimatedUnitPrice),
      };
    });

    const manpower = raw.manpower.map((mp) => {
      const hok = Math.max(1, Math.round(Number(mp.hok) * 10) / 10);
      const dailyWage = Math.max(0, Math.round(Number(mp.dailyWage) || 0));
      return {
        ...mp,
        hok,
        dailyWage,
        peakWorkers: Math.max(1, Math.round(Number(mp.peakWorkers) || 1)),
        totalWage: Math.round(hok * dailyWage),
      };
    });

    const totalMaterialEstimate = materials.reduce((s, m) => s + m.subtotal, 0);
    const totalManpowerEstimate = manpower.reduce((s, mp) => s + mp.totalWage, 0);
    const totalHok = Math.round(manpower.reduce((s, mp) => s + mp.hok, 0) * 10) / 10;
    const estimatedDurationWeeks = Math.max(4, Math.round(Number(raw.estimatedDurationWeeks) || 16));
    const estimatedDurationMonths = Math.round((estimatedDurationWeeks / 4.33) * 10) / 10;

    res.json({
      procurementSummary: raw.procurementSummary,
      estimatedDurationWeeks,
      estimatedDurationMonths,
      totalHok,
      peakCrewSize: Math.max(2, Math.round(Number(raw.peakCrewSize) || 8)),
      materials,
      totalMaterialEstimate,
      manpower,
      totalManpowerEstimate,
      schedule: raw.schedule.map((ph) => ({
        ...ph,
        startWeek: Math.max(1, Math.round(Number(ph.startWeek) || 1)),
        durationWeeks: Math.max(1, Math.round(Number(ph.durationWeeks) || 2)),
      })),
    });
  } catch (error) {
    const info = classifyError(error);
    res.status(info.status).json({ error: info.message });
  }
});

app.post('/api/rab/agent/5', async (req: Request, res: Response) => {
  try {
    const specs = validateSpecs(req.body?.specs);
    const agent3 = req.body?.agent3;
    const agent4 = req.body?.agent4;
    if (!agent3 || !Array.isArray(agent3.divisionSummaries)) {
      return res.status(400).json({ error: 'Output Agen 3 (RAB) diperlukan untuk menjalankan Agen 5.' });
    }

    const systemInstruction = `Anda adalah Agen 5: Value Engineering (VE) & Risk Auditor senior konstruksi Indonesia.
Tugas Anda adalah melakukan audit kewajaran biaya RAB, mengidentifikasi pos paling dominan/berisiko boros, menyusun 4–5 opsi efisiensi Value Engineering (VE) yang realistis TANPA mengurangi kekuatan & keamanan struktur bangunan, serta merekomendasikan biaya tak terduga (kontingensi) antara 5% hingga 10%.

Aturan wajib:
1. Bandingkan Rp/m2 proyek dengan rentang pasar wajar di lokasi & kelas spesifikasi yang sama (benchmarkLowPerM2 < benchmarkMidPerM2 < benchmarkHighPerM2).
2. Tentukan marketBenchmarkStatus secara objektif: "Di Bawah Rata-rata", "Wajar Sesuai Pasar", atau "Di Atas Rata-rata".
3. topCostDrivers: pilih 3–4 divisi dengan porsi biaya terbesar dari Agen 3 dan beri catatan audit tajam.
4. valueEngineeringOptions: 4–5 rekomendasi spesifik dalam Bahasa Indonesia (sebutkan pendekatan saat ini, usulan efisiensi, estimasi penghematan Rp & %, serta jaminan bahwa keamanan struktur tetap terjaga).
5. recommendedContingencyPct: nilai antara 5 sampai 10.
6. keyRisks: 3–4 risiko utama proyek (fluktuasi harga material, kondisi tanah aktual, cuaca, perubahan desain di tengah jalan) beserta mitigasinya.
7. technicalDisclaimer: tegaskan bahwa hasil merupakan Engineer's Estimate (EE) / estimasi awal yang wajib divalidasi ulang dengan gambar kerja detail (DED), uji tanah (sondir bila perlu), dan survei harga toko bangunan lokal sebelum penandatanganan kontrak borongan.`;

    const prompt = `Audit hasil RAB & kebutuhan sumber daya berikut:
- Nama Proyek: ${specs.namaProyek}
- Jenis Bangunan: ${specs.jenisBangunan}
- Luas Total: ${specs.luasTotal} m2 (${specs.jumlahLantai} lantai)
- Lokasi: ${specs.lokasi}
- Kelas Spesifikasi: ${specs.kelasMaterial}
- Catatan Khusus: ${specs.catatanKhusus || 'Standar SNI'}
- Grand Total RAB: Rp ${Math.round(agent3.grandTotal).toLocaleString('id-ID')}
- Biaya per m2: Rp ${Math.round(agent3.costPerM2).toLocaleString('id-ID')}/m2
- Komposisi: Struktur ${agent3.structureSharePct}% | Finishing ${agent3.finishingSharePct}% | MEP & Persiapan ${agent3.mepOtherSharePct}%
- Indeks Kemahalan Wilayah: ${agent3.regionalCostIndex}
- Ringkasan Divisi:
${JSON.stringify(agent3.divisionSummaries)}
- Durasi Proyek (Agen 4): ${agent4?.estimatedDurationWeeks ?? '-'} minggu, Total HOK: ${agent4?.totalHok ?? '-'}`;

    const raw = await callGeminiJson<{
      executiveSummary: string;
      marketBenchmarkStatus: 'Di Bawah Rata-rata' | 'Wajar Sesuai Pasar' | 'Di Atas Rata-rata';
      benchmarkLowPerM2: number;
      benchmarkMidPerM2: number;
      benchmarkHighPerM2: number;
      benchmarkCommentary: string;
      topCostDrivers: Array<{
        divisionName: string;
        amount: number;
        sharePct: number;
        auditNote: string;
      }>;
      valueEngineeringOptions: Array<{
        title: string;
        targetArea: string;
        currentApproach: string;
        proposedApproach: string;
        estimatedSavingPct: number;
        estimatedSavingRp: number;
        structuralImpact: string;
        priority: 'Tinggi' | 'Sedang' | 'Opsional';
      }>;
      recommendedContingencyPct: number;
      contingencyRationale: string;
      keyRisks: Array<{
        risk: string;
        impactLevel: 'Tinggi' | 'Sedang' | 'Rendah';
        mitigation: string;
      }>;
      technicalDisclaimer: string;
    }>(systemInstruction, prompt, AGENT_5_SCHEMA, 'medium');

    const grandTotal = Math.round(Number(agent3.grandTotal) || 0);
    const recommendedContingencyPct = Math.min(10, Math.max(5, Math.round(Number(raw.recommendedContingencyPct) || 7.5)));
    const contingencyAmount = Math.round((grandTotal * recommendedContingencyPct) / 100);
    const totalWithContingency = grandTotal + contingencyAmount;

    const veOptions = raw.valueEngineeringOptions.map((opt) => ({
      ...opt,
      estimatedSavingRp: Math.max(0, Math.round(Number(opt.estimatedSavingRp) || 0)),
      estimatedSavingPct: Math.max(0, Math.round((Number(opt.estimatedSavingPct) || 0) * 10) / 10),
    }));
    const potentialTotalSavingRp = veOptions.reduce((s, o) => s + o.estimatedSavingRp, 0);

    res.json({
      ...raw,
      benchmarkLowPerM2: Math.round(Number(raw.benchmarkLowPerM2) || agent3.costPerM2 * 0.85),
      benchmarkMidPerM2: Math.round(Number(raw.benchmarkMidPerM2) || agent3.costPerM2),
      benchmarkHighPerM2: Math.round(Number(raw.benchmarkHighPerM2) || agent3.costPerM2 * 1.2),
      topCostDrivers: raw.topCostDrivers.map((d) => ({
        ...d,
        amount: Math.round(Number(d.amount) || 0),
        sharePct: Math.round((Number(d.sharePct) || 0) * 10) / 10,
      })),
      valueEngineeringOptions: veOptions,
      potentialTotalSavingRp,
      recommendedContingencyPct,
      contingencyAmount,
      totalWithContingency,
    });
  } catch (error) {
    const info = classifyError(error);
    res.status(info.status).json({ error: info.message });
  }
});

// ---------- Multi-Agent AI Chat Endpoint ----------

const CHAT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    respondingAgent: {
      type: 'string',
      enum: ['Koordinator', 'Agen 1', 'Agen 2', 'Agen 3', 'Agen 4', 'Agen 5'],
    },
    respondingRole: { type: 'string' },
    hasSuggestedSpecs: { type: 'boolean' },
    suggestedSpecs: {
      type: 'object',
      properties: {
        namaProyek: { type: 'string' },
        jenisBangunan: {
          type: 'string',
          enum: [
            'Rumah Tinggal',
            'Ruko / Komersial',
            'Gudang / Pabrik Baja',
            'Gedung Kantor / Fasilitas Publik',
          ],
        },
        luasTotal: { type: 'number' },
        jumlahLantai: { type: 'integer' },
        tinggiPlafon: { type: 'number' },
        lokasi: { type: 'string' },
        kelasMaterial: {
          type: 'string',
          enum: ['Ekonomis', 'Standar SNI', 'Premium'],
        },
        catatanKhusus: { type: 'string' },
      },
      required: [
        'namaProyek',
        'jenisBangunan',
        'luasTotal',
        'jumlahLantai',
        'tinggiPlafon',
        'lokasi',
        'kelasMaterial',
        'catatanKhusus',
      ],
    },
    suggestedFollowUps: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: [
    'reply',
    'respondingAgent',
    'respondingRole',
    'hasSuggestedSpecs',
    'suggestedFollowUps',
  ],
};

const AGENT_PERSONA_MAP: Record<string, string> = {
  '1': 'Agen 1 — Perencana Struktur & WBS (Architectural & Structural WBS Planner). Fokus pada pembagian 9 divisi pekerjaan SNI/AHSP, sistem struktur beton bertulang vs baja WF, dan rekomendasi pondasi.',
  '2': 'Agen 2 — Estimator Volume / QS (Quantity Surveyor). Fokus pada perhitungan volume fisik m3/m2/m\'/titik, dimensi sloof/kolom/balok/pelat, dan rasio pembesian.',
  '3': 'Agen 3 — Analisa Harga Satuan & Biaya Wilayah (AHSP & Regional Cost Estimator). Fokus pada HSP bahan & upah, IKK antar kota/provinsi di Indonesia, dan rincian Rupiah.',
  '4': 'Agen 4 — Analis Material & Tenaga Kerja (Material & Manpower Analyst). Fokus pada daftar belanja material (semen, pasir, split, besi, bata, keramik, cat), waste factor, kebutuhan HOK, dan jadwal durasi minggu/bulan.',
  '5': 'Agen 5 — Auditor Risiko & Value Engineering (VE & Risk Auditor). Fokus pada kewajaran Rp/m2, identifikasi pos paling boros, opsi penghematan tanpa mengurangi kekuatan struktur, kontingensi 5–10%, dan risiko lapangan.',
};

app.post('/api/rab/chat', async (req: Request, res: Response) => {
  try {
    const message = String(req.body?.message ?? '').trim().slice(0, 2000);
    if (!message) {
      return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
    }

    const targetAgent = String(req.body?.targetAgent ?? 'auto');
    const rawSpecs = req.body?.specs;
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const pipeline = req.body?.pipeline && typeof req.body.pipeline === 'object' ? req.body.pipeline : null;

    // Build compact context summary of completed pipeline data
    const contextParts: string[] = [];
    if (rawSpecs && typeof rawSpecs === 'object') {
      contextParts.push(
        `Parameter Form Saat Ini: Nama="${rawSpecs.namaProyek ?? '-'}", Jenis="${rawSpecs.jenisBangunan ?? '-'}", Luas=${rawSpecs.luasTotal ?? '-'} m2, Lantai=${rawSpecs.jumlahLantai ?? '-'}, Tinggi Plafon=${rawSpecs.tinggiPlafon ?? '-'} m, Lokasi="${rawSpecs.lokasi ?? '-'}", Kelas="${rawSpecs.kelasMaterial ?? '-'}", Catatan="${rawSpecs.catatanKhusus ?? '-'}"`
      );
    }

    if (pipeline) {
      if (pipeline.agent1) {
        contextParts.push(
          `Hasil Agen 1 (WBS): ${pipeline.agent1.totalItems ?? 0} item dalam ${pipeline.agent1.divisions?.length ?? 0} divisi. Sistem struktur: ${pipeline.agent1.structuralSystem}. Pondasi: ${pipeline.agent1.foundationRecommendation}.`
        );
      }
      if (pipeline.agent2) {
        contextParts.push(
          `Hasil Agen 2 (BoQ): Tapak≈${pipeline.agent2.buildingFootprintM2} m2, Dinding≈${pipeline.agent2.estimatedWallAreaM2} m2, Atap≈${pipeline.agent2.estimatedRoofAreaM2} m2.`
        );
      }
      if (pipeline.agent3) {
        const divList = Array.isArray(pipeline.agent3.divisionSummaries)
          ? pipeline.agent3.divisionSummaries
              .map(
                (d: { code: string; name: string; subtotal: number; sharePct: number }) =>
                  `${d.code}. ${d.name}: Rp ${Math.round(d.subtotal).toLocaleString('id-ID')} (${d.sharePct}%)`
              )
              .join('; ')
          : '';
        contextParts.push(
          `Hasil Agen 3 (RAB AHSP): Grand Total Rp ${Math.round(pipeline.agent3.grandTotal).toLocaleString('id-ID')}, Biaya/m2 Rp ${Math.round(pipeline.agent3.costPerM2).toLocaleString('id-ID')}, IKK ${pipeline.agent3.regionalCostIndex}, Struktur ${pipeline.agent3.structureSharePct}% / Finishing ${pipeline.agent3.finishingSharePct}% / MEP ${pipeline.agent3.mepOtherSharePct}%. Rincian divisi: ${divList}`
        );
      }
      if (pipeline.agent4) {
        const topMaterials = Array.isArray(pipeline.agent4.materials)
          ? pipeline.agent4.materials
              .slice(0, 8)
              .map((m: { name: string; quantity: number; unit: string }) => `${m.name}: ${m.quantity} ${m.unit}`)
              .join(', ')
          : '';
        contextParts.push(
          `Hasil Agen 4 (Material & HOK): Durasi ${pipeline.agent4.estimatedDurationWeeks} minggu, Total HOK ${pipeline.agent4.totalHok}, Puncak ${pipeline.agent4.peakCrewSize} pekerja. Material utama: ${topMaterials}`
        );
      }
      if (pipeline.agent5) {
        const veTitles = Array.isArray(pipeline.agent5.valueEngineeringOptions)
          ? pipeline.agent5.valueEngineeringOptions
              .map((v: { title: string; estimatedSavingRp: number }) => `${v.title} (hemat Rp ${Math.round(v.estimatedSavingRp).toLocaleString('id-ID')})`)
              .join('; ')
          : '';
        contextParts.push(
          `Hasil Agen 5 (Audit & VE): Status pasar "${pipeline.agent5.marketBenchmarkStatus}" (rentang Rp ${Math.round(pipeline.agent5.benchmarkLowPerM2).toLocaleString('id-ID')}–${Math.round(pipeline.agent5.benchmarkHighPerM2).toLocaleString('id-ID')}/m2), Rekomendasi kontingensi ${pipeline.agent5.recommendedContingencyPct}%. Opsi VE: ${veTitles}`
        );
      }
    }

    const personaDirective =
      AGENT_PERSONA_MAP[targetAgent] ||
      'Anda adalah Koordinator Tim Multi-Agent KonstruksiCalc Studio. Jika pertanyaan pengguna spesifik ke salah satu disiplin (WBS, Volume/QS, Harga AHSP, Material/HOK, atau Audit VE), Anda boleh menjawab langsung sebagai agen spesialis yang paling tepat (Agen 1–5), atau sebagai "Koordinator" untuk panduan umum / ekstraksi brief proyek.';

    const systemInstruction = `${personaDirective}

Anda berkomunikasi dengan pemilik proyek, arsitek, atau kontraktor di Indonesia dalam Bahasa Indonesia yang jelas, teknis-ramah, lugas, dan langsung ke inti (maksimal 2–4 paragraf pendek atau poin ringkas).

Aturan penting:
1. Gunakan data konteks hasil RAB aktual yang tersedia jika pengguna bertanya tentang biaya, material, volume, atau penghematan proyek saat ini. Jangan mengarang angka yang bertentangan dengan hasil Agen 1–5.
2. Jika belum ada hasil RAB di konteks dan pengguna bertanya perkiraan kasar biaya per m2 di Indonesia, berikan rentang pasar indikatif dan ingatkan bahwa estimasi ini adalah Engineer's Estimate (EE) awal.
3. EKSTRAKSI SPESIFIKASI OTOMATIS (hasSuggestedSpecs):
   - Jika pengguna menyebutkan rencana/brief bangunan baru atau perubahan spesifikasi (misal jenis bangunan, luas m2, jumlah lantai, kota/lokasi, kelas material, atau catatan struktur seperti bore pile / bata ringan / baja WF), set hasSuggestedSpecs: true dan isi objek suggestedSpecs secara lengkap (untuk field yang tidak disebut, pertahankan dari Parameter Form Saat Ini atau gunakan default masuk akal).
   - Jika pengguna hanya bertanya konsep, cara hitung, atau membahas hasil RAB tanpa meminta perubahan proyek, set hasSuggestedSpecs: false.
4. Sertakan 2–3 suggestedFollowUps berupa pertanyaan atau perintah lanjutan singkat (maksimal 55 karakter per item) dalam Bahasa Indonesia.
5. Jangan menggunakan format markdown berlebihan (cukup teks rapi dengan jeda baris atau tanda "-" sederhana).`;

    const historyText = history
      .map((h: { role?: string; content?: string; respondingAgent?: string }) => {
        const who = h.role === 'user' ? 'Pengguna' : h.respondingAgent || 'Koordinator';
        return `${who}: ${String(h.content ?? '').slice(0, 500)}`;
      })
      .join('\n');

    const prompt = `${contextParts.length > 0 ? contextParts.join('\n') : 'Belum ada hasil kalkulasi RAB.'}

${historyText ? `Riwayat percakapan singkat:\n${historyText}\n` : ''}
Pesan pengguna terbaru:
"${message}"`;

    const raw = await callGeminiJson<{
      reply: string;
      respondingAgent: 'Koordinator' | 'Agen 1' | 'Agen 2' | 'Agen 3' | 'Agen 4' | 'Agen 5';
      respondingRole: string;
      hasSuggestedSpecs: boolean;
      suggestedSpecs?: NormalizedSpecs;
      suggestedFollowUps: string[];
    }>(systemInstruction, prompt, CHAT_RESPONSE_SCHEMA, 'low');

    let sanitizedSpecs: NormalizedSpecs | undefined;
    if (raw.hasSuggestedSpecs && raw.suggestedSpecs) {
      try {
        sanitizedSpecs = validateSpecs(raw.suggestedSpecs);
      } catch {
        sanitizedSpecs = undefined;
      }
    }

    res.json({
      reply: raw.reply,
      respondingAgent: raw.respondingAgent,
      respondingRole: raw.respondingRole,
      hasSuggestedSpecs: Boolean(sanitizedSpecs),
      suggestedSpecs: sanitizedSpecs,
      suggestedFollowUps: Array.isArray(raw.suggestedFollowUps)
        ? raw.suggestedFollowUps.slice(0, 3)
        : [],
    });
  } catch (error) {
    const info = classifyError(error);
    res.status(info.status).json({ error: info.message });
  }
});

// ---------- Vite / Static Serving ----------

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KonstruksiCalc server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
