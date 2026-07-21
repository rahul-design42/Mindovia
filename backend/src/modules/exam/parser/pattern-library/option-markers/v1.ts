import { Token } from '../../types';
import { PatternMatch } from '../numbering/v1'; // Reusing interface for simplicity

/**
 * Detects if a sequence of tokens starting at `startIndex` represents an option marker.
 */
export function isOptionMarker(tokens: Token[], startIndex: number): PatternMatch {
    const t1 = tokens[startIndex];
    if (!t1) return { matched: false, confidence: 0, endIndex: startIndex, patternId: '' };
    
    const str1 = t1.canonicalText;

    // Pattern: A), A., B- 
    if (t1.tokenType === 'WORD' && str1.length === 1 && /^[A-E]$/.test(str1)) {
        const t2 = tokens[startIndex + 1];
        if (t2 && t2.tokenType === 'PUNCTUATION' && /^[\.\)\-:]$/.test(t2.canonicalText)) {
            return { matched: true, confidence: 0.9, extractedValue: str1, endIndex: startIndex + 1, patternId: 'OPT_V1_ALPHA_PUNCT' };
        }
    }

    // Pattern: (A), (a)
    if (t1.tokenType === 'PUNCTUATION' && str1 === '(') {
        const t2 = tokens[startIndex + 1];
        const t3 = tokens[startIndex + 2];
        if (t2 && t2.tokenType === 'WORD' && t2.canonicalText.length === 1 && /^[A-E]$/.test(t2.canonicalText)) {
            if (t3 && t3.tokenType === 'PUNCTUATION' && t3.canonicalText === ')') {
                return { matched: true, confidence: 0.95, extractedValue: t2.canonicalText, endIndex: startIndex + 2, patternId: 'OPT_V1_PAREN_ALPHA' };
            }
        }
        
        // (1), (2) as options
        if (t2 && t2.tokenType === 'NUMBER') {
            if (t3 && t3.tokenType === 'PUNCTUATION' && t3.canonicalText === ')') {
                return { matched: true, confidence: 0.85, extractedValue: t2.canonicalText, endIndex: startIndex + 2, patternId: 'OPT_V1_PAREN_NUM' };
            }
        }
    }
    
    // Pattern: 1), 2)  (Often used instead of letters)
    if (t1.tokenType === 'NUMBER') {
        const t2 = tokens[startIndex + 1];
        // Numbers as options usually have a closing parenthesis.
        if (t2 && t2.tokenType === 'PUNCTUATION' && t2.canonicalText === ')') {
            return { matched: true, confidence: 0.8, extractedValue: str1, endIndex: startIndex + 1, patternId: 'OPT_V1_NUM_PAREN' };
        }
    }

    // Pattern: ①, ② (Unicode enclosed alphanumerics - detected as single tokens sometimes, 
    // or as WORD. The tokenizer classifies them as SYMBOL currently if they are outside a-zA-Z, 
    // but wait! \p{L} might catch them as letters, or digits? 
    // We'll leave Unicode circled numbers for v2 or dedicated ROMAN_NUMERAL handling).

    return { matched: false, confidence: 0, endIndex: startIndex, patternId: '' };
}
