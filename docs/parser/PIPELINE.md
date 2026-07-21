# The Parser Pipeline

The Mindovia PDF Exam Parser operates on a strict, unidirectional pipeline. The orchestrator (`ParserPipeline` class) is the single source of truth, ensuring the execution flow remains deterministic.

## Pipeline Flowchart

```mermaid
graph TD
    A[Raw PDF] --> B[Phase 0: Extraction & Normalization]
    B --> C[Phase 1: Tokenizer]
    C --> D[Phase 2: Candidate Detection]
    D --> E[Phase 3: Candidate Scoring]
    E --> F[Phase 4: Sequence Resolution]
    F --> G[Phase 5: Region Building]
    G --> H[Phase 6A: Event Generator]
    H --> I[Phase 6B: Transition Engine & Component Builder]
    I --> J[Phase 7: Question Assembler]
    J --> K[IntermediateQuestion Output]
    
    K -.-> L[Phase 9: Validator & Classifier]
    L -.-> M[Phase 10: Confidence Engine]
    M -.-> N[Phase 11: AI Repair Module]
    N -.-> O[Phase 12: JSON Builder]
```

## Stage Transitions

1. **Extraction → Tokenization**: Raw extracted text strings are cleaned (ligatures resolved, invisible characters stripped) and sliced into coordinate-rich `Line` and `Token` objects.
2. **Tokens → Candidates**: Independent regex/heuristic detectors scan the tokens to emit raw `Candidate` anchors (like Question Numbers or Option Markers).
3. **Candidates → Scored Candidates**: The pipeline mathematically evaluates the candidates, raising or lowering confidence based on logical sequence patterns.
4. **Scored Candidates → Resolved Sequences**: Conflicting candidates are pruned. Valid candidates are grouped into a linear timeline (`ResolvedSequence`).
5. **Sequences → Regions**: The logical timeline is translated back into physical document bounds, establishing the exact start and end coordinate lines for each question.
6. **Regions → Components**: The region's tokens are streamed as `ParsedEvent`s into the State Machine, which emits discrete `Component` blocks (`TEXT`, `FORMULA`, `OPTION`).
7. **Components → IntermediateQuestion**: The flat array of components is hierarchically grouped into stems, options, and explanations, preserving all granular metadata and emitting an `assemblyTrace`.
8. *(Future)* **IntermediateQuestion → AI Repair**: Low-confidence components are pinpointed via their `assemblyTrace` and dispatched to an LLM for localized repair.
9. *(Future)* **Repair → JSON Builder**: The repaired hierarchical tree is definitively flattened into the API-compliant string formats.
