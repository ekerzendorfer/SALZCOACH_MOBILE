import React from 'react';
import {
  parseChemicalHtmlToTokens,
  plainFormulaToTokens,
} from '../core/chemistry';
import type { FormulaToken } from '../core/types';

interface ChemFormulaProps {
  tokens?: FormulaToken[];
  html?: string;
  plain?: string;
  className?: string;
}

export const ChemFormula: React.FC<ChemFormulaProps> = ({
  tokens,
  html,
  plain,
  className = '',
}) => {
  const resolvedTokens: FormulaToken[] = tokens
    ? tokens
    : html
      ? parseChemicalHtmlToTokens(html)
      : plain
        ? plainFormulaToTokens(plain)
        : [];

  return (
    <span className={`chem-formula inline-block ${className}`}>
      {resolvedTokens.map((tok, idx) => {
        if (tok.type === 'sub') {
          return <sub key={idx}>{tok.value}</sub>;
        }
        if (tok.type === 'sup') {
          return <sup key={idx}>{tok.value}</sup>;
        }
        return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
      })}
    </span>
  );
};
