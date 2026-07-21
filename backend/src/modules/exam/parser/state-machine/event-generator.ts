import { QuestionRegion, ParserContext, ParserEvent, ParsedEvent, Token } from '../types';
import { detectFormula } from './line-classifiers/formula';
import { detectExplanationMarker } from './line-classifiers/explanation';
import { detectImage } from './line-classifiers/image';
import { detectTable } from './line-classifiers/table';

/**
 * Reconstructs a string from a slice of tokens preserving basic spacing.
 */
function joinTokens(tokens: Token[]): string {
    if (tokens.length === 0) return '';
    let result = tokens[0].originalText;
    for (let i = 1; i < tokens.length; i++) {
        const curr = tokens[i];
        if (curr.tokenType === 'PUNCTUATION' || curr.tokenType === 'MATH_SYMBOL') {
            // Heuristic: attach punctuation without space
            result += curr.originalText;
        } else {
            result += ' ' + curr.originalText;
        }
    }
    return result;
}

/**
 * Event Generator: Converts physical document lines into a semantic stream of ParsedEvents.
 * Utilizes exact token slicing based on Candidate coordinates rather than string regex.
 */
export function generateEvents(region: QuestionRegion, context: ParserContext): ParsedEvent[] {
    const events: ParsedEvent[] = [];
    
    for (let p = region.pageNumber; p <= region.endPageNumber; p++) {
        const page = context.document.pages.find(pg => pg.pageNumber === p);
        if (!page) continue;
        
        // If the tokenizer didn't save flat tokens, we must abort or fallback.
        // The architecture implies page.tokens is populated during Phase 1.
        const pageTokens = page.tokens || []; 
        
        // Filter tokens physically contained inside this region's bounds
        const regionTokens = pageTokens.filter(t => {
            if (p === region.pageNumber && t.line < region.startLine) return false;
            if (p === region.endPageNumber && t.line > region.endLine) return false;
            return true;
        });
        
        // Group tokens horizontally by line
        const linesMap = new Map<number, Token[]>();
        for (const t of regionTokens) {
            if (!linesMap.has(t.line)) linesMap.set(t.line, []);
            linesMap.get(t.line)!.push(t);
        }
        
        // If there are physical lines with no tokens, they won't appear in linesMap.
        // We should iterate from startLine to endLine to catch actual blank lines.
        const startIdx = p === region.pageNumber ? region.startLine : 1;
        
        let maxLineOnPage = 0;
        for (const lineNum of linesMap.keys()) {
            if (lineNum > maxLineOnPage) maxLineOnPage = lineNum;
        }
        const endIdx = p === region.endPageNumber ? region.endLine : maxLineOnPage;
        
        for (let lineNum = startIdx; lineNum <= endIdx; lineNum++) {
            const lineTokens = linesMap.get(lineNum);
            
            if (!lineTokens || lineTokens.length === 0) {
                events.push({ event: ParserEvent.BLANK_LINE, tokens: [], confidence: 1.0 });
                continue;
            }
            
            // Check for Option Candidates
            const optionsOnLine = region.optionCandidates.filter(oc => oc.startToken.page === p && oc.startToken.line === lineNum);
            
            if (optionsOnLine.length > 0) {
                optionsOnLine.sort((a, b) => a.startToken.column - b.startToken.column);
                
                for (let j = 0; j < optionsOnLine.length; j++) {
                    const optCand = optionsOnLine[j];
                    const nextOptCand = optionsOnLine[j + 1];
                    
                    // Slice from the end of the current marker to the start of the next marker
                    const markerEndIdx = lineTokens.findIndex(t => t.column === optCand.endToken.column);
                    let sliceStartIdx = markerEndIdx !== -1 ? markerEndIdx + 1 : 0;
                    
                    let sliceEndIdx = lineTokens.length;
                    if (nextOptCand) {
                        const nextMarkerStartIdx = lineTokens.findIndex(t => t.column === nextOptCand.startToken.column);
                        if (nextMarkerStartIdx !== -1) sliceEndIdx = nextMarkerStartIdx;
                    }
                    
                    const payloadTokens = lineTokens.slice(sliceStartIdx, sliceEndIdx);
                    
                    events.push({
                        event: ParserEvent.OPTION_START,
                        tokens: payloadTokens,
                        payload: optCand, // Contains marker string and confidence
                        confidence: optCand.confidence
                    });
                }
                continue;
            }
            
            // Check if this line is the Question Stem Start, and slice off the marker
            let textTokens = [...lineTokens];
            if (p === region.pageNumber && lineNum === region.startLine && region.questionCandidates.length > 0) {
                const qCand = region.questionCandidates[0];
                const markerEndIdx = textTokens.findIndex(t => t.column === qCand.endToken.column);
                if (markerEndIdx !== -1) {
                    textTokens = textTokens.slice(markerEndIdx + 1);
                }
            }
            
            // 2. Delegate to Independent Line Classifiers
            const baseConf = context.config.baseTextConfidence ?? 0.9;
            
            const formulaEvent = detectFormula(textTokens, baseConf);
            if (formulaEvent) {
                events.push(formulaEvent);
                continue;
            }
            
            const explanationEvent = detectExplanationMarker(textTokens, baseConf);
            if (explanationEvent) {
                events.push(explanationEvent);
                continue;
            }
            
            const tableEvent = detectTable(textTokens, baseConf);
            if (tableEvent) {
                events.push(tableEvent);
                continue;
            }
            
            const imageEvent = detectImage(textTokens, baseConf);
            if (imageEvent) {
                events.push(imageEvent);
                continue;
            }
            
            events.push({
                event: ParserEvent.TEXT,
                tokens: textTokens,
                confidence: baseConf 
            });
        }
    }
    
    // Process text joins internally to expose rawText alongside tokens
    for (const evt of events) {
        evt.payload = { ...evt.payload, rawText: joinTokens(evt.tokens) };
    }
    
    return events;
}
