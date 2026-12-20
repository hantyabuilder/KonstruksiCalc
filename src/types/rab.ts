export type BuildingType =
  | 'Rumah Tinggal'
  | 'Ruko / Komersial'
  | 'Gudang / Pabrik Baja'
  | 'Gedung Kantor / Fasilitas Publik';

export type MaterialClass = 'Ekonomis' | 'Standar SNI' | 'Premium';

export type DivisionCategory = 'Struktur' | 'Finishing & Arsitektur' | 'MEP & Persiapan';

export interface ProjectSpecs {
  namaProyek: string;
  jenisBangunan: BuildingType;
  luasTotal: number;
  jumlahLantai: number;
  tinggiPlafon: number;
  lokasi: string;
  kelasMaterial: MaterialClass;
  catatanKhusus: string;
}

// Agent 1: WBS Planner
export interface WbsItem {
  code: string;
  name: string;
  unit: string;
  specNote: string;
  category: DivisionCategory;
}

export interface WbsDivision {
  code: string;
  name: string;
  category: DivisionCategory;
  description: string;
  items: WbsItem[];
}

export interface Agent1Output {
  projectSummary: string;
  structuralSystem: string;
  foundationRecommendation: string;
  divisions: WbsDivision[];
  totalItems: number;
}

// Agent 2: Quantity Surveyor & Volume Estimator
export interface BoqItem {
  code: string;
  divisionCode: string;
  divisionName: string;
  category: DivisionCategory;
  name: string;
  unit: string;
  volume: number;
  formulaNote: string;
  assumptionBasis: string;
}

export interface TechnicalAssumption {
  component: string;
  dimension: string;
  rationale: string;
}

export interface Agent2Output {
  methodologyNote: string;
  buildingFootprintM2: number;
  estimatedWallAreaM2: number;
  estimatedRoofAreaM2: number;
  assumptions: TechnicalAssumption[];
  items: BoqItem[];
}

// Agent 3: AHSP & Regional Cost Estimator
export interface RabItem {
  code: string;
  divisionCode: string;
  divisionName: string;
  category: DivisionCategory;
  name: string;
  unit: string;
  volume: number;
  materialUnitPrice: number;
  laborUnitPrice: number;
  unitPrice: number;
  totalPrice: number;
  ahspReference: string;
}

export interface RabDivisionSummary {
  code: string;
  name: string;
  category: DivisionCategory;
  subtotal: number;
  sharePct: number;
}

export interface Agent3Output {
  regionalBasisNote: string;
  regionalCostIndex: number;
  wageZoneSummary: string;
  items: RabItem[];
  divisionSummaries: RabDivisionSummary[];
  grandTotal: number;
  costPerM2: number;
  structureTotal: number;
  finishingTotal: number;
  mepOtherTotal: number;
  structureSharePct: number;
  finishingSharePct: number;
  mepOtherSharePct: number;
}

// Agent 4: Material & Manpower Analyst
export interface MaterialRequirement {
  name: string;
  category: string;
  specification: string;
  quantity: number;
  unit: string;
  estimatedUnitPrice: number;
  subtotal: number;
  wasteFactorPct: number;
}

export interface ManpowerRequirement {
  role: string;
  hok: number;
  dailyWage: number;
  peakWorkers: number;
  totalWage: number;
}

export interface SchedulePhase {
  phase: string;
  startWeek: number;
  durationWeeks: number;
  keyMilestone: string;
}

export interface Agent4Output {
  procurementSummary: string;
  estimatedDurationWeeks: number;
  estimatedDurationMonths: number;
  totalHok: number;
  peakCrewSize: number;
  materials: MaterialRequirement[];
  totalMaterialEstimate: number;
  manpower: ManpowerRequirement[];
  totalManpowerEstimate: number;
  schedule: SchedulePhase[];
}

// Agent 5: Value Engineering & Risk Auditor
export interface CostDriverItem {
  divisionName: string;
  amount: number;
  sharePct: number;
  auditNote: string;
}

export interface ValueEngineeringOption {
  title: string;
  targetArea: string;
  currentApproach: string;
  proposedApproach: string;
  estimatedSavingPct: number;
  estimatedSavingRp: number;
  structuralImpact: string;
  priority: 'Tinggi' | 'Sedang' | 'Opsional';
}

export interface RiskItem {
  risk: string;
  impactLevel: 'Tinggi' | 'Sedang' | 'Rendah';
  mitigation: string;
}

export interface Agent5Output {
  executiveSummary: string;
  marketBenchmarkStatus: 'Di Bawah Rata-rata' | 'Wajar Sesuai Pasar' | 'Di Atas Rata-rata';
  benchmarkLowPerM2: number;
  benchmarkMidPerM2: number;
  benchmarkHighPerM2: number;
  benchmarkCommentary: string;
  topCostDrivers: CostDriverItem[];
  valueEngineeringOptions: ValueEngineeringOption[];
  potentialTotalSavingRp: number;
  recommendedContingencyPct: number;
  contingencyAmount: number;
  totalWithContingency: number;
  contingencyRationale: string;
  keyRisks: RiskItem[];
  technicalDisclaimer: string;
}

export type AgentStepId = 1 | 2 | 3 | 4 | 5;

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export interface PipelineState {
  agent1: Agent1Output | null;
  agent2: Agent2Output | null;
  agent3: Agent3Output | null;
  agent4: Agent4Output | null;
  agent5: Agent5Output | null;
}

export interface SavedRabRecord {
  id: string;
  createdAt: string;
  specs: ProjectSpecs;
  pipeline: PipelineState;
}

export type AppView = 'studio' | 'history' | 'reference';

export type ChatAgentTarget = 'auto' | '1' | '2' | '3' | '4' | '5';

export interface ChatResponsePayload {
  reply: string;
  respondingAgent: 'Koordinator' | 'Agen 1' | 'Agen 2' | 'Agen 3' | 'Agen 4' | 'Agen 5';
  respondingRole: string;
  hasSuggestedSpecs: boolean;
  suggestedSpecs?: ProjectSpecs;
  suggestedFollowUps: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  targetAgent?: ChatAgentTarget;
  respondingAgent?: ChatResponsePayload['respondingAgent'];
  respondingRole?: string;
  suggestedSpecs?: ProjectSpecs;
  suggestedFollowUps?: string[];
  isError?: boolean;
}

