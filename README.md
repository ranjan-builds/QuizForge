# QuizForge

**A browser-based quiz and exam preparation platform** for students preparing for competitive examinations such as SSC, Railway, CG Police, CG Vyapam, Banking and other state-level exams.

QuizForge helps learners browse or import quizzes, test their knowledge, review mistakes and track their performance through a clean, browser-based interface.

**Live website:** https://ranjan-builds.github.io/QuizForge/  
**GitHub repository:** https://github.com/ranjan-builds/QuizForge

## Question JSON authoring

QuizForge imports quiz content as JSON. If you are creating question batches manually or with an AI model, read these references before generating files:

- **[AI Question Authoring Guide](docs/AI_QUESTION_AUTHORING_GUIDE.md)** — complete instructions for AI models, content quality, all supported question types, examples, and a copy-ready generation prompt.
- **[Question JSON Format](docs/QUESTION_JSON_FORMAT.md)** — concise technical field reference and validation notes.
- **[Mixed Question Types Example](examples/mixed-question-types.json)** — parseable example quiz covering all supported question types.

The documented schema is based on the website's current question rendering, answer checking, and saved-quiz validation logic. If application code changes, update these documents and examples together.

## Features

### Quiz Practice
- Browse the shared Test Series question library.
- Import quizzes from JSON files and practice at your own pace.
- Build focused practice from saved quizzes, bookmarked questions, and mistakes.

### Practice and Review
- Attempt quizzes with an interactive question interface.
- Review answers and question-wise solutions after a quiz.
- Track quiz attempts and revisit saved quizzes.
- Maintain a mistake notebook for questions that need more revision.

### Progress and Motivation
- View performance analytics and quiz history.
- Track achievements and generate completion certificates.
- Identify weaker topics and focus revision where it matters.

### Multiplayer
- Join or host multiplayer quiz sessions.
- Compete with friends and follow the live leaderboard.
- Multiplayer uses PeerJS signaling and WebRTC, with automatic reconnect attempts when a connection drops.

### Study Tools
- Save quizzes for later practice.
- Maintain a question bank.
- Use saved quizzes, bookmarked questions, and mistake reviews for focused practice.
- Print question-wise solutions for offline revision.

### Installable Experience
- Progressive Web App (PWA) support for eligible browsers.
- Browser-based storage helps retain supported app data on the same device.

> Features and availability may change as the project evolves. Check the live application for the latest experience.

## Exams and Subjects

QuizForge is intended for a range of competitive-exam preparation needs, including SSC, Railway, CG Police, CG Vyapam, Banking, UPSC and other state-level examinations, General Knowledge and Chhattisgarh GK, Reasoning, Mathematics, Computer Knowledge and other practice topics.

## Getting Started

1. Open [QuizForge](https://ranjan-builds.github.io/QuizForge/).
2. Choose the quiz or practice feature you want to use.
3. Select a question set or import a quiz.
4. Attempt the questions and review your result.
5. Save useful quizzes and revisit your mistakes for revision.

No local installation is required for the hosted website.

## Run Locally

```bash
git clone https://github.com/ranjan-builds/QuizForge.git
cd QuizForge
```

Open `index.html` in a browser. For a more reliable development experience, use a local development server such as the Live Server extension in Visual Studio Code.

## Technology

- **HTML** — application structure
- **CSS** — styling and responsive interface
- **JavaScript** — quiz logic and interactivity
- **PeerJS** — peer-to-peer multiplayer connectivity
- **IndexedDB/localStorage** — browser-side persistence
- **PWA technologies** — installable web-app experience

The project uses vanilla JavaScript rather than React.

## Data and Privacy Notes

- Saved quizzes and progress are stored in browser storage and are tied to the browser and device being used.
- Clearing browser data, using a different browser or switching devices may make locally stored information unavailable.
- Multiplayer sessions use PeerJS for peer connectivity.
- The shared Test Series library refreshes from GitHub; that does not sync personal quizzes or progress between devices. Use the backup export/import tools in Settings to move personal data between browsers.

## Current Limitations

- Browser-local data is not automatically synchronised between devices.
- A shared question history or global duplicate-prevention system requires a shared backend/database; local storage alone can only track questions on the current browser.
- Multiplayer availability depends on peer connectivity and the configured PeerJS service. QuizForge does not bundle a TURN relay. Some firewalls or carrier-grade NAT setups block direct WebRTC connections and need a network or server that provides TURN.
- Imported and shared quiz content may contain inaccuracies. Verify important facts against trusted study material or official exam sources.

## Contributing

Suggestions, bug reports and improvements are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes and test them in a browser.
4. Submit a pull request with a clear description of the change.

For major changes, consider opening an issue first to discuss the proposal.

## Disclaimer

QuizForge is an independent learning and practice project. It is not affiliated with SSC, Railway Recruitment Boards, CG Vyapam, banking recruitment organisations or any government examination authority. Exam names are used only to describe preparation categories.

Quiz content may be incorrect or incomplete. Use official notifications, syllabi and trusted reference material for final exam preparation.

## Author

**Ranjan**  
GitHub: [@ranjan-builds](https://github.com/ranjan-builds)

Made for focused practice, smarter revision and better preparation.
