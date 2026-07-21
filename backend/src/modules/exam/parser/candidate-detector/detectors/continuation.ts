import { Line, Candidate, ParserContext } from '../../types';

export function detectContinuations(lines: Line[], context: ParserContext): Candidate[] {
    const candidates: Candidate[] = [];
    const detectorName = 'ContinuationDetector';

    // Currently a placeholder for future logic where we might detect
    // explicit "Continued on next page" or "..." markers.
    // Structural continuations (soft breaks) are handled by the Sequence Resolver.
    
    for (const line of lines) {
        if (line.tokens.length === 0) continue;
        const t1 = line.tokens[0];
        const str1 = t1.canonicalText;
        
        if (str1 === 'CONTINUED' || str1 === 'CONT') {
            candidates.push({
                type: 'QUESTION_CONTINUATION',
                value: str1,
                line,
                startToken: t1,
                endToken: line.tokens[line.tokens.length - 1], // Consumes line mostly
                patternId: 'CONT_MARKER',
                detectorName,
                confidence: 0.8
            });
        }
    }

    return candidates;
}
