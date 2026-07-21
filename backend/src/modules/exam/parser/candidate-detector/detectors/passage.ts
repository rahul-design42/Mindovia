import { Line, Candidate, ParserContext } from '../../types';

export function detectSharedPassages(lines: Line[], context: ParserContext): Candidate[] {
    const candidates: Candidate[] = [];
    const detectorName = 'SharedPassageDetector';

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

            // Pattern: "Passage:", "Read the passage", "Comprehension:"
            if (str1 === 'PASSAGE' || str1 === 'COMPREHENSION' || str1 === 'DIRECTIONS') {
                if (t2 && t2.tokenType === 'PUNCTUATION' && t2.canonicalText === ':') {
                    matched = true; endIndex = i + 1; value = str1; patternId = 'PASSAGE_COLON'; confidence = 0.9;
                }
                // Bare word on its own line
                else if (line.tokens.length <= 3 && i === 0) {
                     matched = true; endIndex = line.tokens.length - 1; value = line.text.trim(); patternId = 'PASSAGE_BARE'; confidence = 0.7;
                }
            }

            if (str1 === 'READ' && t2 && t2.canonicalText === 'THE') {
                // Heuristic: "Read the following..."
                matched = true; endIndex = line.tokens.length - 1; value = line.text.trim(); patternId = 'READ_THE_FOLLOWING'; confidence = 0.8;
            }
            
            // "Match List I with List II"
            if (str1 === 'MATCH' && t2 && t2.canonicalText === 'LIST') {
                 matched = true; endIndex = line.tokens.length - 1; value = line.text.trim(); patternId = 'MATCH_LIST'; confidence = 0.85;
            }

            if (matched) {
                candidates.push({
                    type: 'SHARED_PASSAGE',
                    value,
                    line,
                    startToken: t1,
                    endToken: line.tokens[endIndex],
                    patternId,
                    detectorName,
                    confidence
                });
                // Since this often matches a whole phrase, advance to end
                i = endIndex + 1;
            } else {
                i++;
            }
        }
    }
    return candidates;
}
