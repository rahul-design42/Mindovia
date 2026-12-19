# Mindovia: architecture and progress

**Update this file in the same piece of work as every code change:** the phase table, the section the change touches, and one line in the change log. It describes the code as it is now, not as planned. `PROJECT_BRIEF.md` holds the product idea; where its status notes disagree with this file, this file is right.

Last updated: 18 December 2026

## 1. Phases

| # | Phase | Covers | Status |
|---|---|---|---|
| 1 | **Accounts and security** | Sign-up, email codes, sign-in, password reset, devices, account deletion, roles, institution approval and joining | **Built and tested on the laptop. Not live yet** |
| 2 | Exam engine | Make, edit, publish, take and mark exams; results and solutions | **Built and tested on the laptop (18 Dec 2026). Not live yet, not yet tried on a phone.** Making an exam from a PDF is phase 3 |
| 3 | Question paper parser | Turn PDFs and scans into questions, with a review step | Not started. Old parser cannot finish an import and rejects scanned PDFs |
| 4 | Personal learning | Practice, revision, progress, weak topics | Not started |
| 5 | Institutions and classes | Classes, subjects, calendar, announcements | **Institution page, classes, notices, calendar, people and settings built and tested on the laptop (18 Dec 2026).** Subjects are not built |
| 6 | Teaching tools | Notes, lecture videos, homework | Not started |
| 7 | Chat and notifications | Messages, groups, push notifications | Not started. Old chat backend exists |
| 8 | Admin and launch | Platform admin tools, error reports, Play Store | Overview, users and institution approval were done in phase 1. The rest is not started |

### Phase 2: still to be tested by the owner
Built and covered by server tests, but not yet tried by hand. The owner will test these later.
- [ ] Institution exams in the app. Needs an institution on the demo accounts (`demo_institution` opens one, `rahul` approves it, `demo_teacher` and `demo_student` join). Then: publish to it, the start time and "Clock starts at this time for everyone", the leave limit with its warning and early ending, the back-button block, submissions, marking written answers, releasing marks and marks at a set time
- [ ] The exam lock (Android screen pinning, `frontend/modules/exam-lock`). Never compiled or run: it needs an Android build of the app, not Expo Go
- [ ] On a real phone: hold-and-drag on a long section, the day and time picker, the exam cards in My exams, the Save button's "Saved" state, and the app reaching the top and bottom edges
- [ ] Square option letters while taking an exam (seen only in solutions), and the question palette's numbering

### Left to finish phase 1
- [x] Clear the live MongoDB (done 18 Dec 2026: all 53 collections dropped from the Atlas database `test`; local `.localdb` removed too)
- [ ] Brevo: key and Gmail sender are in `backend/.env` and a test email was accepted (18 Dec 2026). Still to do: same two values in Render; a domain sender before launch
- [ ] Update the live server. It still runs the old code, which the new app cannot use
- [x] Make the first platform admin (done 18 Dec 2026: username `rahul`)
- [x] Checked end to end on 18 Dec 2026: API run against a test server (accounts, pictures, institution create → approve → join), every screen driven in a browser, and keyboard and photo picking on an Android 14 emulator. Not yet repeated on a physical phone with a non-Google keyboard

## 2. Overview

```
App (frontend/)  --HTTPS /api-->  Server (backend/)  -->  MongoDB
Expo, React Native                Express, TypeScript --> Cloudinary (images)
Android, iOS, web  <--Socket.IO-- chat events         --> Brevo (email)
```

| Service | Used for | State |
|---|---|---|
| Render | Runs the server | In use, old code |
| MongoDB | All data | In use |
| Cloudinary | Uploaded images | In use by the backend |
| Brevo | Email codes and messages | Code ready, no key yet |
| Cloudflare R2 | Lecture videos | Planned, phase 6, one account |
| Google Gemini, Google Sign-In | Nothing | Installed, not used |

## 3. Frontend (`frontend/src`)

| Path | What it is |
|---|---|
| `app/_layout.tsx` | Root. Loads fonts and holds the **guard**, which decides who may open which screen |
| `app/index.tsx`, `app/ui/**` | All current screens: `auth, home, learn, exam, space, chat, profile, admin` |
| `ui/kit.tsx` | Shared parts: text, cards, buttons, fields, `Screen`, `Body`, `Footer`, `Header`, bottom navigation |
| `ui/keyboard.tsx` | Keyboard handling for all screens |
| `ui/data.tsx` | `useLoad` (read), `useAction` (save), `Waiting`, `Empty`, `Note`, `Soon` |
| `ui/auth.tsx` | Sign-up in progress, password rules, step bar |
| `ui/pictures.tsx` | `Avatar` (photo or logo, initials when there is none), `pickPicture`, `sendPicture`, `PictureEditor` |
| `ui/inputs.tsx`, `icons.tsx`, `theme.ts`, `routes.ts` | Code boxes and choices, icons, colours and fonts, list of every screen |
| `context/AuthContext.tsx` | Who is signed in |
| `services/api.ts`, `storage.ts` | Calls to the server; saved sign-in (keychain on phones, localStorage on web) |
| Other folders in `app/`, `components/`, `redesign/` | Before the redesign. The guard blocks these screens. Kept for reference until their phase is rebuilt |

**Rules**
- **No invented data.** Every number or name comes from the server or the person. A feature that is not built uses `Soon`. The designs with sample data are in `UI/code-with-sample-data`.
- **Navigation** goes through `go`, `replace` and `back` with names from `ui/routes.ts`. Screens do not navigate after sign-in or sign-out; the guard does.
- **Keyboard.** `Screen` wraps everything in `KeyboardRoom`, which takes away the keyboard's height. `Body` scrolls in what is left and moves the focused field into view, `Footer` sits above the keyboard, and the bottom navigation hides. New screens get this by using `Screen` + `Body` and the kit's `Field`, `Input` or `CodeInput`. Do not use a bare `TextInput` or `ScrollView` in a screen.
- **Platform admin** uses the same four tabs as everyone. Home is `app/ui/admin/overview.tsx` (what needs approval, platform numbers, Users / Institutions to check / Exams and papers, newest accounts). The last tab is titled Settings (gear icon) and has four rows that each open a different screen: Edit profile, Account and security, Platform settings, Help; then Sign out. It has no top-right button, and Users is reached from Home only. Other roles see the same screen titled Profile, without the Platform card; students also get an Exam goal row (`profile/goal.tsx`). `admin/settings.tsx` shows the admin team and the rules the server applies; nothing there is editable yet. Settings-style rows use `MenuRow` from the kit.
- **Pictures.** Profile photos are changed in Edit profile, institution logos in Space settings. The app sends one form field (`avatar` to `PUT /users/profile`, `logo` to `PATCH /institutions/:id`); `removeAvatar` / `removeLogo` clear them. JPG, PNG or WebP up to 5 MB, kept at 800 px at most in Cloudinary folder `mindovia/avatars`. The server deletes the old picture when one is replaced or removed, and deletes an upload whose request was refused. Lists show pictures through `Avatar`.
- **Fields.** In `Field` the whole box focuses the input, because the text line is much shorter than the box and a tap beside it used to close the keyboard. On Android a shown password stays a password field of the visible kind (`keyboardType="visible-password"` with `secureTextEntry` left on), so Show/Hide does not swap the keyboard.
- **Server address:** `EXPO_PUBLIC_API_URL`, otherwise the Render address. `frontend/.env.local` (not in git) points to the laptop.

## 4. Backend (`backend/src`)

A request goes `routes` -> `validators` + `middlewares` -> `controllers` -> `services` -> `models`.

| Path | What it is |
|---|---|
| `app.ts`, `server.ts`, `socket.ts` | Web app with rate limits; start-up and the 6-hourly deletion job; live chat events |
| `services/auth.service.ts`, `emailCode.service.ts` | Accounts and sessions; email codes |
| `utils/mailer.ts` | Sends email through Brevo's web API, because Render's free plan blocks SMTP |
| `utils/membership.ts` | Checks a person's role in an institution, and what they may see of it |
| `modules/exam/services/exam-engine.service.ts`, `routes/exam.routes.ts` | The exam engine (phase 2), at `/api/exams` |
| `modules/exam/` (the rest) | Older exam code and the parser. Its models are reused by the engine; its routes (`/upsc`, `/tests`, `/user-exams`, `/drafts`, `/exam-parser`) are still mounted, unused by the app and not reviewed |
| `scripts/` | `dev:local`, `db:reset`, `make-admin` |
| `tests/accounts.test.ts`, `tests/exams.test.ts`, `tests/spaces.test.ts` | Tests: accounts, exams, and running an institution (classes, notices, calendar) |

### Accounts
- **Sign-up** makes an unverified account and emails a 6-digit code. Only the right code signs the person in. Codes last 10 minutes, allow 5 tries, and are stored hashed.
- **Unfinished sign-ups are not kept.** An unverified account holds neither its username nor its email: anyone may sign up with them, which removes it (`dropUnfinished` in `auth.service.ts`). MongoDB deletes it by itself one hour after sign-up (`verifyBy` TTL index on `User`); verifying clears `verifyBy`.
- **Username and email are permanent** once the account is verified. The profile route ignores both, and there is no change-email route or screen. Before verifying, a person can still start the sign-up again with other details.
- **Sessions:** one `Session` record per device, for 30 days. The token is valid only while that record exists, so signing out works at once.
- **Password reset** takes email, code, then new password, and signs out every device.
- **Deletion** waits 7 days for students and teachers, 30 for institution owners and platform admins. During it the account can only be restored or signed out. Afterwards personal details are erased.

### Roles
- **Account role:** Student, Teacher, Institution Admin or Platform Admin. It picks the home screen. Nobody can choose Platform Admin; it is given by the script or another platform admin.
- **Role in an institution:** Owner, Institution Admin, Teacher or Student, in `InstitutionMember`. **This** decides what a person may do there.
- **Institutions** start as `Pending Approval`. Join codes work only after a platform admin approves. Teachers always need approval; students do too unless the owner turns it off.

### Who can add an institution
- **Student:** joins with a code, from Learn only. The server refuses a student opening one (403).
- **Institution account:** gives its institution's details as the third step of sign-up. They are kept on the unverified account (`pendingInstitution`) and the institution is sent for approval the moment the email is verified, so there is never an institution account without one. It owns that one institution only: Learn offers it nothing to join or open, and the server refuses it a join code (403). If the institution is rejected, Home lets it send a new one.
- **Teacher:** Learn offers three ways: join an institution (teacher code), teach on your own (`space/create?solo=1`, saved as kind `Solo teacher`, no kind or teacher questions), or open an institution (Coaching centre, School, College). A teacher can join any number but own one, so the last two disappear once one is owned. A solo space becomes an institution by changing Kind in space settings. Every new space, solo included, waits for a platform admin's approval. Teacher Home with nothing yet shows a "Start teaching" card with the first two.

### A teacher joining a second institution (`services/membership-approval.service.ts`)
- A teacher's join request carries one **consent** per institution where the person is already staff (Teacher or Institution Admin; not Owner, so a teacher's own space never has to agree). Students' requests have none.
- The teacher gets in only when the new institution (`targetApproved`) **and** every consent have said yes, in any order. One no from either side ends the request.
- Both sides answer through the same routes, `/institutions/:id/requests/:requestId/approve|reject`; the service works out which side `:id` is. An institution not involved gets 404.
- Each side sees it in People → Requests (`kind: 'join'` or `'consent'`) and in its Home count. The owner of each consenting institution is also emailed.
- Consents follow where the teacher works *now*: leaving or being removed from an institution drops its consent, and joining another adds one to the teacher's other open requests (`recheck`).
- The teacher sees who is still to answer on the request's status screen (`waitingFor`), and is told on the join screen before sending (`alsoAsks`).
- `services/approval.service.ts` (unused older approval path that skipped these rules) was deleted.

### The institution page (`app/ui/space/index.tsx`, tabs in `ui/space/`)
One screen per institution, with a sliding tab strip. Each task has one place; nothing else links to the same thing.

| Tab | Everyone | Staff (teachers, admins, owner) |
|---|---|---|
| Overview | Logo, numbers, about, contact, latest notice, next dates. Non-owners can leave here | A teacher sees the student join code if the institution allows it |
| Classes | A student sees the classes they are in | See all, open a class. The class teacher or an admin renames it and chooses its students (`space/class`); an admin also chooses its teacher |
| Exams | Exams published to the institution | Make an exam; their own drafts are listed here |
| Notices | Read | Post. The author or an admin deletes |
| Calendar | Upcoming dates; scheduled exams appear by themselves | Add a date. The person who added it or an admin deletes |
| People | Teachers and students | Admins: join requests, remove a member. Owner: make a teacher an admin and back |

- **Settings** (gear, admins only, `space/settings`): details shown on Overview, logo, kind, join codes, joining rules.
- **Who reaches it how.** Students and teachers open it from Learn. An institution account has it as its second main tab ("Institution" in place of Learn), so it has no Learn screen, and its Home shows only what needs an answer: waiting requests, or the join codes when nobody is waiting.
- Nothing can be made (class, notice, date, exam) in an institution that is not approved yet.
- Server: `controllers/class.controller.ts` (`/classes`), `announcement.controller.ts` (`/announcements`), calendar in `institution.controller.ts` (`/institutions/:id/calendar`). Removing a member also takes them out of the institution's classes.
- Not built: subjects, notes and videos, homework (phase 6). Their old stub screens under `app/ui/space/` are not linked from anywhere.

### Exam engine (`modules/exam/services/exam-engine.service.ts`, routes in `routes/exam.routes.ts`)
Screens: `learn/my-exams`, `exam/create`, `edit`, `edit-question`, `publish`, `instructions`, `attempt` (the question palette is inside it), `result`, `solutions`, `attempts`, `submissions`, `evaluate`; an institution's exams are listed in `space/index`. Shared types and helpers are in `ui/exams.tsx`.

- **Making.** Anyone can make an exam. It has sections; a question is single-answer, multiple-answer or written, with 2 to 8 options. The time allowed is 1 minute to 10 hours. Sections, and the questions inside a section, are put in a new order by holding one and dragging it (`ui/drag.tsx`); question numbers start at 1 in every section, in the editor, the attempt and the solutions. A question is saved only when it is complete; otherwise a prompt says what is missing. Only a draft can be changed. A published exam can be copied into a new draft, or unpublished while nobody has attempted it.
- **Publishing.** "Only me" is private practice, repeatable. A teacher, owner or admin of an institution can publish to it: every student there gets one attempt. Either kind can be given a start time; nobody can start before it, and students do not see an institution exam at all until then (the owner and the institution's owner and admins do). With a start time, an institution exam either runs its clock from that moment for everyone (open exactly as long as it takes, so a late student has less time) or stays open for a longer period in which each student gets the full time. An institution exam's marks reach students in one of three ways: at once, when the teacher releases them, or at a time set when publishing (`resultVisibility` `IMMEDIATE`, `MANUAL`, `SCHEDULED` with `resultsAt`).
- **Deleting.** In My exams, hold an exam and confirm (`ui/dialog.tsx`). There is no delete inside a published exam. An institution exam that students have taken cannot be deleted.
- **Taking.** The server owns the clock: an attempt ends at the earlier of start + duration and the closing time, late answers are refused, and an unfinished attempt is closed and marked when next read. Each answer is saved as it is given and resent if the connection drops. During an institution exam, leaving the exam screen (another app or the home screen on a phone, another tab or window in a browser) is counted on the server, shown to the teacher in submissions, and the student is warned on return. If the teacher set a limit when publishing (`publishSettings.leaveLimit`), the attempt is closed and marked as it stands at that count (`endedForLeaving`). Leaves made while offline are sent when the connection returns. The back button does not leave an institution exam. In the Android app (a real build, not Expo Go) the exam is also taken pinned: `frontend/modules/exam-lock` is a small Android module of our own (`ui/examlock.ts` is its wrapper) that turns on Android's screen pinning, keeps the screen on and blocks screenshots while the attempt is open. The phone asks the student to agree; refusing shows "Pin the exam to carry on" while the clock runs, and undoing the pin counts as leaving. On iPhone, in Expo Go and in a browser there is no pinning, only the count.
- **Marking.** Single and multiple answers are marked by the server (exact match gets the marks, a wrong answer loses the question's penalty, a skip is 0). Written answers are marked by hand, 0 to the question's marks: by the owner for a private exam, by the exam's owner or the institution's owner or admins otherwise.
- **Never sent early.** Right answers, explanations and model answers go only to the exam's owner while editing, and to a student in solutions after submitting and once results are visible.

| Routes under `/api/exams` | For |
|---|---|
| `POST /`, `GET/PATCH/DELETE /:id`, `/:id/edit`, `/:id/sections…`, `/:id/questions…`, `PUT /:id/sections/order`, `PUT /:id/sections/:sectionId/questions/order` | Make, edit and reorder |
| `/:id/publish, unpublish, copy`, `/audiences`, `/mine`, `/space/:institutionId` | Publish and list |
| `POST/GET /:id/attempts`, `/attempts`, `/attempts/:attemptId` + `answers/:questionId, events, submit, result, solutions` | Take, results, history |
| `/:id/submissions, release`, `/attempts/:attemptId/evaluation…` | Teacher: submissions, marking, releasing results |

### Main API routes for phase 1 (all under `/api`)
| Routes | For |
|---|---|
| `/auth/register, verify-email, resend-code, login, logout, logout-others, sessions` | Sign-up, sign-in, devices |
| `/auth/forgot-password, check-reset-code, reset-password` | Recovery |
| `/users/profile, password, check-username` | Own profile |
| `/account/delete, cancel-delete, deletion-info` | Deletion |
| `/institutions`, `/institutions/memberships, join-info, join, join-request` | Open and join institutions |
| `/institutions/:id/...` | Members, requests, settings, codes, dashboard |
| `/institutions/admin/review`, `/institutions/admin/:id/decision`, `/users/admin/all`, `/dashboard/admin` | Platform admin |

### Settings (`backend/.env`, or Environment in Render)
`MONGO_URI`, `JWT_SECRET`, `ENCRYPTION_KEY`, `BREVO_API_KEY`, `MAIL_FROM`, `CLOUDINARY_*`, `CORS_ORIGIN`, `TRUST_PROXY`. See `backend/.env.example`. Never commit real values.

## 5. Run and test

| Where | Command | Does |
|---|---|---|
| `backend/` | `npm run dev` | Server on port 5000 with the real Atlas database from `.env`; real emails. Normal way to run. Atlas holds the demo accounts `demo_student`, `demo_teacher`, `demo_institution` (to delete before launch) |
| `backend/` | `npm run dev:local` | Server on port 5000 with its own local database; emails are printed |
| `backend/` | `npm test` | Phase 1 and 2 tests on a temporary database |
| `backend/` | `PORT=5001 BREVO_API_KEY= MAIL_FROM= npm run dev:local` | A throwaway test server: own database, emails printed, real Cloudinary. Delete `backend/.localdb` afterwards |
| `frontend/` | `npx expo start --go --lan` | App in the browser (port 8081) and Expo Go for SDK 56 |

## 6. Known gaps
- Screens hidden since the redesign still contain sample data, but cannot be opened.
- Reporting, blocking and suspending people is not built.
- The older exam routes, and the chat and community backends, have not been reviewed since the redesign.
- Exams: no images, maths or Hindi typing in questions; no bookmarks or revision list; no per-class audience (an institution exam goes to all its students); nothing is emailed or pushed when an exam is published.

## 7. Change log

| Date | Change |
|---|---|
| 19 Dec 2026 | The app fills the screen from the top edge to the bottom edge: the keyboard library no longer keeps it out of the status and navigation bars, the window behind it is the app's cream (`expo-system-ui` and `backgroundColor` in `app.json`), and `Body` adds the bottom inset. Exam lock for institution exams: back button blocked, and Android screen pinning through the new local module `frontend/modules/exam-lock` (written and type-checked, **not yet built or run**: it needs an Android build of the app) |
| 19 Dec 2026 | Fairness in institution exams: a limit on leaving the exam screen, chosen when publishing (never, or the 1st, 2nd, 3rd or 5th time), enforced by the server; a warning to the student each time; "ended early" on the result and in submissions. Publishing has a switch to run the clock from the start time for everyone. The time picker moves one minute at a time, and holding − or + keeps it going |
| 19 Dec 2026 | The day and time picker (`ui/when.tsx`) is drawn by the app itself on every platform: a month grid, hour and minute dials in 5-minute steps, AM/PM. Past days and times cannot be chosen. It replaces the phone's own date and time dialogs in the publish screen and the institution calendar; `@react-native-community/datetimepicker` is no longer used by the new screens |
| 19 Dec 2026 | The exam editor has a Save button beside Publish for a draft. It saves the title and the time and shows "Saved"; sections and questions were already saved as they are made |
| 19 Dec 2026 | My exams shows each exam as a large card, as the old app did: title, size, a Draft, Shared or In progress tag, the owner's latest score, best score and number of attempts, and its actions (Edit draft, Start exam, Attempt again, Continue, Results). `/exams/mine` now returns `best` and `latest`. The Attempts entry in Personal learning is removed, and a private exam's "Your attempts" row is gone from the instructions screen: results are reached from the card |
| 19 Dec 2026 | Exam engine changes asked for after trying it on a phone. Delete an exam by holding it in My exams, with a confirmation; the delete row inside a published exam is gone. Publish moved to the top right of the editor and saves the title and time first. Sections and questions reorder by hold and drag (new `ui/drag.tsx`, new question-order route, `GestureHandlerRootView` at the app root); the Reorder button is gone. Question numbers restart in each section. 2 to 8 options per question (`Question.options` is now a free map). Unfinished questions are not saved and a prompt says why. Shortest exam is 1 minute (was 5, which is why a 2-minute exam stayed at 1 hour). Multiple-answer options have square letters. Publishing: a start time for private practice too, upcoming institution exams hidden from students, and marks at once, on release, or at a set time. New `ui/dialog.tsx` (`Confirm`) |
| 19 Dec 2026 | Multi-line `Field` boxes size to their text (`fieldMulti` in `ui/kit.tsx`). Before, on Android the box was drawn taller than the space kept for it, so whatever came next sat on top of it: question editor, written answers, marking notes, notices, institution description. `Field` got a `left` slot; the question editor shows the option letter inside each option box, as in design 22 |
| 18 Dec 2026 | Institution page rebuilt as one screen with tabs (Overview, Classes, Exams, Notices, Calendar, People) and one settings entry. Classes, notices and calendar built on the server and in the app. Institution accounts get an Institution tab in place of Learn. Teacher Home no longer repeats the institutions list. `space/people` and `space/calendar` screens folded into the tabs. `Tabs` can scroll; `SpaceBar` no longer has a default button |
| 18 Dec 2026 | Institution accounts: institution details asked at sign-up (step 3) and opened on email verification; no join or open options in Learn; joining another institution refused by the server |
| 18 Dec 2026 | Phase 2 built: exam engine at `/api/exams` and all exam screens (make, edit, publish, take with server clock and autosave, results, solutions, history, submissions, marking). `exam/palette` screen folded into the attempt. `Chips` got an `onPick` callback |
| 18 Dec 2026 | `backend/.env` added (Atlas, Cloudinary, Gemini keys; no Brevo yet). All data cleared from the Atlas database and the local one |
| 18 Dec 2026 | Sign-up username check shows a green tick with "Valid username" or a red cross with "Username already exists". Added `c.good` and `c.bad` status colours to `ui/theme.ts` |
| 18 Dec 2026 | Minimum password length lowered from 10 to 6 characters (still needs a number), in `ui/auth.tsx` and `validators/auth.validator.ts` |
| 18 Dec 2026 | Unverified sign-ups no longer block a username or email and are deleted after one hour. `NODE_ENV=development` added to `backend/.env`. Tests no longer pick up the real Brevo key from `.env` |
| 18 Dec 2026 | A teacher who already teaches somewhere now needs a yes from that institution as well as the new one (see "A teacher joining a second institution"). Teacher Home offers join and teach-on-your-own directly |
| 18 Dec 2026 | Learn's options now depend on the role (see "Who can add an institution"): students join only, teachers can also teach on their own or open an institution, institution accounts set up from Home. Server refuses students opening one. Kind can be changed in space settings |
| 18 Dec 2026 | Joining an institution is offered from Learn only (cards removed from student Home and from Profile). Profile holds its own options for every role (Edit profile, Exam goal for students, Account and security, Help, Sign out); no settings button, no Sign out on Account. New `profile/goal.tsx` (route `goal`) is where the exam goal is set; Edit profile no longer has the exam fields |
| 18 Dec 2026 | Saved sign-in (fingerprint) was built and then removed completely at the owner's request. Sign-in screen shows three demo-account buttons in development builds only (`__DEV__`) |
| 18 Dec 2026 | Admin has one Sign out (Settings tab; hidden on Account for admins). Removed explanatory notes from Account and Platform settings |
| 18 Dec 2026 | Username and email made permanent (change-email route and screen removed, username dropped from Edit profile). Admin Settings tab: top-right button and repeated Users row removed. Gear icon redrawn. Unknown API addresses answer 404 in JSON |
| 18 Dec 2026 | Profile pictures and institution logos (`ui/pictures.tsx`; server checks type and size, cleans up replaced, removed and refused uploads). Keyboard: tapping a field's edge no longer closes it, Show/Hide no longer swaps it. Admin's last tab is labelled Settings |
| 18 Dec 2026 | Platform admin redesigned: the separate admin frame (`ui/admin.tsx`, side menu and tables) is removed; admin now has the normal tabs with its own Home and Settings. `MenuRow` added to the kit |
| 18 Dec 2026 | Keyboard no longer covers content on any screen (`ui/keyboard.tsx`). Added this file |
| 17 Dec 2026 | Phase 1 built: accounts, sessions, email codes, deletion, institution approval and joining. Sample data removed from screens and backend. Security fixes: role change through the profile, missing membership checks, chat event checks |
| Dec 2026 | New design copied into `app/ui` |
