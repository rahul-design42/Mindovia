import { Line, Candidate, ParserContext } from '../../types';

export function detectOptionMarkers(lines: Line[], context: ParserContext): Candidate[] {
    const candidates: Candidate[] = [];
    const detectorName = 'OptionMarkerDetector';

    for (const line of lines) {
        let i = 0;
        while (i < line.tokens.length) {
            const t1 = line.tokens[i];
            const str1 = t1.canonicalText;
            const t2 = line.tokens[i + 1];
            const t3 = line.tokens[i + 2];

            let matched = false;
            let endIndex = i;
            let value = '';
            let patternId = '';
            let confidence = 0;

            // Pattern: A., A), A:, a), a.
            if (t1.tokenType === 'WORD' && str1.length === 1 && /^[A-E]$/.test(str1)) {
                if (t2 && t2.tokenType === 'PUNCTUATION' && /^[\.\)\:\-]$/.test(t2.canonicalText)) {
                    matched = true; endIndex = i + 1; value = str1; patternId = 'ALPHA_PUNCT'; confidence = 0.9;
                }
            }
            
            // Roman Numerals: I., II., III., IV., V.
            if (!matched && t1.tokenType === 'WORD' && /^(I{1,3}|IV|V)$/.test(str1)) {
                if (t2 && t2.tokenType === 'PUNCTUATION' && /^[\.\)\:\-]$/.test(t2.canonicalText)) {
                    matched = true; endIndex = i + 1; value = str1; patternId = 'ROMAN_PUNCT'; confidence = 0.85;
                }
            }

            // Pattern: (A), (a), (1), (i), (ii)
            if (!matched && t1.tokenType === 'PUNCTUATION' && str1 === '(') {
                if (t2 && t3 && t3.tokenType === 'PUNCTUATION' && t3.canonicalText === ')') {
                    const t2Str = t2.canonicalText;
                    if (t2.tokenType === 'WORD' && t2Str.length === 1 && /^[A-E]$/.test(t2Str)) {
                        matched = true; endIndex = i + 2; value = t2Str; patternId = 'PAREN_ALPHA'; confidence = 0.95;
                    } else if (t2.tokenType === 'NUMBER') {
                        matched = true; endIndex = i + 2; value = t2Str; patternId = 'PAREN_NUM'; confidence = 0.85;
                    } else if (t2.tokenType === 'WORD' && /^(I{1,3}|IV|V)$/.test(t2Str)) {
                        matched = true; endIndex = i + 2; value = t2Str; patternId = 'PAREN_ROMAN'; confidence = 0.85;
                    }
                }
            }
            
            // Pattern: 1), 2)  (Often used instead of letters)
            if (!matched && t1.tokenType === 'NUMBER') {
                // Numbers as options usually have a closing parenthesis to distinguish from questions.
                if (t2 && t2.tokenType === 'PUNCTUATION' && t2.canonicalText === ')') {
                    matched = true; endIndex = i + 1; value = str1; patternId = 'NUM_PAREN'; confidence = 0.8;
                }
            }

            // Pattern: ①, Ⓐ (Unicode enclosed alphanumerics - tokenized as UNKNOWN or SYMBOL or LETTER depending on lexer mapping)
            // They are single characters.
            if (!matched && /^[\u2460-\u2473\u24B6-\u24CF\u24D0-\u24E9]$/.test(str1)) {
                matched = true; endIndex = i; value = str1; patternId = 'UNICODE_ENCLOSED'; confidence = 0.95;
            }

            if (matched) {
                candidates.push({
                    type: 'OPTION',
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
