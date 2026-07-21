import { Token, ParserEvent, ParsedEvent } from '../../types';

export function detectExplanationMarker(tokens: Token[], baseConfidence: number): ParsedEvent | null {
    if (tokens.length === 0) return null;
    
    const firstWord = tokens[0].canonicalText;
    
    if (['ANSWER', 'ANS', 'EXPLANATION', 'SOLUTION', 'SOL', 'HINT'].includes(firstWord)) {
        // Highly confident it's an explanation marker
        return {
            event: ParserEvent.EXPLANATION_MARKER,
            tokens,
            confidence: Math.min(1.0, baseConfidence + 0.3)
        };
    }
    
    return null;
}
