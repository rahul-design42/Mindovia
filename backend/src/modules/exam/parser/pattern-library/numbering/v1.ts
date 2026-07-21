import { Token } from '../../types';

export interface PatternMatch {
    matched: boolean;
    confidence: number;
    extractedValue?: string;
    endIndex: number;
    patternId: string;
}

/**
 * Detects if a sequence of tokens starting at `startIndex` represents a question number.
 */
export function isQuestionNumber(tokens: Token[], startIndex: number): PatternMatch {
    const t1 = tokens[startIndex];
    if (!t1) return { matched: false, confidence: 0, endIndex: startIndex, patternId: '' };

    const str1 = t1.canonicalText;

    // Pattern: Q.1, Q 1, Q-1, QUESTION 1
    if (str1 === 'Q' || str1 === 'QUESTION' || str1 === 'QUE') {
        const t2 = tokens[startIndex + 1];
        const t3 = tokens[startIndex + 2];
        
        // Q . 1
        if (t2 && t2.tokenType === 'PUNCTUATION' && t3 && t3.tokenType === 'NUMBER') {
            return { matched: true, confidence: 0.95, extractedValue: t3.canonicalText, endIndex: startIndex + 2, patternId: 'NUM_V1_Q_DOT_NUM' };
        }
        // Q 1 or Q - 1
        if (t2 && (t2.tokenType === 'NUMBER' || (t2.tokenType === 'PUNCTUATION' && t2.canonicalText === '-'))) {
            if (t2.tokenType === 'NUMBER') {
                return { matched: true, confidence: 0.9, extractedValue: t2.canonicalText, endIndex: startIndex + 1, patternId: 'NUM_V1_Q_NUM' };
            } else if (t3 && t3.tokenType === 'NUMBER') {
                return { matched: true, confidence: 0.9, extractedValue: t3.canonicalText, endIndex: startIndex + 2, patternId: 'NUM_V1_Q_DASH_NUM' };
            }
        }
    }

    // Pattern: 1., 1), 1-
    if (t1.tokenType === 'NUMBER') {
        const t2 = tokens[startIndex + 1];
        if (t2 && t2.tokenType === 'PUNCTUATION' && /^[\.\)\-:]$/.test(t2.canonicalText)) {
            return { matched: true, confidence: 0.85, extractedValue: str1, endIndex: startIndex + 1, patternId: 'NUM_V1_NUM_PUNCT' };
        }
        // Bare number at the absolute start of a line
        if (startIndex === 0 && t1.column === 1) {
            return { matched: true, confidence: 0.6, extractedValue: str1, endIndex: startIndex, patternId: 'NUM_V1_BARE_NUM' };
        }
    }
    
    return { matched: false, confidence: 0, endIndex: startIndex, patternId: '' };
}
