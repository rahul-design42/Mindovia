# Project State

## Why Does This Parser Exist?
The Mindovia PDF Exam Parser exists to solve one of the most notoriously difficult problems in EdTech: extracting perfectly structured, semantic exam data (questions, options, explanations, formulas, tables, and images) from chaotic, unstructured PDF documents. 

## What Problem is it Solving?
Traditional exam parsers rely on monolithic regex scripts. These approaches fail catastrophically when encountering:
- Multi-column layouts
- Floating images and complex nested tables
- Inline LaTeX and block formulas
- Variations in numbering styles across different institutions (e.g., UPSC vs. JEE vs. University exams)

By treating a PDF as a physical coordinate space rather than a flat string of text, this parser aims to extract data with absolute fidelity without destroying mathematical formatting or document structure.

## Long-Term Vision
The vision is a fully autonomous, production-grade parser pipeline capable of ingesting raw PDFs, structurally assembling the components, mathematically validating confidence thresholds, and utilizing an isolated AI Repair module to patch anomalies before handing off an immaculate `ExtractedQuestion` array to the Unified Exam Editor.

## Current Development Status
- **Status:** **Architecture Frozen** (Core Pipeline)
- **Current Phase:** Phase 8A (Parser Playground & Debug Infrastructure)
- **Last Completed Milestone:** Phase 7 (Question Assembler & Pipeline Orchestrator)
- **Next Milestone:** Phase 8A & 8B (Playground, Benchmarking Framework, and Regression Testing)
- **Current Accuracy:** `[Placeholder - Awaiting Benchmark Phase]`

## Completed Modules
- Phase 0: Text Extraction & Normalization
- Phase 1: Coordinate-aware Tokenizer
- Phase 2: Candidate Detector
- Phase 3: Candidate Scorer
- Phase 4: Sequence Resolver
- Phase 5: O(n) Region Builder
- Phase 6A: Event Generator
- Phase 6B: Declarative State Machine & Component Builder
- Phase 7: Question Assembler & Orchestrator Pipeline

## Pending Modules
- Phase 8: Playground & Benchmarking Framework
- Phase 9: Validator & Question Type Classifier
- Phase 10: Confidence Engine
- Phase 11: AI Repair Module
- Phase 12: JSON Builder & Final API Serialization

## Important Design Decisions
1. **Granular Confidence Propagation:** Every single token, candidate, sequence, and component retains a mathematical confidence score (0.0 to 1.0) derived from spatial heuristics and sequence patterns. This eliminates "black box" failures.
2. **Delayed Flattening (Non-Destructive):** Options, stems, and explanations are not flattened into strings during assembly. They are preserved as hierarchical `Component[]` trees (`IntermediateQuestion`), allowing downstream AI to inspect the original structure.
3. **Event-Driven State Machine:** Hardcoded regex boundaries were abandoned in favor of an event stream. The `TransitionEngine` maps states and incoming structural events (`OPTION_START`, `FORMULA`) to declarative actions (`APPEND_TO_ACTIVE`, `START_NEW_OPTION`).
4. **Coordinate-Based Extraction:** Substrings are never used. The parser relies strictly on absolute `page`, `line`, and `column` tokens to slice text cleanly.

## Known Limitations
- The parser currently defers question classification (`SINGLE_CORRECT`, `MULTIPLE_CORRECT`) to `UNKNOWN`, pending the upcoming Validator module.
- `IMAGE` and `TABLE` layout boundary intersections are mocked; full visual coordinate processing is required for complete extraction.

## Developer Notes
The architecture from Phase 1 through 7 is strictly **FROZEN**. Do not alter the core pipeline structures, tokenization strategies, or state machine transitions without opening an architectural review. Any future improvements must be measured scientifically via the Benchmarking Framework (Phase 8B).
