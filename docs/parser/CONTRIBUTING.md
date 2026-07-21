# Contributing Guidelines

Future development on the Mindovia PDF Exam Parser must adhere to strict architectural rules. This pipeline is designed to process chaotic enterprise data deterministically.

## Core Directives

1. **Never Redesign Frozen Architecture**
   Phases 0 through 7 (Tokenizer to Assembler) are strictly **frozen**. You may fix bugs within these modules, but you may not alter the data flow, bypass a phase, or rewrite the core logic without extreme justification and a formal architectural review.

2. **Never Bypass Parser Stages**
   Do not introduce shortcuts. For example, do not attempt to detect Option boundaries inside the Text Normalization phase. Every piece of logic must reside in its designated module (Candidates -> Sequences -> Regions -> Events -> Components).

3. **Never Flatten Structured Data Early**
   Irreversible transformations (e.g., merging `FORMULA` and `TEXT` components into a single `stem: string`) must be delayed until Phase 12 (JSON Builder). The Validator, Confidence Engine, and AI Repair modules require raw, structured components to function.

4. **Regressions Are Permanent**
   Every parser failure discovered in production must be converted into a `ground_truth.json` benchmark test before the fix is merged. No bug should ever silently return.

5. **Test Every Detector**
   If you add a new heuristic pattern (e.g., a new Roman Numeral list detector in the Pattern Library), you must write localized unit tests for it.

6. **Preserve Backward Compatibility**
   Modifications to the `ParserResult` or `IntermediateQuestion` interfaces must not break the legacy `ExtractedQuestion` output expected by the Unified Exam Editor frontend.

7. **Document All Decisions**
   If a new Phase is added or a data model is expanded, update `PROJECT_STATE.md`, `ARCHITECTURE.md`, and `DATA_MODELS.md` immediately. The documentation is the definitive source of truth.
