# Changelog

All notable changes to the Mindovia PDF Exam Parser will be documented in this file.

## [1.0.0-architecture-freeze] - Current State
### Added
- **Phase 0-7 Complete Architecture Freeze:** The core semantic and physical extraction pipeline is locked.
- **ParserPipeline Orchestrator:** Introduced a single-source-of-truth class that executes all modules and outputs a massive `ParserResult` diagnostic object.
- **IntermediateQuestion Model:** Swapped destructive string-flattening for a hierarchical, component-preserving data model.
- **Component IDs & Assembly Tracing:** Added `Q12-C1` deterministic IDs and `assemblyTrace` payloads for AI repair integration.
- **Independent Line Classifiers:** Decoupled `FORMULA`, `TABLE`, `IMAGE`, and `EXPLANATION` detection out of the Event Generator into independent modules.
- **O(1) Transition Engine:** Optimized the declarative State Machine transition table for high-performance enterprise document parsing.
- **Granular Confidence:** Implemented universal confidence scoring (0.0 to 1.0) attached to every Candidate, Event, and Component block.

### Changed
- Replaced monolithic regex loops with a coordinate-based Tokenizer and an Event-driven State Machine.
- Renamed `STEM` components to `TEXT` for semantic accuracy within option arrays.
- Reworked `assembler/index.ts` to defer Question Type classification to the Validator module.

### Future Work
- **Phase 8A:** Develop the Parser Playground React UI.
- **Phase 8B:** Establish the Benchmarking & Regression Framework.
