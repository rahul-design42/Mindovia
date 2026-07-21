# Parser Modules

This document details the responsibilities, inputs, and outputs of every major module in the parser pipeline.

---

## Tokenizer (`modules/exam/parser/tokenizer`)
- **Purpose**: Converts normalized text into coordinate-mapped arrays. Acts as a lexer, retaining punctuation and mathematical symbols.
- **Input**: `NormalizedText`, `pageNumber`
- **Output**: `Line[]` (containing `Token[]`)
- **Responsibilities**: Assigning absolute line and column indices to every character block, ensuring the spatial integrity of the PDF is preserved in memory.

---

## Candidate Detector (`modules/exam/parser/candidate-detector`)
- **Purpose**: Scans the token stream for structural anchors using independent line detectors.
- **Input**: `Line[]`, `ParserContext`
- **Output**: `Candidate[]`
- **Responsibilities**: Executing Question, Option, Passage, and Answer Key regex and heuristic pattern matching. It does not decide if a candidate is valid, it only flags possibilities.

---

## Candidate Scorer (`modules/exam/parser/candidate-scorer`)
- **Purpose**: Evaluates candidate validity based on local contextual heuristics.
- **Input**: `Candidate[]`, `ParserContext`
- **Output**: `ScoredCandidate[]`
- **Responsibilities**: Adjusting the 0.0-1.0 confidence score. For example, penalizing an Option `D)` if no Option `C)` was detected in the vicinity.

---

## Sequence Resolver (`modules/exam/parser/sequence-resolver`)
- **Purpose**: Resolves the noisy graph of Scored Candidates into a single linear timeline.
- **Input**: `ScoredCandidate[]`, `ParserContext`
- **Output**: `ResolvedSequence[]`
- **Responsibilities**: Establishing logical chains (Q1 -> Q2 -> Q3), adopting orphan options into the nearest valid question sequence, and emitting structural `SequenceWarning`s.

---

## Region Builder (`modules/exam/parser/region-builder`)
- **Purpose**: Maps logical sequences back to physical document bounding boxes.
- **Input**: `ResolvedSequence[]`, `ParserContext`
- **Output**: `QuestionRegion[]`
- **Responsibilities**: Operating in O(n) time to determine exactly which start/end lines on which pages "belong" to a single question block.

---

## Event Generator (`modules/exam/parser/state-machine/event-generator.ts`)
- **Purpose**: Translates physical line tokens into a semantic event stream.
- **Input**: `QuestionRegion`, `ParserContext`
- **Output**: `ParsedEvent[]`
- **Responsibilities**: Slicing the exact token boundaries (without `substring`) and piping them through Line Classifiers (`formula.ts`, `table.ts`) to emit `TEXT`, `OPTION_START`, or `FORMULA` events.

---

## Transition Engine (`modules/exam/parser/state-machine/transition-engine.ts`)
- **Purpose**: Manages the declarative state changes of the parser.
- **Input**: `ParsedEvent[]`, `ParserState`
- **Output**: Commands dispatched to `ComponentBuilder`
- **Responsibilities**: Looking up the `TRANSITION_TABLE` (O(1) map) and executing actions (`APPEND_TO_ACTIVE`, `START_NEW_OPTION`) based on current state and incoming events.

---

## Component Builder (`modules/exam/parser/state-machine/component-builder.ts`)
- **Purpose**: Constructs discrete, polymorphic content blocks.
- **Input**: Actions from `TransitionEngine`
- **Output**: `Component[]`
- **Responsibilities**: Maintaining the active append buffer, generating deterministic `Q12-C1` IDs, and preserving granular confidence scores per block.

---

## Question Assembler (`modules/exam/parser/assembler`)
- **Purpose**: Groups a linear array of components into a hierarchical question model.
- **Input**: `QuestionRegion`, `Component[]`, `ParserContext`
- **Output**: `IntermediateQuestion`
- **Responsibilities**: Funneling components into `stemComponents`, `options`, and `explanationComponents`. Defers type classification to the Validator. Emits an `assemblyTrace` for AI repair operations.
