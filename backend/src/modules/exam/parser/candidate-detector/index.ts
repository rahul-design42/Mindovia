import { Line, Candidate, ParserContext } from '../types';
import { detectQuestionBoundaries } from './detectors/question';
import { detectOptionMarkers } from './detectors/option';
import { detectSectionHeadings } from './detectors/section';
import { detectSharedPassages } from './detectors/passage';
import { detectAnswerKeys } from './detectors/answer';
import { detectContinuations } from './detectors/continuation';

/**
 * Orchestrates independent detector modules to scan logical lines and tokens.
 * Each detector scans the stream completely independently to avoid mutating shared pointers.
 * 
 * @param lines Array of logical lines containing Tokens.
 * @param context The ParserContext for debug logging and config.
 * @returns An array of detected Candidate objects, sorted by sequence occurrence.
 */
export function detectCandidates(lines: Line[], context: ParserContext): Candidate[] {
    const candidates: Candidate[] = [];
    const startTime = Date.now();

    // 1. Run independent detectors over the unmodified token stream
    const qCandidates = detectQuestionBoundaries(lines, context);
    const optCandidates = detectOptionMarkers(lines, context);
    const secCandidates = detectSectionHeadings(lines, context);
    const pasCandidates = detectSharedPassages(lines, context);
    const ansCandidates = detectAnswerKeys(lines, context);
    const contCandidates = detectContinuations(lines, context);

    // 2. Merge all outputs
    candidates.push(
        ...qCandidates, 
        ...optCandidates, 
        ...secCandidates, 
        ...pasCandidates, 
        ...ansCandidates, 
        ...contCandidates
    );

    // 3. Remove exact duplicates (same type and exact startToken/endToken)
    const uniqueCandidates: Candidate[] = [];
    const seen = new Set<string>();
    for (const c of candidates) {
        const sig = `${c.type}-${c.startToken.line}-${c.startToken.column}-${c.endToken.column}`;
        if (!seen.has(sig)) {
            seen.add(sig);
            uniqueCandidates.push(c);
        }
    }

    // 4. Sort candidates logically by document appearance (Line Number -> Token Column)
    uniqueCandidates.sort((a, b) => {
        if (a.line.lineNumber !== b.line.lineNumber) {
            return a.line.lineNumber - b.line.lineNumber;
        }
        return a.startToken.column - b.startToken.column;
    });
    
    // Update global statistics
    context.statistics.questionsDetected += qCandidates.length;

    // Log orchestration summary
    if (context.config.enableDebug) {
        context.debug.push({
            moduleName: 'CandidateDetector',
            executionTimeMs: Date.now() - startTime,
            input: `Processed ${lines.length} lines`,
            decision: `Merged ${candidates.length} candidates down to ${uniqueCandidates.length} unique candidates`,
            reason: `Orchestrated ${[qCandidates.length, optCandidates.length, secCandidates.length, pasCandidates.length, ansCandidates.length, contCandidates.length].join('/')} splits`,
            confidence: 1.0,
            rejectedCandidates: [],
            warnings: [],
            output: { totalCandidates: uniqueCandidates.length }
        });
    }

    return uniqueCandidates;
}
