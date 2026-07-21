import { NormalizedText, Line, Token, ParserContext } from '../types';

/**
 * Categorizes a single character into a broad class.
 */
function getCharClass(char: string): 'SPACE' | 'LETTER' | 'DIGIT' | 'PUNCTUATION' | 'MATH' | 'UNKNOWN' {
    if (/\s/.test(char)) return 'SPACE';
    
    // Digits including Devanagari numerals
    if (/[0-9\u0966-\u096F]/.test(char)) return 'DIGIT';
    
    // Letters including standard Latin, Devanagari, Tamil, etc.
    // \p{L} matches any kind of letter from any language.
    if (/\p{L}/u.test(char)) return 'LETTER';
    
    // Math symbols
    if (/[\+\=\<\>\≤\≥\∑\√\∞\→\←\≠\≈\×\÷\%\±\^\*]/.test(char)) return 'MATH';
    
    // Standard punctuation
    if (/[.,:;!?'"()\[\]{}\-_/\\|@#$&~`]/.test(char)) return 'PUNCTUATION';
    
    return 'UNKNOWN';
}

/**
 * Transforms normalized text into logical lines and feature-rich tokens using a lexer-like character scanner.
 * Never destroys punctuation or structural characters.
 * 
 * @param normalized The normalized text object.
 * @param pageNumber The current page number for context tracking.
 * @param context The ParserContext for debug logging.
 * @returns An array of Line objects containing Tokens.
 */
export function tokenize(normalized: NormalizedText, pageNumber: number, context?: ParserContext): Line[] {
    const lines: Line[] = [];
    const rawLines = normalized.cleanText.split('\n');
    
    let lineNumber = 1;
    for (const rawLine of rawLines) {
        const lineTokens: Token[] = [];
        let col = 1;
        
        let currentTokenStr = '';
        let currentClass: string | null = null;
        let tokenStartCol = 1;

        const flushToken = () => {
            if (currentTokenStr.length > 0) {
                let type: Token['tokenType'] = 'UNKNOWN';
                if (currentClass === 'LETTER') type = 'WORD';
                else if (currentClass === 'DIGIT') type = 'NUMBER';
                else if (currentClass === 'PUNCTUATION') type = 'PUNCTUATION';
                else if (currentClass === 'MATH') type = 'MATH_SYMBOL';

                // We post-process Roman Numerals, Option Markers, etc. during candidate detection, 
                // but we can set basic markers here if obvious.
                if (type === 'WORD') {
                    const up = currentTokenStr.toUpperCase();
                    // Basic Roman numeral check (very strict to avoid false positives)
                    if (/^(M{0,3})(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(up) && up.length > 0) {
                        // We might tentatively label it Roman, but 'WORD' is safer until candidate detection 
                        // sees if it's followed by a dot. We will just output WORD for now.
                    }
                }

                const tokenObj: Token = {
                    originalText: currentTokenStr,
                    normalizedText: currentTokenStr.toLowerCase(),
                    canonicalText: currentTokenStr.toUpperCase(),
                    page: pageNumber,
                    line: lineNumber,
                    column: tokenStartCol,
                    tokenType: type
                };

                lineTokens.push(tokenObj);
                
                if (context && context.config.enableDebug) {
                    context.debug.push({
                        moduleName: 'Tokenizer',
                        executionTimeMs: 0,
                        input: currentTokenStr,
                        decision: `Classified as ${type}`,
                        reason: `Matched character class ${currentClass}`,
                        confidence: 1.0,
                        rejectedCandidates: [],
                        warnings: [],
                        output: tokenObj
                    });
                }

                currentTokenStr = '';
            }
        };

        for (let i = 0; i < rawLine.length; i++) {
            const char = rawLine[i];
            const charClass = getCharClass(char);

            // Handle decimal numbers (e.g. 3.14)
            if (char === '.' && currentClass === 'DIGIT') {
                const nextChar = i + 1 < rawLine.length ? rawLine[i + 1] : null;
                if (nextChar && getCharClass(nextChar) === 'DIGIT') {
                    // It's a decimal point inside a number
                    currentTokenStr += char;
                    continue;
                }
            }

            if (charClass === 'SPACE') {
                flushToken();
            } else if (charClass === currentClass && charClass !== 'PUNCTUATION' && charClass !== 'MATH') {
                // Group consecutive letters or digits
                currentTokenStr += char;
            } else {
                // Class changed, or it's punctuation/math (which are single-char tokens)
                flushToken();
                currentTokenStr = char;
                currentClass = charClass;
                tokenStartCol = col;
            }
            col++;
        }
        flushToken(); // Flush last token in line
        
        lines.push({
            lineNumber,
            text: rawLine,
            tokens: lineTokens
        });
        
        lineNumber++;
    }
    
    return lines;
}
