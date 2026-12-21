# Quiz JSON formats

All indexes are zero-based. A quiz contains a top-level `questions` array.

- `single_select`: `options: string[]`, `correctAnswer: number`.
- `multi_select`: `options: string[]`, `correctAnswers: number[]`; exact-set scoring.
- `matching`: `pairs: [{ "left": string, "right": string }]`, `correctMapping: number[]`; each mapping value is the right-item index for that left row.
- `assertion_reason`: `assertion: string`, `reason: string`, `options: string[4]`, `correctAnswer: 0|1|2|3`. Choice order: both true and R explains A; both true but R does not explain A; A true/R false; A false/R true.
- `fill_blank`: `correctText: string`, optional `acceptableAnswers: string[]`.
- `true_false`: `options: ["True","False"]`, `correctAnswer: 0|1`.

MathJax TeX is supported in question text, options, Assertion, Reason and explanation. Use `\\(x^2+y^2=z^2\\)` inline and `\\[\\frac{a}{b}=c\\]` for display math. Dollar delimiters are also enabled.

See `examples/mixed-question-types.json` for a complete quiz.
