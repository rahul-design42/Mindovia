import { 
    ParsedDocument, 
    ParserConfig, 
    ParserContext, 
    ParserResult,
    Token,
    Line,
    Candidate,
    ScoredCandidate,
    ResolvedSequence,
    QuestionRegion,
    Component,
    IntermediateQuestion
} from './types';

import { normalizeText } from './normalization';
import { tokenize } from './tokenizer';
import { detectCandidates } from './candidate-detector';
import { scoreCandidates } from './candidate-scorer';
import { resolveSequences } from './sequence-resolver';
import { buildRegions } from './region-builder';
import { parseRegion } from './state-machine';
import { assembleQuestion } from './assembler';

/**
 * Single source of truth orchestrator for the entire exam parser pipeline.
 * Runs Phases 0 through 7 synchronously and captures all intermediate states
 * for debugging, visual inspection, and benchmarking.
 */
export class ParserPipeline {
    private config: ParserConfig;

    constructor(config: ParserConfig) {
        this.config = config;
    }

    public execute(document: ParsedDocument): ParserResult {
        const startTime = Date.now();

        // Initialize Context
        const context: ParserContext = {
            document,
            config: this.config,
            debug: [],
            statistics: {
                questionsDetected: 0,
                questionsRepaired: 0,
                skippedRegions: 0,
                averageConfidence: 1.0,
                processingTimeMs: 0,
                repairCount: 0
            },
            sharedContexts: {},
            cache: {}
        };

        const globalLines: Line[] = [];
        const globalTokens: Token[] = [];

        // Phase 0 & 1: Normalization and Tokenization
        for (const page of document.pages) {
            if (!page.normalizedText) {
                const norm = normalizeText(page.rawText);
                page.normalizedText = norm.cleanText;
            }
            
            // Phase 1: Tokenize
            const pageLines = tokenize({ 
                cleanText: page.normalizedText, 
                originalLength: page.rawText.length, 
                newLength: page.normalizedText.length 
            }, page.pageNumber, context);
            
            // Attach tokens to page for downstream slicing
            page.tokens = [];
            for (const line of pageLines) {
                page.tokens.push(...line.tokens);
                globalTokens.push(...line.tokens);
            }
            
            globalLines.push(...pageLines);
        }

        // Phase 2: Candidate Detection
        const candidates = detectCandidates(globalLines, context);

        // Phase 3: Candidate Scoring
        const scoredCandidates = scoreCandidates(candidates, context);

        // Phase 4: Sequence Resolution
        const resolvedSequences = resolveSequences(scoredCandidates, context);

        // Phase 5: Region Building
        const regions = buildRegions(resolvedSequences, context);

        // Phase 6 & 7: State Machine & Assembler
        const allComponents: Component[] = [];
        const intermediateQuestions: IntermediateQuestion[] = [];
        let confidenceSum = 0;

        for (const region of regions) {
            // Phase 6: Run Region through State Machine
            const regionComponents = parseRegion(region, context);
            allComponents.push(...regionComponents);

            // Phase 7: Assemble Components into Intermediate Question
            const question = assembleQuestion(region, regionComponents, context);
            intermediateQuestions.push(question);
            
            confidenceSum += question.metadata.sequenceConfidence;
        }
        
        // Finalize Statistics
        const durationMs = Date.now() - startTime;
        context.statistics.processingTimeMs = durationMs;
        context.statistics.questionsDetected = intermediateQuestions.length;
        if (intermediateQuestions.length > 0) {
            context.statistics.averageConfidence = confidenceSum / intermediateQuestions.length;
        }

        return {
            documentId: document.documentId,
            normalizedPages: document.pages,
            tokens: globalTokens,
            candidates,
            scoredCandidates,
            resolvedSequences,
            regions,
            components: allComponents,
            intermediateQuestions,
            context,
            durationMs
        };
    }
}
