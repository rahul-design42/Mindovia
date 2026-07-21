# AI Repair Plan (Phase 11)

The AI Repair module is the fail-safe layer of the parser pipeline. It leverages Large Language Models (LLMs) to intelligently patch extraction errors, fix broken OCR formatting, and resolve structural anomalies that deterministic logic cannot safely handle.

## Philosophy
**AI is a scalpel, not a sledgehammer.**
Traditional AI parsing sends an entire PDF or a massive raw text string to an LLM, resulting in hallucinations, extreme latency, and API cost explosions. Our parser uses deterministic geometric logic for 95% of the extraction, invoking AI *only* for the remaining 5%.

## Goals
- Repair localized typos, OCR garble, and broken math formatting within a single component.
- Infer missing option markers if the deterministic pipeline detected a structural gap (e.g., Option A, B, and D were found, but C was absorbed into B).
- Format descriptive answers elegantly.

## Non-Goals
- **Do not send the whole paper.**
- Do not ask the AI to determine the start and end boundaries of a question.
- Do not ask the AI to invent answers.

## Execution Workflow
1. **Threshold Trigger:** The Confidence Engine (Phase 10) evaluates every `IntermediateQuestion`. If a component or the question sequence falls below the `confidenceThreshold` (e.g., < 0.85), it is flagged for repair.
2. **Targeted Payload:** The AI Repair module looks at the `assemblyTrace` of the flagged `IntermediateQuestion`. It isolates the exact `Q12-C1` component IDs that are failing.
3. **Context Injection:** The LLM is provided *only* the raw text of the failing components, along with specific instructions (e.g., "This text block is supposed to be Option C. Fix the math formatting.").
4. **Reintegration:** The AI returns the cleaned text, which replaces the raw text in the specific `Component` before final JSON flattening.
