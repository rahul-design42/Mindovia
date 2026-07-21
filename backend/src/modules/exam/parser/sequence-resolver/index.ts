import { ScoredCandidate, ResolvedSequence, ParserContext, QuestionChain, SequenceWarning, OptionChain } from '../types';
import * as crypto from 'crypto';

export function resolveSequences(candidates: ScoredCandidate[], context: ParserContext): ResolvedSequence[] {
    const sequences: ResolvedSequence[] = [];
    const moduleName = 'SequenceResolver';
    const startTime = Date.now();

    let currentQuestion: QuestionChain | null = null;
    let currentOptionChain: OptionChain | null = null;

    const startNewSequence = (): ResolvedSequence => {
        const seq: ResolvedSequence = {
            sequenceId: crypto.randomUUID(),
            questions: [],
            sequenceConfidence: 0.0, // Computed at the end
            warnings: []
        };
        sequences.push(seq);
        return seq;
    };

    let currentSequence: ResolvedSequence = startNewSequence(); // Start initial default sequence

    // Track state for sequencing
    let expectedQuestionNum = 1;
    let expectedOptionChar = 'A'.charCodeAt(0);

    for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        
        // Handle structural dividers (Sections / Passages)
        if (c.type === 'SECTION_HEADING' || c.type === 'SUBSECTION_HEADING') {
            // Start a new sequence upon major dividers
            currentSequence = startNewSequence();
            if (c.type === 'SECTION_HEADING') currentSequence.sectionHeading = c;
            if (c.type === 'SUBSECTION_HEADING') currentSequence.subsectionHeading = c;
            
            // Reset expectations for new sections
            expectedQuestionNum = 1; 
            currentQuestion = null;
            currentOptionChain = null;
            continue;
        }

        if (c.type === 'SHARED_PASSAGE') {
            currentSequence!.sharedPassage = c;
            continue;
        }

        // Handle Questions
        if (c.type === 'QUESTION_BOUNDARY') {
            // Check for ambiguities: If this candidate shares the same startToken as another candidate,
            // we have an ambiguity. e.g. "1)" is both Q and Opt.
            // Let's resolve it contextually.
            const overlapsOpt = candidates.find(other => other !== c && other.startToken === c.startToken && other.type === 'OPTION');
            
            if (overlapsOpt) {
                // We have a structural ambiguity.
                // If we are currently inside an option chain (e.g. we just saw A, B, C, D) and this is '1',
                // it is highly likely a new Question or a sub-item, not a continuation of A,B,C,D.
                // We preserve both possibilities by adding a warning, but we pick the most logical one for the tree.
                currentSequence!.warnings.push({
                    type: 'AMBIGUOUS_CANDIDATE',
                    message: `Ambiguity detected at ${c.value}: Could be Question or Option. Evidence favors Question based on sequence restart.`,
                    affectedCandidates: [c, overlapsOpt]
                });
            }

            const numVal = parseInt(c.value, 10);
            
            if (!isNaN(numVal)) {
                if (numVal !== expectedQuestionNum) {
                    if (numVal < expectedQuestionNum) {
                        currentSequence!.warnings.push({
                            type: 'RESTART_DETECTED',
                            message: `Question numbering restarted from ${expectedQuestionNum - 1} to ${numVal}`,
                            affectedCandidates: [c]
                        });
                        // Allow the restart but log warning
                        expectedQuestionNum = numVal;
                    } else if (numVal > expectedQuestionNum) {
                        currentSequence!.warnings.push({
                            type: 'MISSING_QUESTION',
                            message: `Gap detected: Expected Q${expectedQuestionNum} but found Q${numVal}`,
                            affectedCandidates: [c]
                        });
                        // Update expectation to match reality
                        expectedQuestionNum = numVal;
                    }
                }
                expectedQuestionNum++;
            }

            currentQuestion = {
                questionBoundary: c,
                optionChains: [],
                relationshipConfidence: currentSequence?.sharedPassage || currentSequence?.sectionHeading ? 0.9 : 1.0
            };
            currentSequence!.questions.push(currentQuestion);
            currentOptionChain = null; // reset option chain for new question
            expectedOptionChar = 'A'.charCodeAt(0); // reset options expectation
            continue;
        }

        // Handle Options
        if (c.type === 'OPTION') {
            if (!currentQuestion) {
                currentSequence!.warnings.push({
                    type: 'MISSING_QUESTION',
                    message: `Option ${c.value} detected without an active Question`,
                    affectedCandidates: [c]
                });
                
                if (!currentSequence!.orphanOptions) {
                    currentSequence!.orphanOptions = [];
                }
                if (currentSequence!.orphanOptions.length === 0) {
                     currentSequence!.orphanOptions.push({ options: [], relationshipConfidence: 0.0 });
                }
                const activeOrphanChain = currentSequence!.orphanOptions[currentSequence!.orphanOptions.length - 1];
                activeOrphanChain.options.push(c);
                continue;
            }

            if (!currentOptionChain) {
                // Determine link strength based on proximity to question
                let relConf = 1.0;
                if (currentQuestion && c.line.lineNumber - currentQuestion.questionBoundary.line.lineNumber > 5) {
                    relConf -= 0.2; // Penalize if options are very far from the question stem
                }
                
                currentOptionChain = { options: [], relationshipConfidence: relConf };
                currentQuestion.optionChains.push(currentOptionChain);
            }

            // Check alphabetical flow
            if (c.value.length === 1 && /[A-Z]/.test(c.value.toUpperCase())) {
                const charCode = c.value.toUpperCase().charCodeAt(0);
                if (charCode !== expectedOptionChar) {
                    currentSequence!.warnings.push({
                        type: 'MISSING_OPTION',
                        message: `Option gap detected: Expected ${String.fromCharCode(expectedOptionChar)} but found ${c.value}`,
                        affectedCandidates: [c]
                    });
                    expectedOptionChar = charCode; // Sync to reality
                }
                expectedOptionChar++;
            }
            
            currentOptionChain.options.push(c);
        }
    }
    
    // Compute dynamic confidences
    for (const seq of sequences) {
        let totalConf = 0;
        let candidateCount = 0;
        
        if (seq.sectionHeading) { totalConf += seq.sectionHeading.confidence; candidateCount++; }
        if (seq.subsectionHeading) { totalConf += seq.subsectionHeading.confidence; candidateCount++; }
        if (seq.sharedPassage) { totalConf += seq.sharedPassage.confidence; candidateCount++; }
        
        for (const q of seq.questions) {
            totalConf += q.questionBoundary.confidence;
            candidateCount++;
            for (const oc of q.optionChains) {
                for (const opt of oc.options) {
                    totalConf += opt.confidence;
                    candidateCount++;
                }
            }
        }
        
        let avgConf = candidateCount > 0 ? totalConf / candidateCount : 1.0;
        
        // Penalize sequence based on number of warnings
        const warningPenalty = seq.warnings.length * 0.05;
        seq.sequenceConfidence = Math.max(0, avgConf - warningPenalty);
    }

    if (context.config.enableDebug) {
        context.debug.push({
            moduleName,
            executionTimeMs: Date.now() - startTime,
            input: `Processed ${candidates.length} ScoredCandidates`,
            decision: `Constructed ${sequences.length} structural sequences`,
            reason: `Graph construction complete with ${sequences.reduce((acc, s) => acc + s.warnings.length, 0)} warnings`,
            confidence: 1.0,
            rejectedCandidates: [], // We never reject low confidence candidates!
            warnings: sequences.flatMap(s => s.warnings.map(w => w.message)),
            output: { sequencesGenerated: sequences.length }
        });
    }

    return sequences;
}
