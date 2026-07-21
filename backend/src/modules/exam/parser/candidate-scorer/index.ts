import { Candidate, ScoredCandidate, ParserContext, ScoreExplanation } from '../types';

/**
 * Evaluates raw candidates from the Candidate Detector and dynamically adjusts
 * their confidence scores using neighbour-aware sequence analysis and layout heuristics.
 */
export function scoreCandidates(candidates: Candidate[], context: ParserContext): ScoredCandidate[] {
    const scored: ScoredCandidate[] = [];
    const moduleName = 'CandidateScorer';
    const startTime = Date.now();
    const config = context.config.scoringConfig;

    // Helper to find the numeric value of a candidate (e.g., '1', '12', 'A')
    const getNumericValue = (val: string): number | null => {
        const parsed = parseInt(val, 10);
        return isNaN(parsed) ? null : parsed;
    };
    
    const getCharCode = (val: string): number | null => {
        if (val.length === 1 && /[A-Z]/.test(val.toUpperCase())) {
            return val.toUpperCase().charCodeAt(0);
        }
        return null;
    };

    for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        
        const explanation: ScoreExplanation = {
            baseConfidence: c.confidence,
            patternId: c.patternId,
            linePositionBonus: 0,
            neighbourSequenceBonus: 0,
            layoutBonus: 0,
            penalty: 0,
            finalConfidence: c.confidence
        };

        // 1. Line Position & Layout Scoring
        if (c.startToken.column === 1) {
            if (['QUESTION_BOUNDARY', 'SECTION_HEADING', 'SHARED_PASSAGE'].includes(c.type)) {
                explanation.linePositionBonus += config.questionAtLineStartBonus;
            }
        } else if (c.type === 'OPTION') {
            explanation.linePositionBonus += config.indentBonus;
        }

        const tokensOnLine = c.line.tokens.length;
        if (tokensOnLine <= 4 && ['SECTION_HEADING', 'SHARED_PASSAGE'].includes(c.type)) {
            explanation.layoutBonus += config.headingIsolatedBonus;
        }

        if (c.startToken.font?.isBold) {
            explanation.layoutBonus += config.fontBoldBonus;
        }

        // 2. Neighbour-Aware Sequence Scoring (Chain Scoring)
        // We look ahead and behind to see if this candidate forms a logical chain
        
        if (c.type === 'QUESTION_BOUNDARY') {
            const currentNum = getNumericValue(c.value);
            if (currentNum !== null) {
                // Find next question candidate
                let nextQ: Candidate | null = null;
                for (let j = i + 1; j < candidates.length && j < i + 10; j++) {
                    if (candidates[j].type === 'QUESTION_BOUNDARY') {
                        nextQ = candidates[j];
                        break;
                    }
                }
                if (nextQ) {
                    const nextNum = getNumericValue(nextQ.value);
                    if (nextNum === currentNum + 1) {
                        explanation.neighbourSequenceBonus += config.neighbourSequenceBonus;
                    } else if (nextNum !== null && nextNum < currentNum) {
                        explanation.penalty -= config.missingSequencePenalty; // Restart or weird jump
                    }
                }
            }
        }

        if (c.type === 'OPTION') {
            const currentChar = getCharCode(c.value);
            if (currentChar !== null) {
                // Find previous and next option candidates within a reasonable window
                let prevOpt: Candidate | null = null;
                for (let j = i - 1; j >= 0 && j >= i - 8; j--) {
                    if (candidates[j].type === 'OPTION') {
                        prevOpt = candidates[j];
                        break;
                    }
                }
                let nextOpt: Candidate | null = null;
                for (let j = i + 1; j < candidates.length && j < i + 8; j++) {
                    if (candidates[j].type === 'OPTION') {
                        nextOpt = candidates[j];
                        break;
                    }
                }

                if (prevOpt) {
                    const prevChar = getCharCode(prevOpt.value);
                    if (prevChar === currentChar - 1) {
                        explanation.neighbourSequenceBonus += config.neighbourSequenceBonus;
                    }
                }
                if (nextOpt) {
                    const nextChar = getCharCode(nextOpt.value);
                    if (nextChar === currentChar + 1) {
                        explanation.neighbourSequenceBonus += config.neighbourSequenceBonus;
                    }
                }
            }
        }

        // Calculate Final
        let finalConf = explanation.baseConfidence 
                      + explanation.linePositionBonus 
                      + explanation.neighbourSequenceBonus 
                      + explanation.layoutBonus 
                      + explanation.penalty;
                      
        finalConf = Math.max(0, Math.min(1.0, finalConf));
        explanation.finalConfidence = finalConf;

        const scoredCandidate: ScoredCandidate = {
            ...c,
            confidence: finalConf,
            scoreReason: explanation
        };
        scored.push(scoredCandidate);
        
        if (context.config.enableDebug) {
            context.debug.push({
                moduleName,
                executionTimeMs: 0,
                input: c.value,
                decision: `Scored ${c.type} at ${finalConf.toFixed(2)}`,
                reason: JSON.stringify(explanation),
                confidence: finalConf,
                rejectedCandidates: [],
                warnings: [],
                output: { original: c.confidence, adjusted: finalConf }
            });
        }
    }

    if (context.config.enableDebug && scored.length > 0) {
        context.debug[context.debug.length - 1].executionTimeMs = Date.now() - startTime;
    }

    return scored;
}
