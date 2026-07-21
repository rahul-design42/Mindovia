import { detectCandidates } from '../candidate-detector';
import { tokenize } from '../tokenizer';
import { normalizeText } from '../normalization';
import { ParserContext, ParsedDocument } from '../types';

describe('Parser Module - Candidate Detection (Phase 2.5)', () => {
    
    const getMockContext = (): ParserContext => ({
        document: {} as ParsedDocument,
        config: { confidenceThreshold: 0.8, minimumOptionCount: 2, enableAIRepair: false, enableOCR: false, enableDebug: false, maxRepairAttempts: 1 },
        debug: [],
        statistics: { questionsDetected: 0, questionsRepaired: 0, skippedRegions: 0, averageConfidence: 0, processingTimeMs: 0, repairCount: 0 },
        cache: {}
    });

    const runDetector = (raw: string) => {
        const context = getMockContext();
        const lines = tokenize(normalizeText(raw), 1, context);
        return detectCandidates(lines, context);
    };

    it('should detect complex question numbering styles', () => {
        const raw = 'Question 1\nQuestion-2\nQUESTION 3\nQue 4\nQues 5\nQ-6';
        const candidates = runDetector(raw);
        const questions = candidates.filter(c => c.type === 'QUESTION_BOUNDARY');
        
        expect(questions.length).toBe(6);
        expect(questions[0].value).toBe('1');
        expect(questions[1].value).toBe('2');
        expect(questions[2].value).toBe('3');
        expect(questions[3].value).toBe('4');
        expect(questions[4].value).toBe('5');
        expect(questions[5].value).toBe('6');
    });

    it('should detect complex option marker styles', () => {
        const raw = '(A)\nA.\nA)\nA:\na)\n(a)\n①\nⒶ';
        const candidates = runDetector(raw);
        const options = candidates.filter(c => c.type === 'OPTION');
        
        expect(options.length).toBe(8);
        expect(options[0].value).toBe('A');
        expect(options[1].value).toBe('A');
        expect(options[6].value).toBe('①');
        expect(options[7].value).toBe('Ⓐ');
    });

    it('should detect Roman numerals as option markers', () => {
        const raw = 'I. First\nII. Second\nIII. Third';
        const candidates = runDetector(raw);
        const options = candidates.filter(c => c.type === 'OPTION');
        
        expect(options.length).toBe(3);
        expect(options[0].value).toBe('I');
        expect(options[1].value).toBe('II');
        expect(options[2].value).toBe('III');
    });

    it('should detect numeric options and emit ambiguous candidates safely', () => {
        // "1)" matches both QUESTION_BOUNDARY and OPTION
        const raw = '1) First Option\n2) Second Option';
        const candidates = runDetector(raw);
        
        const options = candidates.filter(c => c.type === 'OPTION');
        const questions = candidates.filter(c => c.type === 'QUESTION_BOUNDARY');
        
        expect(options.length).toBe(2);
        expect(questions.length).toBe(2); // Since 1) is structurally ambiguous
    });

    it('should detect section and subsection headings', () => {
        const raw = 'SECTION A\nPart B\nPart-I';
        const candidates = runDetector(raw);
        const sections = candidates.filter(c => c.type === 'SECTION_HEADING');
        
        expect(sections.length).toBe(3);
        expect(sections[0].value).toBe('SECTION A');
        expect(sections[1].value).toBe('PART B');
        expect(sections[2].value).toBe('PART I'); // I is stripped of hyphen due to token stream
    });

    it('should detect shared passages and directions', () => {
        const raw = 'Read the following passage\nMatch List I with List II\nDirections:\nPassage:';
        const candidates = runDetector(raw);
        const passages = candidates.filter(c => c.type === 'SHARED_PASSAGE');
        
        expect(passages.length).toBe(4);
        expect(passages[0].value).toBe('Read the following passage');
        expect(passages[1].value).toBe('Match List I with List II');
    });

    it('should correctly store startToken and endToken on candidates', () => {
        const raw = 'Question 1. What is AI?';
        const candidates = runDetector(raw);
        const q = candidates.find(c => c.type === 'QUESTION_BOUNDARY');
        
        expect(q).toBeDefined();
        expect(q?.startToken.canonicalText).toBe('QUESTION');
        expect(q?.endToken.canonicalText).toBe('1'); // "Question" and "1"
        expect(q?.detectorName).toBe('QuestionBoundaryDetector');
    });
});
