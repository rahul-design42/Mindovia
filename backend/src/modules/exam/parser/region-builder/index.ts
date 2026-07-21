import { ResolvedSequence, QuestionRegion, ParserContext, ScoredCandidate, SharedContext, ParsedDocument } from '../types';
import { normalizeText } from '../normalization';
import * as crypto from 'crypto';

/**
 * Gets the total number of lines on a given page to avoid using magic fallback numbers.
 */
function getMaxLines(doc: ParsedDocument, pageNumber: number): number {
    const page = doc.pages.find(pg => pg.pageNumber === pageNumber);
    if (!page) return 0;
    const textToSplit = page.normalizedText || page.rawText || '';
    return textToSplit.split('\n').length;
}

/**
 * Extracts literal text from the document across a specified page and line span.
 */
function extractTextSpan(doc: ParsedDocument, startPage: number, startLine: number, endPage: number, endLine: number): string {
    let result = '';
    for (let p = startPage; p <= endPage; p++) {
        const page = doc.pages.find(pg => pg.pageNumber === p);
        if (!page) continue;
        
        const textToSplit = page.normalizedText || page.rawText || '';
        const lines = textToSplit.split('\n');
        
        const startIdx = p === startPage ? Math.max(0, startLine - 1) : 0;
        const endIdx = p === endPage ? Math.min(lines.length - 1, endLine - 1) : lines.length - 1;
        
        for (let i = startIdx; i <= endIdx; i++) {
            if (lines[i] !== undefined) {
                result += lines[i] + '\n';
            }
        }
    }
    return result.trim();
}

/**
 * Transforms ResolvedSequences into distinct QuestionRegion blocks.
 * Extracts real text spans and ensures questions own all lines up to the next structural boundary.
 */
export function buildRegions(sequences: ResolvedSequence[], context: ParserContext): QuestionRegion[] {
    const regions: QuestionRegion[] = [];
    const moduleName = 'RegionBuilder';
    const startTime = Date.now();
    
    if (!context.sharedContexts) {
        context.sharedContexts = {};
    }

    // Flatten all major boundaries to determine absolute physical stopping points
    const allBoundaries: { page: number, line: number, type: string }[] = [];
    
    for (const seq of sequences) {
        if (seq.sectionHeading) allBoundaries.push({ page: seq.sectionHeading.startToken.page, line: seq.sectionHeading.startToken.line, type: 'SECTION' });
        if (seq.subsectionHeading) allBoundaries.push({ page: seq.subsectionHeading.startToken.page, line: seq.subsectionHeading.startToken.line, type: 'SUBSECTION' });
        if (seq.sharedPassage) allBoundaries.push({ page: seq.sharedPassage.startToken.page, line: seq.sharedPassage.startToken.line, type: 'PASSAGE' });
        
        for (const q of seq.questions) {
            allBoundaries.push({ page: q.questionBoundary.startToken.page, line: q.questionBoundary.startToken.line, type: 'QUESTION' });
        }
    }
    
    // Sort boundaries physically
    allBoundaries.sort((a, b) => a.page !== b.page ? a.page - b.page : a.line - b.line);

    // O(n) map for boundary lookup to prevent O(n^2) search overhead
    const nextBoundaryMap = new Map<string, { page: number, line: number, type: string }>();
    for (let i = 0; i < allBoundaries.length - 1; i++) {
        const curr = allBoundaries[i];
        const next = allBoundaries[i + 1];
        nextBoundaryMap.set(`${curr.page}-${curr.line}-${curr.type}`, next);
    }

    for (const seq of sequences) {
        let activeSharedPassageId: string | undefined = undefined;

        // Process Shared Passage Context
        if (seq.sharedPassage) {
            activeSharedPassageId = crypto.randomUUID();
            
            let endPage = seq.sharedPassage.endToken.page;
            let endLine = seq.sharedPassage.endToken.line;
            
            const nextB = nextBoundaryMap.get(`${seq.sharedPassage.startToken.page}-${seq.sharedPassage.startToken.line}-PASSAGE`);
            
            if (nextB) {
                endPage = nextB.page;
                endLine = nextB.line - 1;
            } else if (seq.questions.length > 0) {
                endPage = seq.questions[0].questionBoundary.startToken.page;
                endLine = seq.questions[0].questionBoundary.startToken.line - 1;
            }
            
            // If the boundary fell directly on line 1, wrap it securely to the last line of the preceding page
            if (endLine < 1) {
                endPage = Math.max(1, endPage - 1);
                endLine = getMaxLines(context.document, endPage);
            }

            const rawPassageText = extractTextSpan(context.document, seq.sharedPassage.startToken.page, seq.sharedPassage.startToken.line, endPage, endLine);

            const passage: SharedContext = {
                contextId: activeSharedPassageId,
                rawText: rawPassageText,
                startPage: seq.sharedPassage.startToken.page,
                endPage: endPage,
                linkedQuestionIds: []
            };
            context.sharedContexts[activeSharedPassageId] = passage;
        }

        // Process Question Regions
        for (let qIndex = 0; qIndex < seq.questions.length; qIndex++) {
            const qChain = seq.questions[qIndex];
            
            const startToken = qChain.questionBoundary.startToken;
            let endToken = qChain.questionBoundary.endToken; 
            
            let physicalEndPage = startToken.page;
            let physicalEndLine = startToken.line;

            const nextB = nextBoundaryMap.get(`${startToken.page}-${startToken.line}-QUESTION`);

            if (nextB) {
                physicalEndPage = nextB.page;
                physicalEndLine = nextB.line - 1;
                
                if (physicalEndLine < 1) {
                    physicalEndPage = Math.max(1, physicalEndPage - 1);
                    physicalEndLine = getMaxLines(context.document, physicalEndPage);
                }
            } else {
                physicalEndPage = context.document.totalPages || startToken.page;
                physicalEndLine = getMaxLines(context.document, physicalEndPage);
            }

            const allOptionCandidates: ScoredCandidate[] = [];
            for (const oc of qChain.optionChains) {
                for (const opt of oc.options) {
                    allOptionCandidates.push(opt);
                    if (opt.endToken.page > endToken.page || (opt.endToken.page === endToken.page && opt.endToken.line > endToken.line)) {
                        endToken = opt.endToken;
                    }
                }
            }

            const regionId = crypto.randomUUID();

            if (activeSharedPassageId) {
                const p = context.sharedContexts[activeSharedPassageId];
                if (p) p.linkedQuestionIds.push(regionId);
            }

            // Real physical text extraction without inferring boundaries
            const extractedText = extractTextSpan(context.document, startToken.page, startToken.line, physicalEndPage, physicalEndLine);
            const normalizedObj = normalizeText(extractedText); // Independent isolated normalization

            regions.push({
                regionId,
                pageNumber: startToken.page,
                endPageNumber: physicalEndPage,
                startLine: startToken.line,
                endLine: physicalEndLine,
                startToken,
                endToken,
                
                rawExtractedText: extractedText,
                normalizedText: normalizedObj.cleanText,
                
                detectedSection: seq.sectionHeading?.value,
                detectedSubsection: seq.subsectionHeading?.value,
                parentSharedPassageId: activeSharedPassageId,
                
                questionCandidates: [qChain.questionBoundary],
                optionCandidates: allOptionCandidates,
                
                warnings: seq.warnings,
                relationshipConfidence: qChain.relationshipConfidence,
                sequenceConfidence: seq.sequenceConfidence,
                
                layoutMetadata: {
                    hasTables: false,
                    hasImages: false
                }
            });
        }
    }

    if (context.config.enableDebug) {
        context.debug.push({
            moduleName,
            executionTimeMs: Date.now() - startTime,
            input: `Received ${sequences.length} ResolvedSequences`,
            decision: `Built ${regions.length} real QuestionRegions with text spans`,
            reason: `Mapped structural sequence graphs to physical document lines across pages in O(n) utilizing Boundary Maps.`,
            confidence: 1.0,
            rejectedCandidates: [],
            warnings: [],
            output: { regionsGenerated: regions.length }
        });
    }

    return regions;
}
