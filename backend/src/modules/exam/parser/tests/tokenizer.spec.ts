import { tokenize } from '../tokenizer';
import { normalizeText } from '../normalization';

describe('Parser Module - Tokenizer', () => {
    it('should split letters, numbers, and punctuation strictly (1.What -> 1, ., What)', () => {
        const lines = tokenize(normalizeText('1.What is AI?'), 1);
        const tokens = lines[0].tokens;
        
        expect(tokens.length).toBe(6);
        expect(tokens[0].originalText).toBe('1');
        expect(tokens[0].tokenType).toBe('NUMBER');
        
        expect(tokens[1].originalText).toBe('.');
        expect(tokens[1].tokenType).toBe('PUNCTUATION');
        
        expect(tokens[2].originalText).toBe('What');
        expect(tokens[2].tokenType).toBe('WORD');
        
        expect(tokens[3].originalText).toBe('is');
        expect(tokens[3].tokenType).toBe('WORD');
        
        expect(tokens[4].originalText).toBe('AI');
        expect(tokens[4].tokenType).toBe('WORD');
        
        expect(tokens[5].originalText).toBe('?');
        expect(tokens[5].tokenType).toBe('PUNCTUATION');
    });

    it('should correctly parse attached option markers (A)Apple -> A, ), Apple)', () => {
        const lines = tokenize(normalizeText('A)Apple'), 1);
        const tokens = lines[0].tokens;
        
        expect(tokens.length).toBe(3);
        expect(tokens[0].originalText).toBe('A');
        expect(tokens[0].tokenType).toBe('WORD');
        
        expect(tokens[1].originalText).toBe(')');
        expect(tokens[1].tokenType).toBe('PUNCTUATION');
        
        expect(tokens[2].originalText).toBe('Apple');
        expect(tokens[2].tokenType).toBe('WORD');
    });

    it('should preserve decimal numbers (3.14 -> 3.14)', () => {
        const lines = tokenize(normalizeText('Pi is 3.14'), 1);
        const tokens = lines[0].tokens;
        
        const piToken = tokens.find(t => t.tokenType === 'NUMBER');
        expect(piToken?.originalText).toBe('3.14');
    });

    it('should correctly isolate math symbols', () => {
        const lines = tokenize(normalizeText('2 + 2 = 4'), 1);
        const tokens = lines[0].tokens;
        
        expect(tokens[1].originalText).toBe('+');
        expect(tokens[1].tokenType).toBe('MATH_SYMBOL');
        
        expect(tokens[3].originalText).toBe('=');
        expect(tokens[3].tokenType).toBe('MATH_SYMBOL');
    });

    it('should support Unicode inputs (Hindi/Devanagari)', () => {
        const lines = tokenize(normalizeText('१. भारत'), 1);
        const tokens = lines[0].tokens;
        
        expect(tokens[0].originalText).toBe('१');
        expect(tokens[0].tokenType).toBe('NUMBER'); // Devanagari digit
        
        expect(tokens[1].originalText).toBe('.');
        expect(tokens[1].tokenType).toBe('PUNCTUATION');
        
        expect(tokens[2].originalText).toBe('भारत');
        expect(tokens[2].tokenType).toBe('WORD'); // Hindi text
    });

    it('should not destroy punctuation during normalization of tokens', () => {
        const lines = tokenize(normalizeText('Q.1'), 1);
        const tokens = lines[0].tokens;
        
        expect(tokens.length).toBe(3);
        expect(tokens[0].originalText).toBe('Q');
        expect(tokens[1].originalText).toBe('.');
        expect(tokens[2].originalText).toBe('1');
        
        expect(tokens[1].normalizedText).toBe('.');
        expect(tokens[1].canonicalText).toBe('.');
    });

    it('should track columns accurately even with mixed spacing', () => {
        const lines = tokenize(normalizeText('A  B'), 1);
        const tokens = lines[0].tokens;
        
        expect(tokens[0].column).toBe(1); // 'A'
        expect(tokens[1].column).toBe(4); // 'B' (since spaces were preserved natively)
    });
});
