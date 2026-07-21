import { Line, Candidate, ParserContext } from '../../types';

export function detectSectionHeadings(lines: Line[], context: ParserContext): Candidate[] {
    const candidates: Candidate[] = [];
    const detectorName = 'SectionHeadingDetector';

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
            let type: Candidate['type'] = 'SECTION_HEADING';

            // Pattern: SECTION A, Part A, Part-I
            if (str1 === 'SECTION' || str1 === 'PART') {
                if (t2) {
                    // PART A or PART I or PART 1
                    if (t2.tokenType === 'WORD' || t2.tokenType === 'NUMBER') {
                        matched = true; endIndex = i + 1; value = `${str1} ${t2.canonicalText}`; patternId = 'SECTION_WORD_NUM'; confidence = 0.9;
                    }
                    // PART - A
                    else if (t2.tokenType === 'PUNCTUATION' && t2.canonicalText === '-' && t3 && (t3.tokenType === 'WORD' || t3.tokenType === 'NUMBER')) {
                        matched = true; endIndex = i + 2; value = `${str1} ${t3.canonicalText}`; patternId = 'SECTION_DASH_WORD_NUM'; confidence = 0.9;
                    }
                }
            }
            
            // Allow for SUBSECTION_HEADING? Could use same file or separate. We'll emit SECTION_HEADING for both for now or differentiate based on "SUBSECTION".
            if (str1 === 'SUBSECTION') {
                 if (t2 && (t2.tokenType === 'WORD' || t2.tokenType === 'NUMBER')) {
                        matched = true; endIndex = i + 1; value = `${str1} ${t2.canonicalText}`; patternId = 'SUBSECTION_WORD_NUM'; confidence = 0.9;
                        type = 'SUBSECTION_HEADING';
                 }
            }

            if (matched) {
                candidates.push({
                    type,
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
