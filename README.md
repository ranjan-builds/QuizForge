[README.md](https://github.com/user-attachments/files/36134254/README.md)
# QuizForge AI

**An AI-powered quiz and exam preparation platform** for students
preparing for competitive examinations such as SSC, Railway, CG Police,
CG Vyapam, Banking and other state-level exams.

QuizForge AI helps learners generate practice quizzes, test their
knowledge, review mistakes and track their performance through a clean,
browser-based interface.

**Live website:** https://ranjan-builds.github.io/QuizForge/\
**GitHub repository:** https://github.com/ranjan-builds/QuizForge

------------------------------------------------------------------------

## Features

### AI Quiz Generation

-   Generate topic-based quizzes using AI.
-   Choose the number of questions and practice at your own pace.
-   Build focused practice sets for subjects and exam topics.
-   Generate additional questions to continue practising.

### Practice and Review

-   Attempt quizzes with an interactive question interface.
-   Review answers and question-wise solutions after a quiz.
-   Track quiz attempts and revisit saved quizzes.
-   Maintain a mistake notebook for questions that need more revision.

### Progress and Motivation

-   View performance analytics and quiz history.
-   Use the daily challenge to build a regular practice habit.
-   Track achievements and generate completion certificates.
-   Identify weaker topics and focus revision where it matters.

### Multiplayer

-   Join or host multiplayer quiz sessions.
-   Compete with friends and follow the live leaderboard.
-   Multiplayer connectivity is powered by PeerJS.

### Study Tools

-   Save quizzes for later practice.
-   Maintain a question bank.
-   Use topic-focused practice and weak-topic drills.
-   Print question-wise solutions for offline revision.

### Installable Experience

-   Progressive Web App (PWA) support for eligible browsers.
-   Browser-based storage helps retain supported app data on the same
    device.

> Features and availability may change as the project evolves. Check the
> live application for the latest experience.

------------------------------------------------------------------------

## Exams and Subjects

QuizForge AI is intended for a range of competitive-exam preparation
needs, including:

-   SSC
-   Railway
-   CG Police
-   CG Vyapam
-   Banking
-   UPSC and other state-level examinations
-   General Knowledge and Chhattisgarh GK
-   Reasoning, Mathematics, Computer Knowledge and other practice topics

The availability of questions depends on the selected source and
quiz-generation options.

------------------------------------------------------------------------

## Getting Started

You can use QuizForge AI directly in your browser:

1.  Open [QuizForge AI](https://ranjan-builds.github.io/QuizForge/).
2.  Choose the quiz or practice feature you want to use.
3.  Select a topic and configure the quiz.
4.  Attempt the questions and review your result.
5.  Save useful quizzes and revisit your mistakes for revision.

No local installation is required for the hosted website.

------------------------------------------------------------------------

## Run Locally

To run the project on your computer:

``` bash
# Clone the repository
git clone https://github.com/ranjan-builds/QuizForge.git

# Open the project folder
cd QuizForge
```

You can open `index.html` in a browser. For a more reliable development
experience, use a local development server such as the **Live Server**
extension in Visual Studio Code.

------------------------------------------------------------------------

## Technology

QuizForge AI is built with web technologies and a lightweight frontend
approach.

-   **HTML** --- application structure
-   **CSS** --- styling and responsive interface
-   **JavaScript** --- quiz logic and interactivity
-   **Gemini API** --- AI-powered quiz generation
-   **PeerJS** --- peer-to-peer multiplayer connectivity
-   **localStorage** --- browser-side persistence
-   **PWA technologies** --- installable web-app experience

The project uses vanilla JavaScript rather than React.

------------------------------------------------------------------------

## Data and Privacy Notes

-   Data stored with `localStorage` is generally tied to the browser and
    device being used.
-   Clearing browser data, using a different browser or switching
    devices may make locally stored information unavailable.
-   Multiplayer sessions use PeerJS for peer connectivity.
-   AI quiz generation may send the selected topic and generation
    instructions to the configured AI service.

**API key security:** Do not publish a private Gemini API key in
client-side JavaScript or commit it to a public repository. A production
deployment should route AI requests through a secure server-side proxy
or backend that keeps secrets out of the browser.

------------------------------------------------------------------------

## Current Limitations

-   Browser-local data is not automatically synchronised between
    devices.
-   A shared question history or global duplicate-prevention system
    requires a shared backend/database; local storage alone can only
    track questions on the current browser.
-   Multiplayer availability depends on peer connectivity and the
    configured PeerJS service.
-   AI-generated questions can contain inaccuracies. Always verify
    important facts against trusted study material or official exam
    sources.

------------------------------------------------------------------------

## Roadmap Ideas

Potential improvements for future versions include:

-   Persistent duplicate-question detection across batches.
-   Adaptive practice based on accuracy and weak topics.
-   Spaced-repetition revision scheduling.
-   Full-length exam simulations with configurable timing and marking
    schemes.
-   More detailed topic mastery and speed analytics.
-   Bilingual questions and explanations.
-   Shared rooms, team battles and enhanced multiplayer controls.
-   Backend-based accounts and cross-device progress synchronisation.

------------------------------------------------------------------------

## Contributing

Suggestions, bug reports and improvements are welcome.

1.  Fork the repository.
2.  Create a feature branch.
3.  Make your changes and test them in a browser.
4.  Submit a pull request with a clear description of the change.

For major changes, consider opening an issue first to discuss the
proposal.

------------------------------------------------------------------------

## Disclaimer

QuizForge AI is an independent learning and practice project. It is not
affiliated with SSC, Railway Recruitment Boards, CG Vyapam, banking
recruitment organisations or any government examination authority. Exam
names are used only to describe preparation categories.

AI-generated content may be incorrect or incomplete. Use official
notifications, syllabi and trusted reference material for final exam
preparation.

------------------------------------------------------------------------

## Author

**Ranjan**\
GitHub: [@ranjan-builds](https://github.com/ranjan-builds)

------------------------------------------------------------------------

```{=html}
<p align="center">
```
Made for focused practice, smarter revision and better preparation.
```{=html}
</p>
```
