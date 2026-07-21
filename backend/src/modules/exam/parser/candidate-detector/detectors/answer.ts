import { Line, Candidate, ParserContext } from '../../types';

export function detectAnswerKeys(lines: Line[], context: ParserContext): Candidate[] {
    const candidates: Candidate[] = [];
    const detectorName = 'AnswerKeyDetector';

    for (const line of lines) {
        let i = 0;
        while (i < line.tokens.length) {
            const t1 = line.tokens[i];
            const str1 = t1.canonicalText;
            const t2 = line.tokens[i + 1];

            let matched = false;
            let endIndex = i;
            let value = '';
            let patternId = '';
            let confidence = 0;

            // Pattern: Answer:, Ans., Key:
            if (str1 === 'ANSWER' || str1 === 'ANS' || str1 === 'KEY') {
                if (t2 && t2.tokenType === 'PUNCTUATION' && /^[\.\:]$/.test(t2.canonicalText)) {
                    matched = true; endIndex = i + 1; value = str1; patternId = 'ANSWER_KEY_PUNCT'; confidence = 0.95;
                } else {
                    matched = true; endIndex = i; value = str1; patternId = 'ANSWER_KEY_BARE'; confidence = 0.8;
                }
            }

            if (matched) {
                candidates.push({
                    type: 'ANSWER_KEY',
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
