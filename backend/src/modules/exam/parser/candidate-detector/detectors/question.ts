import { Line, Candidate, ParserContext, Token } from '../../types';

export function detectQuestionBoundaries(lines: Line[], context: ParserContext): Candidate[] {
    const candidates: Candidate[] = [];
    const detectorName = 'QuestionBoundaryDetector';

    for (const line of lines) {
        let i = 0;
        while (i < line.tokens.length) {
            const t1 = line.tokens[i];
            const str1 = t1.canonicalText;
            const t2 = line.tokens[i + 1];
            const t3 = line.tokens[i + 2];
            const t4 = line.tokens[i + 3];

            let matched = false;
            let endIndex = i;
            let value = '';
            let patternId = '';
            let confidence = 0;

            // Pattern: Q, Q., Q-, Question, Que, Ques
            const qKeywords = ['Q', 'QUESTION', 'QUE', 'QUES'];
            if (qKeywords.includes(str1)) {
                // e.g. Q 1
                if (t2 && t2.tokenType === 'NUMBER') {
                    matched = true; endIndex = i + 1; value = t2.canonicalText; patternId = 'Q_SPACE_NUM'; confidence = 0.95;
                }
                // e.g. Q . 1 or Q - 1 or Q : 1
                else if (t2 && t2.tokenType === 'PUNCTUATION' && t3 && t3.tokenType === 'NUMBER') {
                    matched = true; endIndex = i + 2; value = t3.canonicalText; patternId = 'Q_PUNCT_NUM'; confidence = 0.95;
                }
            }

            // Pattern: 1., 1), 1-, 1:
            if (!matched && t1.tokenType === 'NUMBER') {
                if (t2 && t2.tokenType === 'PUNCTUATION' && /^[\.\)\-\:]$/.test(t2.canonicalText)) {
                    matched = true; endIndex = i + 1; value = str1; patternId = 'NUM_PUNCT'; confidence = 0.85;
                }
                // Bare number at start of line
                else if (i === 0 && t1.column === 1) {
                    matched = true; endIndex = i; value = str1; patternId = 'BARE_NUM'; confidence = 0.6;
                }
            }

            if (matched) {
                candidates.push({
                    type: 'QUESTION_BOUNDARY',
                    value,
                    line,
                    startToken: t1,
                    endToken: line.tokens[endIndex],
                    patternId,
                    detectorName,
                    confidence
                });
                i = endIndex + 1;
            } else {
                i++;
            }
        }
    }
    return candidates;
}
