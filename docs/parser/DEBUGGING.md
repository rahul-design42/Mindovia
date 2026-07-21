# Debugging & Inspector Infrastructure

This document outlines the debugging tools and UI available for parser development, specifically focusing on Phase 8A: Parser Playground.

## The Parser Playground
The Parser Playground is an internal, developer-only React screen designed exclusively for visually inspecting the parser pipeline. **It is intentionally excluded from production builds and the standard Admin navigation stack.**

### Key Features
1. **Upload & Execute:** A drag-and-drop interface to ingest a PDF and run it through the `ParserPipeline` orchestrator.
2. **Pipeline Inspector (Right Panel):** An accordion-style viewer that allows developers to step through every intermediate array returned in the `ParserResult`:
   - `Tokens`
   - `Candidates`
   - `Sequences`
   - `Regions`
   - `Events`
   - `Components`
   - `IntermediateQuestions`
3. **Region Viewer:** Clicking a specific region dumps its physical metadata (page span, line bounds, text blocks) and its associated `SequenceWarning` array.
4. **Component Hierarchy Viewer:** Displays the `IntermediateQuestion` in its native hierarchical form (Stem components, Option components) without flattening.

## Debug Reports (Logging)
The `ParserContext.debug` array is a continuous, structured log stream attached to the `ParserResult`.
Every module emits a `DebugReport` upon completion, containing:
- `moduleName`
- `executionTimeMs`
- `input` & `decision` summaries
- `confidence` metrics
- `warnings`

In the Parser Playground, the **Debug Viewer** allows developers to filter these logs by Module (e.g., Tokenizer, State Machine) or specific Question ID, enabling instantaneous isolation of parser anomalies.

## Replay Mode
The playground supports stepping through the execution chronologically. A developer can halt execution after the `Sequence Resolver`, inspect the graph, and understand exactly why a region boundary was drawn incorrectly before the `State Machine` ever receives the text.
