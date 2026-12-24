# AI Question Authoring Guide for QuizForge

This document is the authoritative authoring contract for AI systems that generate quizzes for QuizForge/Quizly. The goal is to produce valid JSON that the current website can import, save, render, score, review, and use in multiplayer.

## Non-negotiable output rules

1. Return **one valid JSON object only** when asked to generate a quiz. Do not wrap it in Markdown fences and do not add commentary before or after it.
2. Use double quotes for JSON keys and string values. No trailing commas, comments, JavaScript expressions, or `undefined` values.
3. The root object must contain a non-empty `title` and a non-empty `questions` array.
4. Use only the supported question types documented below. Do not invent new type names or field names.
5. All answer indexes are **zero-based**. The first option/pair is index 0.
6. Every question must have a unique `id` within the quiz. Integer IDs are recommended.
7. Include exactly one correct answer for single-choice questions. Ensure the answer key matches the actual correct option after final option ordering.
8. Write accurate, unambiguous questions. Do not fabricate facts, dates, statistics, quotations, sources, or exam claims. If the requested source material is insufficient, say so rather than guessing.
9. Avoid duplicate or near-duplicate questions within the same quiz. Vary the tested concept and cognitive skill.
10. Never put the correct answer in the question text or explanation in a way that gives away the answer before responding.

## Root quiz object

| Field | Type | Required | Meaning |
|---|---|---:|---|
| `title` | string | Yes | Display title of the quiz |
| `questions` | array | Yes | One or more question objects |
| `subject` | string | Recommended | Subject/category |
| `difficulty` | string | Optional | e.g. Easy, Medium, Hard |
| `language` | string | Optional | e.g. Hindi, English, Hinglish |
| `schemaVersion` | string | Optional | Use `1.1` for authored examples |
| `config` | object | Optional | Test settings |
| `createdAt` | ISO-8601 string | Optional | Creation timestamp |
| `source` | string | Optional | e.g. manual, generated |
| `aiGeneratedDisclaimer` | boolean | Optional | Set true only when the batch is AI-generated |

### Config

```json
{
  "timerMinutes": 30,
  "negativeMarking": true,
  "negativeMarkValue": 0.25
}
```

Use a non-negative number for timerMinutes and negativeMarkValue. Set negativeMarking to a JSON boolean. A zero timer means no timer.

## Common question fields

| Field | Type | Required | Meaning |
|---|---|---:|---|
| `id` | string or number | Recommended | Unique question identifier |
| `type` | string | Yes | One of the supported types below |
| `question` | string | Yes | Prompt/instruction shown to the learner |
| `explanation` | string | Recommended | Clear solution or reasoning shown during review |
| `topic` | string | Recommended | Narrow topic/subtopic |
| `difficulty` | string | Optional | Easy, Medium, or Hard |
| `image` | string | Optional | Only include if the application has a valid supported image URL for it |

Keep question text, options, matching values, and explanations as strings. The renderer can display Hindi/English text and MathJax TeX.

## Supported question types

### 1. Single choice — `single_select`

Use for one correct option.

```json
{
  "id": 1,
  "type": "single_select",
  "question": "भारत का संविधान कब लागू हुआ?",
  "options": ["15 अगस्त 1947", "26 जनवरी 1950", "26 नवम्बर 1949", "2 अक्टूबर 1950"],
  "correctAnswer": 1,
  "explanation": "भारतीय संविधान 26 जनवरी 1950 को लागू हुआ।",
  "topic": "भारतीय संविधान"
}
```

- `options` must be an array with at least two entries; four options are preferred for exam MCQs.
- `correctAnswer` is the zero-based index of exactly one correct option.
- Avoid options that overlap or allow multiple defensible answers.

### 2. True/False — `true_false`

```json
{
  "id": 2,
  "type": "true_false",
  "question": "छत्तीसगढ़ 1 नवम्बर 2000 को राज्य बना।",
  "options": ["True", "False"],
  "correctAnswer": 0,
  "explanation": "छत्तीसगढ़ का गठन 1 नवम्बर 2000 को हुआ।",
  "topic": "छत्तीसगढ़ सामान्य ज्ञान"
}
```

Use exactly the two options `["True", "False"]`; `correctAnswer` is 0 or 1.

### 3. Multiple select — `multi_select`

Use only when **two or more** options are correct. Website scoring requires the learner's selected index set to match the correct index set exactly.

```json
{
  "id": 3,
  "type": "multi_select",
  "question": "इनमें से कौन-कौन सी संख्याएँ अभाज्य हैं?",
  "options": ["2", "9", "11", "15"],
  "correctAnswers": [0, 2],
  "explanation": "2 और 11 के ठीक दो धनात्मक गुणनखंड हैं।",
  "topic": "संख्या पद्धति"
}
```

- `correctAnswers` must be a non-empty array of unique, zero-based integer indexes.
- Every index must refer to an existing option.
- Do not use `correctAnswer` for this type.

### 4. Match the following — `matching` (also accepted legacy alias: `match_following`)

```json
{
  "id": 4,
  "type": "matching",
  "question": "सूची-I का सूची-II से मिलान कीजिए।",
  "pairs": [
    {"left": "भारत का लौह पुरुष", "right": "सरदार वल्लभभाई पटेल"},
    {"left": "राष्ट्रपिता", "right": "महात्मा गांधी"},
    {"left": "संविधान निर्माता समिति के अध्यक्ष", "right": "डॉ. बी. आर. अम्बेडकर"}
  ],
  "correctMapping": [0, 1, 2],
  "explanation": "प्रत्येक पद को उसके सही व्यक्ति से मिलाया गया है।",
  "topic": "भारतीय इतिहास"
}
```

- `pairs` must contain at least two objects, each with non-empty string fields `left` and `right`.
- `correctMapping[i]` is the index in the right-hand list that matches the left item at index `i`.
- `correctMapping` length must equal `pairs.length`; each value must be an integer from 0 through pairs.length - 1.
- Use each right-side answer once for a conventional one-to-one matching question. Keep the mapping correct even if the app shuffles the right column.
- Do not add `options` or `correctAnswer` to a matching question.

### 5. Assertion and Reason — `assertion_reason`

```json
{
  "id": 5,
  "type": "assertion_reason",
  "question": "नीचे दिए गए कथनों के आधार पर सही विकल्प चुनिए।",
  "assertion": "पृथ्वी सूर्य के चारों ओर परिक्रमा करती है।",
  "reason": "सूर्य पृथ्वी के चारों ओर परिक्रमा करता है।",
  "options": [
    "Both A and R are true, and R explains A",
    "Both A and R are true, but R does not explain A",
    "A is true, but R is false",
    "A is false, but R is true"
  ],
  "correctAnswer": 2,
  "explanation": "अभिकथन सत्य है, जबकि कारण असत्य है।",
  "topic": "भूगोल"
}
```

- Both `assertion` and `reason` are required non-empty strings.
- Use exactly four options in the exact order shown above. Do not translate or reorder these fixed labels.
- `correctAnswer` must be 0, 1, 2, or 3 using the fixed order.
- Carefully verify the truth value of both statements and whether R actually explains A.

### 6. Fill in the blank — `fill_blank`

```json
{
  "id": 6,
  "type": "fill_blank",
  "question": "भारत का राष्ट्रीय पशु ______ है।",
  "correctText": "बाघ",
  "acceptableAnswers": ["बाघ", "टाइगर", "Tiger"],
  "explanation": "भारत का राष्ट्रीय पशु बाघ है।",
  "topic": "राष्ट्रीय प्रतीक"
}
```

- `correctText` is the canonical answer string.
- `acceptableAnswers` may be supplied as an array of alternate accepted strings.
- Keep accepted variants genuinely equivalent; do not include vague or overly broad answers.

## Math and scientific notation

The website uses MathJax TeX delimiters. In JSON, escape every TeX backslash as `\\` (two backslash characters in the JSON source produce one after parsing).

- Inline: `\\( ... \\)`
- Display: `\\[ ... \\]`
- Fraction: `\\frac{3}{4}`
- Square root: `\\sqrt{2}`
- Power: `x^{2}`
- Subscript: `H_{2}O`

Example JSON string:

```json
"question": "यदि \\(\\frac{1}{2}+\\frac{1}{4}\\) का मान निकालें, तो परिणाम क्या होगा?"
```

Do not write invalid TeX such as `frac{1}{2}` without a backslash. Do not use a single unescaped backslash in JSON. Use plain Unicode for common symbols (°, ×, ÷, π) when appropriate.

## Quality standard for exam questions

Before returning the JSON, check every question:

- Fact check against reliable, preferably primary/official sources for current affairs, laws, constitutional provisions, government schemes, dates, and statistics.
- Ensure the question has one clearly defensible answer (except multi-select and matching).
- Ensure distractors are plausible but unambiguously wrong.
- Avoid ambiguous wording, trick wording, grammatical clues, and “all/none of the above” unless specifically requested.
- Keep difficulty appropriate to the requested exam and level.
- Use natural Hindi/English/Hinglish consistently with the requested language.
- Make explanations educational: state why the answer is correct, include the essential steps for calculations, and clarify common misconceptions.
- Recalculate arithmetic and verify every answer index after editing or shuffling options.
- Do not repeat the same fact in multiple questions with superficial wording changes.
- For current affairs, include an as-of date in the question or explanation when the fact can change.

## Final validation checklist

- [ ] JSON parses with a strict JSON parser.
- [ ] Root has a non-empty title and non-empty questions array.
- [ ] Every question has a unique id, supported type, and non-empty question.
- [ ] Every type-specific field is present and has the correct type.
- [ ] All answer indexes are zero-based, in range, and correct.
- [ ] `matching.correctMapping` length equals pair count.
- [ ] `assertion_reason.options` uses the fixed four-choice order.
- [ ] Math TeX backslashes are JSON-escaped.
- [ ] No duplicate questions; explanations and facts are checked.
- [ ] No extra prose or Markdown surrounds the JSON output.

## Copy-ready instruction for an AI question generator

You are generating a quiz for QuizForge/Quizly. Follow the repository's `docs/AI_QUESTION_AUTHORING_GUIDE.md` and `docs/QUESTION_JSON_FORMAT.md` exactly. Return one strict JSON object only, with a non-empty `title` and `questions` array. Use only the documented question types and exact field names. Use zero-based answer indexes, verify every answer, and validate the JSON before responding. Do not invent unsupported question types or fields. Produce original, accurate, exam-level questions with concise explanations.