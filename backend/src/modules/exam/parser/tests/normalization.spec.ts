import { normalizeText } from '../normalization';

describe('Parser Module - Text Normalization', () => {
    it('should handle empty or null strings', () => {
        const result = normalizeText('');
        expect(result.cleanText).toBe('');
    });

    it('should normalize Windows line endings to Unix', () => {
        const result = normalizeText('Line 1\r\nLine 2');
        expect(result.cleanText).toBe('Line 1\nLine 2');
    });

    it('should remove zero-width invisible characters', () => {
        const textWithZwsp = 'Zero\u200BWidth\u200DSpace\uFEFFTest';
        const result = normalizeText(textWithZwsp);
        expect(result.cleanText).toBe('ZeroWidthSpaceTest');
    });

    it('should replace non-breaking spaces with standard spaces', () => {
        const result = normalizeText('Non\u00A0breaking\u3000space');
        expect(result.cleanText).toBe('Non breaking space');
    });

    it('should resolve OCR ligatures', () => {
        const result = normalizeText('di\uFB03cult \uFB02ag');
        expect(result.cleanText).toBe('difficult flag');
    });

    it('should fix hyphenated soft line breaks', () => {
        const result = normalizeText('The govern-\nment is active.');
        expect(result.cleanText).toBe('The government is active.');
    });

    it('should NOT destroy structural page numbers', () => {
        // Previously this would be deleted. Now it must be preserved.
        const result = normalizeText('Page 12\nActual content');
        expect(result.cleanText).toBe('Page 12\nActual content');
    });

    it('should compress excessive newlines to a maximum of two', () => {
        const result = normalizeText('Paragraph 1\n\n\n\n\nParagraph 2');
        expect(result.cleanText).toBe('Paragraph 1\n\nParagraph 2');
    });
});
