# Mindovia: Project Brief

> Context for an AI assistant or new developer. Status is based on reading the code in December 2026, not on full end-to-end testing. "Planned" features do not exist yet; do not assume they do.

## 1. Summary

Mindovia is an educational app for Android, iOS and web. It serves two purposes in one account:

1. **Independent preparation:** a student studies alone, turns available question papers into custom exams, practises them repeatedly, and sees which topics are weak.
2. **Teaching spaces:** a teacher or institution runs a space inside the app. Students join it to access its classes, content, exams and announcements.

A student can use personal learning and also join institutions. Chat connects students and teachers.

The initial focus is Indian competitive exams, starting with UPSC. Papers may be in English, Hindi or both.

## 2. Users and roles

**Account-wide roles:** `User`, `Student`, `Teacher`, `Institution Admin`, `Platform Admin`.

**Roles within an institution:** `Owner`, `Institution Admin`, `Teacher`, `Student`. Membership has its own status: Active, Pending, Suspended or Removed.

| Person | Main goals |
|---|---|
| Student | Create and practise exams, revise mistakes, track weak topics, join institutions, chat |
| Teacher | Run classes, share notes and lectures, set exams and homework, evaluate answers. May work independently or in an institution |
| Institution admin | Manage members, join requests, classes, teachers, settings and announcements |
| Platform admin | Manage users, exams and question review across the platform |

## 3. Core user journeys

**Personal exam practice**
1. Student uploads a question paper or imports structured exam data.
2. The app extracts questions, options and answers.
3. Student reviews and corrects the result in the exam editor.
4. Student attempts the exam as many times as they want.
5. The app scores it, adds mistakes to revision and identifies weak topics.

**Institution learning**
1. Teacher or admin creates an institution and shares a join code.
2. Student joins, with approval if required.
3. Teacher shares content, sets exams and gives homework.
4. Student submits work; teacher evaluates it and gives feedback.

## 4. Feature status

| Feature | Status | Notes |
|---|---|---|
| Email/username and password login | Built | JWT-based |
| Email verification | Mocked | No email is sent |
| Password reset | Planned | No flow exists |
| Exam editor and drafts | Built | Sections, questions, publishing settings |
| Exam import from JSON | Built | |
| Exam import from PDF | Incomplete | The flow cannot be completed; scanned PDFs are rejected |
| Timed attempts and autosave | Built | Includes integrity events, such as leaving the exam screen |
| Scoring and descriptive evaluation | Built | Automatic for objective questions, manual for descriptive |
| Revision queue and bookmarks | Basic | No spaced-repetition scheduling |
| Weak-topic detection | Mocked | Currently returns fixed values |
| Progress charts | Partly mocked | Some real totals; subject accuracy and study time are fixed values |
| AI tutor and study strategy | Mocked | Returns fixed text |
| Institutions, join codes and approvals | Built | |
| Classes | Basic | Can be created and listed |
| Notes and lecture sharing | Partial | Backend stores a resource with a URL; upload screen is missing |
| Announcements and subjects | Partial | Backend exists; creation screens in the workspace are missing |
| Homework | Mostly planned | "Assignment" exists as a resource type; no submission or checking flow |
| Exam sharing | Partial | Private, institution and public visibility exist; no dedicated sharing flow |
| Direct and group chat | Built | Socket.IO and REST; requests, mute, archive, block and report |
| Community feed | Minimal | Posts can be read through the API; no posting flow |
| Push notifications | Planned | Only preference settings exist |
| Payments | Planned | Settings screen is a visual placeholder |

## 5. Technology

- **Frontend:** Expo SDK 56, React Native 0.85, React 19, TypeScript, Expo Router, Axios, KaTeX for maths
- **Backend:** Node.js, Express 4, TypeScript, Mongoose 8
- **Database:** MongoDB
- **Realtime:** Socket.IO
- **Files:** Cloudinary
- **Chat storage:** AES-256-GCM encryption using a server-held key; this is not end-to-end encryption
- **AI:** Google Gemini code exists but is not connected to any feature

## 6. Code map

```text
frontend/src/app/               Screens (file-based routing)
frontend/src/components/        Shared UI, dashboards, QuestionRenderer
frontend/src/context/           Auth and exam editor state
frontend/src/services/api.ts    API client
backend/src/routes/             Routes, mounted under /api
backend/src/controllers/        Request handlers
backend/src/services/           Business logic
backend/src/models/             General MongoDB models
backend/src/modules/exam/       Exams, attempts, evaluation and parsers
backend/src/socket.ts           Realtime events
```

**Important details**
- Use `globalRole` on the user. There is no `role` field on the User model.
- The main exam API is under `/api/upsc`, despite also serving general exams.
- `/api/tests` is an older system with mocked scoring. Do not build on it.
- Main exam models: `Exam`, `Section`, `Subsection`, `Question`, `ExamAttempt`, `QuestionResponse`, `ExamResult`.
- Question types: `SINGLE_CORRECT`, `MULTIPLE_CORRECT`, `DESCRIPTIVE`. Objective questions currently support options A to D.
- A separate parser in `modules/exam/parser` (`ParserPipeline`) is not connected to the app. The live import uses `examParser.controller.ts`.

## 7. Current priority: the question paper parser

**Goal:** convert a PDF question paper into structured, editable questions, accurately and without paid AI calls.

**Difficult cases:** scanned pages, two-column layouts, bilingual papers, numbered statements inside questions, shared passages, formulas, tables and diagrams.

**Proposed approach (not built or tested):**
1. Read text and word positions directly when the PDF contains text.
2. Use free, open-source OCR only for scanned pages. Running it on the teacher's or student's device is being considered, to avoid server costs.
3. Rebuild columns and reading order, and separate languages.
4. Detect questions and options with position-aware rules and numbering checks.
5. Keep image crops for formulas, diagrams and uncertain text.
6. Validate the result and ask the user to review doubtful questions.

**Main rule:** never be silently wrong. Uncertain results must be flagged.

## 8. Constraints

- Prefer free and open-source tools with licences that allow commercial use.
- Avoid depending on paid AI APIs or limited token quotas.
- Production cannot depend on the developer's laptop.
- Free web hosts have little CPU and memory, so heavy processing must run elsewhere.
- Features should work on Android, iOS and web where practical.
- Privacy matters: students may be minors, and the app stores messages and results.

## 9. Roadmap

1. Account security and permission hardening
2. Reliable PDF parser
3. Real analytics and weak-topic detection
4. Notes, lecture upload and homework submission/checking
5. Spaced repetition and push notifications
6. Wider automated testing, monitoring and launch preparation

Automated testing is currently minimal and should grow with every step.

## 10. Instructions for AI assistants

- Separate what exists from what you are proposing.
- Extend the existing stack and exam module; do not suggest a full rewrite.
- State any cost, usage limit, licence restriction or bank card requirement.
- Enforce permissions on the backend, not only in the interface.
- Do not add mocked data that looks real.
- Include error cases and a way to test each solution.
- If important information is missing, ask before assuming.
