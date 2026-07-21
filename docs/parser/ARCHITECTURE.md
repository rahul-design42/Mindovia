# Parser Architecture

This document describes the high-level architecture, design philosophy, and module flow of the Mindovia PDF Exam Parser.

## Parser Philosophy
1. **Non-Destructive Pipeline:** Data is never flattened or destructively modified early in the pipeline. Complex data types (Formulas, Tables, Images) remain structurally distinct until the absolute end of the process.
2. **Granular Confidence:** Every structural decision is scored. From a single Option Marker detection to the complete assembled question, confidence scores propagate upward. Ambiguity is never silently ignored; it is quantified for the AI Repair module.
3. **Physical Before Semantic:** We rely on document coordinates (`page`, `line`, `column`) rather than string-matching (`indexOf`, `substring`). The document is a geometric space first, and text second.
4. **Event-Driven Extraction:** Extraction is not handled by monolithic loops. The document is converted into a stream of semantic events (`ParserEvent`), which a declarative Transition Engine consumes to build components.

## Data Flow & Pipeline
The architecture operates as a strictly forward-moving pipeline orchestrated by the `ParserPipeline` class.

`Document` → `Tokens` → `Candidates` → `Scored Sequences` → `Regions` → `Events` → `Components` → `IntermediateQuestion`

## Core Architectural Modules

### 1. Tokenizer
Breaks raw normalized text into a multi-dimensional array of `Line` and `Token` objects, preserving absolute document coordinates for every word, punctuation mark, and symbol.

### 2. Candidate Detection & Scoring Engine
Independent detectors (Question, Option, Explanation) scan the token stream using regex and spatial heuristics to flag potential structural anchors (`Candidate`). The Scorer evaluates these candidates contextually (e.g., an Option `B)` is scored higher if `A)` physically preceded it).

### 3. Sequence Resolver
Graphs the Scored Candidates to find logical chains (e.g., Q1 → Q2 → Q3) and resolves orphaned or conflicting candidates into a single unbroken timeline (`ResolvedSequence[]`).

### 4. Region Builder
An `O(n)` constant-time boundary mapper that converts resolved logical sequences into physical document bounding boxes (`QuestionRegion`), defining the exact lines and pages a question owns.

### 5. Event Generator
Acts as the bridge between the physical and the semantic. It slices the token arrays within a `QuestionRegion` and funnels them through Line Classifiers to emit a stream of `ParsedEvent` objects (e.g., `OPTION_START`, `TEXT`, `FORMULA`).

### 6. State Machine (Transition Engine)
A declarative, table-driven engine that consumes `ParsedEvent` streams. Based on the `ParserState` (e.g., `READING_OPTIONS`), it executes transition actions mapped in `transition-table.ts`. 

### 7. Component Builder
Invoked by the State Machine, this polymorphic builder generates discrete blocks of content (`STEM`, `OPTION`, `EXPLANATION`, `FORMULA`). It handles multiline appends and tracks explicit `Q12-C1` style component IDs for granular AI repair tracing.

### 8. Question Assembler
The final structural grouper. It takes the flat `Component[]` array and maps it into a hierarchical `IntermediateQuestion` tree, preserving the exact sequence of sub-components within the stem, options, and explanations.

## Module Dependencies
- The pipeline is **unidirectional**. Modules never invoke upstream modules.
- The `ParserContext` serves as the global context bus, carrying configuration, cache, and a unified `DebugReport[]` log. No module mutates another module's state.
