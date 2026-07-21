# Mindovia Exam Parser Architecture

## Overview

The Mindovia Exam Parser is a highly modular, multi-stage pipeline designed to extract structured exam data from uploaded PDF documents. This document represents the **Frozen Architecture Specification**. All future implementations must strictly adhere to these interfaces and module boundaries without structural changes.

The parser progressively builds from raw text to complete, validated exam JSON data. It uses explicit state machines, advanced confidence scoring, targeted AI repair, and fully decoupled modules.

## Pipeline Architecture

1. **PDF Upload**: Secure storage and initialization.
2. **PDF Validation**: Verification of file integrity and extractability.
3. **Text Extraction**: Raw text extraction from PDF pages.
4. **Text Normalization**: Cleaning up invisible characters, fixing whitespaces, and standardizing newlines.
5. **Line & Token Builder**: Converting raw text into structured lines and advanced tokens.
6. **Candidate Detection**: Identifying potential boundaries, options, and structures within tokens using expanded types.
7. **Candidate Scoring**: Evaluating likelihood of candidates being actual logical boundaries.
8. **Sequence Resolver**: Ensuring logical flow (e.g., Q1 followed by Q2, Options A, B, C).
9. **Question Region Builder**: Grouping validated sequences into distinct `QuestionRegion` blocks, preserving exhaustive metadata.
10. **State Machine Parser**: Stepping through a region using explicit states (e.g., `READING_QUESTION_STEM`, `READING_OPTIONS`) to extract components.
11. **Question Assembly**: Inferring the question type (MCQ, Descriptive, etc.) and building the `AssembledQuestion`.
12. **Validation Engine**: Validating constraints. Split into Structural Validation -> Logical Validation -> Semantic Validation.
13. **Confidence Scoring**: Assigning granular confidence levels to independent components (stem, options, boundary, etc.). Overall confidence is dynamically calculated (weighted average).
14. **AI Repair**: Selectively repairing only the specific weak components of a question, utilizing rich surrounding context.
15. **Final Exam JSON**: Building the final structured exam object.
16. **Exam Editor**: Hand-off to the Mindovia unified editor for user review.

## Independent Modules

No module directly depends on the internal implementation of another. Communication happens strictly through the frozen interfaces defined in `types/index.ts`.

- **types/**: Centralized, frozen TypeScript interfaces.
- **normalization/**: Cleans and standardizes raw text inputs.
- **tokenizer/**: Transforms text into logical lines and feature-rich tokens (font, bbox).
- **pattern-library/**: Split into independent categories (`numbering`, `option-markers`, `roman-numerals`, `bullets`, `table-patterns`, etc.). Every pattern is versioned (e.g., `v1.ts`, `v2.ts`) for benchmarking.
- **candidate-detector/**: Detects potential logical indicators using the pattern library.
- **candidate-scorer/**: Evaluates the confidence of detected candidates.
- **sequence-resolver/**: Resolves sequential numbering and alphabetization anomalies.
- **region-builder/**: Builds `QuestionRegion` objects containing parent contexts, layouts, and all related candidates.
- **state-machine/**: Processes regions via explicit states (`SEARCHING_QUESTION`, `READING_OPTIONS`, `READING_TABLE`, etc.).
- **option-parser/**: Specialized extraction for multiple-choice options.
- **question-assembler/**: Assembles the final Question object and infers type.
- **validator/**: Split into three tiers: Structural Validation -> Logical Validation -> Semantic Validation.
- **confidence/**: Calculates granular confidence scores.
- **ai-review/**: Manages targeted AI repair for low-confidence data components.
- **tests/**: Includes `fixtures/` with test suites categorized by exam type (e.g., `UPSC`, `SSC`, `JEE`, `NEET`, `CAT`, `Bank`, `University`). Every bug becomes a regression test.

## Advanced Data Models

### 1. Document & Context Models
All parser runs are initialized via `parseDocument(document, config)` rather than hardcoding constants.
- **`ParsedDocument` / `ParsedPage`**: The pipeline operates on pages and documents rather than huge text blobs.
- **`ParserConfig`**: Dictates behaviors like `confidenceThreshold`, `minimumOptionCount`, `enableAIRepair`.
- **`ParserContext`**: Passed to every module to avoid global variables. It bundles `document`, `config`, `debug`, `statistics`, and `cache`.
- **`ParserStatistics`**: Exposes run metrics (Questions Detected, Repaired, Skipped Regions, Average Confidence, Processing Time, Repair Count) for quality evaluation.

### 2. Robust Tokens & Lines
Tokens capture extensive data to support future OCR and layout parsing:
- `originalText`, `normalizedText`, `page`, `line`, `column`, `tokenType`
- Optional: `font`, `boundingBox`

### 3. Expanded QuestionRegion & Candidates
The `QuestionRegion` preserves all context so no data is lost. Supported candidate types are expansive to handle complex layouts:
- `QUESTION_BOUNDARY`, `OPTION`, `OPTION_CONTINUATION`, `ANSWER_KEY`, `EXPLANATION`, `SECTION_HEADING`, `SUBSECTION_HEADING`, `SHARED_PASSAGE`, `TABLE_START`, `TABLE_END`, `IMAGE_REFERENCE`, `QUESTION_CONTINUATION`.

### 4. State Machine Design
The parser operates strictly via defined states:
- `SEARCHING_QUESTION`, `READING_QUESTION_STEM`, `READING_SHARED_PASSAGE`, `READING_OPTIONS`, `READING_TABLE`, `READING_IMAGE_PLACEHOLDER`, `READING_ANSWER_KEY`, `READING_EXPLANATION`, `END_QUESTION`

### 5. Advanced Features Architecture
- **Shared Passages**: Supported via `SharedContext` interface. Questions link to a parent context.
- **Tables**: Supported via `TableRegion`, `TableCell`, and `TableReference`.
- **Images**: Supported via `ImageRegion` and `ImageReference`.

### 6. Granular Confidence & AI Repair
Confidence is tracked independently across `questionBoundary`, `stem`, `options`, `answerKey`, and `explanation`. Overall confidence is calculated dynamically to prevent stale data.
If confidence falls below the threshold, the **AI Review** module sends an `AIRepairRequest` containing:
- `weakComponents`
- `previousQuestion`, `nextQuestion`, `sharedPassage` (Rich Context)
- `rawRegion`
- `validationErrors`
This isolates the repair to specific components while providing enough context without sending the entire paper.

## Debug System

Every parser module MUST record a comprehensive `DebugReport`:
- `moduleName`
- `executionTimeMs`
- `input`, `decision`, `reason`, `output`
- `confidence`
- `rejectedCandidates` (crucial for troubleshooting why a valid option was ignored)
- `warnings`

*Note: This architecture is frozen. Proceed with Phase 1 (Text Normalization & Tokenization) implementation based strictly on these guidelines.*
