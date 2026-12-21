# Quiz JSON formats

All indexes are zero-based. A quiz contains a top-level `questions` array.

- `single_select`: `options: string[]`, `correctAnswer: number`.
- `multi_select`: `options: string[]`, `correctAnswers: number[]`; exact-set scoring.
- `matching`: `pairs: [{ "left": string, "right": string }]`, `correctMapping: number[]`; each mapping value is the right-item index for that left row.
- `assertion_reason`: `assertion: string`, `reason: string`, `options: string[4]`, `correctAnswer: 0|1|2|3`. Choice order: both true and R explains A; both true but R does not explain A; A true/R false; A false/R true.
- `fill_blank`: `correctText: string`, optional `acceptableAnswers: string[]`.
- `true_false`: `options: ["True","False"]`, `correctAnswer: 0|1`.

## Math and fractions

MathJax is supported in question text, options, Assertion, Reason, hints and explanations.

**JSON escaping rule: use exactly two backslashes (`\\`) in the JSON source wherever you need one LaTeX backslash.** JSON parsing turns the pair into one backslash for MathJax.

- Inline math: `\\(\\frac{1}{2} + \\frac{1}{4}\\)`
- Display math: `\\[\\frac{3}{4} = 0.75\\]`
- Powers: `\\(x^{2}\\)`

Standalone numeric fractions such as `1/2` are also automatically rendered as stacked fractions. To avoid ambiguity in dates, write dates with hyphens (for example, `21-12-2026`).

### Complete fraction question example

```json
{
  "id": 94,
  "type": "single_select",
  "question": "What is \\(\\frac{1}{2} + \\frac{1}{4}\\)?",
  "options": [
    "\\(\\frac{3}{4}\\)",
    "\\(\\frac{1}{4}\\)",
    "\\(\\frac{1}{2}\\)",
    "1/4"
  ],
  "correctAnswer": 0,
  "explanation": "Make the denominators equal: \\(\\frac{2}{4} + \\frac{1}{4} = \\frac{3}{4}\\)."
}
```

See `examples/mixed-question-types.json` for a complete quiz.
