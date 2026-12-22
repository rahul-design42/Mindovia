# Past papers

One JSON file per paper: `papers/<exam>/<branch>/<year>[-set-N].json`, for example `papers/gate/cse/2026-set-1.json` or `papers/upsc/prelims-gs1/2026.json`. Its pictures are in a folder of the same name beside it.
These files are the originals. They are typed from the official PDFs, and nothing in them is guessed.

Check them with `node papers/tools/check.js` (all) or `node papers/tools/check.js <file>` (one).

## A paper

| Field | Meaning |
|---|---|
| `schemaVersion` | `"1.0"` |
| `id` | `gate-cse-2026-set-1`, the path with dashes |
| `exam`, `branch`, `year`, `set` | `"GATE"`, `"CSE"`, `2026`, `1` (`null` when there was one paper) |
| `title`, `language`, `durationMinutes`, `totalMarks`, `totalQuestions` | As printed |
| `instructions` | `string[]`: rules and regulations shown before starting (duration, marking scheme, negative marking, question types, section choice, exam-specific rules) |
| `source` | `{ "site", "file", "answerKey" }`. `answerKey` is `"official"`, `"provisional"` (official, but not final yet), `"missing"`, or `"none"` for written papers, which have no key. `keySite` says where the key was found when that is another site |
| `passages` | `[{ "id": "p1", "text", "image"? }]`: a text shared by several questions (common data, linked questions) |
| `sections` | `[{ "title", "instruction"?, "attempt"?, "questions": [] }]`, in the printed order. `attempt: 1` means the candidate chooses that many of the questions, all of equal marks |

## A question

| Field | Meaning |
|---|---|
| `number` | As printed. It may start again in each section |
| `part` | `"a"`, `"b"` when a printed question has parts with their own marks: one entry for each part |
| `type` | `SINGLE_CORRECT`, `MULTIPLE_CORRECT`, `NUMERIC` or `DESCRIPTIVE` (a written answer; `answer` is `null`) |
| `wordLimit` | `150`, for written answers when printed |
| `text` | The question |
| `image` | File name of its diagram, only when it has one |
| `options` | `{ "A": "…", "B": "…" }`; none for `NUMERIC` and `DESCRIPTIVE`. An option that is only a picture is left out here and named in `optionImages` |
| `optionImages` | `{ "A": "q2-a.png" }`, only when options are pictures |
| `answer` | `"B"`, `"A,C"`, a number `"9.8"` or a range `"9.7,9.9"`. `null` when there is no official answer |
| `alsoAccepted` | `["D"]`, `["4.0,4.1"]`: further answers the official key accepts, each for full marks |
| `cancelled` | `true` when the official key gives marks to all (GATE) or drops the question from scoring (UPSC); `answer` is then `null` |
| `marks`, `negativeMarks` | As printed. Usually 0.33 or 0.67 for single-answer questions (0.25 or 0.5 in some GATE years; UPSC takes a third: 0.67 of 2, 0.83 of 2.5), 0 for the others |
| `subject`, `topic` | Ours, not printed |
| `passage` | The `id` of its passage |
| `note` | Anything a person should look at: an unclear scan, a printing mistake, two accepted ranges |

## Writing

- **Formulas** go between `$` signs in LaTeX: `$\frac{n^2}{2}$`. On a line of their own: `$$…$$`. The app draws them.
- **Tables** are `$$\begin{array}{|c|c|}\hline … \end{array}$$`, with words inside `\text{}`.
- **Code** goes between lines of three backticks, with its indentation. There are no formulas inside it.
- A dollar sign that is not a formula is written `\$` in text. In code it stays as it is.
- Lists, such as statements I, II and III, have one line each (`\n`).
