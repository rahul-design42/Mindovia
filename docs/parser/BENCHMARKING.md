# Benchmarking Framework (Phase 8B)

The objective of the benchmarking framework is to introduce scientific, repeatable measurement to the parser architecture. We must rely on real parser failures and empirical evidence, not assumptions.

## Golden Rule
**Never generate synthetic benchmark PDFs.** All tests must be executed against real-world exam papers.

## Benchmark Folder Structure
```text
docs/
  parser/
    tests/
      benchmark/
        UPSC/
          2022_prelims/
            original.pdf
            ground_truth.json
            output_v1.json
        JEE/
        NEET/
        SSC/
```

## Ground Truth JSON Format
A meticulously hand-verified JSON file representing the absolute perfect extraction of the PDF.
Each expected question must include:
- `Question Number`
- `Stem`
- `Options`
- `Correct Answer` (if applicable)
- `Section` / `Subsection`
- `Question Type`
- `Shared Passage`
- `Images` / `Tables`

## Automated Comparison Workflow
1. **Real PDF Execution:** The pipeline ingests the `original.pdf`.
2. **Parser Output:** The pipeline emits the final structured objects.
3. **Diff Tool:** The automated runner recursively compares the Parser Output against the `ground_truth.json`.
4. **Accuracy Metrics Generation:** The runner outputs granular accuracy scores (e.g., Boundary Accuracy, Option Marker Accuracy, Missed Questions, Duplicate Questions).

## The Regression Cycle
If a bug is discovered in the parser during production:
1. Obtain the failing PDF.
2. Manually construct the `ground_truth.json` for the failing section.
3. Add the PDF and JSON to the benchmark directory.
4. Run the benchmark to verify the failure.
5. Fix the parser pipeline.
6. Verify the benchmark now passes.

**No bug should ever reappear once fixed.** This regression testing framework guarantees permanent forward momentum.
