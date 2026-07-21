/**
 * Mindovia Exam Parser - Frozen Architecture Interfaces
 * 
 * All parser modules must communicate strictly through these interfaces.
 * No module should import implementation details from another module.
 */

// ---------------------------------------------------------
// 1. Configuration & Context Models
// ---------------------------------------------------------

export interface ScoringConfig {
    questionAtLineStartBonus: number;
    headingIsolatedBonus: number;
    fontBoldBonus: number;
    indentBonus: number;
    neighbourSequenceBonus: number;
    missingSequencePenalty: number;
}

export interface ParserConfig {
    confidenceThreshold: number;
    minimumOptionCount: number;
    baseTextConfidence: number;
    enableAIRepair: boolean;
    enableOCR: boolean;
    enableDebug: boolean;
    maxRepairAttempts: number;
    scoringConfig: ScoringConfig;
}

export interface ParserStatistics {
    questionsDetected: number;
    questionsRepaired: number;
    skippedRegions: number;
    averageConfidence: number;
    processingTimeMs: number;
    repairCount: number;
}

export interface ParserContext {
    document: ParsedDocument;
    config: ParserConfig;
    debug: DebugReport[];
    statistics: ParserStatistics;
    sharedContexts: Record<string, SharedContext>;
    cache: Record<string, any>;
}

export interface ParserResult {
    documentId: string;
    
    // Intermediate States for Pipeline Inspector
    normalizedPages: ParsedPage[];
    tokens: Token[];
    candidates: Candidate[];
    scoredCandidates: ScoredCandidate[];
    resolvedSequences: ResolvedSequence[];
    regions: QuestionRegion[];
    components: Component[];
    
    // Final Output (Phase 7)
    intermediateQuestions: IntermediateQuestion[];
    
    // Diagnostics
    context: ParserContext;
    durationMs: number;
}

// ---------------------------------------------------------
// 2. Core Text & Token Models
// ---------------------------------------------------------

export interface DocumentMetadata {
    title?: string;
    examType?: string;
    subject?: string;
}

export interface ParsedPage {
    pageNumber: number;
    rawText: string;
    normalizedText?: string;
    tokens?: Token[];
    regions?: QuestionRegion[];
}

export interface ParsedDocument {
    documentId: string;
    totalPages: number;
    pages: ParsedPage[];
    metadata?: DocumentMetadata;
}

export interface ParserInput {
    rawText: string;
    pageNumber: number;
}

export interface NormalizedText {
    cleanText: string;
    originalLength: number;
    newLength: number;
}

export interface BoundingBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface FontInfo {
    name: string;
    size: number;
    isBold: boolean;
    isItalic: boolean;
}

export interface Token {
    originalText: string;
    normalizedText: string;
    canonicalText: string;
    page: number;
    line: number;
    column: number;
    tokenType: 'WORD' | 'NUMBER' | 'ROMAN_NUMERAL' | 'ALPHABETIC_MARKER' | 'QUESTION_NUMBER' | 'OPTION_MARKER' | 'MATH_SYMBOL' | 'PUNCTUATION' | 'UNKNOWN';
    font?: FontInfo;
    boundingBox?: BoundingBox;
}

export interface Line {
    lineNumber: number;
    text: string;
    tokens: Token[];
}

// ---------------------------------------------------------
// 2. Advanced Layout Elements (Tables, Images, Passages)
// ---------------------------------------------------------

export interface SharedContext {
    contextId: string;
    rawText: string;
    startPage: number;
    endPage: number;
    linkedQuestionIds: string[];
}

export interface TableCell {
    row: number;
    col: number;
    content: string;
    isHeader: boolean;
}

export interface TableRegion {
    tableId: string;
    page: number;
    cells: TableCell[];
    boundingBox?: BoundingBox;
}

export interface TableReference {
    referenceId: string;
    targetTableId: string;
    placeholderText: string;
}

export interface ImageRegion {
    imageId: string;
    page: number;
    boundingBox?: BoundingBox;
    base64Data?: string;
    extractedText?: string;
}

export interface ImageReference {
    referenceId: string;
    targetImageId: string;
    placeholderText: string;
}

// ---------------------------------------------------------
// 3. Candidates & Sequences
// ---------------------------------------------------------

export interface Candidate {
    type: 'QUESTION_BOUNDARY' | 'OPTION' | 'OPTION_CONTINUATION' | 'ANSWER_KEY' | 'EXPLANATION' | 'SECTION_HEADING' | 'SUBSECTION_HEADING' | 'SHARED_PASSAGE' | 'TABLE_START' | 'TABLE_END' | 'IMAGE_REFERENCE' | 'QUESTION_CONTINUATION';
    value: string;
    line: Line;
    startToken: Token;
    endToken: Token;
    patternId: string;
    detectorName: string;
    confidence: number; 
}

export interface ScoreExplanation {
    baseConfidence: number;
    patternId: string;
    linePositionBonus: number;
    neighbourSequenceBonus: number;
    layoutBonus: number;
    penalty: number;
    finalConfidence: number;
}

export interface ScoredCandidate extends Candidate {
    scoreReason: ScoreExplanation;
}

export interface SequenceWarning {
    type: 'MISSING_QUESTION' | 'MISSING_OPTION' | 'BROKEN_SEQUENCE' | 'UNEXPECTED_JUMP' | 'AMBIGUOUS_CANDIDATE' | 'RESTART_DETECTED';
    message: string;
    affectedCandidates: ScoredCandidate[];
}

export interface OptionChain {
    options: ScoredCandidate[];
    relationshipConfidence: number;
}

export interface QuestionChain {
    questionBoundary: ScoredCandidate;
    optionChains: OptionChain[];
    subItems?: ScoredCandidate[];
    relationshipConfidence?: number;
}

export interface ResolvedSequence {
    sequenceId: string;
    sectionHeading?: ScoredCandidate;
    subsectionHeading?: ScoredCandidate;
    sharedPassage?: ScoredCandidate;
    questions: QuestionChain[];
    orphanOptions?: OptionChain[];
    sequenceConfidence: number;
    warnings: SequenceWarning[];
}

// ---------------------------------------------------------
// 4. Region Builder Models
// ---------------------------------------------------------

export interface QuestionRegion {
    regionId: string;
    pageNumber: number;
    endPageNumber: number;
    startLine: number;
    endLine: number;
    startToken: Token;
    endToken: Token;
    
    rawExtractedText: string;
    normalizedText: string;
    
    detectedSection?: string;
    detectedSubsection?: string;
    parentSharedPassageId?: string; // Links to SharedContext
    
    optionCandidates: ScoredCandidate[];
    questionCandidates: ScoredCandidate[];

    warnings: SequenceWarning[];
    relationshipConfidence?: number;
    sequenceConfidence?: number;
    
    layoutMetadata?: {
        hasTables: boolean;
        hasImages: boolean;
        columns?: number;
    };
}

export interface ExtractedOption {
    id: string;
    marker: string; // e.g. "A", "B", "1"
    rawText: string;
    isCorrect?: boolean;
}

export enum QuestionType {
    UNKNOWN = 'UNKNOWN',
    SINGLE_CORRECT = 'SINGLE_CORRECT',
    MULTIPLE_CORRECT = 'MULTIPLE_CORRECT',
    DESCRIPTIVE = 'DESCRIPTIVE'
}

export interface IntermediateOption {
    id: string;
    marker: string;
    components: Component[]; // Can hold TEXT, FORMULA, IMAGE etc.
    confidence: number;
}

export interface IntermediateQuestion {
    id: string;
    originalNumber: string;
    questionType: QuestionType; // Defaults to UNKNOWN
    
    stemComponents: Component[];
    options: IntermediateOption[];
    explanationComponents: Component[];
    
    assemblyTrace: {
        createdFromRegion: string;
        usedComponents: string[];
    };
    
    metadata: {
        documentId: string;
        pageNumber: number;
        pageSpan: number;
        section?: string;
        subsection?: string;
        sharedPassageId?: string;
        componentCount: number;
        warnings: SequenceWarning[];
        assemblyWarnings: string[];
        sequenceConfidence: number;
        parserVersion: string;
    };
}

export interface ExtractedQuestion {
    id: string;
    originalNumber: string;
    questionType: QuestionType;
    
    stem: string;
    options: ExtractedOption[];
    explanation?: string;
    
    metadata: {
        pageNumber: number;
        section?: string;
        subsection?: string;
        sharedPassageId?: string;
        warnings: SequenceWarning[];
        confidence: number;
    };
}

// ---------------------------------------------------------
// 5. State Machine Definition
// ---------------------------------------------------------

export type ComponentType = 'TEXT' | 'OPTION' | 'EXPLANATION' | 'IMAGE' | 'TABLE' | 'FORMULA' | 'BLANK_LINE';

export interface Component {
    type: ComponentType;
    id: string;
    rawText?: string;
    metadata?: any;
    confidence: number;
}

export interface OptionComponent extends Component {
    type: 'OPTION';
    marker: string;
}

export enum ParserEvent {
    TEXT = 'TEXT',
    OPTION_START = 'OPTION_START',
    IMAGE = 'IMAGE',
    TABLE = 'TABLE',
    FORMULA = 'FORMULA',
    EXPLANATION_MARKER = 'EXPLANATION_MARKER',
    BLANK_LINE = 'BLANK_LINE',
    SECTION = 'SECTION',
    SUBSECTION = 'SUBSECTION'
}

export interface ParsedEvent {
    event: ParserEvent;
    tokens: Token[];
    payload?: any;
    confidence: number;
}

export enum ParserState {
    SEARCHING_QUESTION = 'SEARCHING_QUESTION',
    READING_QUESTION_STEM = 'READING_QUESTION_STEM',
    READING_SHARED_PASSAGE = 'READING_SHARED_PASSAGE',
    READING_OPTIONS = 'READING_OPTIONS',
    READING_TABLE = 'READING_TABLE',
    READING_IMAGE_PLACEHOLDER = 'READING_IMAGE_PLACEHOLDER',
    READING_ANSWER_KEY = 'READING_ANSWER_KEY',
    READING_EXPLANATION = 'READING_EXPLANATION',
    END_QUESTION = 'END_QUESTION'
}

// ---------------------------------------------------------
// 6. Confidence & Assembly Models
// ---------------------------------------------------------

export interface ComponentConfidence {
    questionBoundary: number;
    stem: number;
    options: number;
    answerKey: number;
    explanation: number;
}

export interface ParsedQuestionComponent {
    stem: string;
    options: Record<string, string>;
    answerKey?: string;
    explanation?: string;
    tables?: TableReference[];
    images?: ImageReference[];
    confidenceScores: ComponentConfidence;
}

export interface AssembledQuestion extends ParsedQuestionComponent {
    questionId: string;
    questionNumber: number;
    questionType: 'SINGLE_CORRECT' | 'MULTIPLE_CORRECT' | 'DESCRIPTIVE' | 'MATRIX' | 'UNKNOWN';
}

export interface ValidatedQuestion extends AssembledQuestion {
    validationIssues: string[];
    isValid: boolean;
}

// ---------------------------------------------------------
// 7. AI Review Models
// ---------------------------------------------------------

export interface AIRepairRequest {
    questionId: string;
    weakComponents: Array<keyof ComponentConfidence>;
    previousQuestion?: AssembledQuestion;
    nextQuestion?: AssembledQuestion;
    sharedPassage?: SharedContext;
    rawRegion: string;
    validationErrors: string[];
    confidence: ComponentConfidence;
}

export interface AIRepairResponse {
    questionId: string;
    repairedComponents: Partial<AssembledQuestion>;
    repairConfidence: number;
    repairNotes: string;
}

// ---------------------------------------------------------
// 8. Debug & Logging
// ---------------------------------------------------------

export interface DebugReport {
    moduleName: string;
    executionTimeMs: number;
    input: any;
    decision: string;
    reason: string;
    confidence: number;
    rejectedCandidates: any[];
    warnings: string[];
    output: any;
}
