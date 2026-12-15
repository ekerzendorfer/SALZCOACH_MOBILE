import rawDb from '../data/ions_db.json';
import type {
  Anion,
  Cation,
  DiagnosticResult,
  DifficultyLevel,
  FormulaBuildState,
  FormulaToken,
  Ion,
  IonsDatabase,
  SaltComposition,
  StockNumeral,
} from './types';

export const IONS_DB: IonsDatabase = rawDb as unknown as IonsDatabase;

const CATION_MAP = new Map<string, Cation>(
  IONS_DB.cations.map((c) => [c.id, c]),
);
const ANION_MAP = new Map<string, Anion>(
  IONS_DB.anions.map((a) => [a.id, a]),
);

const INCOMPATIBLE_SET = new Set<string>(
  IONS_DB.incompatiblePairs.map(([c, a]) => `${c}::${a}`),
);

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(a * b) / gcd(a, b);
}

export function getIonById(id: string): Ion | undefined {
  return CATION_MAP.get(id) ?? ANION_MAP.get(id);
}

export function getCationById(id: string): Cation | undefined {
  return CATION_MAP.get(id);
}

export function getAnionById(id: string): Anion | undefined {
  return ANION_MAP.get(id);
}

export function isCation(ion: Ion): ion is Cation {
  return ion.charge > 0;
}

export function getCationsForLevel(
  maxLevel: DifficultyLevel,
  allowedIds?: string[],
): Cation[] {
  const byLevel = IONS_DB.cations.filter((c) => c.level <= maxLevel);
  if (allowedIds && allowedIds.length > 0) {
    const allowedSet = new Set(allowedIds);
    const filtered = byLevel.filter((c) => allowedSet.has(c.id));
    if (filtered.length > 0) return filtered;
  }
  return byLevel;
}

export function getAnionsForLevel(
  maxLevel: DifficultyLevel,
  allowedIds?: string[],
): Anion[] {
  const byLevel = IONS_DB.anions.filter((a) => a.level <= maxLevel);
  if (allowedIds && allowedIds.length > 0) {
    const allowedSet = new Set(allowedIds);
    const filtered = byLevel.filter((a) => allowedSet.has(a.id));
    if (filtered.length > 0) return filtered;
  }
  return byLevel;
}

export function isCompatiblePair(cationId: string, anionId: string): boolean {
  return !INCOMPATIBLE_SET.has(`${cationId}::${anionId}`);
}

/**
 * Strictly returns only confusables whose level <= maxLevel.
 */
export function getFilteredConfusables<T extends Ion>(
  ion: T,
  maxLevel: DifficultyLevel,
): T[] {
  const isCat = isCation(ion);
  const result: T[] = [];
  for (const confId of ion.confusables) {
    const found = isCat ? CATION_MAP.get(confId) : ANION_MAP.get(confId);
    if (found && found.level <= maxLevel && found.id !== ion.id) {
      result.push(found as T);
    }
  }
  return result;
}

/**
 * Austrian/German nomenclature engine:
 * - Fixed valence: "Natriumchlorid", "Calciumphosphat", "Ammoniumsulfat"
 * - Variable valence (Stock): "Eisen(III)-sulfat", "Kupfer(II)-chlorid"
 */
export function buildGermanSaltName(cation: Cation, anion: Anion): string {
  if (cation.variableValence && cation.stock) {
    return `${cation.name}(${cation.stock})-${anion.name}`;
  }
  return `${cation.name}${anion.name}`;
}

export function buildGermanSaltNameFromParts(
  cationName: string,
  stock: StockNumeral | null,
  anionName: string,
): string {
  if (stock) {
    return `${cationName}(${stock})-${anionName}`;
  }
  return `${cationName}${anionName}`;
}

export function buildSaltComposition(cation: Cation, anion: Anion): SaltComposition {
  const pos = cation.charge;
  const neg = Math.abs(anion.charge);
  const common = lcm(pos, neg);
  const cationCount = common / pos;
  const anionCount = common / neg;
  const cationNeedsBracket = cation.polyatomic && cationCount > 1;
  const anionNeedsBracket = anion.polyatomic && anionCount > 1;

  const catPart = formatPartPlain(cation.symbol, cationCount, cationNeedsBracket);
  const anPart = formatPartPlain(anion.symbol, anionCount, anionNeedsBracket);

  return {
    cation,
    anion,
    cationCount,
    anionCount,
    cationNeedsBracket,
    anionNeedsBracket,
    germanName: buildGermanSaltName(cation, anion),
    canonicalFormula: `${catPart}${anPart}`,
  };
}

export function formatPartPlain(
  symbol: string,
  count: number,
  bracketed: boolean,
): string {
  const core = bracketed ? `(${symbol})` : symbol;
  return count > 1 ? `${core}${count}` : core;
}

/**
 * Parses safe markup from ions_db.json (`<sub>` and `<sup>`) into structured tokens
 * so React renders real subscripts/superscripts without raw HTML injection.
 */
export function parseChemicalHtmlToTokens(html: string): FormulaToken[] {
  const tokens: FormulaToken[] = [];
  const regex = /<(sub|sup)>(.*?)<\/\1>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    if (match[1] === 'sub') {
      tokens.push({ type: 'sub', value: match[2] });
    } else if (match[1] === 'sup') {
      tokens.push({ type: 'sup', value: match[2] });
    } else if (match[3]) {
      tokens.push({ type: 'text', value: match[3] });
    }
  }
  return tokens;
}

/**
 * Converts a plain chemical formula string like "Fe2(SO4)3" or "Ca(OH)2"
 * into FormulaToken[] with real subscripts.
 */
export function plainFormulaToTokens(formula: string): FormulaToken[] {
  const normalized = normalizeSubscriptUnicode(formula);
  const tokens: FormulaToken[] = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\d/.test(ch)) {
      let digits = ch;
      while (i + 1 < normalized.length && /\d/.test(normalized[i + 1])) {
        i++;
        digits += normalized[i];
      }
      tokens.push({ type: 'sub', value: digits });
    } else {
      let text = ch;
      while (i + 1 < normalized.length && !/\d/.test(normalized[i + 1])) {
        i++;
        text += normalized[i];
      }
      tokens.push({ type: 'text', value: text });
    }
    i++;
  }
  return tokens;
}

export function buildSaltFormulaTokens(
  cation: Cation,
  cationCount: number,
  cationBracketed: boolean,
  anion: Anion,
  anionCount: number,
  anionBracketed: boolean,
): FormulaToken[] {
  const tokens: FormulaToken[] = [];
  if (cationBracketed) tokens.push({ type: 'text', value: '(' });
  tokens.push(...parseChemicalHtmlToTokens(cation.baseHtml));
  if (cationBracketed) tokens.push({ type: 'text', value: ')' });
  if (cationCount > 1) tokens.push({ type: 'sub', value: String(cationCount) });

  if (anionBracketed) tokens.push({ type: 'text', value: '(' });
  tokens.push(...parseChemicalHtmlToTokens(anion.baseHtml));
  if (anionBracketed) tokens.push({ type: 'text', value: ')' });
  if (anionCount > 1) tokens.push({ type: 'sub', value: String(anionCount) });

  return tokens;
}

const SUBSCRIPT_MAP: Record<string, string> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
  '₄': '4',
  '₅': '5',
  '₆': '6',
  '₇': '7',
  '₈': '8',
  '₉': '9',
};

const DIGIT_TO_SUBSCRIPT: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

export function normalizeSubscriptUnicode(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, '')
    .replace(/[₀-₉]/g, (m) => SUBSCRIPT_MAP[m] ?? m);
}

export function formatFormulaUnicode(plain: string): string {
  return normalizeSubscriptUnicode(plain).replace(
    /[0-9]/g,
    (d) => DIGIT_TO_SUBSCRIPT[d] ?? d,
  );
}

export function formatChargeSigned(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `−${Math.abs(value)}`;
  return '0';
}

export function chargeToStockNumeral(charge: number): StockNumeral | null {
  switch (charge) {
    case 1:
      return 'I';
    case 2:
      return 'II';
    case 3:
      return 'III';
    case 4:
      return 'IV';
    default:
      return null;
  }
}

export function stockNumeralToCharge(stock: StockNumeral): number {
  switch (stock) {
    case 'I':
      return 1;
    case 'II':
      return 2;
    case 'III':
      return 3;
    case 'IV':
      return 4;
  }
}

function describeIonEndingDifference(chosen: Anion, expected: Anion): string {
  const getEnding = (name: string) => {
    if (name.endsWith('at')) return '-at';
    if (name.endsWith('it')) return '-it';
    if (name.endsWith('id')) return '-id';
    return '';
  };
  const chosenEnd = getEnding(chosen.name);
  const expectedEnd = getEnding(expected.name);

  if (chosenEnd && expectedEnd && chosenEnd !== expectedEnd) {
    return `Endungsverwechslung (${chosenEnd} statt ${expectedEnd}): Du hast ${capitalize(chosen.name)} (${formatFormulaUnicode(chosen.symbol)}) gewählt, gesucht ist aber ${capitalize(expected.name)} (${formatFormulaUnicode(expected.symbol)}).`;
  }
  return `Falsches Anion: Du hast ${capitalize(chosen.name)} (${formatFormulaUnicode(chosen.symbol)}) gewählt, für dieses Salz brauchst du jedoch ${capitalize(expected.name)} (${formatFormulaUnicode(expected.symbol)}).`;
}

export function capitalize(str: string): string {
  return str.length > 0 ? str[0].toUpperCase() + str.slice(1) : str;
}

/**
 * Deterministic 6-type error diagnosis for Guided Name → Formula mode.
 */
export function diagnoseGuidedFormula(
  target: SaltComposition,
  build: FormulaBuildState,
  level: DifficultyLevel,
): DiagnosticResult {
  const correctPretty = formatFormulaUnicode(target.canonicalFormula);

  if (!build.cation || !build.anion) {
    return {
      isCorrect: false,
      errorType: 'syntax',
      headline: 'Bausteine fehlen',
      message: 'Wähle zuerst sowohl ein passendes Kation (blau) als auch ein Anion (grün) aus.',
    };
  }

  // 1. Check wrong cation / Stock valence vs wrong anion
  if (build.cation.id !== target.cation.id) {
    // Same element, different charge (e.g. Fe2+ instead of Fe3+)
    if (build.cation.symbol === target.cation.symbol) {
      return {
        isCorrect: false,
        errorType: 'wrong-stock',
        headline: 'Stock-Zahl / Ionenladung stimmt nicht',
        message: `Du hast ${build.cation.name}(${build.cation.stock ?? build.cation.charge}) mit Ladung +${build.cation.charge} gewählt. Im Namen steht aber ${target.cation.name}(${target.cation.stock}) → Ladung +${target.cation.charge}.`,
        correctFormulaText: correctPretty,
      };
    }
    return {
      isCorrect: false,
      errorType: 'wrong-ion-ending',
      headline: 'Falsches Kation gewählt',
      message: `Du hast ${build.cation.name} (${formatFormulaUnicode(build.cation.symbol)}) eingesetzt, gesucht ist aber ${target.cation.name} (${formatFormulaUnicode(target.cation.symbol)}).`,
      correctFormulaText: correctPretty,
    };
  }

  if (build.anion.id !== target.anion.id) {
    return {
      isCorrect: false,
      errorType: 'wrong-ion-ending',
      headline: 'Falsches Anion / Endung verwechselt',
      message: describeIonEndingDifference(build.anion, target.anion),
      correctFormulaText: correctPretty,
    };
  }

  // 2. Check charge balance (Error Type 1)
  const posTotal = build.cation.charge * build.cationCount;
  const negTotal = build.anion.charge * build.anionCount; // negative
  const sum = posTotal + negTotal;
  if (sum !== 0) {
    return {
      isCorrect: false,
      errorType: 'charge-imbalance',
      headline: 'Ladungsausgleich stimmt nicht',
      message: `Positive Gesamtladung ${formatChargeSigned(posTotal)} vs. negative Gesamtladung ${formatChargeSigned(negTotal)} (Summe ${formatChargeSigned(sum)} statt 0). Passe die Indizes an!`,
      correctFormulaText: correctPretty,
    };
  }

  // 3. Check unreduced ratio (Error Type 2)
  const divisor = gcd(build.cationCount, build.anionCount);
  if (divisor > 1) {
    return {
      isCorrect: false,
      errorType: 'unreduced-ratio',
      headline: 'Verhältnis nicht gekürzt',
      message: `Die Ladung ist zwar ausgeglichen, aber das Verhältnis ${build.cationCount}:${build.anionCount} lässt sich noch durch ${divisor} kürzen → ${correctPretty}.`,
      correctFormulaText: correctPretty,
    };
  }

  // 4. Check superfluous brackets (Error Type 4)
  if (build.cationBracketed && !target.cationNeedsBracket) {
    return {
      isCorrect: false,
      errorType: 'superfluous-bracket',
      headline: 'Überflüssige Klammer',
      message: build.cation.polyatomic
        ? `Bei Index 1 braucht ${formatFormulaUnicode(build.cation.symbol)} keine Klammer.`
        : `Einatomige Ionen wie ${build.cation.symbol} stehen niemals in Klammern.`,
      correctFormulaText: correctPretty,
    };
  }

  if (build.anionBracketed && !target.anionNeedsBracket) {
    return {
      isCorrect: false,
      errorType: 'superfluous-bracket',
      headline: 'Überflüssige Klammer',
      message: build.anion.polyatomic
        ? `Bei Index 1 braucht das Ion ${formatFormulaUnicode(build.anion.symbol)} keine Klammer.`
        : `Einatomige Ionen wie ${build.anion.symbol} stehen niemals in Klammern.`,
      correctFormulaText: correctPretty,
    };
  }

  // 5. Check missing brackets (Error Type 3)
  if (target.cationNeedsBracket && !build.cationBracketed) {
    if (level === 1) {
      return {
        isCorrect: true,
        headline: 'Richtig – Merk-Hinweis zur Klammer',
        message: `Sehr gut! Hinweis: Da ${formatFormulaUnicode(target.cation.symbol)} mehratomig ist und ${target.cationCount}-mal vorkommt, setzt man Klammern: ${correctPretty}.`,
        softWarning: `Klammer-Hinweis: ${correctPretty}`,
        correctFormulaText: correctPretty,
      };
    }
    return {
      isCorrect: false,
      errorType: 'missing-bracket',
      headline: 'Klammer vergessen',
      message: `Das mehratomige Kation ${formatFormulaUnicode(target.cation.symbol)} kommt ${target.cationCount}-mal vor und muss in Klammern stehen: ${correctPretty}.`,
      correctFormulaText: correctPretty,
    };
  }

  if (target.anionNeedsBracket && !build.anionBracketed) {
    if (level === 1) {
      return {
        isCorrect: true,
        headline: 'Richtig – Merk-Hinweis zur Klammer',
        message: `Fast perfekt! Weil ${formatFormulaUnicode(target.anion.symbol)} mehratomig ist und ${target.anionCount}-mal vorkommt, schreibt man es mit Klammer: ${correctPretty}.`,
        softWarning: `Klammer automatisch ergänzt: ${correctPretty}`,
        correctFormulaText: correctPretty,
      };
    }
    return {
      isCorrect: false,
      errorType: 'missing-bracket',
      headline: 'Klammer vergessen',
      message: `Klammer um das mehratomige Ion ${formatFormulaUnicode(target.anion.symbol)} vergessen! Ohne Klammer gilt der Index ${target.anionCount} nur für das letzte Atom → richtig ist ${correctPretty}.`,
      correctFormulaText: correctPretty,
    };
  }

  return {
    isCorrect: true,
    headline: 'Perfekt gebildet!',
    message: `${target.germanName} hat die Formel ${correctPretty} (Ladung ${formatChargeSigned(posTotal)} und ${formatChargeSigned(negTotal)} = 0).`,
    correctFormulaText: correctPretty,
  };
}

interface ParsedExpertFormula {
  cationSymbol: string;
  cationCount: number;
  cationBracketed: boolean;
  anionSymbol: string;
  anionCount: number;
  anionBracketed: boolean;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parses a formula entered via the custom chemistry keyboard against all level-allowed ions.
 */
function parseExpertInput(
  raw: string,
  maxLevel: DifficultyLevel,
): ParsedExpertFormula | null {
  const cleaned = normalizeSubscriptUnicode(raw);
  if (!cleaned) return null;

  const cations = getCationsForLevel(maxLevel);
  const anions = getAnionsForLevel(maxLevel);

  // Unique symbols sorted longest first to avoid prefix shadowing (e.g. ClO3 before Cl)
  const catSymbols = Array.from(new Set(cations.map((c) => c.symbol))).sort(
    (a, b) => b.length - a.length,
  );
  const anSymbols = Array.from(new Set(anions.map((a) => a.symbol))).sort(
    (a, b) => b.length - a.length,
  );

  for (const cSym of catSymbols) {
    // Match cation with or without brackets, optional count 1..9
    const catPattern = new RegExp(
      `^(?:\\((${escapeRegex(cSym)})\\)|(${escapeRegex(cSym)}))(\\d)?(.*)$`,
    );
    const cMatch = catPattern.exec(cleaned);
    if (!cMatch) continue;

    const cBracketed = Boolean(cMatch[1]);
    const cCountStr = cMatch[3];
    const rest = cMatch[4];

    // If cation symbol ends with a digit (NH4) and wasn't bracketed, cCountStr could be e.g. 2 in NH42
    const cCount = cCountStr ? Number(cCountStr) : 1;

    for (const aSym of anSymbols) {
      const anPattern = new RegExp(
        `^(?:\\((${escapeRegex(aSym)})\\)|(${escapeRegex(aSym)}))(\\d)?$`,
      );
      const aMatch = anPattern.exec(rest);
      if (!aMatch) continue;

      const aBracketed = Boolean(aMatch[1]);
      const aCount = aMatch[3] ? Number(aMatch[3]) : 1;

      return {
        cationSymbol: cSym,
        cationCount: cCount,
        cationBracketed: cBracketed,
        anionSymbol: aSym,
        anionCount: aCount,
        anionBracketed: aBracketed,
      };
    }
  }

  return null;
}

/**
 * Deterministic 6-type error diagnosis for Expert (Custom Chemistry Keyboard) mode.
 */
export function diagnoseExpertFormula(
  target: SaltComposition,
  rawInput: string,
  level: DifficultyLevel,
): DiagnosticResult {
  const cleaned = normalizeSubscriptUnicode(rawInput);
  const correctPretty = formatFormulaUnicode(target.canonicalFormula);

  if (!cleaned) {
    return {
      isCorrect: false,
      errorType: 'syntax',
      headline: 'Eingabe leer',
      message: 'Tippe die Salzformel über die Chemie-Tastatur ein.',
    };
  }

  // Exact canonical match check first
  if (cleaned === target.canonicalFormula) {
    const pos = target.cation.charge * target.cationCount;
    const neg = target.anion.charge * target.anionCount;
    return {
      isCorrect: true,
      headline: 'Exakt richtig!',
      message: `${target.germanName} = ${correctPretty} (${formatChargeSigned(pos)} / ${formatChargeSigned(neg)}).`,
      correctFormulaText: correctPretty,
    };
  }

  // Unbalanced parentheses check
  const openCount = (cleaned.match(/\(/g) ?? []).length;
  const closeCount = (cleaned.match(/\)/g) ?? []).length;
  if (openCount !== closeCount) {
    return {
      isCorrect: false,
      errorType: 'missing-bracket',
      headline: 'Klammer nicht geschlossen',
      message: `Prüfe deine Klammern: Es gibt ${openCount} öffnende und ${closeCount} schließende Klammern. Richtig: ${correctPretty}.`,
      correctFormulaText: correctPretty,
    };
  }

  const parsed = parseExpertInput(cleaned, level);
  if (!parsed) {
    return {
      isCorrect: false,
      errorType: 'wrong-ion-ending',
      headline: 'Formel nicht erkannt',
      message: `Die Schreibweise „${formatFormulaUnicode(cleaned)}“ passt nicht zu ${target.germanName}. Erwartete Formel: ${correctPretty}.`,
      correctFormulaText: correctPretty,
    };
  }

  const levelCations = getCationsForLevel(level);
  const levelAnions = getAnionsForLevel(level);

  // Resolve cation (prefer target cation if same symbol!)
  const matchedCation =
    parsed.cationSymbol === target.cation.symbol
      ? target.cation
      : levelCations.find((c) => c.symbol === parsed.cationSymbol);

  const matchedAnion =
    parsed.anionSymbol === target.anion.symbol
      ? target.anion
      : levelAnions.find((a) => a.symbol === parsed.anionSymbol);

  if (!matchedCation || !matchedAnion) {
    return {
      isCorrect: false,
      errorType: 'wrong-ion-ending',
      headline: 'Ionen stimmen nicht',
      message: `Für ${target.germanName} benötigst du ${formatFormulaUnicode(target.cation.symbol)} und ${formatFormulaUnicode(target.anion.symbol)} → ${correctPretty}.`,
      correctFormulaText: correctPretty,
    };
  }

  // Special check: did student write the right formula for a DIFFERENT valence of the same variable-valence cation?
  if (
    parsed.cationSymbol === target.cation.symbol &&
    parsed.anionSymbol === target.anion.symbol &&
    target.cation.variableValence
  ) {
    const pos = target.cation.charge * parsed.cationCount;
    const neg = target.anion.charge * parsed.anionCount;
    if (pos + neg !== 0) {
      // Check if it balances another valence of the same element (e.g., Fe2+ instead of Fe3+)
      const altCation = levelCations.find(
        (c) =>
          c.symbol === target.cation.symbol &&
          c.id !== target.cation.id &&
          c.charge * parsed.cationCount + neg === 0,
      );
      if (altCation) {
        return {
          isCorrect: false,
          errorType: 'wrong-stock',
          headline: 'Falsche Stock-Ladung verwendet',
          message: `Deine Formel passt zu ${altCation.name}(${altCation.stock}) (+${altCation.charge}), gefragt ist aber ${target.cation.name}(${target.cation.stock}) mit Ladung +${target.cation.charge} → ${correctPretty}.`,
          correctFormulaText: correctPretty,
        };
      }
    }
  }

  // Delegate to the exact same 6-type diagnostic engine!
  const result = diagnoseGuidedFormula(
    target,
    {
      cation: matchedCation,
      anion: matchedAnion,
      cationCount: parsed.cationCount,
      anionCount: parsed.anionCount,
      cationBracketed: parsed.cationBracketed,
      anionBracketed: parsed.anionBracketed,
    },
    level,
  );

  // In Expert mode, missing brackets are always marked incorrect (strict)
  if (result.softWarning) {
    return {
      isCorrect: false,
      errorType: 'missing-bracket',
      headline: 'Klammer vergessen',
      message: `Im Expertenmodus muss die Klammer um mehratomige Ionen aktiv gesetzt werden → ${correctPretty}.`,
      correctFormulaText: correctPretty,
    };
  }

  return result;
}

/**
 * Deterministic 6-type error diagnosis for Formula → Name mode.
 */
export function diagnoseNameAnswer(
  target: SaltComposition,
  chosenCationName: string | null,
  chosenStock: StockNumeral | null,
  chosenAnion: Anion | null,
): DiagnosticResult {
  if (!chosenCationName || !chosenAnion) {
    return {
      isCorrect: false,
      errorType: 'syntax',
      headline: 'Name unvollständig',
      message: 'Wähle sowohl den Kation-Namen als auch das passende Anion aus.',
      correctName: target.germanName,
    };
  }

  // Wrong cation element name
  if (chosenCationName !== target.cation.name) {
    return {
      isCorrect: false,
      errorType: 'wrong-ion-ending',
      headline: 'Falsches Kation benannt',
      message: `Das Symbol ${formatFormulaUnicode(target.cation.symbol)} steht für ${target.cation.name}, nicht für ${chosenCationName}.`,
      correctName: target.germanName,
    };
  }

  // Wrong anion (check ending confusion!)
  if (chosenAnion.id !== target.anion.id) {
    return {
      isCorrect: false,
      errorType: 'wrong-ion-ending',
      headline: 'Falsches Anion / Endungsverwechslung',
      message: describeIonEndingDifference(chosenAnion, target.anion),
      correctName: target.germanName,
    };
  }

  // Stock numeral checks (Error Type 6)
  if (target.cation.variableValence && target.cation.stock) {
    if (!chosenStock) {
      const negTotal = Math.abs(target.anion.charge) * target.anionCount;
      return {
        isCorrect: false,
        errorType: 'wrong-stock',
        headline: 'Stock-Zahl fehlt',
        message: `${target.cation.name} hat mehrere mögliche Ladungen. Aus ${target.anionCount} × ${formatFormulaUnicode(target.anion.symbol)} (Gesamtladung −${negTotal}) ergibt sich ${target.cation.name}(${target.cation.stock}) → ${target.germanName}.`,
        correctName: target.germanName,
      };
    }
    if (chosenStock !== target.cation.stock) {
      const negTotal = Math.abs(target.anion.charge) * target.anionCount;
      const chosenCharge = stockNumeralToCharge(chosenStock);
      const posWithChosen = chosenCharge * target.cationCount;
      return {
        isCorrect: false,
        errorType: 'wrong-stock',
        headline: 'Stock-Zahl passt nicht zur Anionenladung',
        message: `Mit (${chosenStock}) wäre die Kationenladung +${posWithChosen}, die Anionenladung beträgt aber −${negTotal}. Bei ${target.cationCount} Kation${target.cationCount > 1 ? 'en' : ''} muss ${target.cation.name} die Ladung +${target.cation.charge} (${target.cation.stock}) haben → ${target.germanName}.`,
        correctName: target.germanName,
      };
    }
  } else if (chosenStock !== null) {
    return {
      isCorrect: false,
      errorType: 'wrong-stock',
      headline: 'Überflüssige Stock-Zahl',
      message: `${target.cation.name} hat eine feste Ladung (+${target.cation.charge}) und wird ohne Stock-Zahl zusammengeschrieben: ${target.germanName}.`,
      correctName: target.germanName,
    };
  }

  return {
    isCorrect: true,
    headline: 'Korrekt benannt!',
    message: `${formatFormulaUnicode(target.canonicalFormula)} heißt richtig ${target.germanName}.`,
    correctName: target.germanName,
  };
}
