# Parser Development Roadmap

The development of the Mindovia PDF Exam Parser is divided into strict, isolated phases. No phase should be bypassed.

## Completed Phases
- [x] **Phase 0: Extraction & Normalization** - Text extraction and string sanitization.
- [x] **Phase 1: Tokenizer** - Coordinate-aware lexing.
- [x] **Phase 2: Candidate Detector** - Multi-pattern anchor detection.
- [x] **Phase 3: Candidate Scorer** - Contextual confidence scoring.
- [x] **Phase 4: Sequence Resolver** - Logical sequence graphing and orphan resolution.
- [x] **Phase 5: Region Builder** - O(n) physical boundary mapping.
- [x] **Phase 6A: Event Generator** - Token-slicing and line classification.
- [x] **Phase 6B: State Machine** - Declarative component building.
- [x] **Phase 7: Question Assembler** - Hierarchical component grouping into `IntermediateQuestion`.

*Note: The architecture from Phase 0 to Phase 7 is now FROZEN. No further architectural rewrites are permitted in these modules.*

## Current Phases
- [ ] **Phase 8A: Parser Playground** - An internal visual inspector, debug tool, pipeline viewer, and performance dashboard to view every stage of the `ParserPipeline` execution.
- [ ] **Phase 8B: Benchmark & Regression Framework** - Ground-truth datasets, automatic JSON comparison, accuracy metrics, and the automated regression runner.

## Future Phases
- [ ] **Phase 9: Validator & Question Type Classifier** - Semantic validation of the `IntermediateQuestion` to determine exact question types (`SINGLE_CORRECT`, `MULTIPLE_CORRECT`) and flag logical inconsistencies.
- [ ] **Phase 10: Confidence Engine** - A mathematical aggregation layer that computes the final confidence score for a question based on its stem, options, tables, and sequence metadata.
- [ ] **Phase 11: AI Repair Module** - Targeted LLM integration that receives *only* weak or broken `Component[]` trees (never the whole document) and optimizes/repairs them based on `assemblyTrace` logs.
- [ ] **Phase 12: JSON Builder** - The final serialization phase that flattens the hierarchical `IntermediateQuestion` into the production API `ExtractedQuestion` format.
- [ ] **Phase 13: Editor Integration** - Seamless handoff to the Unified Exam Editor frontend for final human review.
