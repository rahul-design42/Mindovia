# Blueprint of the old code

What Mindoviaa's code did before the redesign, written down on 20 December 2026, the day that code was removed from the project. Nothing here runs any more. `ARCHITECTURE.md` describes the app as it is now.

**No code was lost.** Every removed file is kept whole in git under the tag `old-code-archive`. This file says what was there and how it worked, so you know what to look for; the tag gives you the code itself.

## 1. How to look at the old code, or bring it back

Run these in the project folder.

| To | Command |
|---|---|
| List everything that was there | `git ls-tree -r --name-only old-code-archive` |
| Read one file | `git show "old-code-archive:backend/src/controllers/community.controller.ts"` |
| Search all the old code for a word | `git grep "negativeMarks" old-code-archive` |
| Put one file back | `git checkout old-code-archive -- "backend/src/services/gemini.service.ts"` |
| Open the whole old project beside this one | `git worktree add ../Mindovia-old old-code-archive` (remove it with `git worktree remove ../Mindovia-old`) |

Keep the quotes: many paths hold brackets, such as `frontend/src/app/test/[id]/attempt.tsx`.

A file put back does not work by itself. A server route must also be added to `backend/src/routes/index.ts`, and an old screen is refused by the guard in `frontend/src/app/_layout.tsx`, which only allows screens under `/ui`.

**Before putting any route back, read section 6.** Several had holes that let a user read or change what was not theirs.

## 2. What replaced what

| Old part | Where it was | Now |
|---|---|---|
| Exams: `/upsc`, `/drafts`, `/user-exams`, `/tests` | `modules/exam/services/Exam*Service.ts`, `draft.service.ts`, `import.controller.ts` | `modules/exam/services/exam-engine.service.ts`, `/exams` |
| Reading a PDF: `/exam-parser`, the pipeline in `modules/exam/parser`, Gemini | `examParser.controller.ts`, `parser/`, `gemini.service.ts` | `modules/exam/import/`, `POST /exams/import` |
| Personal learning: `/personal-learning` | `practice`, `revision`, `recommendation`, `learning-activity` services | `learning.service.ts`, `/practice` |
| Community and old chat: `/community` | `community.controller.ts` | `modules/chat`, `/chat`; reports at `/reports` |
| Files and links: `/resources` | `resource.controller.ts` | `/materials`, `/homework` |
| Institution helpers | `class-management`, `enrollment`, `dashboard` services | `class`, `institution`, `membership-approval` code |
| Admin and moderator screens | `app/(admin)`, `app/(moderator)` | `modules/admin`, `app/ui/admin` |
| All screens outside `app/ui` | `app/(auth)`, `(tabs)`, `learning`, `test`, `editor` and so on | `app/ui/**` |
| Courses, current affairs, study planner, educator profile, daily goal and streak, recommendations, AI subject sorting | see section 3 | **Nothing. These ideas exist only here** |

## 3. How the server parts worked

### 3.1 Exams (`/upsc`, `/drafts`, `/user-exams`)

**The path of an exam:** create form -> draft -> editor -> import -> published exam -> attempt -> result.

**Drafts** (`draft.service.ts`, model `ExamDraft`). A draft kept the whole exam as one JSON object, `examData`:

```
{ schemaVersion: "1.0",
  exam: { title, description, durationMinutes, totalMarks, totalQuestions, instructions[], language,
          randomization: { sectionOrder, questionOrder },      // each "fixed" or "random"
          scheduledAt, lateEntryAllowed, lateEntryBufferMinutes, resultVisibility, hideRank },
  sections: [ { sectionId, title, description, questionType, negativeMarks, attemptRule, attemptCount, instructions[],
                questions: [ Question ],
                subsections: [ { title, description, questionType, negativeMarks, questions: [ Question ] } ] } ] }
Question: { questionId, questionText, questionType, options: { A, B, C, D }, correctAnswer, explanation, marks,
            negativeMarks, subject, topic, difficulty, wordLimit, expectedKeywords[], modelAnswer, evaluationType, supportsImage }
```

- Every save sent the whole object. The server counted questions and marks again and dropped any `questionNumber`, because numbers were worked out on screen.
- Who could open a draft: its owner, or the Owner or Institution Admin of its institution.
- `POST /drafts/:id/publish` did nothing but return the draft. The app published by sending `examData` to `/upsc/exams/import` and then deleting the draft.

**Import** (`import.controller.ts`). `validateExamJSON` listed every fault: missing `schemaVersion`, title, duration, sections; each section needs `sectionId`, `title`, `questionType` and questions or subsections; each question needs `questionId`, text and marks; an `mcq` needs an answer and at least 2 options. `/preview` returned totals and section names. The real import, in one database transaction, made the `Exam` (already published), then each `Section`, `Subsection` and `Question`, then an `ImportHistory` line (`success` or `failed` with the error). With a `scheduledAt` it filled `publishSettings`: start, end = start + duration, time zone Asia/Kolkata, late entry and its minutes, `resultVisibility` (`IMMEDIATE`, `AFTER_EVALUATION`, `MANUAL`), `hideRank`.

**Lists and details** (`ExamBuilderService`).
- `getExams`: published exams only, unless an admin passed `?admin=true`; `?myExams=true` gave the user's own with their number of attempts, best and latest score; drafts were mixed in, marked `isDraft`.
- `getExamDetails`: the exam as a tree. The answer, model answer, explanation and keywords were taken out unless the reader was the owner, a platform admin, an Owner or Institution Admin of the institution, or already had a published result.
- `generateExam`: took the first N published questions that match subject, year and paper, 2 marks each when not set.
- `uploadUserExam`: a JSON exam kept whole in `UserExam`, at least 1 question, each with text, options and answer.

**Attempts** (`ExamAttemptService`).
- Start: refused before `scheduledAt` or `startAt`. For an institution exam, with late entry the last moment was start + buffer; without it, start + 2 minutes. Questions were shuffled when `questionOrder` was random (`sectionOrder` was saved but never used). `scheduledEndTime` = now + duration. One `QuestionResponse` per question was made, as `not_visited`.
- Save: status, option (several options as `"A,C"`), text, attachments; `timeSpentSeconds` was added up. More than 10 seconds after the end, the attempt was closed and the save refused.
- Integrity events: `type`, `timestamp`, `durationSeconds`, kept on the attempt. They were only recorded; nothing followed from them.

**Marking** (`ExamEvaluationService`).
- On submit: a written answer waits for a person; an option equal to the answer gives `marks`; any other takes away `negativeMarks`; empty is skipped. Accuracy = right / (right + wrong) x 100.
- The result was visible at once for personal exams. For institution exams it followed `resultVisibility`.
- Marking a written answer added the whole score up again from the start, so marking twice could not count twice. With `AFTER_EVALUATION` the result was published when the last one was marked.

**Numbers** (`ExamAnalyticsService`).
- One attempt, institution only: rank = number of higher scores + 1; percentile = (people - rank) / people x 100; the top score.
- All attempts of one exam: each attempt with its change from the one before (score, accuracy, time, wrong, skipped); best attempt; topics at 70 % or more are strong, under 50 % weak, 3 of each.
- Written remarks: "Your score improved by X marks over N attempts", "X remains your weakest topic at Y%", and "You solve questions N seconds faster" when the gain is over 10 seconds.

**Deleting** (`ExamDeletionService`). In one transaction: answers, results, attempts, questions, subsections, sections, the exam, then an `ExamAuditLog` with the counts.

**`/tests`** was an even older system (`Test`, `Attempt`) that never marked anything; submit answered 501.

### 3.2 Reading question papers

There were four attempts at this. None was finished.

**a) The step-by-step import (`examParser.controller.ts`, model `ImportSession`).** The app called one route per step, and the person pressed a button for each.

| Step | Route | What it did |
|---|---|---|
| 1 | `/upload` | PDF up to 50 MB, saved on the server's disk in `tmp/pdf-uploads`; SHA-256 of the file; the same file from the same person gave 409 with the earlier session |
| 2 | `/analyze-pdf` | Pages, PDF version, producer, locked or not. Readability = letters and digits / all characters. Called a scan if under 0.15, or fewer than 100 letters a page |
| 3 | `/extract-text` | Text of each page, pieces joined with spaces (so line breaks were lost). Scans refused |
| 4 | `/clean-text` | Line endings, hidden characters, page numbers at the top or bottom, 3 or more blank lines to 2 |
| 5 | `/detect-language` | **Never existed on the server** |
| 6 | `/detect-boundaries` | All pages in one text, cut at `(?:\s\|^)(?:Q(?:uestion)?\s*[\.\-]?\s*\d+\|[0-9]{1,3}\s*[\.\)\-:])(?=\s)`, remembering the page |
| 7 | `/parse-questions` | In each block, from the bottom up: `Sol` / `Exp`, then `Ans` / `Key`, then options `(A)`, `A.`, `1)`; what is left is the question |
| 8 | `/assign-subjects` | **Never existed on the server** (Gemini was meant to do it) |
| 9 | `/build-json` | **Never existed on the server** |
| 10 | `/validate` | Warnings: no answer, text under 5 characters. Errors: fewer than 2 options, an answer naming an option that is not there |
| 11 | `/commit` | Made a draft with one section, "Imported Questions", 4 marks each, and opened the editor |

Steps 10 and 11 needed what step 9 makes, so **this import could never be finished**.

**b) The pipeline (`modules/exam/parser`, class `ParserPipeline`).** A careful design with its own tests, never connected to the app. Its README in that folder is the full design.

1. *Normalise*: hidden characters, odd spaces, ligatures (ﬁ to fi), words split by a hyphen at a line end.
2. *Tokenise*: each line into words, numbers, punctuation and maths signs, with page, line and column. Knows Hindi letters and digits; keeps 3.14 whole.
3. *Detect candidates*, each with a first confidence: question (`Q 1`, `Q.1` 0.95; `1.` 0.85; a bare number at a line start 0.6), option (`(A)` 0.95; `A.` 0.9; `(1)`, `(i)`, `I.` 0.85; `1)` 0.8; circled 0.95), section (`Section A`, `Part-I` 0.9), shared passage (`Passage:` 0.9; `Match List` 0.85; `Read the` 0.8; alone on a line 0.7), answer key (`Answer:` 0.95; bare 0.8), `Continued` 0.8.
4. *Score*: added confidence for standing at a line start, a short line, bold, and above all for neighbours in order (2 after 1, B after A); taken away when numbers go backwards. The amounts came from the settings passed in.
5. *Resolve the sequence*: candidates become chains of questions with their options. Gaps, restarts, loose options and `1)` that could be either are kept as warnings, each lowering confidence by 0.05.
6. *Build regions*: a question owns every line up to the next question, section or passage; a passage is linked to the questions after it.
7. *State machine*: three states, question, options, explanation, moved by events (text, blank line, option, explanation word, formula, picture, table). A line counts as a formula when 30 % of its tokens are maths signs. Pictures and tables were empty placeholders.
8. *Assemble*: an `IntermediateQuestion` with question, options, explanation, page, section, warnings and confidence. Question type was left `UNKNOWN`.

Planned and never written: finding the type, checking, AI repair of the weak parts only, and building the exam.

**c) Upload by an admin (`paper.controller.ts`, `questionExtractor.service.ts`, `pdf.service.ts`).** The PDF went to Cloudinary, its text to `PaperText`. One pattern looked for `1. text (a) .. (b) .. (c) .. (d) ..`. Confidence began at 1, less 0.2 for a question under 10 characters and 0.5 for a missing option. Questions from 0.8 up became `pending_review`, the others `draft`, with 2 marks and -0.66 (the UPSC rule). A moderator then approved, rejected or edited them (`question.controller.ts`: `draft`, `pending_review`, `approved`, `published`, `rejected`).

**d) Gemini (`gemini.service.ts`).** Called from nowhere. Model `gemini-flash-latest`, temperature 0.1, reply forced into a JSON shape, text cut at 100,000 characters, retries with doubling waits on 429 and 503. Two functions: `parseExamTextWithAI` (number, text, type, options A to D, answer, explanation, confidence from 0 to 1) and `assignSubjectsWithAI` (one of Mathematics, Physics, Chemistry, Biology, Logical Reasoning, General Knowledge, English, Unknown for each question). It needs `GEMINI_API_KEY` and the package `@google/genai`.

### 3.3 Personal learning (`/personal-learning`)

- **Daily goal** (`DailyGoal`): 60 minutes unless changed; done = today's `LearningActivity` time.
- **Streak**: days in a row with any activity, counted from today, or from yesterday if nothing has been done yet today; also the longest ever.
- **Overview**: greeting by the hour, streak, goal, questions solved, accuracy, study hours, number of attempts.
- **"For you"** (`recommendation.service.ts`), at most 3, in this order: goal not reached; more than 10 questions waiting for revision; accuracy under 60 % after more than 2 attempts.
- **Practice**: 10 random published questions by subject, topic or bookmarks, kept as an attempt without an exam (`sessionType: PRACTICE`).
- **Revision**: counts from `RevisionQueue` and `Bookmark`.

Nothing in the old code ever wrote an activity, a bookmark or a revision entry, so the streak, goal and revision numbers were always empty.

### 3.4 Community and the old chat (`/community`)

- **Working routes**: list posts, block and unblock, report, message requests, settings (`UserSettings`: notifications, sound, vibration, preview; who sees online and last seen, who may message or add to groups; read receipts; typing).
- **Posts**: `CommunityPost` and `Comment`. Create, edit and delete existed as functions, but had no route.
- **Old chat functions, no route**: list with last message and unread count, send with a file, delete for me or everyone, hide, archive, mute for hours or for good, search. Messages were kept encrypted (`encryptedMessage`, `iv`, `authTag`) by an earlier version. The later `Message` model has other fields, so these functions no longer matched it.

### 3.5 The small parts

| Part | What it did |
|---|---|
| Courses, current affairs | Plain lists; only a platform admin could add, change or remove |
| Subjects, chapters | A subject belongs to an institution, or to everyone (admin only). Chapters could be read but not made. Progress = finished topics / chapters |
| Planner (`StudyPlan`) | A person's own plans: a title and a list of targets |
| Analytics | Read one `Analytics` document per user that nothing ever wrote |
| Resources | A title, kind, link, subject and class, added by institution staff. Members see those of their institutions. The `Resource` model is **still in the project**: the dashboards and the space page count it |
| Educator profile | A teacher's public page: title, tagline, about, degrees, experience, subjects, languages, achievements, papers, links. The model is **still in the project**, used by the institution's public page |
| `/users` extras | Search people by name or username (20 at most), an institution's members, a public profile, and dashboard, stats, progress, badges and streak built on the old `Test` and `Attempt` |
| `/learning` extras | `spaces`: "Personal Learning" plus the person's institutions. `personal-stats`: tests taken, average score, hours |
| Institution helpers | `ClassManagementService` (make, change, delete an empty class), `EnrollmentService` (add a student, or mark them `Dropped`), `DashboardService` (ten counts), each writing an `AuditLog` line. Used by nothing |

## 4. How the old app worked

Section 10 lists every file. The screens worth knowing:

- **Start and sign-in** (`old-welcome`, `(auth)/login`, `signup`, `restore`). Sign-up asked for a role and checked the username as it was typed. `restore` counted down the days left before deletion.
- **Tabs** (`(tabs)`): Home, Learning, Community, Profile, and Moderator and Admin for platform admins. Home chose one of four dashboards by role.
- **Learning** (`learning/personal`): tabs Overview, My Exams, Practice, Revision, Progress. `learning/space/[id]/workspace` was the institution page. `rules` ("Assignment Engine": put people into a class from what they fill in when joining) held sample data only.
- **Exam editor** (`editor/exam/[id]`, `ExamEditorContext`): showed a change at once, saved the whole draft, and went back if saving failed. Numbers started at 1 in every section. A side drawer listed the sections. Holding a question began selecting: delete, copy or move many at once. Drag to reorder. Publishing checked for empty sections, empty questions, fewer than 2 options and missing answers, then asked for a start time, late entry and shuffling.
- **Question editor**: text with Markdown and LaTeX maths, a live preview (`QuestionRenderer`: a web view with `marked`, KaTeX and DOMPurify, loaded from the internet), options, answer and explanation.
- **Taking an exam** (`test/[id]/attempt`): countdown to the server's end time and submit at zero; five states (not visited, not answered, answered, for review); a palette by section; leaving the app was timed, sent as an integrity event and met with a warning; going back asked first. Around it: `instructions` (countdown to the start, legend), `result`, `review` (solutions), `progress`.
- **Written answers** (`DescriptiveAnswerInput`): an answer made of blocks of text and pictures, plus documents, kept as JSON and cached on the phone.
- **Marking** (`exam/[id]/submissions`, `evaluate/[attemptId]`): list with average and pending, then marks and a remark for each answer.
- **Community, groups, chat**: inbox with filters, discover people, requests, archived, muted, blocked, privacy, group information. They called `/chats` and `/groups`, which were already gone.
- **Admin** (`(admin)`): users, exams, question editing, JSON import with preview. `settings` was a mock-up that saved nothing, and its payment key was a dummy value.
- **Design experiments** (`preview/home`, `home-v1`, `redesign/`): two sample Home screens made on the way to the present design. `v2/Horizon` is a chart of past scores and coming exams drawn as a landscape whose sky changes as you drag.
- **`explore`, `themed-*`, `hint-row`, `animated-icon`, `web-badge`**: left over from the Expo starter project.

## 5. Ideas worth taking up again

1. Subsections, and "answer any N" per section (`attemptRule`, `attemptCount`).
2. Maths and formatting in questions (`QuestionRenderer`), with the libraries inside the app rather than from the internet.
3. Pictures and text mixed in a written answer (`DescriptiveAnswerInput`).
4. Selecting many questions to delete, copy or move.
5. Rank, percentile and top score; remarks on progress over several attempts.
6. Shared passages linked to their questions, and the scoring by neighbours (parser steps 4 to 6).
7. A question bank with review by a moderator, and exams made from it.
8. Daily goal, streak and the three "For you" rules, once activity is really recorded.
9. Teacher's public profile; current affairs; study planner.

## 6. Known faults of the old code

Do not copy these.

**Security**
- Any signed-in user could list and open any published exam before it began, institution exams included, and take it: nothing checked that they were a member.
- `/upsc/attempts/:id/analytics` showed marks to the student before they were released.
- `POST /upsc/exams/import` took `institutionId` from the request, so any Teacher account could publish into any institution. `/drafts` copied any field from the request, the owner and institution included.
- `DELETE /upsc/exams/:id` removed an exam together with its students' attempts.
- `/educator-profile` gave out email addresses.
- `/exam-parser/upload` let anyone fill the server's disk, 50 MB at a time, and wrote the text of the last paper to a shared `debug.txt`.
- Unfinished chat functions did not check that the person was in the chat.

**Wrong results**
- "Several answers" questions were compared as text, so `"C,A"` was not equal to `"A,C"`. The app sorted them; the server did not.
- Importing an exam with subsections always failed: `Subsection` requires `examId` and the import did not set it.
- An exam taken twice at the same time made two attempts. Submitting was not limited to once when pressed twice quickly.
- Shuffling with `sort(() => Math.random() - 0.5)` is not even.
- `status: published` was set on import, and only an admin could change it, so an owner could not take an exam back to a draft.
- If starting failed, the app opened the exam anyway, without an attempt, and nothing was saved.

## 7. Every old route

All under `/api`. "Guards" are the checks that ran before the handler, in order.

| Method | Path | Guards | Handler | File |
|---|---|---|---|---|
| GET | `/analytics/overview` | `authenticate` | `getOverview` | `analytics.routes` |
| GET | `/analytics/subjects` | `authenticate` | `getSubjectAnalytics` | `analytics.routes` |
| GET | `/analytics/growth` | `authenticate` | `getGrowthTrend` | `analytics.routes` |
| GET | `/analytics/weak-areas` | `authenticate` | `getWeakAreas` | `analytics.routes` |
| GET | `/analytics/strengths` | `authenticate` | `getStrengths` | `analytics.routes` |
| GET | `/community/posts` | `authenticate` | `getPosts` | `community.routes` |
| GET | `/community/users/blocked` | `authenticate` | `getBlockedUsers` | `community.routes` |
| POST | `/community/users/:id/block` | `authenticate` | `blockUser` | `community.routes` |
| DELETE | `/community/users/block/:userId` | `authenticate` | `unblockUser` | `community.routes` |
| POST | `/community/users/:id/report` | `authenticate` | `reportUser` | `community.routes` |
| GET | `/community/users/:id/profile` | `authenticate` | `getUserProfile` | `community.routes` |
| GET | `/community/message-requests` | `authenticate` | `getMessageRequests` | `community.routes` |
| POST | `/community/message-requests/:id/accept` | `authenticate` | `acceptMessageRequest` | `community.routes` |
| POST | `/community/message-requests/:id/reject` | `authenticate` | `rejectMessageRequest` | `community.routes` |
| GET | `/community/settings` | `authenticate` | `getUserSettings` | `community.routes` |
| PUT | `/community/settings` | `authenticate` | `updateUserSettings` | `community.routes` |
| GET | `/courses` | `authenticate` | `getCourses` | `course.routes` |
| GET | `/courses/:id` | `authenticate` | `getCourseById` | `course.routes` |
| POST | `/courses` | `authenticate`, `authorizeRoles('Platform Admin')` | `createCourse` | `course.routes` |
| PUT | `/courses/:id` | `authenticate`, `authorizeRoles('Platform Admin')` | `updateCourse` | `course.routes` |
| DELETE | `/courses/:id` | `authenticate`, `authorizeRoles('Platform Admin')` | `deleteCourse` | `course.routes` |
| GET | `/current-affairs` | `authenticate` | `getCurrentAffairs` | `currentAffairs.routes` |
| GET | `/current-affairs/:id` | `authenticate` | `getCurrentAffairById` | `currentAffairs.routes` |
| POST | `/current-affairs` | `authenticate`, `authorizeRoles('Platform Admin')` | `createCurrentAffair` | `currentAffairs.routes` |
| PUT | `/current-affairs/:id` | `authenticate`, `authorizeRoles('Platform Admin')` | `updateCurrentAffair` | `currentAffairs.routes` |
| DELETE | `/current-affairs/:id` | `authenticate`, `authorizeRoles('Platform Admin')` | `deleteCurrentAffair` | `currentAffairs.routes` |
| POST | `/drafts` | `authenticate` | `createDraft` | `draft.routes` |
| GET | `/drafts` | `authenticate` | `getMyDrafts` | `draft.routes` |
| GET | `/drafts/:id` | `authenticate` | `getDraft` | `draft.routes` |
| PUT | `/drafts/:id` | `authenticate` | `updateDraft` | `draft.routes` |
| DELETE | `/drafts/:id` | `authenticate` | `deleteDraft` | `draft.routes` |
| POST | `/drafts/:id/publish` | `authenticate` | `publishDraft` | `draft.routes` |
| GET | `/educator-profile/me` | `authenticate` | `getMyProfile` | `educatorProfile.routes` |
| POST | `/educator-profile` | `authenticate`, `uploadAvatar.fields([{ name: 'profileImage', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }])` | `upsertProfile` | `educatorProfile.routes` |
| PATCH | `/educator-profile` | `authenticate`, `uploadAvatar.fields([{ name: 'profileImage', maxCount: 1 }, { name: 'coverImage', maxCount: 1 }])` | `upsertProfile` | `educatorProfile.routes` |
| DELETE | `/educator-profile/me` | `authenticate` | `deleteMyProfile` | `educatorProfile.routes` |
| GET | `/educator-profile/:id` | `authenticate` | `getProfileById` | `educatorProfile.routes` |
| GET | `/educator-profile/user/:userId` | `authenticate` | `getProfileByUserId` | `educatorProfile.routes` |
| POST | `/exam-parser/upload` | `authenticate`, `uploadPdfMiddleware` | `uploadAndValidate` | `exam-parser.routes` |
| POST | `/exam-parser/cancel/:sessionId` | `authenticate` | `cancelUploadSession` | `exam-parser.routes` |
| POST | `/exam-parser/analyze-pdf/:sessionId` | `authenticate` | `analyzePdfStructure` | `exam-parser.routes` |
| POST | `/exam-parser/extract-text/:sessionId` | `authenticate` | `extractTextPhase3` | `exam-parser.routes` |
| POST | `/exam-parser/clean-text/:sessionId` | `authenticate` | `cleanTextPhase4` | `exam-parser.routes` |
| POST | `/exam-parser/detect-boundaries/:sessionId` | `authenticate` | `detectBoundariesPhase6` | `exam-parser.routes` |
| POST | `/exam-parser/parse-questions/:sessionId` | `authenticate` | `parseQuestionsPhase7` | `exam-parser.routes` |
| POST | `/exam-parser/validate/:sessionId` | `authenticate` | `validatePhase10` | `exam-parser.routes` |
| POST | `/exam-parser/commit/:sessionId` | `authenticate` | `commitPhase11` | `exam-parser.routes` |
| GET | `/learning/spaces` | `authenticate` | `getLearningSpaces` | `learning.routes` |
| GET | `/learning/personal-stats` | `authenticate` | `getPersonalStats` | `learning.routes` |
| GET | `/personal-learning/overview` | `authenticate` | `getOverview` | `personal-learning.routes` |
| GET | `/personal-learning/practice` | `authenticate` | `getPracticeDashboard` | `personal-learning.routes` |
| POST | `/personal-learning/practice/session` | `authenticate` | `startPracticeSession` | `personal-learning.routes` |
| GET | `/personal-learning/revision` | `authenticate` | `getRevisionDashboard` | `personal-learning.routes` |
| GET | `/personal-learning/progress` | `authenticate` | `getProgressAnalytics` | `personal-learning.routes` |
| GET | `/planner` | `authenticate` | `getPlans` | `planner.routes` |
| POST | `/planner` | `authenticate` | `createPlan` | `planner.routes` |
| PUT | `/planner/:id` | `authenticate` | `updatePlan` | `planner.routes` |
| DELETE | `/planner/:id` | `authenticate` | `deletePlan` | `planner.routes` |
| POST | `/resources` | `authenticate` | `createResource` | `resource.routes` |
| GET | `/resources` | `authenticate` | `getResources` | `resource.routes` |
| GET | `/subjects` | `authenticate` | `getSubjects` | `subject.routes` |
| POST | `/subjects` | `authenticate` | `createSubject` | `subject.routes` |
| GET | `/subjects/:id` | `authenticate` | `getSubjectById` | `subject.routes` |
| GET | `/subjects/:id/chapters` | `authenticate` | `getSubjectChapters` | `subject.routes` |
| GET | `/subjects/:id/progress` | `authenticate` | `getSubjectProgress` | `subject.routes` |
| GET | `/tests` | `authenticate` | `getTests` | `test.routes` |
| GET | `/tests/:id` | `authenticate` | `getTestById` | `test.routes` |
| POST | `/tests` | `authenticate`, `authorizeRoles('Platform Admin')` | `createTest` | `test.routes` |
| PUT | `/tests/:id` | `authenticate`, `authorizeRoles('Platform Admin')` | `updateTest` | `test.routes` |
| DELETE | `/tests/:id` | `authenticate`, `authorizeRoles('Platform Admin')` | `deleteTest` | `test.routes` |
| POST | `/tests/:id/start` | `authenticate` | `startTest` | `test.routes` |
| POST | `/tests/:id/submit` | `authenticate` | `submitTest` | `test.routes` |
| POST | `/upsc/exams/import/preview` | `authenticate`, `authorizeRoles('Teacher', 'Institution Admin', 'Platform Admin')` | `previewExamImport` | `upsc.routes` |
| POST | `/upsc/exams/import` | `authenticate`, `authorizeRoles('Teacher', 'Institution Admin', 'Platform Admin')` | `importExam` | `upsc.routes` |
| POST | `/upsc/papers/upload` | `authenticate`, `requireAdmin`, `upload.single('file')` | `uploadAndParsePaper` | `upsc.routes` |
| GET | `/upsc/questions/review` | `authenticate`, `requireModerator` | `getQuestionsForReview` | `upsc.routes` |
| GET | `/upsc/questions/published` | `authenticate` | `getPublishedQuestions` | `upsc.routes` |
| GET | `/upsc/questions/:id` | `authenticate`, `requireModerator` | `getQuestionDetails` | `upsc.routes` |
| PUT | `/upsc/questions/:id/status` | `authenticate`, `requireModerator` | `updateQuestionStatus` | `upsc.routes` |
| PUT | `/upsc/questions/:id` | `authenticate`, `requireModerator` | `editQuestionBody` | `upsc.routes` |
| POST | `/upsc/exams/generate` | `authenticate`, `requireAdmin` | `generateExam` | `upsc.routes` |
| GET | `/upsc/exams` | `authenticate` | `getExams` | `upsc.routes` |
| GET | `/upsc/exams/:id` | `authenticate` | `getExamDetails` | `upsc.routes` |
| PUT | `/upsc/exams/:id` | `authenticate`, `requireAdmin` | `updateExamDetails` | `upsc.routes` |
| DELETE | `/upsc/exams/:id` | `authenticate`, `authenticate` | `deleteExamAdmin` | `upsc.routes` |
| POST | `/upsc/attempts/start` | `authenticate` | `startAttempt` | `upsc.routes` |
| PUT | `/upsc/attempts/:attemptId/answer` | `authenticate` | `autosaveAnswer` | `upsc.routes` |
| POST | `/upsc/attempts/:attemptId/submit` | `authenticate` | `submitAttempt` | `upsc.routes` |
| POST | `/upsc/attempts/:attemptId/integrity-event` | `authenticate` | `recordIntegrityEvent` | `upsc.routes` |
| GET | `/upsc/attempts/:attemptId` | `authenticate` | `getAttempt` | `upsc.routes` |
| GET | `/upsc/attempts/:attemptId/analytics` | `authenticate` | `getAttemptAnalytics` | `upsc.routes` |
| GET | `/upsc/exams/:examId/progress` | `authenticate`, `authenticate` | `getExamLifetimeProgress` | `upsc.routes` |
| GET | `/upsc/exams/:examId/submissions` | `authenticate`, `authenticate` | `getExamSubmissions` | `upsc.routes` |
| PUT | `/upsc/attempts/:attemptId/evaluate/:questionId` | `authenticate`, `authenticate` | `evaluateDescriptiveAnswer` | `upsc.routes` |
| GET | `/users/dashboard` | `authenticate` | `getDashboard` | `user.routes` |
| GET | `/users/stats` | `authenticate` | `getStats` | `user.routes` |
| GET | `/users/search` | `authenticate` | `searchUsers` | `user.routes` |
| GET | `/users/institution` | `authenticate` | `getInstitutionUsers` | `user.routes` |
| GET | `/users/username/:username` | `authenticate` | `getUserByUsername` | `user.routes` |
| GET | `/users/progress` | `authenticate` | `getProgress` | `user.routes` |
| GET | `/users/badges` | `authenticate` | `getBadges` | `user.routes` |
| GET | `/users/streak` | `authenticate` | `getStreak` | `user.routes` |
| POST | `/user-exams/upload` | `authenticate` | `uploadExam` | `userExam.routes` |
| GET | `/user-exams/my-exams` | `authenticate` | `getMyExams` | `userExam.routes` |
| GET | `/user-exams/:id` | `authenticate` | `getExamById` | `userExam.routes` |
| DELETE | `/user-exams/:id` | `authenticate` | `deleteExam` | `userExam.routes` |

106 routes.

## 8. Every old database model

The collections and anything in them are still in MongoDB; only the code was removed. Deleting a model file does not touch data. Field text is copied from the old schema. `timestamps` means MongoDB keeps `createdAt` and `updatedAt`.

### Analytics  (`backend/src/models/Analytics.ts`)

```ts
{
  user: { type: ObjectId, ref: 'User', required: true },
  data: { type: Object }
}, { timestamps: true }
```

### ArchivedChat  (`backend/src/models/ArchivedChat.ts`)

```ts
{
  userId: { type: ObjectId, ref: 'User', required: true },
  chatId: { type: ObjectId, ref: 'Chat', required: true },
  archived: { type: Boolean, default: true }
}, { timestamps: true }
```

Indexes: `{ userId: 1, chatId: 1 }, { unique: true }`

### Attempt  (`backend/src/models/Attempt.ts`)

```ts
{
  user: { type: ObjectId, ref: 'User', required: true },
  test: { type: ObjectId, ref: 'Test', required: true },
  score: { type: Number, default: 0 },
  accuracy: { type: Number, default: 0 },
  timeSpent: { type: Number, default: 0 },
  status: { type: String, enum: ['started', 'in_progress', 'completed', 'abandoned'], default: 'completed' }
}, { timestamps: true }
```

### Chapter  (`backend/src/models/Chapter.ts`)

```ts
{
  title: { type: String, required: true },
  subjectId: { type: ObjectId, ref: 'Subject', required: true },
  completionPercentage: { type: Number, default: 0 }
}, { timestamps: true }
```

### Chat  (`backend/src/models/Chat.ts`)

```ts
{
  participants: [{ type: ObjectId, ref: 'User' }],
  lastMessage: { type: String },
  lastMessageTime: { type: Date, default: Date.now },
  unreadCount: { 
    type: Map,
    of: Number,
    default: {}
  },
  archivedBy: [{ type: ObjectId, ref: 'User' }],
  deletedBy: [{ type: ObjectId, ref: 'User' }],
  mutedBy: [{ 
    userId: { type: ObjectId, ref: 'User' },
    until: { type: Date }
  }],
  status: { type: String, enum: ['pending', 'accepted'], default: 'accepted' },
  initiatedBy: { type: ObjectId, ref: 'User' }
}, { timestamps: true }
```

Indexes: `{ participants: 1 }`, `{ lastMessageTime: -1 }`

### Comment  (`backend/src/models/Comment.ts`)

```ts
{
  post: { type: ObjectId, ref: 'CommunityPost', required: true },
  author: { type: ObjectId, ref: 'User', required: true },
  content: { type: String, required: true }
}, { timestamps: true }
```

### CommunityPost  (`backend/src/models/CommunityPost.ts`)

```ts
{
  author: { type: ObjectId, ref: 'User', required: true },
  content: { type: String, required: true },
  likes: { type: Number, default: 0 }
}, { timestamps: true }
```

### Contact  (`backend/src/models/Contact.ts`)

```ts
{
  userOne: { type: ObjectId, ref: 'User', required: true },
  userTwo: { type: ObjectId, ref: 'User', required: true }
}, { timestamps: true }
```

Indexes: `{ userOne: 1, userTwo: 1 }, { unique: true }`

### Course  (`backend/src/models/Course.ts`)

```ts
{
  title: { type: String, required: true },
  description: { type: String },
  image: { type: String },
  duration: { type: Number },
  enrolledCount: { type: Number, default: 0 }
}, { timestamps: true }
```

### CurrentAffair  (`backend/src/models/CurrentAffair.ts`)

```ts
{
  title: { type: String, required: true },
  summary: { type: String },
  category: { type: String },
  publishedAt: { type: Date, default: Date.now }
}, { timestamps: true }
```

### DailyGoal  (`backend/src/models/DailyGoal.ts`)

```ts
{
  userId: { type: ObjectId, ref: 'User', required: true, unique: true },
  targetMinutes: { type: Number, required: true, default: 60 }
}, { timestamps: true }
```

### Group  (`backend/src/models/Group.ts`)

```ts
{
  name: { type: String, required: true },
  description: { type: String },
  avatar: { type: String },
  owner: { type: ObjectId, ref: 'User', required: true },
  admins: [{ type: ObjectId, ref: 'User' }],
  members: [{ type: ObjectId, ref: 'User' }],
  inviteCode: { type: String },
  inviteLink: { type: String, unique: true },
  privacy: { type: String, enum: ['Public', 'Private', 'Invite Only'], default: 'Public' },
  institutionId: { type: ObjectId, ref: 'Institution' },
  classId: { type: ObjectId, ref: 'Class' },
  examFocus: { type: String },
  targetYear: { type: String },
  joinRequests: [{ type: ObjectId, ref: 'User' }],
  archivedBy: [{ type: ObjectId, ref: 'User' }],
  pinnedBy: [{ type: ObjectId, ref: 'User' }],
  mutedBy: [{ 
    userId: { type: ObjectId, ref: 'User' },
    until: { type: Date }
  }],
  onlyAdminsCanMessage: { type: Boolean, default: false },
  onlyAdminsCanEditInfo: { type: Boolean, default: false },
  onlyAdminsCanInvite: { type: Boolean, default: false }
}, { timestamps: true }
```

### GroupMessage  (`backend/src/models/GroupMessage.ts`)

```ts
{
  groupId: { type: ObjectId, ref: 'Group', required: true },
  senderId: { type: ObjectId, ref: 'User', required: true },
  text: { type: String, default: '' },
  attachments: [{
    fileUrl: String,
    fileName: String,
    fileSize: Number,
    messageType: { type: String, enum: ['image', 'video', 'document', 'audio'] }
  }],
  replyTo: { type: ObjectId, ref: 'GroupMessage' },
  reactions: { type: Map, of: String, default: {} },
  edited: { type: Boolean, default: false },
  deleted: { type: Boolean, default: false },
  deletedForMe: [{ type: ObjectId, ref: 'User' }],
  timestamp: { type: Date, default: Date.now },
  seenBy: [{ type: ObjectId, ref: 'User' }],
  isSystemMessage: { type: Boolean, default: false }
}, { timestamps: true }
```

Indexes: `{ groupId: 1, timestamp: -1 }`

### ImportHistory  (`backend/src/models/ImportHistory.ts`)

```ts
{
  importedBy: { type: ObjectId, ref: 'User', required: true },
  examId: { type: ObjectId, ref: 'Exam' },
  schemaVersion: { type: String, required: true },
  importedAt: { type: Date, default: Date.now },
  status: { type: String, enum: ['success', 'failed'], default: 'success' },
  errorLog: { type: String }
}, { timestamps: true }
```

### LearningActivity  (`backend/src/models/LearningActivity.ts`)

```ts
{
  userId: { type: ObjectId, ref: 'User', required: true, index: true },
  activityType: { 
    type: String, 
    required: true,
    enum: ['question_solved', 'exam_attempted', 'exam_uploaded', 'bookmark_added', 'bookmark_removed', 'revision_completed', 'practice_session', 'mock_test', 'pyq_attempt']
  },
  relatedEntityId: { type: ObjectId },
  relatedEntityType: { type: String, enum: ['Question', 'UserExam', 'Exam', 'Subject', 'Topic'] },
  duration: { type: Number, default: 0 },
  metadata: { type: Mixed }
}, { timestamps: true }
```

### Message  (`backend/src/models/Message.ts`)

```ts
{
  conversationId: { type: ObjectId, ref: 'Chat', required: true },
  senderId: { type: ObjectId, ref: 'User', required: true },
  receiverId: { type: ObjectId, ref: 'User', required: true },
  text: { type: String, default: '' },
  attachments: [{
    fileUrl: String,
    fileName: String,
    fileSize: Number,
    messageType: { type: String, enum: ['image', 'video', 'document', 'audio'] }
  }],
  replyTo: { type: ObjectId, ref: 'Message' },
  timestamp: { type: Date, default: Date.now },
  edited: { type: Boolean, default: false },
  deletedForMe: [{ type: ObjectId, ref: 'User' }],
  deletedForEveryone: { type: Boolean, default: false },
  deliveredAt: { type: Date },
  seenAt: { type: Date, default: null }
}, { timestamps: true }
```

Indexes: `{ conversationId: 1, timestamp: -1 }`, `{ senderId: 1 }`

### MessageRequest  (`backend/src/models/MessageRequest.ts`)

```ts
{
  senderId: { type: ObjectId, ref: 'User', required: true },
  receiverId: { type: ObjectId, ref: 'User', required: true },
  firstMessage: { type: String, required: true },
  status: { type: String, enum: ['pending', 'accepted', 'rejected', 'blocked'], default: 'pending' }
}, { timestamps: true }
```

Indexes: `{ senderId: 1, receiverId: 1 }, { unique: true }`

### MockTest  (`backend/src/models/MockTest.ts`)

```ts
{
  title: { type: String, required: true },
  duration: { type: Number, required: true },
  totalQuestions: { type: Number, required: true }
}, { timestamps: true }
```

### MutedChat  (`backend/src/models/MutedChat.ts`)

```ts
{
  userId: { type: ObjectId, ref: 'User', required: true },
  chatId: { type: ObjectId, ref: 'Chat', required: true },
  muteUntil: { type: Date, required: true }
}, { timestamps: true }
```

Indexes: `{ userId: 1, chatId: 1 }, { unique: true }`

### Paper  (`backend/src/models/Paper.ts`)

```ts
{
  title: { type: String, required: true },
  year: { type: Number, required: true },
  examType: { type: String, required: true },
  paperType: { type: String, required: true },
  pdfUrl: { type: String, required: true },
  uploadStatus: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending' },
  uploadedBy: { type: ObjectId, ref: 'User', required: true }
}, { timestamps: true }
```

### PaperText  (`backend/src/models/PaperText.ts`)

```ts
{
  paperId: { type: ObjectId, ref: 'Paper', required: true, unique: true },
  extractedText: { type: String, required: true }
}, { timestamps: true }
```

### QuestionTag  (`backend/src/models/QuestionTag.ts`)

```ts
{
  name: { type: String, required: true, unique: true },
  category: { type: String },
  institutionId: { type: ObjectId, ref: 'Institution' }
}, { timestamps: true }
```

### Recommendation  (`backend/src/models/Recommendation.ts`)

```ts
{
  userId: { type: ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['practice', 'revision', 'break', 'goal'], required: true },
  message: { type: String, required: true },
  actionUrl: { type: String },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  isDismissed: { type: Boolean, default: false }
}, { timestamps: true }
```

### RevisionPlan  (`backend/src/models/RevisionPlan.ts`)

```ts
{
  user: { type: ObjectId, ref: 'User', required: true },
  topics: [{ type: String }]
}, { timestamps: true }
```

### RevisionQueue  (`backend/src/models/RevisionQueue.ts`)

```ts
{
  userId: { type: ObjectId, ref: 'User', required: true, index: true },
  questionId: { type: ObjectId, ref: 'Question', required: true },
  status: { type: String, enum: ['needs_revision', 'revised'], default: 'needs_revision' },
  addedAt: { type: Date, default: Date.now },
  lastRevisedAt: { type: Date }
}, { timestamps: true }
```

Indexes: `{ userId: 1, questionId: 1 }, { unique: true }`

### StudyPlan  (`backend/src/models/StudyPlan.ts`)

```ts
{
  user: { type: ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  targets: [{ type: String }]
}, { timestamps: true }
```

### Test  (`backend/src/models/Test.ts`)

```ts
{
  title: { type: String, required: true },
  year: { type: Number },
  subject: { type: String },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  questionCount: { type: Number, required: true },
  duration: { type: Number, required: true },
  isLive: { type: Boolean, default: false },
  liveDate: { type: Date },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' }
}, { timestamps: true }
```

### UserProgress  (`backend/src/models/UserProgress.ts`)

```ts
{
  user: { type: ObjectId, ref: 'User', required: true },
  completedTopics: { type: Number, default: 0 }
}, { timestamps: true }
```

### UserSettings  (`backend/src/models/UserSettings.ts`)

```ts
{
  userId: { type: ObjectId, ref: 'User', required: true, unique: true },
  notificationsEnabled: { type: Boolean, default: true },
  soundEnabled: { type: Boolean, default: true },
  vibrationEnabled: { type: Boolean, default: true },
  previewEnabled: { type: Boolean, default: true },
  privacyOnlineStatus: { type: String, enum: ['everyone', 'contacts', 'nobody'], default: 'everyone' },
  privacyLastSeen: { type: String, enum: ['everyone', 'contacts', 'nobody'], default: 'everyone' },
  privacyMessageMe: { type: String, enum: ['everyone', 'contacts', 'nobody'], default: 'everyone' },
  privacyAddGroups: { type: String, enum: ['everyone', 'contacts', 'nobody'], default: 'everyone' },
  readReceipts: { type: Boolean, default: true },
  typingIndicators: { type: Boolean, default: true }
}, { timestamps: true }
```

### Evaluation  (`backend/src/modules/exam/models/Evaluation.ts`)

```ts
{
  responseId: { type: ObjectId, ref: 'QuestionResponse', required: true, unique: true },
  evaluatorId: { type: ObjectId, ref: 'User', required: true },
  marksAwarded: { type: Number, required: true },
  remarks: { type: String },
  isCompleted: { type: Boolean, default: false }
}, { timestamps: true }
```

### ExamAuditLog  (`backend/src/modules/exam/models/ExamAuditLog.ts`)

```ts
{
  examId: { type: String, required: true },
  institutionId: { type: String },
  deletedBy: { type: ObjectId, ref: 'User', required: true },
  deletedAt: { type: Date, default: Date.now },
  reason: { type: String, default: 'Manual deletion via dashboard' },
  action: { type: String, enum: ['DELETE'], default: 'DELETE' },
  metadata: {
    attemptsRemoved: { type: Number, default: 0 },
    questionsRemoved: { type: Number, default: 0 },
    filesRemoved: { type: Number, default: 0 }
  }
}
```

### ExamDraft  (`backend/src/modules/exam/models/ExamDraft.ts`)

```ts
{
  ownerId: { type: ObjectId, ref: 'User', required: true },
  institutionId: { type: ObjectId, ref: 'Institution' },
  title: { type: String, required: true },
  description: { type: String },
  category: { type: String, default: 'Custom' },
  durationMinutes: { type: Number, default: 120 },
  totalMarks: { type: Number, default: 100 },
  passingMarks: { type: Number },
  negativeMarking: { type: Boolean, default: true },
  instructions: [{ type: String }],
  language: { type: String, default: 'english' },
  visibility: { type: String, enum: ['private', 'institution', 'public'], default: 'private' },
  scheduledAt: { type: Date },
  examData: { type: Mixed, default: {} },
  status: { type: String, enum: ['draft', 'published'], default: 'draft' }
}, { timestamps: true }
```

### ExamRules  (`backend/src/modules/exam/models/ExamRules.ts`)

```ts
{
  examId: { type: ObjectId, ref: 'Exam', required: true, unique: true },
  allowCalculator: { type: Boolean, default: false },
  allowBackNavigation: { type: Boolean, default: true },
  allowReview: { type: Boolean, default: true },
  showSolutionsImmediately: { type: Boolean, default: false }, 
  allowFullscreenExit: { type: Boolean, default: true },
  lateEntryBufferMinutes: { type: Number, default: 0 } 
}, { timestamps: true }
```

### ImportSession  (`backend/src/modules/exam/models/ImportSession.ts`)

```ts
{
  ownerId: { type: ObjectId, ref: 'User', required: true },
  institutionId: { type: ObjectId, ref: 'Institution' },
  fileHash: { type: String, required: true },
  originalFileName: { type: String, required: true },
  fileSize: { type: Number, required: true },
  mimeType: { type: String, required: true },
  localFilePath: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['UPLOAD_PENDING', 'UPLOADED', 'FAILED', 'CANCELLED', 'PHASE_2_COMPLETE', 'PHASE_3_COMPLETE', 'PHASE_4_COMPLETE', 'PHASE_5_COMPLETE', 'PHASE_6_COMPLETE', 'PHASE_7_COMPLETE', 'PHASE_8_COMPLETE', 'PHASE_9_COMPLETE', 'PHASE_10_COMPLETE', 'PHASE_11_COMPLETE', 'PHASE_12_COMPLETE'], 
    default: 'UPLOADED' 
  },
  metadata: {
    examTitle: String,
    examType: String,
    durationMinutes: Number,
    totalPages: Number,
    isScanned: Boolean,
    isEncrypted: Boolean,
    readabilityScore: Number,
    pdfVersion: String,
    producer: String,
    detectedLanguage: { type: String, enum: ['English', 'Hindi', 'Bilingual', 'Unknown'] },
    extractedData: [{
        pageNumber: Number,
        rawText: String,
        cleanedText: String,
        isOcr: Boolean,
        detectedLanguage: String
    }],
    questionBlocks: [{
        blockId: String,
        rawText: String,
        startPage: Number,
        endPage: Number
    }],
    parsedQuestions: [{
        questionId: String,
        sourceBlockId: String,
        questionText: String,
        options: [String],
        answerKey: String,
        explanation: String,
        startPage: Number,
        subject: String
    }],
    finalQuestions: [Mixed],
    validationReport: {
        totalErrors: Number,
        totalWarnings: Number,
        issues: [{
            questionNumber: Number,
            type: { type: String }, 
            message: String
        }]
    }
  },
  errorMessage: String,
}, { timestamps: true }
```

Indexes: `{ ownerId: 1, fileHash: 1, status: 1 }`

### Subsection  (`backend/src/modules/exam/models/Subsection.ts`)

```ts
{
  examId: { type: ObjectId, ref: 'Exam', required: true },
  sectionId: { type: ObjectId, ref: 'Section', required: true },
  title: { type: String, required: true },
  description: { type: String },
  order: { type: Number, default: 0 },
  totalQuestions: { type: Number, default: 0 },
  mandatoryAttemptCount: { type: Number }
}, { timestamps: true }
```

### UserExam  (`backend/src/modules/exam/models/UserExam.ts`)

```ts
{
  userId: { type: ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  description: { type: String },
  questionCount: { type: Number, required: true },
  durationMinutes: { type: Number, required: true, default: 60 },
  tags: [{ type: String }],
  examData: { type: Mixed, required: true },
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'published' }
}, { timestamps: true }
```

## 9. Every removed backend file

| File | Lines | Holds |
|---|---|---|
| `controllers/analytics.controller.ts` | 43 | getOverview, getSubjectAnalytics, getGrowthTrend, getWeakAreas, getStrengths |
| `controllers/community.controller.ts` | 478 | getPosts, createPost, updatePost, deletePost, getChats, getGroups, getChatMessages, sendMessage, deleteMessage, deleteChat, archiveChat, muteChat, blockUser, reportUser, getUserProfile, searchChats, getArchivedChats, unarchiveChat, getMutedChats, unmuteChat, getBlockedUsers, unblockUser, getMessageRequests, acceptMessageRequest, rejectMessageRequest, getUserSettings, updateUserSettings |
| `controllers/course.controller.ts` | 30 | getCourses, getCourseById, createCourse, updateCourse, deleteCourse |
| `controllers/currentAffairs.controller.ts` | 32 | getCurrentAffairs, getCurrentAffairById, createCurrentAffair, updateCurrentAffair, deleteCurrentAffair |
| `controllers/educatorProfile.controller.ts` | 62 | getMyProfile, getProfileById, getProfileByUserId, upsertProfile, deleteMyProfile |
| `controllers/import.controller.ts` | 343 | previewExamImport, importExam |
| `controllers/paper.controller.ts` | 77 | uploadAndParsePaper |
| `controllers/personal-learning.controller.ts` | 71 | getOverview, getPracticeDashboard, startPracticeSession, getRevisionDashboard, getProgressAnalytics |
| `controllers/planner.controller.ts` | 34 | getPlans, getPlanById, createPlan, updatePlan, deletePlan |
| `controllers/question.controller.ts` | 78 | getQuestionsForReview, updateQuestionStatus, editQuestionBody, getPublishedQuestions, getQuestionDetails |
| `controllers/resource.controller.ts` | 42 | createResource, getResources |
| `controllers/subject.controller.ts` | 51 | getSubjects, createSubject, getSubjectById, getSubjectChapters, getSubjectProgress |
| `controllers/test.controller.ts` | 40 | getTests, getTestById, createTest, updateTest, deleteTest, startTest, submitTest |
| `middlewares/admin.middleware.ts` | 11 | authorizeAdmin |
| `middlewares/upload.middleware.ts` | 69 | upload |
| `models/Analytics.ts` | 14 | IAnalytics |
| `models/ArchivedChat.ts` | 20 | IArchivedChat |
| `models/Attempt.ts` | 22 | IAttempt |
| `models/Chapter.ts` | 16 | IChapter |
| `models/Chat.ts` | 40 | IChat |
| `models/Comment.ts` | 16 | IComment |
| `models/CommunityPost.ts` | 16 | ICommunityPost |
| `models/Contact.ts` | 17 | IContact |
| `models/Course.ts` | 20 | ICourse |
| `models/CurrentAffair.ts` | 18 | ICurrentAffair |
| `models/DailyGoal.ts` | 16 | IDailyGoal |
| `models/Group.ts` | 55 | IGroup |
| `models/GroupMessage.ts` | 48 | IGroupMessage |
| `models/ImportHistory.ts` | 22 | IImportHistory |
| `models/LearningActivity.ts` | 28 | ILearningActivity |
| `models/Message.ts` | 49 | IMessage |
| `models/MessageRequest.ts` | 22 | IMessageRequest |
| `models/MockTest.ts` | 16 | IMockTest |
| `models/MutedChat.ts` | 20 | IMutedChat |
| `models/Paper.ts` | 26 | IPaper |
| `models/PaperText.ts` | 16 | IPaperText |
| `models/QuestionTag.ts` | 18 | IQuestionTag |
| `models/Recommendation.ts` | 24 | IRecommendation |
| `models/RevisionPlan.ts` | 14 | IRevisionPlan |
| `models/RevisionQueue.ts` | 24 | IRevisionQueue |
| `models/StudyPlan.ts` | 16 | IStudyPlan |
| `models/Test.ts` | 28 | ITest |
| `models/UserProgress.ts` | 14 | IUserProgress |
| `models/UserSettings.ts` | 32 | IUserSettings |
| `modules/exam/controllers/draft.controller.ts` | 52 | createDraft, getMyDrafts, getDraft, updateDraft, deleteDraft, publishDraft |
| `modules/exam/controllers/exam.controller.ts` | 36 | generateExam, getExams, getExamDetails, updateExamDetails, deleteExamAdmin |
| `modules/exam/controllers/examParser.controller.ts` | 770 | upload, uploadPdfMiddleware, uploadAndValidate, cancelUploadSession, analyzePdfStructure, extractTextPhase3, cleanTextPhase4, detectBoundariesPhase6, parseQuestionsPhase7, validatePhase10, commitPhase11 |
| `modules/exam/controllers/testAttempt.controller.ts` | 53 | startAttempt, autosaveAnswer, submitAttempt, getAttemptAnalytics, getAttempt, getExamSubmissions, evaluateDescriptiveAnswer, getExamLifetimeProgress, recordIntegrityEvent |
| `modules/exam/controllers/userExam.controller.ts` | 25 | uploadExam, getMyExams, getExamById, deleteExam |
| `modules/exam/models/Evaluation.ts` | 20 | IEvaluation |
| `modules/exam/models/ExamAuditLog.ts` | 32 | IExamAuditLog |
| `modules/exam/models/ExamDraft.ts` | 42 | IExamDraft |
| `modules/exam/models/ExamRules.ts` | 24 | IExamRules |
| `modules/exam/models/ImportSession.ts` | 150 | IImportSession |
| `modules/exam/models/Subsection.ts` | 24 | ISubsection |
| `modules/exam/models/UserExam.ts` | 28 | IUserExam |
| `modules/exam/parser/README.md` | 95 | default export |
| `modules/exam/parser/assembler/index.ts` | 129 | assembleQuestion |
| `modules/exam/parser/candidate-detector/detectors/answer.ts` | 48 | detectAnswerKeys |
| `modules/exam/parser/candidate-detector/detectors/continuation.ts` | 32 | detectContinuations |
| `modules/exam/parser/candidate-detector/detectors/option.ts` | 82 | detectOptionMarkers |
| `modules/exam/parser/candidate-detector/detectors/passage.ts` | 61 | detectSharedPassages |
| `modules/exam/parser/candidate-detector/detectors/question.ts` | 65 | detectQuestionBoundaries |
| `modules/exam/parser/candidate-detector/detectors/section.ts` | 63 | detectSectionHeadings |
| `modules/exam/parser/candidate-detector/index.ts` | 78 | detectCandidates |
| `modules/exam/parser/candidate-scorer/index.ts` | 154 | scoreCandidates |
| `modules/exam/parser/normalization/index.ts` | 62 | normalizeText |
| `modules/exam/parser/pattern-library/numbering/v1.ts` | 53 | PatternMatch, isQuestionNumber |
| `modules/exam/parser/pattern-library/option-markers/v1.ts` | 55 | isOptionMarker |
| `modules/exam/parser/pipeline.ts` | 136 | ParserPipeline |
| `modules/exam/parser/region-builder/index.ts` | 207 | buildRegions |
| `modules/exam/parser/sequence-resolver/index.ts` | 198 | resolveSequences |
| `modules/exam/parser/state-machine/component-builder.ts` | 111 | ComponentBuilder |
| `modules/exam/parser/state-machine/event-generator.ts` | 156 | generateEvents |
| `modules/exam/parser/state-machine/index.ts` | 36 | parseRegion |
| `modules/exam/parser/state-machine/line-classifiers/explanation.ts` | 19 | detectExplanationMarker |
| `modules/exam/parser/state-machine/line-classifiers/formula.ts` | 19 | detectFormula |
| `modules/exam/parser/state-machine/line-classifiers/image.ts` | 8 | detectImage |
| `modules/exam/parser/state-machine/line-classifiers/table.ts` | 8 | detectTable |
| `modules/exam/parser/state-machine/transition-engine.ts` | 53 | runTransitions |
| `modules/exam/parser/state-machine/transition-table.ts` | 59 | TransitionAction, TransitionRule, getTransition |
| `modules/exam/parser/tests/candidate-detector.spec.ts` | 103 | tests: , should detect complex question numbering styles, should detect complex option marker styles, should detect Roman numerals as option markers, should detect numeric options and emit ambiguous candidates safely, should detect section and subsection headings, should detect shared passages and directions, should correctly store startToken and endToken on candidates |
| `modules/exam/parser/tests/normalization.spec.ts` | 46 | tests: , should handle empty or null strings, should normalize Windows line endings to Unix, should remove zero-width invisible characters, should replace non-breaking spaces with standard spaces, should resolve OCR ligatures, should fix hyphenated soft line breaks, should NOT destroy structural page numbers, should compress excessive newlines to a maximum of two |
| `modules/exam/parser/tests/tokenizer.spec.ts` | 98 | tests: , should split letters, numbers, and punctuation strictly (1.What -> 1, ., What), should correctly parse attached option markers (A)Apple -> A, ), Apple), should preserve decimal numbers (3.14 -> 3.14), should correctly isolate math symbols, should support Unicode inputs (Hindi/Devanagari), should not destroy punctuation during normalization of tokens, should track columns accurately even with mixed spacing |
| `modules/exam/parser/tokenizer/index.ts` | 137 | tokenize |
| `modules/exam/parser/types/index.ts` | 465 | ScoringConfig, ParserConfig, ParserStatistics, ParserContext, ParserResult, DocumentMetadata, ParsedPage, ParsedDocument, ParserInput, NormalizedText, BoundingBox, FontInfo, Token, Line, SharedContext, TableCell, TableRegion, TableReference, ImageRegion, ImageReference, Candidate, ScoreExplanation, ScoredCandidate, SequenceWarning, OptionChain, QuestionChain, ResolvedSequence, QuestionRegion, ExtractedOption, QuestionType, IntermediateOption, IntermediateQuestion, ExtractedQuestion, ComponentType, Component, OptionComponent, ParserEvent, ParsedEvent, ParserState, ComponentConfidence |
| `modules/exam/services/ExamAnalyticsService.ts` | 173 | ExamAnalyticsService, getAttemptAnalytics, getExamLifetimeAnalytics |
| `modules/exam/services/ExamAttemptService.ts` | 165 | ExamAttemptService, startAttempt, autosaveAnswer, getAttempt, recordIntegrityEvent |
| `modules/exam/services/ExamBuilderService.ts` | 263 | ExamBuilderService, generateExam, getExams, getExamDetails, updateExamDetails, deleteExamAdmin, uploadUserExam, getUserExams, getUserExamDetails, deleteUserExam |
| `modules/exam/services/ExamDeletionService.ts` | 121 | ExamDeletionService, deleteExam, deleteDraft |
| `modules/exam/services/ExamEvaluationService.ts` | 190 | ExamEvaluationService, submitAttempt, getExamSubmissions, evaluateDescriptiveAnswer |
| `modules/exam/services/draft.service.ts` | 150 | default export |
| `routes/analytics.routes.ts` | 16 | route list, see section 7 |
| `routes/community.routes.ts` | 36 | route list, see section 7 |
| `routes/course.routes.ts` | 16 | route list, see section 7 |
| `routes/currentAffairs.routes.ts` | 16 | route list, see section 7 |
| `routes/draft.routes.ts` | 17 | route list, see section 7 |
| `routes/educatorProfile.routes.ts` | 19 | route list, see section 7 |
| `routes/exam-parser.routes.ts` | 47 | route list, see section 7 |
| `routes/personal-learning.routes.ts` | 16 | route list, see section 7 |
| `routes/planner.routes.ts` | 15 | route list, see section 7 |
| `routes/resource.routes.ts` | 13 | route list, see section 7 |
| `routes/subject.routes.ts` | 16 | route list, see section 7 |
| `routes/test.routes.ts` | 18 | route list, see section 7 |
| `routes/upsc.routes.ts` | 51 | route list, see section 7 |
| `routes/userExam.routes.ts` | 15 | route list, see section 7 |
| `services/analytics.service.ts` | 6 | calculateAnalytics |
| `services/class-management.service.ts` | 69 | ClassManagementService, createClass, updateClass, deleteEmptyClass |
| `services/community.service.ts` | 6 | fetchPosts |
| `services/course.service.ts` | 21 | getAllCourses, getCourseById, createCourse, updateCourse, deleteCourse |
| `services/currentAffairs.service.ts` | 6 | fetchCurrentAffairs |
| `services/dashboard.service.ts` | 57 | DashboardService, getInstitutionStats |
| `services/educatorProfile.service.ts` | 48 | EducatorProfileService, getProfileByUserId, getProfileById, upsertProfile, deleteProfile |
| `services/enrollment.service.ts` | 66 | EnrollmentService, enrollStudent, unenrollStudent |
| `services/gemini.service.ts` | 135 | parseExamTextWithAI, assignSubjectsWithAI |
| `services/learning-activity.service.ts` | 144 | LearningActivityService, logActivity, getDailyProgress, getStreak, getDashboardStats, getProgressAnalytics |
| `services/pdf.service.ts` | 23 | extractTextFromPdfBuffer, extractTextFromPdfUrl |
| `services/planner.service.ts` | 6 | fetchPlanner |
| `services/practice.service.ts` | 56 | PracticeService, getPracticeDashboard, generatePracticeSession |
| `services/questionExtractor.service.ts` | 47 | extractQuestionsFromText |
| `services/recommendation.service.ts` | 54 | RecommendationService, generateRecommendations |
| `services/revision.service.ts` | 40 | RevisionService, getRevisionDashboard, getRevisionQuestions, markRevised |
| `services/subject.service.ts` | 6 | fetchSubjects |
| `services/test.service.ts` | 31 | getAllTests, getTestById, createTest, updateTest, deleteTest, startTest, submitTest |
| `services/user.service.ts` | 9 | getUserProfile |
| `validators/community.validator.ts` | 10 | postValidation, commentValidation |
| `validators/course.validator.ts` | 9 | courseValidation |
| `validators/currentAffairs.validator.ts` | 9 | createCurrentAffairValidation |
| `validators/planner.validator.ts` | 8 | planValidation |
| `validators/test.validator.ts` | 9 | testValidation |
| `validators/user.validator.ts` | 7 | updateProfileValidation |
| `backend/docs/api-routes.md` | 73 | default export |

## 10. Every removed app file

"Calls" are the server paths the file used (`:x` is a value filled in). "Goes to" are the screens it opened. "Shows" is wording found in the file, to recognise it.

| File | Lines | Calls | Goes to | Shows |
|---|---|---|---|---|
| `app/(admin)/_layout.tsx` | 51 |  | /(tabs); /(tabs)/profile | exports AdminLayout |
| `app/(admin)/exam/[id]/index.tsx` | 307 | DELETE /upsc/exams/:x; GET /upsc/exams/:x; PUT /upsc/exams/:x | /(admin)/exam/:x/question/:x; /exam/:x/submissions | Edit Question / Exam Preview / Questions / Marks / Duration / View Submissions & Evaluate / All Questions |
| `app/(admin)/exam/[id]/question/[questionId].tsx` | 274 | GET /upsc/questions/:x; PUT /upsc/questions/:x |  | Done / Edit Question / Save / Question Text / Topic / Options / Correct / Explanation |
| `app/(admin)/import.tsx` | 298 | POST /upsc/exams/import; POST /upsc/exams/import/preview | /(tabs)/admin | Import JSON Exam / Select JSON File / JSON Validated Successfully / Exam Preview / Duration / Total Marks / Questions / Sections / Cancel / Confirm & Import |
| `app/(admin)/index.tsx` | 200 | GET /users/admin/dashboard-stats |  | Admin Panel / Manage platform content and users. / Total Users / Total Exams / Test Attempts / Questions / Modules |
| `app/(admin)/papers.tsx` | 106 | GET /upsc/exams | /(admin)/exam/:x; /(admin)/import | Exam Management / Imported Exams / No exams imported yet. |
| `app/(admin)/settings.tsx` | 163 |  |  | System Settings / Application Name / Support Email / Maintenance Mode / Push Notifications / Allow sending global FCM push notifications. / Email Triggers / Active Gateway / Razorpay / Stripe / Save Configurations |
| `app/(admin)/user/[id].tsx` | 397 | GET /users/admin/:x; PUT /users/admin/:x/role | /(tabs)/community; /test/:x/result | User Profile / Tests Taken / Avg Score / Day Streak / Send Email / Message / In Contact With / This user has not messaged anyone yet. / Test Performance / Score / Accuracy / Correct / Wrong / This user has not attempted any tests yet. |
| `app/(admin)/users.tsx` | 135 | GET /users/admin/all | /(admin)/user/:x | View / User Management / No users found. |
| `app/(auth)/_layout.tsx` | 11 |  |  | exports AuthLayout |
| `app/(auth)/login.tsx` | 340 | POST /auth/login | /(tabs); /restore; /signup | Mindoviaa / Welcome back / Continue your exam preparation journey / Sign up free |
| `app/(auth)/restore.tsx` | 158 | POST /account/cancel-delete | /(tabs); /login | Account Scheduled for Deletion |
| `app/(auth)/signup.tsx` | 356 | GET /users/check-username; POST /auth/register | /(tabs); /login | Mindoviaa / Join the Academic Platform / Create Account / Checking... / Who are you? / Log in |
| `app/(moderator)/pending.tsx` | 119 | GET /upsc/questions/review; PUT /upsc/questions/:x/status | /(tabs) | Pending Reviews / Reject / Edit / Approve / No pending questions. |
| `app/(tabs)/_layout.tsx` | 90 |  |  | exports TabsLayout |
| `app/(tabs)/admin.tsx` | 124 | GET /users/admin/dashboard-stats | /(tabs) | Admin Panel / System Overview & Management / Total Users / Total Exams / Test Attempts / Questions / Management Modules |
| `app/(tabs)/community.tsx` | 709 | DELETE /chats/:x; DELETE /groups/:x; GET /chats; GET /chats/requests; GET /groups; POST /chats/:x/archive; POST /chats/:x/mute; POST /chats/block/:x; POST /chats/report; POST /groups/:x/archive; POST /groups/:x/leave; POST /groups/:x/mute; POST /groups/:x/pin; POST /groups/report | /chat/:x; /create-group | No messages yet. / No conversations found. / Create Group / Your Groups / You haven't joined any groups yet. / Messages / Groups / Mute Notifications / Archive Chat / Delete Chat / Block User / Report User / Cancel / Pin Group |
| `app/(tabs)/index.tsx` | 222 |  |  | exports HomeScreen |
| `app/(tabs)/learning.tsx` | 301 | GET /learning/spaces | /learning/create-institution; /learning/join; /learning/personal; /learning/space/:x/intro | Learning Spaces / Your educational workspaces and institutions / You haven't joined any learning spaces yet. / Join Institution / Create Institution / Create Independent Workspace |
| `app/(tabs)/moderator.tsx` | 71 |  | /(tabs) | Moderator Panel / Content Moderation Queue / Task Queues |
| `app/(tabs)/profile.tsx` | 791 | GET /educator-profile/me; POST /auth/logout; POST /auth/logout-others; POST /auth/send-otp; POST /auth/verify-otp; POST /educator-profile; PUT /users/password; PUT /users/profile | /login | Personal Stats / Tests Attempted / Avg. Score / Day Streak / Cancel / Save / Edit Bio / About You |
| `app/chat/[id].tsx` | 572 | DELETE :x/:x/messages/:x; GET /groups/:x; GET :x/:x/messages; POST :x/:x/messages; POST :x/:x/read | /groups/info/:x | This message was deleted / Only admins can send messages / Message Actions / Copy Message / Delete for everyone / Delete for me / Cancel |
| `app/community/archived.tsx` | 103 | DELETE /community/chats/:x; GET /chats; POST /chats/:x/archive | /chat/:x | Archived Chats / No archived chats. |
| `app/community/blocked.tsx` | 97 | DELETE /community/users/block/:x; GET /community/users/blocked |  | Blocked Users / No blocked users. / Unblock |
| `app/community/discover.tsx` | 205 | GET /users/search; POST /chats; POST /chats/requests | /chat/:x | Discover People / Search globally by exact Unique ID or Name. / No users found with this Unique ID. / Search to discover new people. / Message Request / Cancel / Send Request |
| `app/community/help.tsx` | 74 |  |  | Help & Support / How can we help you? / Contact Support Team / Frequently Asked Questions / How do I join a private group? / How do I block someone? / Can I recover a deleted chat? |
| `app/community/muted.tsx` | 95 | GET /chats; POST /chats/:x/mute | /chat/:x | Muted Chats / No muted chats. / Muted / Unmute |
| `app/community/notifications.tsx` | 99 | GET /community/settings; PUT /community/settings |  | Notifications / Message Notifications / Sound / Vibration / Preview Messages |
| `app/community/privacy.tsx` | 107 | GET /community/settings; PUT /community/settings |  | Privacy / Visibility / Messaging / Read Receipts / Typing Indicators |
| `app/community/requests.tsx` | 142 | GET /chats/requests; POST /chats/requests/:x/respond | /chat/:x | Block / Reject / Accept / Message Requests / You have no pending message requests. |
| `app/create-group.tsx` | 358 | GET /users/search; POST /groups | /chat/:x | Create Group / Group Name / Group Description / Group Picture / Help members recognize the group easily. / Gallery / Camera / Remove / Privacy / Who can join this group? / Public / Anyone can join directly / Private / Requires approval to join |
| `app/editor/_layout.tsx` | 12 |  |  | exports EditorLayout |
| `app/editor/exam/[id].tsx` | 1176 |  | /editor/exam/:x/section/:x/question/:x; /learning/personal | Save Order / Publish / Paper Outline / Add New Section / Publish Exam / Allow Late Entry / Randomization Settings / Section Order / Fixed / Random / Question Order / Confirm Publish / Delete Question / Are you sure you want to delete this question? |
| `app/editor/exam/[id]/section/[sectionId]/question/[questionId].tsx` | 389 |  |  | Done / Edit Question / Save / Question Text / Question Type / Options / Correct / Explanation / Live Preview |
| `app/editor/exam/create.tsx` | 307 | POST /drafts | /editor/exam/:x; /editor/exam/import-pdf | Action Required / Understood / Create New Exam / Category / Rules & Regulations / Add specific instructions for this exam / Import Exam from PDF / Import Exam from JSON / Create Draft & Continue |
| `app/editor/exam/import-pdf.tsx` | 684 | POST /exam-parser/analyze-pdf/:x; POST /exam-parser/assign-subjects/:x; POST /exam-parser/build-json/:x; POST /exam-parser/cancel/:x; POST /exam-parser/clean-text/:x; POST /exam-parser/commit/:x; POST /exam-parser/detect-boundaries/:x; POST /exam-parser/detect-language/:x; POST /exam-parser/extract-text/:x; POST /exam-parser/parse-questions/:x; POST /exam-parser/validate/:x | /editor/exam/:x | Understood / Import from PDF / Pipeline Status / Tap to change file / Select PDF Document / Tap to browse files / Uploading... / Open Exam Editor / Cancel Pipeline |
| `app/exam/[id].tsx` | 212 | GET /user-exams/:x |  | Invalid Exam Data / Go Back / Prev / Next |
| `app/exam/[id]/evaluate/[attemptId].tsx` | 272 | GET /upsc/attempts/:x/analytics; GET /upsc/exams/:x; PUT /upsc/attempts/:x/evaluate/:x |  | Evaluate Submission / Not Answered / No text provided. / Grade this Answer |
| `app/exam/[id]/submissions.tsx` | 165 | GET /upsc/exams/:x; GET /upsc/exams/:x/submissions | /exam/:x/evaluate/:x | Evaluated / Pending Eval / Class Submissions / Dashboard Overview / Total Submissions / Avg Score / Student Submissions / No submissions yet. |
| `app/explore.tsx` | 181 |  |  | Explore / Expo documentation / The layout file in / Learn more / For static images, you can use the |
| `app/groups/archived.tsx` | 103 | GET /groups; POST /groups/:x/archive | /chat/:x | Archived Groups / No archived groups |
| `app/groups/discover.tsx` | 143 | GET /groups/link/:x; POST /groups/:x/join; POST /groups/:x/request | /chat/:x | Discover Groups / Enter Group Invite Link / Find / Already Joined / Request Pending / No group found with this invite link. / Enter a valid invite link to view group details. |
| `app/groups/info/[id].tsx` | 426 | DELETE /groups/:x; GET /groups/:x; GET /users/profile; POST /groups/:x/admins; POST /groups/:x/leave; POST /groups/:x/members/:x/remove; PUT /groups/:x | /(tabs)/community | Group Info / Description / Details / Group Settings / Private Group / Only approved members can join / Only Admins Can Message / Only Admins Can Edit Info / Only Admins Can Invite / Owner / Admin / Leave Group / Delete Group / Edit Group Info |
| `app/groups/muted.tsx` | 109 | GET /groups; POST /groups/:x/mute | /chat/:x | Muted Groups / No muted groups |
| `app/groups/privacy.tsx` | 92 | GET /users/profile; PUT /users/profile |  | Group Privacy Settings / Who can add me to groups? / Everyone / Anyone can add you directly to groups / Only by Invite / Users can only send you group invites |
| `app/institution/settings.tsx` | 499 | GET /institutions/mine; PATCH /institutions/:x; PATCH /institutions/:x/invitation/status; PATCH /institutions/:x/settings; POST /institutions/:x/ownership/transfer | /learning | Identity / Invitation Codes / Access & Join Policies / Global Teacher Permissions / Student Policies / Ownership / Transfer Ownership / Danger Zone / Delete Institution / Institution Settings / Continue / Save Changes / Security Confirmation / Cancel |
| `app/institution/setup.tsx` | 208 | PUT /institutions/setup | /(tabs) | Institution Setup / Complete your Profile / Basic Details / Location / Contact Information / Skip optional fields for now |
| `app/learning/create-institution.tsx` | 172 | POST /institutions | /(tabs)/learning | Create Institution / Institution Details / Set up your organization's digital workspace. |
| `app/learning/join.tsx` | 208 | GET /institutions/join-info; POST /institutions/join | /(tabs)/learning | Join Institution / Enter Invite Code / Academic Details / No additional academic details are required. |
| `app/learning/personal.tsx` | 811 | DELETE /drafts/:x; DELETE /upsc/exams/:x; GET /personal-learning/overview; GET /personal-learning/practice; GET /personal-learning/progress; GET /personal-learning/revision; GET /upsc/exams; POST /personal-learning/practice/session; POST /user-exams/upload | /editor/exam/:x; /editor/exam/create; /test/:x/attempt; /test/:x/instructions; /test/:x/progress | Today's Goal / For You / Quick Actions / Continue Last Activity / Practice Questions / Open My Exams / Revision / Performance Summary / Questions Solved / Accuracy / Study Time / My Exams / Create Exam / No Exams Uploaded |
| `app/learning/space/[id]/intro.tsx` | 291 | GET /learning/space/:x | /learning/space/:x/workspace | Students / Classes / Teachers / Contact & Info |
| `app/learning/space/[id]/requests.tsx` | 144 | GET /institutions/:x/requests; POST /institutions/:x/requests/:x/:x |  | Pending Requests / No pending requests found. / Reject / Approve |
| `app/learning/space/[id]/rules.tsx` | 94 |  |  | Assignment Engine / New Rule |
| `app/learning/space/[id]/workspace.tsx` | 471 | GET /announcements; GET /classes; GET /institutions/:x; GET /institutions/:x/calendar; GET /institutions/:x/dashboard; GET /institutions/:x/members; GET /resources; GET /subjects; GET /upsc/exams; POST /classes | /editor/exam/:x; /editor/exam/create; /profile/educator/:x; /test/:x/instructions | Featured Resources / No resources shared yet. / Recent Announcements / No recent announcements. / Academic Classes / New Class / No classes established. / Faculty & Teachers / Academic Subjects / New Subject / No subjects established. / Learning Resources / Upload Resource / No resources uploaded yet. |
| `app/old-welcome.tsx` | 419 |  | /(tabs); /login; /signup | Daily Goals / Adaptive / All India Rank / Detailed Analysis / Mindoviaa / Don't have an account? / Sign up |
| `app/preview/home-v1.tsx` | 155 |  |  | Hi Aarav / Coming up / Homework / Tap the pile to see the next one |
| `app/preview/home.tsx` | 159 |  |  | Hi, Aarav |
| `app/privacy.tsx` | 96 |  |  | Privacy Policy |
| `app/profile/educator/[id].tsx` | 198 | GET /educator-profile/user/:x |  | Educator profile not found. / Go Back / About / Domains & Expertise / Languages / Research Publications / Read Paper |
| `app/test/[id]/_layout.tsx` | 14 |  |  | exports TestLayout |
| `app/test/[id]/attempt.tsx` | 815 | GET /upsc/attempts/:x; GET /upsc/exams/:x; POST /upsc/attempts/:x/integrity-event; POST /upsc/attempts/:x/submit; PUT /upsc/attempts/:x/answer | /learning/personal; /test/:x/result | Question Palette / Answered / Not Answered / For Review / Not Visited / Submit Test / Submit Test? / Unanswered / Submit Final Test / Continue Test / Integrity Violation / You have left the examination screen. / Exit Examination? / Submit |
| `app/test/[id]/instructions.tsx` | 387 | GET /upsc/exams/:x; POST /upsc/attempts/start | /test/:x/attempt | TEST OVERVIEW / Questions / Total Marks / Duration / Negative Marks / Question Status Legend / Not Visited / Not Answered / Answered / Marked for Review / Rules & Regulations / Exam Not Started Yet / Start Exam |
| `app/test/[id]/progress.tsx` | 198 | GET /upsc/exams/:x/progress | /test/:x/instructions; /test/:x/result | No attempts yet. / Attempt your first exam to begin tracking progress. / Lifetime Progress / Strong Topics / No strong topics yet. / Weak Topics / No weak topics yet. |
| `app/test/[id]/result.tsx` | 306 | GET /upsc/attempts/:x/analytics | /(tabs)/learning; /learning/personal; /test/:x/instructions; /test/:x/review | Results Pending / Test Completed / Submitted / Score Percentage / Performance Overview / Correct / Wrong / Skipped / Time Limit / Class Standing / Exam Integrity / Insights & Recommendations / Integrity Timeline |
| `app/test/[id]/review.tsx` | 261 | GET /upsc/attempts/:x/analytics; GET /upsc/exams/:x |  | Solutions Review / Detailed Explanation / Explanation |
| `components/InstitutionForm/InstitutionForm.tsx` | 287 |  |  | Institution Logo / Institution Banner / Contact Information / Location Information |
| `components/QuestionRenderer.tsx` | 155 |  |  | exports  |
| `components/animated-icon.module.css` | 7 |  |  | exports  |
| `components/animated-icon.tsx` | 132 |  |  | exports AnimatedSplashOverlay, AnimatedIcon |
| `components/animated-icon.web.tsx` | 109 |  |  | exports AnimatedSplashOverlay, AnimatedIcon |
| `components/common/AnalyticsComponents.tsx` | 221 |  |  | exports SectionHeader, CompactCard, StatChip, SmallButton, TrendIndicator, ProgressBar, TopicCard, MetricRow |
| `components/common/Button.tsx` | 78 |  |  | exports Button |
| `components/common/Card.tsx` | 26 |  |  | exports Card |
| `components/common/CustomDropdown.tsx` | 204 |  |  | No options available |
| `components/common/Input.tsx` | 99 |  |  | exports Input |
| `components/dashboard/InstitutionAdminDashboard.tsx` | 321 | GET /announcements; GET /classes; GET /institutions/:x/dashboard; GET /institutions/:x/members; GET /institutions/:x/requests; GET /institutions/mine; GET /resources; GET /subjects | /institution/settings; /learning/space/:x/requests; /learning/space/:x/rules; /learning/space/:x/workspace | Statistics / Total Teachers / Total Students / Total Classes / Total Subjects / Total Resources / Pending Requests / Quick Insights / Today's Active Classes / Pending Join Requests / Upcoming Deadlines / Recent Activity / No recent activity found. / Recent Announcements |
| `components/dashboard/PlatformAdminDashboard.tsx` | 304 | GET /dashboard/admin |  | Institution Overview / No institutions registered yet. / Manage / Moderation Queue / Great! The platform is running smoothly. / Review / Security Alerts / No active security alerts. |
| `components/dashboard/StudentDashboard.tsx` | 564 | GET /dashboard/student | /test/:x/instructions | Today's Study Goal / Learning Progress / Tests Done / Avg Score / Accuracy / Recommended Practice / Upcoming Tests / No upcoming tests. Explore Personal Learning. / Attempt / Pending Assignments / No pending assignments. You're all caught up. / Teacher Announcements / No new announcements. / Institution Updates |
| `components/dashboard/TeacherDashboard.tsx` | 600 | GET /dashboard/teacher | /learning | Create Test / Upload Resource / Create Assignment / Publish Announcement / Pending Tasks / Great work! You're all caught up. / Review Assignment / Review / Evaluate Test / Evaluate / Today's Classes / You don't have any classes today. / Create one from the Learning module. / Open Class |
| `components/dashboard/widgets/ActivityTimelineWidget.tsx` | 92 |  |  | exports ActivityTimelineWidget |
| `components/dashboard/widgets/StatisticsWidget.tsx` | 67 |  |  | exports StatisticsWidget |
| `components/dashboard/widgets/SystemHealthWidget.tsx` | 74 |  |  | System Health |
| `components/editor/CustomCalendar.tsx` | 260 |  |  | exports CustomCalendar |
| `components/editor/CustomTimePicker.tsx` | 290 |  |  | ENTER TIME / Hour / Minute / CANCEL |
| `components/editor/SectionNode.tsx` | 298 |  |  | Section Rules / Add Subsection / Add Question / Attempt Rule / Target Question Count / Save Rules |
| `components/exam/DescriptiveAnswerInput.tsx` | 487 |  |  | Your Answer / Saving... / Remove / Add Image / Add Document |
| `components/external-link.tsx` | 26 |  |  | exports ExternalLink |
| `components/hint-row.tsx` | 36 |  |  | exports HintRow |
| `components/profile/DeleteAccountModal.tsx` | 354 | GET /account/deletion-info; POST /account/delete |  | Delete Account / Are you sure you want to delete your account? / Cancel / Continue / Back / Final Confirmation / Please enter your password and type / Delete My Account |
| `components/progress/LinearProgressBar.tsx` | 53 |  |  | exports LinearProgressBar |
| `components/progress/ProgressRing.tsx` | 94 |  |  | exports ProgressRing |
| `components/themed-text.tsx` | 74 |  |  | exports ThemedText |
| `components/themed-view.tsx` | 17 |  |  | exports ThemedView |
| `components/ui/collapsible.tsx` | 66 |  |  | exports Collapsible |
| `components/web-badge.tsx` | 44 |  |  | exports WebBadge |
| `constants/examData.ts` | 67 |  |  | exports EXAM_DATA |
| `constants/theme.ts` | 66 |  |  | exports Colors, Fonts, Spacing, BottomTabInset, MaxContentWidth |
| `context/ExamEditorContext.tsx` | 100 | DELETE /drafts/:x; GET /drafts/:x; POST /upsc/exams/import; PUT /drafts/:x |  | exports ExamEditorProvider, useExamEditor |
| `data/mockData.ts` | 86 |  |  | exports mockUser, mockProgress, mockTargets, mockSubjectProgress, mockRecentActivity, mockMockTests, mockProfile |
| `global.css` | 10 |  |  | exports  |
| `hooks/use-color-scheme.ts` | 2 |  |  | exports  |
| `hooks/use-color-scheme.web.ts` | 22 |  |  | exports useColorScheme |
| `hooks/use-theme.ts` | 15 |  |  | exports useTheme |
| `redesign/BubbleSheet.tsx` | 101 |  |  | exports BubbleSheet |
| `redesign/ChunkyButton.tsx` | 48 |  |  | exports ChunkyButton |
| `redesign/DailyQuestion.tsx` | 152 |  |  | Question of the day |
| `redesign/SubjectArt.tsx` | 100 |  |  | exports SubjectArt |
| `redesign/SubjectDeck.tsx` | 84 |  |  | Pick a subject |
| `redesign/Tasks.tsx` | 103 |  |  | exports ExamTickets, HomeworkStack |
| `redesign/haptics.ts` | 13 |  |  | exports tap, tick, result |
| `redesign/sampleData.ts` | 45 |  |  | exports subjects, deckOrder, goalTotal, answeredToday, daily, exams, homework |
| `redesign/tokens.ts` | 32 |  |  | exports c, f, GUTTER |
| `redesign/v2/Horizon.tsx` | 219 |  |  | exports Horizon |
| `redesign/v2/Press.tsx` | 23 |  |  | exports Press |
| `redesign/v2/Sections.tsx` | 279 |  |  | Try again / Subjects / Practise these topics / Next exams |
| `redesign/v2/sampleData.ts` | 39 |  |  | exports history, DAYS_AHEAD, exams, plan, subjects, daily |
| `redesign/v2/tokens.ts` | 41 |  |  | exports c, f, SKY_ORDER, skies, skyForHour, PAD |
| `theme/colors.ts` | 29 |  |  | exports colors |
| `theme/index.ts` | 87 |  |  | exports typography, spacing, shadows, borderRadii |
