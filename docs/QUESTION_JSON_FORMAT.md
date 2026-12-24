# QuizForge / Quizly Question JSON Format

This is the compact technical reference for the JSON accepted by the current website. For AI authoring, quality rules, examples, and a copy-ready generation instruction, see [AI_QUESTION_AUTHORING_GUIDE.md](AI_QUESTION_AUTHORING_GUIDE.md).

## Root object

A quiz is one JSON object with a required non-empty `title` and non-empty `questions` array. Recommended metadata:

```json
{
  "schemaVersion": "1.1",
  "title": "Quiz title",
  "subject": "General Knowledge",
  "difficulty": "Medium",
  "language": "Hindi",
  "config": {
    "timerMinutes": 30,
    "negativeMarking": true,
    "negativeMarkValue": 0.25
  },
  "aiGeneratedDisclaimer": true,
  "questions": []
}
```

Optional root fields used by the app/library include `id`, `createdAt`, `updatedAt`, `source`, and folder/library metadata. Do not add arbitrary metadata unless a workflow requires it. `aiGeneratedDisclaimer` is a boolean: true marks an AI-generated batch; false or omitted does not.

## Shared question fields

- `id`: unique string or number within the quiz (recommended).
- `type`: required supported type.
- `question`: required non-empty string.
- `explanation`: optional string; strongly recommended.
- `topic`, `difficulty`: optional strings.

All option and matching indexes are zero-based.

## Supported types

| type | Required type-specific fields | Answer representation |
|---|---|---|
| `single_select` | `options: string[]` (at least 2) | `correctAnswer: integer` |
| `true_false` | `options: ["True","False"]` | `correctAnswer: 0 or 1` |
| `multi_select` | `options: string[]` (at least 2) | `correctAnswers: integer[]` (non-empty; exact-set scoring) |
| `matching` | `pairs: {left:string,right:string}[]` (at least 2) | `correctMapping: integer[]`; index i maps left row i to right-list index |
| `match_following` | Same as `matching`; legacy alias accepted in multiple render/score paths | Same as `matching`; prefer `matching` for new content |
| `assertion_reason` | `assertion:string`, `reason:string`, fixed four-item `options:string[]` | `correctAnswer: 0..3` |
| `fill_blank` | `correctText:string`; optional `acceptableAnswers:string[]` | Text answer |

### Fixed Assertion & Reason option order

Use these exact labels and this exact order:

1. Both A and R are true, and R explains A
2. Both A and R are true, but R does not explain A
3. A is true, but R is false
4. A is false, but R is true

The `correctAnswer` index is zero-based (0 through 3).

### Matching mapping example

For three left rows, `correctMapping: [2, 0, 1]` means left row 0 matches right item 2, left row 1 matches right item 0, and left row 2 matches right item 1. The array length must equal `pairs.length`; every index must be in range.

## MathJax / LaTeX

Use standard MathJax delimiters:

- Inline: `\\( ... \\)`
- Display: `\\[ ... \\]`
- Fraction: `\\frac{1}{2}`
- Root: `\\sqrt{9}`
- Exponent: `x^{2}`

JSON requires escaped backslashes. For example:

```json
{
  "question": "यदि \\(\\frac{1}{2}+\\frac{1}{4}\\) का मान निकालें?",
  "options": ["\\(\\frac{3}{4}\\)", "\\(\\frac{1}{4}\\)", "\\(\\frac{1}{2}\\)", "\\(1\\)"],
  "correctAnswer": 0
}
```

## Validation notes from the website

The current saved-quiz validator checks for a title, non-empty questions, non-empty question text, valid assertion/reason fields, valid multi-select indexes, valid matching arrays, and structurally valid options when present. Other workflows may validate additional fields. Passing a minimal validator is not a guarantee that a quiz is logically correct or that every import path will accept malformed data. Follow the stricter schemas in this document.

See [../examples/mixed-question-types.json](../examples/mixed-question-types.json) for a parseable sample quiz.