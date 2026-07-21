import { NormalizedText } from '../types';

/**
 * Normalizes raw extracted text from a PDF page by removing invisible characters,
 * standardizing whitespaces, resolving OCR ligatures, and fixing hyphenated line breaks.
 * Does NOT destroy structural information like page numbers.
 * 
 * @param rawText The raw string extracted from the PDF.
 * @returns A NormalizedText object containing the cleaned string and metadata.
 */
export function normalizeText(rawText: string): NormalizedText {
    if (!rawText) {
        return {
            cleanText: '',
            originalLength: 0,
            newLength: 0
        };
    }

    let cleanText = rawText;
    
    // 1. Normalize line endings to standard Unix newline
    cleanText = cleanText.replace(/\r\n/g, '\n');
    
    // 2. Remove invisible/zero-width characters and Byte Order Marks
    cleanText = cleanText.replace(/[\u200B-\u200D\uFEFF]/g, '');
    
    // 3. Convert Non-breaking spaces and other spacing variants to regular spaces
    cleanText = cleanText.replace(/[\u00A0\u2000-\u200A\u202F\u205F\u3000]/g, ' '); 
    
    // 4. Compress excessive horizontal spaces/tabs (more than 1) into a single space
    cleanText = cleanText.replace(/[ \t]{2,}/g, ' ');
    
    // 5. Resolve common OCR ligatures
    const ligatures: Record<string, string> = {
        '\uFB00': 'ff',
        '\uFB01': 'fi',
        '\uFB02': 'fl',
        '\uFB03': 'ffi',
        '\uFB04': 'ffl',
        '\uFB05': 'ft',
        '\uFB06': 'st'
    };
    cleanText = cleanText.replace(/[\uFB00-\uFB06]/g, match => ligatures[match] || match);
    
    // 6. Fix hyphenated line breaks (e.g. govern-\nment -> government)
    // Matches a word character, hyphen, optional spaces, newline, optional spaces, word character
    cleanText = cleanText.replace(/([a-zA-Z\u00C0-\u017F])-\s*\n\s*([a-zA-Z\u00C0-\u017F])/g, '$1$2');
    
    // 7. Compress excessive newlines (max 2 consecutive newlines to preserve paragraphs)
    cleanText = cleanText.replace(/\n{3,}/g, '\n\n');
    
    // 8. Trim leading and trailing whitespace from the entire block
    cleanText = cleanText.trim();
    
    return {
        cleanText,
        originalLength: rawText.length,
        newLength: cleanText.length
    };
}
