import type { AgentStepId, BuildingType, MaterialClass, ProjectSpecs } from '../types/rab';

export interface AgentMeta {
  id: AgentStepId;
  shortTitle: string;
  title: string;
  role: string;
  runningMessage: string;
}

export const AGENT_STEPS: AgentMeta[] = [
  {
    id: 1,
    shortTitle: 'WBS Planner',
    title: '01. Perencana Struktur & WBS',
    role: 'Architectural & Structural WBS Planner',
    runningMessage: 'Memecah spesifikasi bangunan menjadi 9 divisi pekerjaan sesuai standar SNI / AHSP...',
  },
  {
    id: 2,
    shortTitle: 'Volume BoQ',
    title: '02. Estimator Volume (QS)',
    role: 'Quantity Surveyor & Volume Estimator',
    runningMessage: 'Menghitung volume fisik setiap item beserta asumsi dimensi struktur utama...',
  },
  {
    id: 3,
    shortTitle: 'Biaya AHSP',
    title: '03. Analisa Harga Satuan (AHSP)',
    role: 'AHSP & Regional Cost Estimator',
    runningMessage: 'Menetapkan harga bahan, upah wilayah, dan menyusun tabel RAB lengkap...',
  },
  {
    id: 4,
    shortTitle: 'Material & HOK',
    title: '04. Material & Tenaga Kerja',
    role: 'Material & Manpower Breakdown Analyst',
    runningMessage: 'Mengonversi RAB ke daftar belanja material utama, HOK tukang, dan jadwal kerja...',
  },
  {
    id: 5,
    shortTitle: 'Audit & VE',
    title: '05. Audit Risiko & Value Engineering',
    role: 'Value Engineering & Risk Auditor',
    runningMessage: 'Mengaudit kewajaran biaya per m², opsi penghematan struktur-aman, dan kontingensi...',
  },
];

export const BUILDING_TYPES: BuildingType[] = [
  'Rumah Tinggal',
  'Ruko / Komersial',
  'Gudang / Pabrik Baja',
  'Gedung Kantor / Fasilitas Publik',
];

export const MATERIAL_CLASSES: { value: MaterialClass; label: string; desc: string }[] = [
  { value: 'Ekonomis', label: 'Ekonomis', desc: 'Subsidi / fungsional' },
  { value: 'Standar SNI', label: 'Standar SNI', desc: 'Menengah / kualitas baik' },
  { value: 'Premium', label: 'Premium', desc: 'Mewah / komersial atas' },
];

export const INDONESIAN_LOCATIONS = [
  'Jakarta Selatan, DKI Jakarta',
  'Jakarta Barat, DKI Jakarta',
  'Tangerang Selatan, Banten',
  'Bekasi, Jawa Barat',
  'Bogor, Jawa Barat',
  'Depok, Jawa Barat',
  'Bandung, Jawa Barat',
  'Cirebon, Jawa Barat',
  'Semarang, Jawa Tengah',
  'Solo / Surakarta, Jawa Tengah',
  'Yogyakarta, DI Yogyakarta',
  'Surabaya, Jawa Timur',
  'Malang, Jawa Timur',
  'Sidoarjo, Jawa Timur',
  'Denpasar, Bali',
  'Badung, Bali',
  'Mataram, Nusa Tenggara Barat',
  'Medan, Sumatera Utara',
  'Pekanbaru, Riau',
  'Batam, Kepulauan Riau',
  'Palembang, Sumatera Selatan',
  'Padang, Sumatera Barat',
  'Bandar Lampung, Lampung',
  'Pontianak, Kalimantan Barat',
  'Balikpapan, Kalimantan Timur',
  'Samarinda, Kalimantan Timur',
  'Banjarmasin, Kalimantan Selatan',
  'Makassar, Sulawesi Selatan',
  'Manado, Sulawesi Utara',
  'Ambon, Maluku',
  'Jayapura, Papua',
];

export const QUICK_AREA_PRESETS = [45, 90, 120, 200, 350, 500];

export interface StarterScenario {
  label: string;
  subtitle: string;
  specs: ProjectSpecs;
}

export const STARTER_SCENARIOS: StarterScenario[] = [
  {
    label: 'Rumah Tinggal 2 Lantai',
    subtitle: '120 m² · Bandung · Standar SNI',
    specs: {
      namaProyek: 'Rumah Tinggal Minimalis 2 Lantai',
      jenisBangunan: 'Rumah Tinggal',
      luasTotal: 120,
      jumlahLantai: 2,
      tinggiPlafon: 3.4,
      lokasi: 'Bandung, Jawa Barat',
      kelasMaterial: 'Standar SNI',
      catatanKhusus: 'Pondasi footplat & batu kali, dinding bata ringan AAC 10cm, rangka atap baja ringan genteng beton flat, lantai granit 60x60.',
    },
  },
  {
    label: 'Ruko Komersial 3 Lantai',
    subtitle: '240 m² · Surabaya · Standar SNI',
    specs: {
      namaProyek: 'Ruko Sudut 3 Lantai Jalan Utama',
      jenisBangunan: 'Ruko / Komersial',
      luasTotal: 240,
      jumlahLantai: 3,
      tinggiPlafon: 3.8,
      lokasi: 'Surabaya, Jawa Timur',
      kelasMaterial: 'Standar SNI',
      catatanKhusus: 'Pondasi bore pile dangkal, rolling door lantai dasar, fasad kaca tempered aluminium, toilet tiap lantai.',
    },
  },
  {
    label: 'Gudang Struktur Baja WF',
    subtitle: '450 m² · Semarang · Ekonomis',
    specs: {
      namaProyek: 'Gudang Distribusi Baja WF',
      jenisBangunan: 'Gudang / Pabrik Baja',
      luasTotal: 450,
      jumlahLantai: 1,
      tinggiPlafon: 7.0,
      lokasi: 'Semarang, Jawa Tengah',
      kelasMaterial: 'Ekonomis',
      catatanKhusus: 'Rangka portal baja WF 250/300, atap spandek pasir insulasi bubble foil, lantai beton K-300 wiremesh M8 trowel hardener.',
    },
  },
];

export const DEFAULT_SPECS: ProjectSpecs = {
  namaProyek: 'Rumah Tinggal 2 Lantai',
  jenisBangunan: 'Rumah Tinggal',
  luasTotal: 120,
  jumlahLantai: 2,
  tinggiPlafon: 3.5,
  lokasi: 'Jakarta Selatan, DKI Jakarta',
  kelasMaterial: 'Standar SNI',
  catatanKhusus: 'Pondasi footplat beton bertulang, dinding bata ringan AAC, rangka atap baja ringan.',
};

export interface SniDivisionGuide {
  code: string;
  name: string;
  typicalShare: string;
  scope: string;
  keyStandard: string;
}

export const SNI_REFERENCE_DIVISIONS: SniDivisionGuide[] = [
  {
    code: 'I',
    name: 'Pekerjaan Persiapan',
    typicalShare: '2% – 5%',
    scope: 'Pengukuran & bouwplank, pembersihan lahan, bedeng/gudang material, air & listrik kerja.',
    keyStandard: 'AHSP Bidang Cipta Karya Div. Persiapan',
  },
  {
    code: 'II',
    name: 'Pekerjaan Tanah & Pondasi',
    typicalShare: '8% – 15%',
    scope: 'Galian tanah, urugan kembali/pasir, lantai kerja, batu kali, footplat, atau tiang pancang/bore pile.',
    keyStandard: 'SNI 8460:2017 (Geoteknik) & AHSP Tanah',
  },
  {
    code: 'III',
    name: 'Struktur Beton Bertulang / Baja',
    typicalShare: '22% – 35%',
    scope: 'Sloof, kolom, balok induk/anak, pelat lantai, tangga, atau portal baja WF + gording + bracing.',
    keyStandard: 'SNI 2847:2019 (Beton) / SNI 1729:2020 (Baja)',
  },
  {
    code: 'IV',
    name: 'Pasangan Dinding & Plesteran',
    typicalShare: '10% – 16%',
    scope: 'Pasangan bata ringan AAC / bata merah, plesteran semen-pasir / mortar instan, acian, dan waterproofing.',
    keyStandard: 'SNI 6897:2008 & AHSP Pasangan Dinding',
  },
  {
    code: 'V',
    name: 'Kusen, Pintu & Jendela',
    typicalShare: '7% – 12%',
    scope: 'Kusen aluminium/uPVC/kayu, daun pintu solid/engineering, kaca tempered/bening, dan kunci/engsel.',
    keyStandard: 'AHSP Pekerjaan Kayu & Aluminium',
  },
  {
    code: 'VI',
    name: 'Atap & Plafon',
    typicalShare: '8% – 14%',
    scope: 'Rangka atap baja ringan / baja WF, penutup atap genteng/spandek, lisplank, rangka hollow & plafon gypsum.',
    keyStandard: 'SNI 7971:2013 (Baja Ringan Cold-Formed)',
  },
  {
    code: 'VII',
    name: 'Lantai & Keramik',
    typicalShare: '7% – 12%',
    scope: 'Urugan pasir bawah lantai, rabat beton, pemasangan keramik/granit lantai, dinding KM/WC, dan plint.',
    keyStandard: 'AHSP Penutup Lantai & Dinding',
  },
  {
    code: 'VIII',
    name: 'Mekanikal, Elektrikal & Plumbing',
    typicalShare: '9% – 15%',
    scope: 'Panel MCB, instalasi titik lampu/stop kontak, pipa air bersih/kotor/hujan, septictank, dan saniter.',
    keyStandard: 'PUIL 2020 (SNI 0225) & SNI 8153:2015',
  },
  {
    code: 'IX',
    name: 'Pengecatan & Finishing',
    typicalShare: '4% – 8%',
    scope: 'Cat dasar alkali sealer, cat interior/eksterior tahan cuaca, cat plafon, dan pembersihan akhir proyek.',
    keyStandard: 'AHSP Pekerjaan Pengecatan',
  },
];

export const REGIONAL_INDEX_REFERENCE = [
  { region: 'Jawa Tengah / DI Yogyakarta', index: '0,90 – 0,98', note: 'Basis upah tukang & agregat lokal relatif kompetitif' },
  { region: 'Jawa Barat / Jawa Timur', index: '0,95 – 1,03', note: 'Ketersediaan material industri & distributor lengkap' },
  { region: 'Jabodetabek / Banten', index: '1,05 – 1,15', note: 'Upah tenaga kerja & biaya logistik perkotaan lebih tinggi' },
  { region: 'Bali / NTB', index: '1,06 – 1,20', note: 'Pengaruh distribusi antar pulau & standar pariwisata' },
  { region: 'Sumatera / Kalimantan', index: '1,08 – 1,28', note: 'Dipengaruhi ongkos angkut semen, besi, dan jarak pelabuhan' },
  { region: 'Sulawesi / Maluku', index: '1,12 – 1,35', note: 'Variasi signifikan antara kota besar dan kabupaten' },
  { region: 'Papua & Papua Pegunungan', index: '1,45 – 2,20', note: 'Biaya logistik laut/udara dominan pada harga satuan' },
];
