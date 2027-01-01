# QuizForge 2.0 — Fresh rebuild

This standalone rebuild is developed on the isolated `rebuild-v2` branch. The original `main` branch and live website are unchanged.

## Included
- Responsive dashboard and practice statistics
- Quiz library with JSON import and export
- Guided quiz builder for single-choice, true/false and fill-in-the-blank questions
- Timed practice, scoring, negative marking and answer review
- Dark/light theme
- Local browser storage

## Run locally
Open `index.html` in a modern browser. No build tools are required.

## Data
Quiz content and statistics use localStorage in the current browser. They are not synced across devices. The JSON importer expects a quiz object with a title and a non-empty questions array. Supported schemas are described in `docs/QUESTION_JSON_FORMAT.md`.

## Preview
To preview independently with GitHub Pages, select branch `rebuild-v2` and folder `/(root)`. Keep the existing Pages source unchanged until you explicitly choose to replace the live website.
