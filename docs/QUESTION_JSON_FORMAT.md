# Quiz JSON formats

All indexes are zero-based. A quiz contains a top-level `questions` array.

- `single_select`: `options: string[]`, `correctAnswer: number`.
- `multi_select`: `options: string[]`, `correctAnswers: number[]`; exact-set scoring.
- `matching`: `pairs: [{ "left": string, "right": string }]`, `correctMapping: number[]`; each mapping value is the right-item index for that left row.
- `assertion_reason`: `assertion: string`, `reason: string`, `options: string[4]`, `correctAnswer: 0|1|2|3`. Choice order: both true and R explains A; both true but R does not explain A; A true/R false; A false/R true.
- `fill_blank`: `correctText: string`, optional `acceptableAnswers: string[]`.
- `true_false`: `options: ["True","False"]`, `correctAnswer: 0|1`.

## Standard math formatting (MathJax)

Quizly now uses standard MathJax TeX delimiters without custom fraction rewriting. Write valid LaTeX exactly as shown below.

**JSON rule:** JSON strings require every LaTeX backslash to be escaped. Therefore, use **two backslash characters** in the JSON file to represent one backslash after JSON parsing.

- Inline math: `\\( ... \\)`
- Display math: `\\[ ... \\]`
- Fraction: `\\frac{1}{2}`
- Power: `x^{2}`
- Square root: `\\sqrt{9}`

### Complete fraction question example

```json
{
  "id": 94,
  "type": "single_select",
  "question": "यदि \\(\\frac{1}{2} + \\frac{1}{4}\\) का मान निकालें, तो परिणाम क्या होगा?",
  "options": [
    "\\(\\frac{3}{4}\\)",
    "\\(\\frac{1}{4}\\)",
    "\\(\\frac{1}{2}\\)",
    "\\(1\\)"
  ],
  "correctAnswer": 0,
  "explanation": "समान हर करने पर \\(\\frac{2}{4} + \\frac{1}{4} = \\frac{3}{4}\\)।"
}
```

**Do not** write `frac12`, `frac{1}{2}` without the leading backslash, or a single unescaped backslash in JSON. Do not rely on automatic conversion of plain `1/2`; use `\\(\\frac{1}{2}\\)` when you want a mathematical fraction.

See `examples/mixed-question-types.json` for a complete quiz.
