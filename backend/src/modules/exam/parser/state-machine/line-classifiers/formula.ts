import { Token, ParserEvent, ParsedEvent } from '../../types';

export function detectFormula(tokens: Token[], baseConfidence: number): ParsedEvent | null {
    if (tokens.length === 0) return null;
    
    const mathSymbols = tokens.filter(t => t.tokenType === 'MATH_SYMBOL' || /[\∫\Σ\√\∞\≈\≠\≤\≥]/.test(t.originalText));
    
    // Heuristic: If a significant portion of tokens are math symbols, flag as formula
    if (mathSymbols.length > 0 && mathSymbols.length >= tokens.length * 0.3) {
        return {
            event: ParserEvent.FORMULA,
            tokens,
            confidence: Math.min(1.0, baseConfidence + 0.15)
        };
    }
    
    return null;
}
