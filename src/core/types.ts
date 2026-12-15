export type DifficultyLevel = 1 | 2 | 3;

export type StockNumeral = 'I' | 'II' | 'III' | 'IV';

export interface Cation {
  id: string;
  symbol: string;
  formulaHtml: string;
  baseHtml: string;
  charge: number; // positive 1..4
  name: string;
  stock: StockNumeral | null;
  variableValence: boolean;
  polyatomic: boolean;
  level: DifficultyLevel;
  confusables: string[];
  hint: string;
}

export interface Anion {
  id: string;
  symbol: string;
  formulaHtml: string;
  baseHtml: string;
  charge: number; // negative -1..-3
  name: string;
  altNames?: string[];
  polyatomic: boolean;
  level: DifficultyLevel;
  confusables: string[];
  hint: string;
}

export type Ion = Cation | Anion;

export interface IonsDatabase {
  meta: {
    version: string;
    levels: Record<'1' | '2' | '3', string>;
  };
  cations: Cation[];
  anions: Anion[];
  incompatiblePairs: [string, string][];
}

export type ExerciseMode =
  | 'name-to-formula'
  | 'formula-to-name'
  | 'error-hunt'
  | 'mixed';

export type ConcreteTaskMode =
  | 'name-to-formula'
  | 'formula-to-name'
  | 'error-hunt';

export type FormulaInputMode = 'guided' | 'expert';

export type GameMode = 'training' | 'sprint' | 'survival' | 'duel';

export type ErrorHuntReason = 'charge-index' | 'bracket' | 'name-stock';

export type DiagnosticErrorType =
  | 'charge-imbalance'
  | 'unreduced-ratio'
  | 'missing-bracket'
  | 'superfluous-bracket'
  | 'wrong-ion-ending'
  | 'wrong-stock'
  | 'syntax';

export interface DiagnosticResult {
  isCorrect: boolean;
  errorType?: DiagnosticErrorType;
  headline: string;
  message: string;
  correctFormulaText?: string;
  correctName?: string;
  /** Optional gentle auto-hint for Stufe 1 missing brackets */
  softWarning?: string;
}

export interface SaltComposition {
  cation: Cation;
  anion: Anion;
  cationCount: number;
  anionCount: number;
  cationNeedsBracket: boolean;
  anionNeedsBracket: boolean;
  germanName: string;
  canonicalFormula: string; // e.g., "Fe2(SO4)3"
}

export interface FormulaToken {
  type: 'text' | 'sub' | 'sup';
  value: string;
}

export interface FormulaBuildState {
  cation: Cation | null;
  anion: Anion | null;
  cationCount: number; // 1..4
  anionCount: number; // 1..4
  cationBracketed: boolean;
  anionBracketed: boolean;
}

export interface NameToFormulaTask {
  id: string;
  mode: 'name-to-formula';
  salt: SaltComposition;
  chipCations: Cation[]; // 3 cations
  chipAnions: Anion[]; // 3 anions
  expertKeys: string[]; // element symbols for custom keyboard
  includeSevenSubscript: boolean;
}

export interface FormulaToNameTask {
  id: string;
  mode: 'formula-to-name';
  salt: SaltComposition;
  cationNameOptions: {
    name: string;
    variableValence: boolean;
    representativeIon: Cation;
  }[];
  anionOptions: Anion[];
}

export interface ErrorHuntTask {
  id: string;
  mode: 'error-hunt';
  salt: SaltComposition;
  shownName: string;
  shownFormulaTokens: FormulaToken[];
  shownFormulaPlain: string;
  isPairValid: boolean;
  errorReason?: ErrorHuntReason;
  explanation: string;
}

export type SaltTask =
  | NameToFormulaTask
  | FormulaToNameTask
  | ErrorHuntTask;

export interface IonStats {
  id: string;
  hits: number;
  misses: number;
  weight: number; // >= 1.0, higher = appears more frequently
  needsReview: boolean;
  lastSeen: number;
}

export interface HighscoreEntry {
  id: string;
  level: DifficultyLevel;
  gameMode: Exclude<GameMode, 'training' | 'duel'>;
  score: number;
  accuracy: number;
  solved: number;
  maxCombo: number;
  date: number;
}

export interface DuelResult {
  id: string;
  nickname: string;
  duelCode: string;
  level: DifficultyLevel;
  score: number;
  correct: number;
  total: number;
  accuracy: number;
  timeMs: number;
  checkCode: string;
  date: number;
}

export interface TeacherPreset {
  level: DifficultyLevel;
  exerciseMode: ExerciseMode;
  formulaInputMode?: FormulaInputMode;
  allowedCationIds?: string[];
  allowedAnionIds?: string[];
  label?: string;
}

export interface RankInfo {
  index: number;
  title: string;
  minPoints: number;
  nextPoints: number | null;
}
