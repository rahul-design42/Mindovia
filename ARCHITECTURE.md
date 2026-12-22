# Mindoviaa: architecture and progress

**Update this file in the same piece of work as every code change:** the phase table, the section the change touches, and one line in the change log. It describes the code as it is now, not as planned. `PROJECT_BRIEF.md` holds the product idea; where its status notes disagree with this file, this file is right.

Last updated: 21 December 2026

## 1. Phases

| # | Phase | Covers | Status |
|---|---|---|---|
| 1 | **Accounts and security** | Sign-up, email codes, sign-in, password reset, devices, account deletion, roles, institution approval and joining | **Built and tested on the laptop. Not live yet** |
| 2 | Exam engine | Make, edit, publish, take and mark exams; results and solutions | **Built and tested on the laptop (18 Dec 2026). Not live yet, not yet tried on a phone.** Added 20 Dec 2026: pictures, maths and Hindi, number answers, passages, part marks, shuffling, extra time or a second chance, rank and analysis. Making an exam from a PDF is phase 3 |
| 3 | Question paper parser | Turn PDFs into questions, with a review step | **Built and tested on the laptop (20 Dec 2026) for PDFs with printed text, by rules, without AI.** Tried only on sample papers made for the tests, not on real ones or on a phone. Scans, photos and handwriting (OCR) are left for later |
| 4 | Personal learning | Practice, revision, progress, weak topics | **Built and tested on the laptop (19 Dec 2026). Not live yet, not yet tried on a phone.** No AI tutor or study plan |
| 5 | Institutions and classes | Finding and joining, classes, subjects, calendar, announcements, people, roles | **Built: finding and joining an institution, its public page, front page with tiles, classes (with subjects and three ways in), notices, calendar, people, roles and permissions, settings (reworked 19 Dec 2026).** Server tests pass; screens seen in a browser on a test server, not on a phone |
| 6 | Teaching tools | Notes, lecture videos, homework | **Built and tested on the laptop (19 Dec 2026): class library (notes, files, lecture links) and homework (give, hand in, check).** Not yet tried on a phone; file upload tried with the real file service on 20 Dec 2026, not from a phone. Lectures are links (YouTube plays in the app); uploading video files waits for storage (Cloudflare R2) |
| 7 | Chat and notifications | Messages, groups, notifications | **Built and tested on the laptop (19 Dec 2026): direct chats, groups, message requests, blocking, live delivery with ticks, typing and online, and the notification bell.** Not yet tried on a phone; attachments never sent for real. Notifications for a closed app (push) are not built: they need `expo-notifications` and a development build |
| 8 | Admin and launch | Platform admin tools, error reports, Play Store | Built and checked in a browser on sample data. Not yet tried on a phone or on the real database. No store build has been made. Push notifications are not built |
| 9 | Attendance and fees | Who was there; what a class pays, dues, payments and receipts | **Built and tested on the laptop (20 Dec 2026): server tests, and every screen used in a browser on a test server.** Fees are step 1: the money goes straight to the institution's own UPI ID and staff confirm it. Nothing is paid through the app |
| 10 | Web app | The whole app laid out for a computer, from the same code | **Built and tested on the laptop (20 Dec 2026)**: every screen at 1440 px, a selection at 1000 px, phone width unchanged, and the production build used in Chromium by a student, a teacher, an institution and an admin. Not hosted yet; not tried in Firefox or Safari |
| 11 | Past papers library | Official papers of known exams, ready to practise | **Built and tested on the laptop (21 Dec 2026). The papers are in Firestore; the live server does not have this code or the key yet.** People find the papers under Learn, Past papers, add them and take, practise or copy them. Uploaded: 270 papers of `papers/` (13,858 questions, 3,176 pictures): GATE CSE 2007-2026 (30), GATE DA 2024-2026 (3), GATE EC (28), EE (25), ME (33) and CE (33) 2007-2026, UPSC Civil Services Prelims GS 1 and CSAT 2014-2026 (26), and UPSC Mains (92): GS 1-4 2014-2026, Essay 2009-2026, English and Hindi 2016-2026. No optional subjects yet. GATE 2007-2011 and 2013 have no official answers, UPSC Prelims 2026 has the provisional key, and Mains has none because UPSC publishes none. |

### Phase 2: still to be tested by the owner
Built and covered by server tests, but not yet tried by hand. The owner will test these later.
- [ ] Institution exams in the app. Needs an institution on the demo accounts (`demo_institution` opens one, `rahul` approves it, `demo_teacher` and `demo_student` join). Then: publish to it, the start time and "Clock starts at this time for everyone", the leave limit with its warning and early ending, the back-button block, submissions, marking written answers, releasing marks and marks at a set time
- [ ] The exam lock (Android screen pinning, `frontend/modules/exam-lock`). Never compiled or run: it needs an Android build of the app, not Expo Go
- [ ] On a real phone: hold-and-drag on a long section, the day and time picker, the exam cards in My exams, the Save button's "Saved" state, and the app reaching the top and bottom edges
- [ ] Square option letters while taking an exam (seen only in solutions), and the question palette's numbering

### Phase 3: still to be tested by the owner
- [ ] Import real question papers of different kinds (one and two columns, with and without an answer key) and compare the result with the paper
- [ ] On a phone: choosing the PDF, the wait while it is read, and ticking answers on the Check questions screen

### Phases 4 and 5: still to be tested by the owner
- [ ] Phase 4 on a phone: Practice, a sitting (with the 1-minute timer), Revision, Progress, the Subject and Topic fields with their suggestions in the question editor, the bookmark button in solutions
- [ ] Phase 5 subjects, never seen on a screen: add a subject to a class, give it to another teacher, rename and remove it, and the class list line "You teach …"
- [ ] The institution rework, seen only in a browser against a test server with sample data. Still to try by hand, on a phone and on the real database: search in Join an institution; typing an institution code and a class code; a private institution staying hidden; Ask to join → approve (the student should land in the class whose code they used); joining and leaving an open class; making a role, ticking permissions and giving it to a teacher, then checking that teacher gains and loses the matching buttons; make an admin; the banner picture (upload never tried); an institution account's own view

### Phase 6: still to be tested by the owner
- [ ] Attaching a file (note, homework sheet, a student's answer): the file chooser and the upload to Cloudinary were never run; only text and links were tried
- [ ] A YouTube lecture playing inside the app on a phone (seen only in a browser); a non-YouTube link opening
- [ ] On the real database: give homework, hand in from a student account, check with marks and a remark, give it back, hand in late, change and remove homework

### Phase 7: still to be tested by the owner
- [ ] On two phones with two accounts: write, see one tick become two and turn blue, typing, online and last seen, the numbers on the Messages tab and the bell
- [ ] The message box above the phone's keyboard; the long list scrolling; long-press on a message (reply, copy, edit, delete)
- [ ] Sending a picture and a file in a chat, and a group picture (uploads were never run)
- [ ] A group: make, add and remove people, make an admin, only-admins-write, leave; a request from someone outside the institution: accept, delete, block
- [ ] Each notification opening the right screen: notice, homework, library item, exam, join request and its answer, added to a class
- [ ] Losing the connection (flight mode) and coming back: missed messages appear, an unsent message offers "Try again"

### Phase 8: still to be tested by the owner
- [ ] Make your own account a platform admin (in Atlas set `globalRole` to `Platform Admin`), then walk the admin Home, Users, Institutions, Exams, Moderation, Error reports and Platform settings
- [ ] Suspend a test account and try to sign in with it; restore it; sign an account out of every device
- [ ] Report a person, a message and an institution from a normal account, and answer each report as admin
- [ ] Turn on "Closed for maintenance" and open the app with a normal account; turn it off again
- [ ] Set "Oldest version allowed" above the installed version in a real build, with the store link, and see the update screen
- [ ] Read `/privacy`, `/terms` and `/delete-account` on the live server. They are drafts: the wording is the owner's to approve before the store listing
- [ ] Error reports from a real build (the app does not report errors while in development)

### Phase 9 and the exam additions: still to be tested by the owner
- [ ] On a phone: writing a formula with the maths sheet, a question and options with pictures from the gallery, making a picture larger, a number answer
- [ ] Scan the QR code with two or three real UPI apps and pay ₹1; "Pay in a UPI app" on a phone (some apps refuse that button for a personal UPI ID, while the QR code works)
- [ ] Attendance for a real class: mark, correct, a holiday in the calendar, the report as a file
- [ ] Print a receipt, and open the fees file in Excel

### Phase 10: still to be done by the owner
- [ ] Choose where the website is hosted and its address, then follow "Putting the web app online" in section 5
- [ ] Look at it in Firefox and Safari, and in a window made narrower and wider

### Phase 11: still to be done by the owner
- [x] Create the Firestore database and its key, then `npm run papers:upload` (done 21 Dec 2026)
- [ ] Give the live server the key when it is updated (section 5, "Putting the past papers in Firebase", step 4)
- [ ] Take a GATE and a UPSC paper on a phone: pictures, code, a wide table, a written answer. Seen only in a browser so far
- [ ] Check that GATE and UPSC papers may be republished
- [ ] Put UPSC's final key for Prelims 2026 in when it is published, and upload again: finished attempts are marked again by themselves

### Launch checklist (Play Store)
- [ ] Deploy the server and check `https://mindovia.onrender.com/privacy` opens
- [ ] In Platform settings: support email, store link once the listing exists
- [ ] Play Console: privacy policy link = `/privacy`, account deletion link = `/delete-account`, data safety form (name, email, pictures, messages, exam answers; no ads, nothing sold)
- [x] Own icon, adaptive icon, splash picture, notification icon and favicon, drawn from the logo (20 Dec 2026). They appear in the next build; not yet seen on a phone
- [ ] `app.json`: the package is `com.mindovia.app` and cannot change after the first upload
- [ ] `eas build -p android --profile production` (the server address is set in `eas.json`); try the `preview` APK on a phone first
- [ ] Push notifications: upload the Firebase service account key to the Expo account (expo.dev → the project → Credentials → Android → `com.mindovia.app` → FCM V1 service account key). Without it nothing is delivered
- [ ] Push on a real phone: install a build, sign in, allow notifications, close the app, send a message from another account; press the notification and see the chat open. Cannot be tried in Expo Go

### Before the live server is updated
The fixes of 20 Dec 2026 are in the code only. The live server gets them when it is updated, and then:
- [ ] It does not start without `ENCRYPTION_KEY` (the same key as in `backend/.env`, or old messages cannot be read), `JWT_SECRET` and `MONGO_URI`
- [ ] Its first start adds the indexes to the live database (checked on 20 Dec 2026: nothing in it breaks the new unique rules)
- [ ] Older builds of the app can no longer sign students up: they do not send a date of birth
- [ ] Backups are made by hand (`npm run db:backup`). Nothing makes them by itself yet
- [ ] The terms and the privacy policy need a lawyer's reading, above all this: under-18s sign up by themselves and no parent is asked (the owner's decision, 20 Dec 2026), while India's DPDP Act, section 9, asks for a parent's verifiable consent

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
| Firebase Firestore | Past papers, read by the server only | In use since 21 Dec 2026, not yet by the live server. Free plan, no card: 1 GB, 50,000 reads a day |
| Brevo | Email codes and messages | Code ready, no key yet |
| Cloudflare R2 | Lecture videos | Planned, phase 6, one account |
| Google Gemini, Google Sign-In | Nothing | Installed, not used |

## 3. Frontend (`frontend/src`)

| Path | What it is |
|---|---|
| `app/_layout.tsx` | Root. Loads fonts and holds the **guard**, which decides who may open which screen |
| `app/+not-found.tsx` | Sends an address that does not exist to the start |
| `app/index.tsx`, `app/ui/**` | All current screens: `auth, home, learn, exam, space, chat, profile, admin` |
| `ui/kit.tsx` | Shared parts: text, cards, buttons, fields, `Screen`, `Body`, `Footer`, `Header`, bottom navigation |
| `ui/keyboard.tsx` | Keyboard handling for all screens |
| `ui/data.tsx` | `useLoad` (read), `useAction` (save), `Waiting`, `Empty`, `Note`, `Soon` |
| `ui/auth.tsx` | Sign-up in progress, password rules, step bar |
| `ui/pictures.tsx` | `Avatar` (photo or logo, initials when there is none), `pickPicture`, `sendPicture`, `PictureEditor` |
| `ui/inputs.tsx`, `icons.tsx`, `theme.ts`, `routes.ts` | Code boxes and choices, icons, colours and fonts, list of every screen |
| `ui/maths/` | Formulas between `$…$`: `layout.ts` turns KaTeX's result into boxes, `index.tsx` draws them without a web view, `field.tsx` is the text field with the maths sheet |
| `ui/question.tsx` | A question as it is shown: text, pictures, passage, options, number field |
| `ui/qr.ts`, `ui/money.ts` | Draws a QR code (checked against a real reader at all 213 lengths); paise to rupees and back |
| `ui/wide.tsx` | What changes in a wide window: `useWide`, page widths, `Grid`, `Split`, `Filters`, keys, right click |
| `ui/logo.tsx`, `ui/sketch.ts` | `Logo` (a pencil bent into an M, drawing the line under it) and `Sketching`, the same logo whose right leg draws the line. It is the only loader of the app: `Waiting`, reading a paper, and the cover while the app opens. CSS in a browser, `Animated` on a phone, both from the steps in `sketch.ts`. The files in `assets/images` are drawn from the same shapes |
| `ui/web/` | `frame.tsx` (what stands around the screens), `sidebar.tsx`, `landing.tsx` (the first page and the side of the sign-in pages), `people.tsx` (the drawing of a teacher and a student), `things.tsx` (the small drawings), `motion.ts` (how they move) |
| `app/+html.tsx` | The HTML around the web app: title, description, focus ring, scrollbars, print |
| `ui/when.tsx` | Day and time pickers, the month grid, `DayDialog` |
| `context/AuthContext.tsx` | Who is signed in |
| `services/api.ts`, `storage.ts` | Calls to the server; saved sign-in (keychain on phones, localStorage on web) |
| `types/index.ts` | Shared types |

**Rules**
- **No invented data.** Every number or name comes from the server or the person. A feature that is not built uses `Soon`. The designs with sample data are in `UI/code-with-sample-data`.
- **Navigation** goes through `go`, `replace` and `back` with names from `ui/routes.ts`. Screens do not navigate after sign-in or sign-out; the guard does.
- **Keyboard.** `Screen` wraps everything in `KeyboardRoom`, which takes away the keyboard's height. `Body` scrolls in what is left and moves the focused field into view, `Footer` sits above the keyboard, and the bottom navigation hides. New screens get this by using `Screen` + `Body` and the kit's `Field`, `Input` or `CodeInput`. Do not use a bare `TextInput` or `ScrollView` in a screen.
- **Platform admin** uses the same four tabs as everyone, but Learn is called Space: Personal learning, then two tabs, Institutions and Self teaching (spaces of the kind `Solo teacher`), each space marked Public or Private (`ui/space/admin-spaces.tsx`). Pressing one opens it to look at; its gear leads to the admin page of the space, where it can be suspended. Home is `app/ui/admin/overview.tsx` (what needs approval, platform numbers, Users / Institutions to check / Exams and papers, newest accounts). The last tab is titled Settings (gear icon) and has four rows that each open a different screen: Edit profile, Account and security, Platform settings, Help; then Sign out. It has no top-right button, and Users is reached from Home only. Other roles see the same screen titled Profile, without the Platform card; students also get an Exam goal row (`profile/goal.tsx`). `admin/settings.tsx` shows the admin team and the rules the server applies; nothing there is editable yet. Settings-style rows use `MenuRow` from the kit.
- **Pictures.** Profile photos are changed in Edit profile, institution logos in Space settings. The app sends one form field (`avatar` to `PUT /users/profile`, `logo` to `PATCH /institutions/:id`); `removeAvatar` / `removeLogo` clear them. JPG, PNG or WebP up to 5 MB, kept at 800 px at most in Cloudinary folder `mindovia/avatars`. The server deletes the old picture when one is replaced or removed, and deletes an upload whose request was refused. Lists show pictures through `Avatar`.
- **Fields.** In `Field` the whole box focuses the input, because the text line is much shorter than the box and a tap beside it used to close the keyboard. On Android a shown password stays a password field of the visible kind (`keyboardType="visible-password"` with `secureTextEntry` left on), so Show/Hide does not swap the keyboard.
- **Wide windows (web, from 1000 px).** The same screens as on a phone; `useWide()` is always false on phones and in narrow windows, so the phone layout is not touched.
  - `Frame` puts the sidebar beside the screens, the chat list beside an open chat, and a picture side beside sign-in. A running exam stands alone. The screens stay the same element, so typed text survives a change of width. The sidebar replaces the bottom tabs; pages it leads to have no back button (`IN_SIDEBAR` in `ui/kit.tsx`).
  - A screen says how wide it gets with `<Screen size>`: `form` (760, the default), `page` (1160) or `full`. Cards go in `Grid`, rows without a box in `Grid rows`, a side column in `Split`, which uses the full width when `side` is null.
  - Keys: in an exam and in practice a letter or a number picks an option and the arrows move; in solutions the arrows move; in a chat Enter sends and Shift+Enter starts a new line. Holding a finger on a phone is a right click here, with a visible button as well.
  - Somebody who opens a page by its address and has to sign in first is taken to it afterwards. It is forgotten once anybody has been inside.
  - Only the first page, sign-in and sign-up are drawn when the site is built (`OPEN_PAGES` in `app/_layout.tsx`). The others depend on the account and the address, and start in the browser.
- **Movement on the first page and the sign-in pages** (wide windows only) is plain CSS in `ui/web/motion.ts`, put into the page by `app/+html.tsx`; a part takes it with `{...move('float')}`. Nothing moves for who has asked the computer for less movement. Parts that appear while scrolling are simply there in browsers without scroll animations. The drawings around a form show only where 100 px are left (`Above`, `Below`).
- **Server address:** `EXPO_PUBLIC_API_URL`, otherwise the Render address. `frontend/.env.local` (not in git) points to the laptop.

## 4. Backend (`backend/src`)

A request goes `routes` -> `validators` + `middlewares` -> `controllers` -> `services` -> `models`.

| Path | What it is |
|---|---|
| `app.ts`, `server.ts`, `socket.ts` | Web app; start-up, the half-minute job that ends exams and releases results on time (`ExamEngine.keepTime`), and the 6-hourly jobs (deleted accounts, old message copies), and the hourly fee reminders; live chat events |
| `config/env.ts`, `config/db.ts` | Checks the settings and refuses to start half set up; connects and creates every index (`prepareDatabase`), writing down one that fails |
| `middlewares/limits.middleware.ts` | Request limits: per account when signed in (1500 in 15 minutes), per address when signed out (3000), a separate count for a running exam (3000), and 300 wrong sign-ins per address |
| `utils/age.ts` | Who counts as a child |
| `services/auth.service.ts`, `emailCode.service.ts` | Accounts and sessions; email codes |
| `utils/mailer.ts` | Sends email through Brevo's web API, because Render's free plan blocks SMTP |
| `utils/membership.ts` | Checks a person's role in an institution, and what they may see of it |
| `modules/exam/services/exam-engine.service.ts`, `routes/exam.routes.ts` | The exam engine (phase 2), at `/api/exams` |
| `modules/exam/import/` | Reads a question paper from a PDF (phase 3) |
| `modules/exam/models/`, `services/learning.service.ts` | Exam models; personal learning, at `/api/practice` |
| `services/attendance.service.ts`, `services/fees.service.ts` | Attendance and fees, at `/api/attendance` and `/api/fees` |
| `utils/day.ts` | Days as `YYYY-MM-DD` in India, whatever the server's clock zone |
| `utils/download.ts`, `routes/download.routes.ts` | Files a phone's browser fetches (results, attendance, fees, a receipt): a link for five minutes; whoever asked must still be allowed when it is opened |
| `scripts/` | `dev:local`, `db:reset`, `make-admin`, `db:backup`, `db:restore` |
| `tests/accounts.test.ts`, `tests/exams.test.ts`, `tests/spaces.test.ts` | Tests: accounts, exams, and running an institution (classes, notices, calendar) |

### Accounts
- **Sign-up** makes an unverified account and emails a 6-digit code. Only the right code signs the person in. Codes last 10 minutes, allow 5 tries, and are stored hashed.
- **Unfinished sign-ups are not kept.** An unverified account holds neither its username nor its email: anyone may sign up with them, which removes it (`dropUnfinished` in `auth.service.ts`). MongoDB deletes it by itself one hour after sign-up (`verifyBy` TTL index on `User`); verifying clears `verifyBy`.
- **Username and email are permanent** once the account is verified. The profile route ignores both, and there is no change-email route or screen. Before verifying, a person can still start the sign-up again with other details.
- **Sessions:** one `Session` record per device, for 30 days. The token is valid only while that record exists, so signing out works at once.
- **Password reset** takes email, code, then new password, and signs out every device.
- **Age.** Students give their date of birth once and cannot change it; a student account without one is asked before anything else opens (`auth/age.tsx`). Everyone agrees to the terms when signing up (`User.agreed`, version and time). Students of any age sign up by themselves; no parent is asked. The date of birth decides who may write to a student under 18 (Messaging). There are no parent accounts.
- **Deletion** waits 7 days for students and teachers, 30 for institution owners and platform admins. During it the account can only be restored or signed out. Afterwards (`jobs/cleanup.job.ts`) personal details are erased, with: places in institutions and classes, every message and file sent in chats (`forgetPerson`), homework handed in with its files (`forgetHandedIn`), private exams and drafts, the educator profile, practice records, notifications, blocks, devices and the picture. An institution they own becomes `Closed`. What stays, without a name: results and answers in an institution's exams, what a teacher made for its classes, and message copies kept for reports until their 90 days are over. The page `/delete-account` says the same.
- **Passwords** (`utils/password.ts`): 8 characters or more with letters and a number, not a common one ("password123", "qwerty2024"), not built from the person's username, email or name. Asked of new passwords only (sign-up, reset, change); older ones still sign in.

### Roles
- **Account role:** Student, Teacher, Institution Admin or Platform Admin. It picks the home screen. Nobody can choose Platform Admin; it is given by the script or another platform admin.
- **Role in an institution:** Owner, Institution Admin, Teacher or Student, in `InstitutionMember`. **This** decides what a person may do there.
- **Institutions** start as `Pending Approval`. Join codes work only after a platform admin approves. Teachers always need approval; students do too unless the owner turns it off.

### Who can add an institution
- **Student:** joins from Learn → Join an institution (public list, or a code). The server refuses a student opening one (403).
- **Institution account:** gives its institution's details as the third step of sign-up. They are kept on the unverified account (`pendingInstitution`) and the institution is sent for approval the moment the email is verified, so there is never an institution account without one. It owns that one institution only: Learn offers it nothing to join or open, and the server refuses it a join code (403). If the institution is rejected, Home lets it send a new one.
- **Teacher:** Learn offers three ways: join an institution (public list, or its teacher code), teach on your own (`space/create?solo=1`, saved as kind `Solo teacher`, no kind or teacher questions), or open an institution (Coaching centre, School, College). A teacher can join any number but own one, so the last two disappear once one is owned. A solo space becomes an institution by changing Kind in space settings. Every new space, solo included, waits for a platform admin's approval. Teacher Home with nothing yet shows a "Start teaching" card with the first two.

### A teacher joining a second institution (`services/membership-approval.service.ts`)
- A teacher's join request carries one **consent** per institution where the person is already staff (Teacher or Institution Admin; not Owner, so a teacher's own space never has to agree). Students' requests have none.
- The teacher gets in only when the new institution (`targetApproved`) **and** every consent have said yes, in any order. One no from either side ends the request.
- Both sides answer through the same routes, `/institutions/:id/requests/:requestId/approve|reject`; the service works out which side `:id` is. An institution not involved gets 404.
- Each side sees it in People → Requests (`kind: 'join'` or `'consent'`) and in its Home count. The owner of each consenting institution is also emailed.
- Consents follow where the teacher works *now*: leaving or being removed from an institution drops its consent, and joining another adds one to the teacher's other open requests (`recheck`).
- The teacher sees who is still to answer on the request's status screen (`waitingFor`), and is told on the join screen before sending (`alsoAsks`).
- `services/approval.service.ts` (unused older approval path that skipped these rules) was deleted.

### Finding and joining an institution (`app/ui/space/join.tsx`, `space/status.tsx`)
- **Join an institution** (from Learn) lists the institutions the person has asked to join (marked Pending, first) and the public, approved ones they are not in, with a search by name or city (`GET /institutions/discover?q=`), and has a code box. Nobody joins from the list: every way in passes through the institution's own page.
- **The institution's page** (`GET /institutions/:id/profile`, optional `?code=`): banner, logo, numbers, about, head or director (a line of text, `Institution.director`), its teachers as cards, its classes (unless hidden), contact. No codes and no emails are on it. The button at the bottom is Ask to join, Join (a code that lets students straight in), Cancel my request, or Open. A member reaches the same page as **About** and leaves the institution there.
- **Public or private** (`settings.visibility`, default Public). A private institution is not listed, has no page and takes no request without one of its codes (404).
- **Three ways in.** (1) From the public page, without a code: always a request, whatever the joining rules; the role follows the account (a teacher account asks to teach, any other to study). (2) An institution code (student or teacher), as before: students get in at once if the institution does not approve them first. (3) A **class code**: into the institution and that class in one step; if students are approved first, the request remembers the class (`InstitutionJoinRequest.classId`) and approval puts them in it.
- `POST /institutions/join` takes `joinCode` or `institutionId` and answers `{ institutionId, state: 'member' | 'requested', classId }`.

### Classes: how students get in (`Class.joining`, `Class.classCode`)
- Each class has one of three settings, chosen by whoever runs it (class screen → Details): **closed** (staff add students; the default), **code** (the class code, which also works for someone not yet in the institution), **open** (any student of the institution joins with one tap, `POST /classes/:id/join`).
- Every class has an 8-character code (letters and numbers, like the institution codes; `CODE_LENGTH` in `services/institution.service.ts`), unique among all class and institution codes, so one code box serves both. It works only while the class is set to `code`. Those who run the class see it on the class screen and can make a new one (`POST /classes/:id/code`); students never see it.
- A student already in the institution uses a class code just to enter the class. Teachers cannot join a class with it.
- A student leaves a class they could join by themselves (`DELETE /classes/:id/join`); a closed class is left through its teacher.
- Students see all the institution's classes, with Join on open ones, unless the institution turns off "Students see every class" (`settings.showClasses`); they can open only the classes they are in.

### Roles and permissions inside an institution (`utils/membership.ts`, screen `app/ui/space/roles.tsx`)
- What a person may do is a list of **permissions**: `requests` (answer join requests), `members` (remove people, see emails), `roles`, `invite` (see the student code), `classes.create`, `classes.all` (run every class), `exams.publish`, `notices.post`, `notices.manage` (delete anyone's), `calendar.add`, `calendar.manage`, `settings`, `attendance.manage` (choose how attendance is taken, correct earlier days), `fees` (set fees, take payments, see who owes), `fees.account` (change the UPI ID).
- The roles are **Owner**, **Teacher**, **Student** and the ones the institution makes. Nobody is made an admin any more (an `Institution Admin` member from before still works and the owner can make them a teacher again). The **owner** holds every permission. **Students** hold none. **Teacher** is a built-in role whose permissions the institution edits (default: open classes, publish exams, post notices, add dates, see the student code). The institution also **makes its own roles** (`Institution.roles`: a name and permissions) and gives one to a teacher from that person's card (`InstitutionMember.roleId`); the role's name is shown as the person's title. Removing a role turns its holders back into plain teachers.
- Limits: nobody can put into a role, or hand out, a permission they do not hold themselves; roles are for teachers only.
- Things a person does to their own work need no permission: a class teacher runs their class, an author deletes their own notice or date.
- **Platform admins look at everything and change nothing** (`utils/viewer.ts`, `activeMember` in `utils/membership.ts`). While a platform admin makes a GET request they count as an admin of every space they do not run themselves, whatever its state (waiting, suspended, closed) and whether it is private or not. Any other kind of request gets no such membership, so the ordinary rules refuse it. Such an answer carries `viewing: true`; `useLoad` hands it on and the screens leave out their buttons. A new page inside a space must check membership through `memberWith`, `requireMember` or `activeMember`, and hide its buttons when `viewing`. Not included: chats, and exams a teacher has not published. Tests: `tests/viewer.test.ts`.
- **Suspended or closed** (`SHUT` in `utils/membership.ts`: Suspended, Rejected, Closing, Closed, Archived). Nothing inside can be used by anyone, the owner included: `requireMember`, `memberWith` and, in the exam engine, `mustBeOpen` refuse with the reason; chats and dashboards leave such an institution out. What stays: its front page with what happened, "About" without its people and classes, leaving it, and a student's own results. An exam already begun can be finished. Waiting for approval is not closed: the owner can prepare it.
- The server checks every action with `memberWith(institutionId, userId, permission)`. The app gets the list as `myPermissions` and shows only what is allowed (`can(space).may(...)` in `ui/space/shared.tsx`).
- Routes: `GET, POST /institutions/:id/roles`, `PUT, DELETE /institutions/:id/roles/:roleId` (`teacher` as the id edits the built-in role), `PATCH /institutions/:id/members/:memberId/role` with `roleId` or (owner) `role`.

### The institution page (`app/ui/space/index.tsx`, `space/section.tsx`, parts in `ui/space/`)
The front page shows the logo and numbers, then the **tiles** (Classes, Exams, Library, Homework, Attendance, Fees, Notices, Calendar, People, About; Fees only for a student who has any and for those who look after them), then the latest notice and next dates. A tile opens a page of its own (`space/section?part=`); About opens the institution's public page. There is no tab strip. Each task has one place.

| Part | Everyone | With the permission |
|---|---|---|
| Classes | Students: their classes, then the others with Join or "With a code" | `classes.create`: open a class. The class teacher, or `classes.all`: rename, subjects, students, how students get in, class code; an admin also chooses the teacher |
| Exams | Exams published to the institution | `exams.publish`: make an exam; own drafts are listed here |
| Notices | Read | `notices.post`: post. The author or `notices.manage` deletes |
| Calendar | Upcoming dates; scheduled exams appear by themselves | `calendar.add`: add a date. The adder or `calendar.manage` deletes |
| People | Three tabs: Students, Teachers, Others (the owner and holders of the institution's own roles). Small square cards in the theme's colours; a card opens the person | `requests`: join requests on top (the People tile shows how many wait) |
| About | The public page; leave the institution | |

- **A person** (`space/member.tsx`, `GET /institutions/:id/members/:memberId`). Teacher: title, own profile line and biography, the classes and subjects they teach. Student: classes, and exams taken with the average (shown to staff and to the student, not to other students). Email only for those with `members`. The screen has the picture and name on a coloured left side and the facts on the right. Actions by permission: give a role, remove.
- **An institution is not a person.** The institution's own account is left out of People, of the teacher count and of the public page; its head is the text line "Head or director". The account's profile picture and the institution's logo are **one picture**: changing either changes both (`sharePicture`).
- **Settings** (`ui/space/settings-panel.tsx`): details incl. head or director, logo, banner, Roles and permissions, kind, join codes, joining rules (approve students, anyone can find us, students see every class). A teacher whose role allows it opens them with the gear (`space/settings`). For an **institution account they are its Home**, under the card of waiting requests; its Institution tab has no gear, and Home no longer lists newest members.
- **Who reaches it how.** Students and teachers open it from Learn. An institution account has it as its second main tab ("Institution" in place of Learn), so it has no Learn screen, and its Home shows only what needs an answer: waiting requests, or the join codes when nobody is waiting.
- Nothing can be made (class, notice, date, exam) in an institution that is not approved yet.
- Server: `controllers/class.controller.ts` (`/classes`), `announcement.controller.ts` (`/announcements`), calendar in `institution.controller.ts` (`/institutions/:id/calendar`). Removing a member also takes them out of the institution's classes.
- **Subjects** belong to a class (`Class.subjects`: a name and a teacher). The class teacher or an admin adds, renames and removes them and gives each to any teacher of the institution; without a choice it is the class teacher. A subject teacher does not run the class. In the class list a teacher sees which subjects they teach. A teacher who leaves the institution hands their subjects back to the class teacher. Routes: `POST /classes/:id/subjects`, `PATCH` and `DELETE /classes/:id/subjects/:subjectId`. The old `Subject` model and `/api/subjects` routes are not used by any screen.
- Deleting a class removes its library and homework.

### Attendance (`services/attendance.service.ts`, model `Attendance`, `ui/space/attendance.tsx`, screens `space/attendance-sheet`, `-report`, `-record`)
- **The institution decides** (`attendance.manage`, `Institution.settings.attendance`): once a day or in each subject, below what percentage a student counts as short, and whether leave counts as absence. A class without subjects is marked by the day.
- **Marking.** The class teacher marks the day, a subject's teacher their subject. Everyone starts as present; the teacher taps those who were absent, late or on leave. It can be corrected the same day; another day only with `attendance.manage`. Every correction keeps who, when, and from what to what. Two people cannot overwrite each other unseen (`rev`).
- **Counting.** Late is present. Holidays in the calendar are not counted. A sheet holds who was in the class that day, so someone who joins later is not counted for earlier days.
- **Who sees it.** A student their own month and percentage; a student marked away, or whose mark is corrected, is told. Staff see the classes they teach, or all with `classes.all` or `attendance.manage`, with a report by month that can be downloaded.
- Deleting a class deletes its sheets; erasing an account takes the person out of every sheet.
- Routes under `/api/attendance`: `GET /space/:id`, `PUT /space/:id/rules`, `GET /space/:id/record`, `GET, PUT /class/:id`, `GET /class/:id/report`, `POST /class/:id/download`.

### Fees (`services/fees.service.ts`, models in `models/Fees.ts`, `ui/space/fees.tsx`, screens `space/class-fees`, `fee-plan`, `student-fees`, `pay-fee`, `fee-receipt`)
**No money passes through Mindoviaa.** A student pays the institution's own UPI ID, or at its office, and staff confirm that it arrived.
- **What is owed.** A class has fees (`FeePlan`) in one or more instalments with due dates. `FeeDue` ties a student to an instalment and holds only a discount, or that it is not charged, with the reason. What is left is always worked out from the dues and the confirmed payments, earliest instalment first; it is stored nowhere. Amounts are whole paise.
- **Paying.** The student sees a QR code (or opens a UPI app on a phone), pays, and enters the 12-digit UPI reference. Nothing changes until staff answer "Received" or "Not found". A reference belongs to one payment only (unique index on `refKey`). Staff also write down cash, bank transfers and cheques.
- **Receipts.** Only a confirmed payment gets one: numbered within the financial year (`2026-27/0001`), number and payment saved together, with a page to print. A mistaken receipt is cancelled with a reason and its number is never used again.
- **Who.** `fees` sees and changes everything here; `fees.account` changes the UPI ID, and everyone who looks after fees is told. A student sees only their own.
- **Reminders** go out by themselves between 9 and 20 h: three days before, on the day, and 1, 7, 15 and 30 days late, each once; staff can also remind a class once a day. They need the server to be awake.
- **What stays.** Removing a fee, a class or an account never removes a payment. An erased account's payments stay without its name.
- Not built (step 2): paying inside the app through a payment company, late fines, refunds, fees for part of a class.
- Routes under `/api/fees`: `/space/:id` (+ `/account`, `/mine`, `/claims`, `/payments`, `/students/:studentId`), `/class/:id` (+ `/plans`, `/remind`, `/download`), `/plans/:id`, `/dues/:id`, `/payments/:id` (+ `/decision`, `/download`).

### Teaching tools (`controllers/teaching.controller.ts`, routes `/materials` and `/homework`, screens in `app/ui/space/`)
Two more tiles on the institution's front page, **Library** and **Homework**; both show the person's classes together, with a class filter. A class's own screen links to the same two pages narrowed to that class.
- **Who adds:** the class teacher, the teacher of one of the class's subjects, and whoever may run every class (`classes.all`). No separate permission. **Who reads:** the class's students and every teacher of the institution.
- **Library** (`Material`). A *note* is a title with text, one file, a link, or any mix; a *lecture* is a title and a video link. A YouTube link plays inside the app (`space/lecture`, a web view); any other link opens in the browser. Whoever may add may remove.
- **Homework** (`Homework`, `HomeworkSubmission`). The teacher gives a title, what to do, a time to hand in, optional marks and one file; it can be changed (marks cannot drop below marks already given) and removed. A student hands in text, up to 3 files, or both, and may change it **until it is checked**. Handing in after the time is allowed and marked *late*. States: `todo`, `missing` (time up, nothing in), `submitted`, `checked`.
- **Checking** (`space/check-homework`): marks (when the homework has them; halves allowed) and a remark. "Give it back" removes the check so the student can hand in again.
- The Homework tile counts what waits: for a student, homework not handed in whose time is not up; for a teacher, unchecked work for homework they gave.
- **Files** (`uploadFile` in `utils/cloudinary.ts`, `ui/files.tsx` in the app): PDF, pictures, Word, PowerPoint, Excel and text, up to 10 MB, kept in Cloudinary under `mindovia/files` as **private** files (`type: authenticated`). The stored address alone opens nothing. `fileOut` adds a signed link that works for one to two hours, and is called only where the reader has been checked (`openClass`, a chat's membership); chat files work the same way. The app fetches a screen with files again before its links end (`useFresh` in `ui/data.tsx`). Files are deleted there when the note, homework or answer that holds them goes.
- Not built: uploading video files (needs R2), comments, reminders before homework is due, homework dates on the calendar.

| Routes | For |
|---|---|
| `GET /materials?institutionId=&classId=`, `POST /materials`, `GET, DELETE /materials/:id` | Library. The list also returns the person's classes and where they may add |
| `GET /homework?institutionId=&classId=`, `POST /homework`, `GET, PATCH, DELETE /homework/:id` | Homework |
| `PUT /homework/:id/submission` | A student hands in or changes their work |
| `GET /homework/:id/submissions/:studentId`, `PUT …/check` | A teacher reads and checks one student's work |

### Messaging (`modules/chat/chat.service.ts`, routes `/chat` in `routes/chat.routes.ts`, live link `socket.ts`, screens in `app/ui/chat/`)
One engine for direct chats and groups. It replaced the old two (`chat.controller.ts`, `group.controller.ts`, `/chats`, `/groups`), which are deleted.
- **Data.** `Conversation` (kind `direct` or `group`; one direct chat per pair, kept unique by `pair`; `status` `open` or `request`; `members[]` each with a role and four markers: `floorSeq`, `deliveredSeq`, `readSeq`, `mutedUntil`) and `ChatMessage` (numbered per chat by `seq`; the words are stored encrypted with `utils/encryption.ts`; files; `replyTo`; `clientId`; `editedAt`, `deletedAt`, `hiddenFor`).
- **Numbers, not flags.** Ticks, unread counts and "who has seen it" all come from comparing a message's `seq` with each member's `deliveredSeq` and `readSeq`. Deleting a chat for oneself only raises one's `floorSeq`; it comes back with the next message.
- **Saving and pushing.** Everything is saved through the API. The socket only pushes (`emitTo`): `chat:message`, `chat:update`, `chat:receipt`, `chat:typing`, `chat:conversation`, `presence`, `notification`. A device sends just two things over it: `typing` and `delivered`. So the app works without the socket, only less promptly; on reconnecting, screens fetch what they missed.
- **Sending.** The app shows a message at once with a clock, sends it with a `clientId`, and the server refuses to store the same `clientId` twice, so a retry never doubles a message. A failed one offers "Try again".
- **Children (under 18, or of unknown age).** An adult and a child can write only if they share a class, or if one of them is the institution's own account; children can write to children of the same institution; nobody else can find or write to a child. An institution can turn adult–child messages off (`settings.childChat`). The rule is checked on every message and edit, so a chat closes when the class ends (`send.why` `apart`); a group loses whoever may no longer be there (`settle`). Rules in `modules/chat/links.ts`.
- **Copies for reports.** What is edited, deleted for everyone or declined is kept encrypted for 90 days (`KeptMessage`), seen by nobody but used when somebody in that chat reports it.
- **Who may write to whom (adults).** People who share an institution write freely while they do. Anyone else is found only by their whole username, and their chat arrives as a *request*: it stands in the normal chat list as "Wants to chat with you", without its words, and opening it asks "Allow … to chat with you?" with Block and Allow. Up to 3 messages without files, a notification that shows neither name nor words, no read receipt or online status until allowed. A blocked person's request leaves the list. A person can refuse requests altogether (Chat settings, `privacySettings.messageMe`). Blocking (`Block`) stops direct messages both ways without telling the other person.
- **Groups.** Owner, admins, members; up to 256. Admins rename, set the picture and description, add people (only people they share an institution or a chat with), remove members, and may let only admins write. The owner makes and unmakes admins. Leaving as owner passes the group on; the last one out deletes it. Each change writes a line in the chat ("Kavya added Arjun"). Someone added later does not see earlier messages.
- **Messages.** Reply, copy, edit one's own for 15 minutes, delete for oneself, delete for everyone (own for 24 hours; a group admin any time). Up to 5 files of 10 MB.
- **An institution's own account** appears as the institution (its name and logo, flag `org`), never as a person.
- **In the app.** `ui/live.tsx` holds the one connection and the badge counts (`useLive`, `useCounts`); `ui/chat.tsx` has the shared pieces. Screens: inbox (`chat/index.tsx`), conversation, new chat (`find.tsx`), new group and add people (`create-group.tsx`), group or chat information (`group-info.tsx`), chat settings.
- Not built: push to a closed app, reactions, forwarding, search inside a chat, voice notes, reporting, automatic class groups.

| Routes (under `/chat`) | For |
|---|---|
| `GET /conversations`, `GET /unread` | Inbox (one list; `request: 'in'` marks someone waiting to be allowed); the badge numbers, including notifications |
| `POST /conversations/direct`, `POST /conversations/group` | Open the chat with a person; make a group |
| `GET, PATCH, DELETE /conversations/:id` | Detail; change a group; delete the chat for oneself |
| `POST /conversations/:id/accept`, `/decline`, `/read`; `PUT /conversations/:id/mute` | Answer a request; mark read; mute |
| `POST /conversations/:id/members`, `PATCH, DELETE /conversations/:id/members/:userId` | Add people; make or unmake an admin; remove or leave |
| `GET, POST /conversations/:id/messages`, `PATCH, DELETE /messages/:id` | Read (paged by `before` / `after`), send, edit, delete (`?for=everyone`) |
| `GET /people?q=`, `GET, PUT /settings`, `GET /blocks`, `PUT, DELETE /blocks/:userId` | Who to write to; who may write to me; blocking |

### Notifications (`services/notify.service.ts`, model `Notification`, routes `/notifications`, screen `app/ui/home/notifications.tsx`)
`NotifyService.send(userIds, {kind, title, body, screen, params})` stores one per person (kept 60 days) and pushes it live; the bell on every home screen shows how many are unread, and pressing one opens the screen it names. Sent for: a join request (to those who answer requests), its acceptance or refusal, a notice, homework given, checked or given back, a new library item, an exam published to an institution, being added to a class. `GET /notifications`, `POST /notifications/read` (some ids, or all).

### Platform admin (`modules/admin/admin.service.ts`, `platform.service.ts`, routes in `routes/admin.routes.ts`, screens in `app/ui/admin/`)
Everything a platform admin does is under `/api/admin` (signed in and `Platform Admin` only) and is written to `AuditLog` (`details.text`), shown in Activity.
- **Suspending an account**: `User.suspendedAt` and `suspendReason`. Every session is deleted, live sockets are dropped, sign-in is refused with the reason. An admin cannot suspend themselves or another admin, and the last admin cannot be removed from the team.
- **Suspending an institution**: status `Suspended` with `reviewNote`; its owner is told. **Removing an exam**: `Exam.blocked` and `blockedReason`; students stop seeing it, the owner keeps it marked "Removed by Mindoviaa".
- **Reports** (`Report`: kind `user`, `message` or `institution`, a reason, optional details, a snapshot of what was reported). Sent from `app/ui/report.tsx`, reached from a chat's info, a group member's menu, a message's long-press menu and an institution's page. One open report per reporter and target. An admin dismisses, deletes the message, or suspends; the reporter is told.
- **Error reports** (`ErrorReport`): the app sends crashes and failed server calls (`ui/errors.ts`, off in development, at most 8 a run), the server records its own 5xx errors and unhandled rejections. The same fault is one line with a count; kept 60 days.
- **Platform settings** (`PlatformSetting`, one document, cached 15 s): closed for maintenance and its message, oldest app version allowed, store link, support email. `GET /app/status?version=` is public; `ui/gate.tsx` covers the app with "Back soon" or "Update Mindoviaa". While closed, every `/api` call but sign-in, status and error reports answers 503 unless the caller is a platform admin.
- **Announcements**: `POST /admin/announce` puts one notification (kind `platform`) under everyone's bell, or one kind of account's.
- **Public pages** (`routes/pages.ts`): `/privacy`, `/terms`, `/delete-account`, plain HTML from the server, linked from Help.
- **Final deletion** (`jobs/cleanup.job.ts`) also removes memberships, join requests, class places, notifications, blocks and question records.

| Route | What it does |
|---|---|
| `GET /admin/overview`, `GET /admin/activity` | Numbers, what is waiting, newest accounts; the admin log |
| `GET /admin/users?q=&role=&state=`, `GET /admin/users/:id` | Find accounts; one account |
| `POST /admin/users/:id/suspend`, `/restore`, `/sign-out`; `PUT /admin/users/:id/admin` | Suspend with a reason, restore, sign out everywhere, add to or remove from the admin team |
| `GET /admin/institutions`, `GET /admin/institutions/:id`, `POST .../suspend`, `.../restore` | Institutions |
| `GET /admin/exams`, `POST /admin/exams/:id/remove`, `/restore` | Exams published to institutions |
| `GET /admin/reports`, `POST /admin/reports/:id/resolve` | Open reports; `action` is `dismiss`, `remove` or `suspend` |
| `GET /admin/errors`, `PUT, DELETE /admin/errors/:id` | Error reports |
| `GET, PUT /admin/settings`, `POST /admin/announce` | Switches; announcement |
| `GET /app/status`, `POST /errors`, `POST /reports` | For every app: status, send an error, send a report |

### Push: notifications for a closed app (`services/push.service.ts`, app side `ui/push.ts`)
After sign-in the phone asks permission once, gets an Expo push token and gives it to the server (`PUT /notifications/push`), which keeps it on that device's `Session.pushToken`. Deleting a session, by sign-out, suspension or any other road, therefore stops its notifications; one phone belongs to the session that registered it last. `NotifyService.send` and `broadcast` push what they store, and every chat message pushes to the other members who have not muted the chat (channel `messages`; title the sender or group, body the first 120 characters). Sending goes to Expo's push service (`exp.host`), which hands it to Firebase Cloud Messaging; `frontend/google-services.json` ties the app `com.mindovia.app` to the Firebase project. A token Expo reports as gone is forgotten. `EXPO_ACCESS_TOKEN` in the server settings is optional. While the app is open nothing pops up: the bell and the Messages tab are already live. Pressing a notification opens `data.screen` with `data.params`. Not loaded in the browser or in Expo Go.

### Exam engine (`modules/exam/services/exam-engine.service.ts`, routes in `routes/exam.routes.ts`)
Screens: `learn/my-exams`, `exam/create`, `edit`, `edit-question`, `publish`, `instructions`, `attempt` (the question palette is inside it), `result`, `solutions`, `attempts`, `submissions`, `evaluate`, `key`; an institution's exams are listed in `space/index`. Shared types and helpers are in `ui/exams.tsx`.

- **Making.** Anyone can make an exam. It has sections; a question is single-answer, multiple-answer or written, with 2 to 8 options. The time allowed is 1 minute to 10 hours. Sections, and the questions inside a section, are put in a new order by holding one and dragging it (`ui/drag.tsx`); question numbers start at 1 in every section, in the editor, the attempt and the solutions. A question is saved only when it is complete; otherwise a prompt says what is missing. Only a draft can be changed. A published exam can be copied into a new draft, or unpublished while nobody has attempted it.
- **Publishing.** "Only me" is private practice, repeatable. A teacher, owner or admin of an institution can publish to it: every student there gets one attempt. Either kind can be given a start time; nobody can start before it, and students do not see an institution exam at all until then (the owner and the institution's owner and admins do). With a start time, an institution exam either runs its clock from that moment for everyone (open exactly as long as it takes, so a late student has less time) or stays open for a longer period in which each student gets the full time. An institution exam's marks reach students in one of three ways: at once, when the teacher releases them, or at a time set when publishing (`resultVisibility` `IMMEDIATE`, `MANUAL`, `SCHEDULED` with `resultsAt`).
- **Deleting.** In My exams, hold an exam and confirm (`ui/dialog.tsx`). There is no delete inside a published exam. An institution exam that students have taken cannot be deleted.
- **Taking.** The server owns the clock: an attempt ends at the earlier of start + duration and the closing time, late answers are refused, and an unfinished attempt is closed and marked when next read. Starting is safe to press twice: the database allows one attempt. Each answer goes into a queue that is also kept on the device (`ui/answers.ts`, `services/keep.ts`) and leaves it only when the server confirms it or definitely refuses it; the screen says "Saved" only then. It survives closing the app, and submitting waits for it. Every answer carries `rev`, its time, so a late older one never replaces a newer one. If the exam had closed before answers arrived, the student is told how many. During an institution exam, leaving the exam screen (another app or the home screen on a phone, another tab or window in a browser) is counted on the server, shown to the teacher in submissions, and the student is warned on return. If the teacher set a limit when publishing (`publishSettings.leaveLimit`), the attempt is closed and marked as it stands at that count (`endedForLeaving`). Leaves made while offline are sent when the connection returns. The back button does not leave an institution exam. In the Android app (a real build, not Expo Go) the exam is also taken pinned: `frontend/modules/exam-lock` is a small Android module of our own (`ui/examlock.ts` is its wrapper) that turns on Android's screen pinning, keeps the screen on and blocks screenshots while the attempt is open. The phone asks the student to agree; refusing shows "Pin the exam to carry on" while the clock runs, and undoing the pin counts as leaving. On iPhone, in Expo Go and in a browser there is no pinning, only the count.
- **Marking.** Single and multiple answers are marked by the server (exact match gets the marks, a wrong answer loses the question's penalty, a skip is 0). Written answers are marked by hand, 0 to the question's marks: by the owner for a private exam, by the exam's owner or the institution's owner or admins otherwise.
- **Never sent early.** Right answers, explanations and model answers go only to those who run the exam, and to a student in solutions after submitting, once results are visible **and the exam is over for everyone** (`examOver`): its closing time has passed, or, without one, every student has taken it, and nobody is still taking it. Until then a student sees the marks and when the answers open. Practice and revision wait for the same moment. A teacher can end an exam early from Submissions (`POST /:id/close`); those taking it keep their time.
- **Kinds of question.** Single answer, multiple answers (with part of the marks, when the teacher allows it: some right options and no wrong one), a **number** (exact or a range; `marking.ts` reads Hindi digits too) and written. A question, an option and a **passage** (`Passage`, shared by several questions of a section) can each have a picture. Text can hold formulas between `$…$`, and Hindi.
- **Pictures** (`uploadPictures`) are private like class files. One goes when no question uses it any more; a copied exam shares them. When one file of a form is refused, the others are taken away again (`Storage` in `utils/cloudinary.ts`).
- **Shuffling.** Questions, options or both, per attempt, from a seed, so an attempt always has the same order. Passage questions stay together; options are left in place when one speaks of the others ("All of the above").
- **One student** (`ExamAllowance`, `exam/allowance`): extra time, or a chance to take the exam again or after it closed. Who allowed it and when is kept.
- **Standing.** With the result a student sees rank, percentile and the class average, unless the teacher switched rank off. **Analysis** (`insight.service.ts`, `exam/analysis`), for those who run the exam: ranking, spread of marks, how each question went, and the results as a file.
- **A wrong answer key** (`correctKey`, `PUT /:id/questions/:questionId/key`, screen `exam/key`, opened from "Questions and right answers" of a published exam). The owner, or an admin of the institution, changes the right options or cancels the question (full marks for everyone, left out of practice). All attempts are marked again (`remark`), revision records are put right, and students who can see their marks are told if theirs changed. `Question.keyChanges` keeps who, when, from what and to what. `Exam.keyVersion` makes marking that was under way start again.
- **On time** (`keepTime`, every 30 seconds from `server.ts`). Closes attempts whose time is over, finishes marking a restart cut short (`ExamAttempt.toMark`, `Exam.remarking`), and at the time set for results lets them out and tells the students once (`Exam.resultsTold`). It works only while the server runs: one that sleeps catches up when it wakes.

| Routes under `/api/exams` | For |
|---|---|
| `POST /`, `GET/PATCH/DELETE /:id`, `/:id/edit`, `/:id/sections…`, `/:id/questions…`, `PUT /:id/sections/order`, `PUT /:id/sections/:sectionId/questions/order` | Make, edit and reorder |
| `/:id/publish, unpublish, copy`, `/audiences`, `/mine`, `/space/:institutionId` | Publish and list |
| `POST/GET /:id/attempts`, `/attempts`, `/attempts/:attemptId` + `answers/:questionId, events, submit, result, solutions` | Take, results, history |
| `/:id/submissions, release`, `/attempts/:attemptId/evaluation…` | Teacher: submissions, marking, releasing results |
| `/:id/analysis, download`, `PUT /:id/students/:studentId/allowance` | Teacher: analysis, results as a file, extra time or another chance |

### Importing a paper (`modules/exam/import/`, `POST /api/exams/import`, screens `exam/import` and `exam/review-import`)
- **Flow.** One PDF (form field `file`, up to 10 MB and 60 pages, 30 an hour per person) is read in memory, never stored, and becomes a private draft exam. Papers are read one at a time. A PDF without text, with a password or with no numbered questions is refused with the reason, and nothing is created.
- **`pdf-lines.ts`** turns pages into lines in reading order from the position of each piece of text (`pdf-parse`): two columns, raised and lowered digits (x², H₂O), and no headers, footers, page numbers or slanted watermarks.
- **`paper-reader.ts`** finds the questions. It sets the answer key or solutions apart, picks the best run of question numbers (so numbered statements inside a question and cover instructions are not questions), then splits each question into text, options, answer and explanation. It reads sections, subjects, marks, negative marks, time and passages when they are printed. No AI, and nothing is guessed.
- **Doubts.** A question with no printed answer is kept without one. `Question.doubts` (`options`, `figure`, `number`, `characters`, `passage`) says what else to look at; saving the question or "Looks fine" clears it.
- **Check questions** lists what needs a look: tap the right option (`PUT /:id/questions/:questionId/check`), or give all questions with options the same marks (`PUT /:id/marks`). The editor links to it while something is left. Everything else is changed in the editor.
- **Publishing is refused** while a question with options has no right answer.
- **Not read:** pictures (the question is marked "Needs its figure"), stacked fractions and other laid-out maths, old non-Unicode Hindi fonts, a key in a separate file.
- Tests: `tests/import.test.ts`, with sample PDFs in `tests/papers/`.

### Past papers (`papers/`)
- One JSON file per paper with its pictures in a folder beside it; the format is in `papers/README.md`. Typed from the official PDFs; answers only from official keys, never guessed (`source.answerKey` is `official`, `provisional`, `missing`, or `none` for written papers).
- UPSC papers are typed in English only, except the Hindi paper, which is in Hindi. Prelims answers are for booklet Series A. A question UPSC dropped is `cancelled` with no answer.
- `node papers/tools/check.js` checks every paper: counts, marks, options, answers, pictures, and each formula with the app's own `ui/maths/layout.ts`.
- Options must never be shuffled: some refer to another by its letter (UPSC GS 1 2017 Q91).

**In the server** (`modules/library/`, routes `/library` in `routes/library.routes.ts`, tests `tests/library.test.ts`)
- **Where they are.** Firestore: `library/catalogue` (the list), `papers/<id>`, `pictures/<id>~<file>`. Only the server reads it, over HTTPS with the key in `FIREBASE_SERVICE_ACCOUNT`, without a Firebase package (`firestore.ts`). It keeps the list for 10 minutes and papers in memory, so a popular paper costs one read. With `LIBRARY_DIR` it reads the folder `papers/` instead (development only).
- **Adding a paper stores a link, not a copy** (`LibraryItem`: person, paper, and what practice remembers of each question). Nobody can change a paper. "Make a copy to edit" makes an ordinary private exam of the person's own. Nothing one person does reaches another.
- **Attempts** are one small document each (`LibraryAttempt`, about 2 KB for 65 answers). They go through the same `/exams` routes and screens as other exams: ids tell them apart (`gate-cse-2026-set-1`, `lib-…`; ordinary ones are database ids).
- **Marks.** A question dropped by UPSC counts for nothing; one cancelled by GATE gives everyone its marks. Without an official answer a question is `unkeyed`: no marks, not practised. Where a section asks for some of its questions, the best of them count. A result remembers the version of the paper, and is worked out again when an answer in it was corrected.
- Written answers are marked by the person themselves.
- When Firestore cannot be reached, own exams, practice and submitting go on; the paper is marked when it is back.
- **In the app:** `learn/library.tsx`, last in Personal learning: exams, then its stages if it has any (UPSC: Prelims, Mains), its subjects, their papers. Each step is the same screen with `exam`, `stage` and `part` in its address, so Back goes one step up. A new exam or subject shows by itself once uploaded; its display name is in `EXAMS` and `BRANCHES` in `library.service.ts`. Also the Past papers tab in My exams, code blocks and wide tables that move sideways in `ui/maths/index.tsx`.

| Route under `/api/library` | Does |
|---|---|
| `GET /` | All papers by exam and part, and which ones this person has |
| `POST /:id` | Adds a paper (removing is `DELETE /exams/:id`, copying `POST /exams/:id/copy`) |
| `GET /pictures/:paper/:file` | A picture, without signing in |

### Personal learning (`modules/exam/services/learning.service.ts`, routes in `routes/practice.routes.ts`, screens in `app/ui/learn/`)
Practice, revision and progress, all worked out from one record per person per question (`QuestionRecord`): right and wrong counts, the last answer, when it is next due, and whether it is bookmarked. Written questions are left out: there is no right or wrong to count.
- **Subject and topic.** The question editor has a Subject and a Topic field. A new question starts with those of the question before it in its section, and earlier ones are offered to tap. Everything below is grouped by them; a question without a subject can still be practised, but is in no topic.
- **What can be practised.** Questions in the exams a person published themselves, questions they have already answered in any exam, and those in past papers they added (if there is an official answer). Nobody else's.
- **Counting an exam attempt.** Each learning route first counts the person's finished attempts that are not counted yet (`ExamAttempt.noted`), once. An institution exam is counted only when its marks may be seen, so revision never gives answers away early.
- **Practice** (`practice.tsx`, then `session.tsx`). Choose a subject, topics, 10 to 50 questions, only missed ones, and a minute per question. Questions never tried come first, then the ones not seen for longest. Each answer is checked by the server at once and the right answer and the reason are shown; the answers are never sent before that.
- **Revision** (`revision.tsx`). A missed or skipped question is due at once. Each right answer after that sends it 1, 3, 7 and 16 days away; the fifth in a row takes it out of revision. A wrong answer starts again. Tabs: due, all mistakes, bookmarks. A question is bookmarked from its solution or while practising.
- **Progress** (`progress.tsx`). Accuracy is the share of right latest answers among questions tried in the last 30 days. A topic under 75% right (latest answer to each of its questions) is one to work on, with a button to practise it.
- Deleting an exam deletes the records of its questions.

| Route under `/api/practice` | Does |
|---|---|
| `GET /` | Counts of questions by subject and topic, and how many are missed |
| `POST /session` | The questions for one sitting, without answers |
| `POST /answers` | Checks one answer, counts it, returns the solution |
| `GET /revision`, `GET /progress` | The revision lists; accuracy and topics |
| `PUT /bookmarks/:questionId` | Bookmark on or off |

### Main API routes for phase 1 (all under `/api`)
| Routes | For |
|---|---|
| `/auth/register, verify-email, resend-code, login, logout, logout-others, sessions` | Sign-up, sign-in, devices |
| `/auth/forgot-password, check-reset-code, reset-password` | Recovery |
| `/users/profile, password, check-username` | Own profile |
| `/account/delete, cancel-delete, deletion-info` | Deletion |
| `/institutions`, `/institutions/memberships, discover, join-info, join, join-request`, `/institutions/:id/profile` | Open, find and join institutions |
| `/institutions/:id/...` | Members (and one member), roles, requests, settings, codes, dashboard |
| `/institutions/admin/review`, `/institutions/admin/:id/decision` | Platform admin: new institutions (everything else is under `/admin`) |

### Settings (`backend/.env`, or Environment in Render)
`MONGO_URI`, `JWT_SECRET`, `ENCRYPTION_KEY`, `BREVO_API_KEY`, `MAIL_FROM`, `CLOUDINARY_*`, `CORS_ORIGIN`, `TRUST_PROXY`, `FIREBASE_SERVICE_ACCOUNT`, and on a developer's computer `DB_NAME`. The server does not start without the first three. See `backend/.env.example`. Never commit real values.

## 5. Run and test

| Where | Command | Does |
|---|---|---|
| `backend/` | `npm run dev` | Server on port 5000 with the Atlas database named by `DB_NAME` (`mindovia_dev`, a copy of the live one made on 20 Dec 2026); real emails. Normal way to run. Without `DB_NAME` it refuses, so the live database (`test`) is never used by accident. Both hold the demo accounts `demo_student`, `demo_teacher`, `demo_institution` (to delete before launch) |
| `backend/` | `npm run dev:local` | Server on port 5000 with its own local database; emails are printed |
| `backend/` | `npm run db:backup` | Copies the live database into `backend/backups` (only reads; keeps the newest 14; contains personal data). Pictures are with Cloudinary and not in it |
| `backend/` | `npm run db:restore -- <folder> <new name>` | Puts a copy into a new, empty database. Tried on 20 Dec 2026 with the real data |
| `backend/` | `npm test` | Server tests on a temporary database |
| `frontend/` | `npm test` | Tests of the exam answer queue, the QR code, amounts and cutting long formulas |
| `backend/` | `PORT=5001 BREVO_API_KEY= MAIL_FROM= npm run dev:local` | A throwaway test server: own database, emails printed, real Cloudinary. Delete `backend/.localdb` afterwards |
| `backend/` | `npm run papers:upload` | Checks `papers/` and sends what changed to Firestore. `-- --check` only says what it would send |
| `frontend/` | `npx expo start --go --lan` | App in the browser (port 8081) and Expo Go for SDK 56 |
| `frontend/` | `npx expo export -p web` | Builds the website into `frontend/dist` |

**Putting the past papers in Firebase**
1. In the Firebase console: Firestore Database, Create database, Standard edition, production mode (nobody but the server gets in). The place cannot be changed later: `asia-south1` is Mumbai.
2. Project settings, Service accounts, Generate new private key. Save the file as `backend/firebase-key.json` (git leaves it out) and put `FIREBASE_SERVICE_ACCOUNT=firebase-key.json` in `backend/.env`.
3. `npm run papers:upload` in `backend/`. Again after every change in `papers/`.
4. On Render, give `FIREBASE_SERVICE_ACCOUNT` the whole text of that file.

**Putting the web app online**
1. Build with `EXPO_PUBLIC_API_URL` set to the live server (`https://…/api`). `.env.local` points to the laptop, and a value given with the command wins over it.
2. Serve `dist` as a static site. `/ui/learn` must give `ui/learn.html` or `ui/learn/index.html`, and an address without a file `+not-found.html`.
3. Add the website's address to `CORS_ORIGIN` on the server, separated by a comma.

## 6. Known gaps
- **See section 8 for the full audit**. The eight things to fix first are done in the code; see "Before the live server is updated" in section 1.
- The code from before the redesign was removed on 20 Dec 2026. `OLD_CODE_BLUEPRINT.md` describes all of it, and the git tag `old-code-archive` holds every file. The old collections and their data are still in MongoDB, where nothing reads them; account deletion does not clear them.
- Admin: no way to delete an account or an institution outright, no export of data, and error reports carry no device model. The privacy, terms and deletion pages are drafts.
- Personal learning: a published exam cannot be given subjects afterwards (unpublish it, or copy it); the old `Bookmark` model is still read by the student dashboard and cleared on account deletion, but nothing writes it; no AI tutor or study plan.
- Push notifications are built but have never been delivered to a phone: that needs a build and the Firebase key in the Expo account. iPhone would also need an Apple key. A phone signed out with no internet keeps receiving until its session ends.
- Exams: pictures in an imported PDF are not taken over; no question bank; no per-class audience (an institution exam goes to all its students); nothing is emailed or pushed when an exam is published.

- **Cut-off text on Android**, seen on the first screen in the emulator (20 Dec 2026): "Mindovi", "Create accou…". The cause is not known yet, nor whether other screens do it. Formulas, pictures, attendance and fees have not been looked at on a phone.

## 7. Change log

| Date | Change |
|---|---|
| 21 Dec 2026 | Past papers: the "No answers" tag is red (coral). |
| 21 Dec 2026 | Users in the admin account: the five kinds stand in a fixed bar under the title (`TabBar` in `ui/kit.tsx`), All is gone, and each account has its own box in the colour of its kind. Accounts with the old role `User` are listed under Students. |
| 21 Dec 2026 | The Students, Teachers and Classes blocks beside the logo on the front page of a space are gone; About still has them. |
| 21 Dec 2026 | **Space tab for platform admins** (phase 8): Learn is Space for them, with every institution and self-teaching space, marked Public or Private, and everything inside open to read but not to change. `GET /admin/institutions` takes `kind` (`institution` or `solo`) and tells `private`. The privacy page says so. Every page of a space tried in a browser on a test server. |
| 21 Dec 2026 | **GATE EC, EE, ME and CE papers, 2007 to 2026** (phase 11): 119 papers (EC 28, EE 25, ME 33, CE 33) with 7,875 questions and 2,850 pictures in `papers/gate/`. Typed, checked, uploaded and in the server's branch list. CH, IN and BT (49 papers) were typed too, but their answers were not compared with the official keys, so they are not in the project; they are kept outside it. No official answers exist for 2007 to 2011 and 2013. The checker knows the subjects of these branches and of CH and IN, and refuses `\phantom`, whose content the app would show. |
| 21 Dec 2026 | **Options and formulas stay in their boxes.** A formula too long for its line is cut after a sign such as = or + and goes on below (`piecesOf` in `ui/maths/layout.ts`); a table that cannot be cut moves sideways inside its box; options always begin at the left. Measured with the questions and options of all 151 papers that have formulas, code or long words, at 320 and 360 wide. Tests in `frontend/tests/formulas.test.mjs`. On phones options were still too low until something was pressed: Yoga, the phone's layout engine, measures `alignItems: 'baseline'` wrongly in nested boxes. Formulas are now centred with a measured offset (`STAND`); do not use baseline alignment again. Checked with Yoga itself, 10,000 made-up options. |
| 21 Dec 2026 | Past papers moved to the end of Personal learning and opened in steps: exam, stage (Prelims or Mains), subject, papers. |
| 21 Dec 2026 | **Past papers in the app** (phase 11): new `modules/library`, `/api/library`, the Past papers screen, an upload to Firestore; the papers work with exams, results, practice, revision and progress. The exam screens show printed question numbers, word limits, code and wide tables; self-marking goes in halves or fives where the marks need it. |
| 21 Dec 2026 | **UPSC Civil Services papers** (phase 11): Prelims 2014 to 2026 with UPSC's answers (26 papers) and Mains without optional subjects (92 papers) in `papers/upsc/`. The format and the checker know written answers, parts, word limits, choices and provisional keys. |
| 21 Dec 2026 | **GATE DA papers, 2024 to 2026** (phase 11): 3 papers with official answers in `papers/gate/da/`; the checker knows the DA subjects. |
| 21 Dec 2026 | **GATE CSE papers, 2007 to 2026** (phase 11): 30 papers as JSON with pictures in `papers/`, their format and a checker. The unused UPSC 2026 PDF was deleted from `frontend/assets`. |
| 20 Dec 2026 | **The logo**: a pencil bent into an M, in the app, the website and all icon files. Its right leg, the pencil, draws the line under it wherever something loads; the round loaders are gone. |
| 20 Dec 2026 | **First page and sign-in pages, livelier.** A drawn teacher and student who move (and shut their eyes while a password is typed) instead of a sample question, floating drawings, a strip of subjects, three steps from a paper to an exam, a shelf of books. The browser's own box inside fields is gone. |
| 20 Dec 2026 | **Phase 10, the web app.** The same app laid out for wide windows: sidebar, chat list beside the chat, exam with the question list at its side, cards in columns, a landing page and sign-in layout, keys and right click. New `ui/wide.tsx`, `ui/web/`, `app/+html.tsx`; the server is unchanged. |
| 20 Dec 2026 | **Fees, step 1** (phase 9): fees per class in instalments, discounts, UPI QR code, payments confirmed by staff, receipts, reminders, two new permissions. Attendance and fees also open from a student's page under People. Privacy and deletion pages name both. |
| 20 Dec 2026 | **Attendance** (phase 9): by day or by subject as the institution chooses, corrections kept, holidays left out, reports as a file. |
| 20 Dec 2026 | **Exam additions:** pictures, formulas, Hindi, number answers, passages, part marks, shuffling, extra time and second chances, rank, percentile, average, analysis, results as a file. Found with the real file service and fixed for all private uploads: when one file of a form was refused, the others stayed in storage and the person saw a server error. |
| 20 Dec 2026 | **No parents.** Students under 18 sign up by themselves: the parent's email, the consent page, `guardian.service.ts`, `POST /account/guardian`, `User.guardian`, `PUBLIC_URL` and the waiting card in Messages are removed. No stored account had any of it. The limits on who may write to a student under 18 stay. |
| 20 Dec 2026 | **Seven more fixes from section 8.** Right answers held back until an exam is over for everyone, and Close the exam; correcting or cancelling a question after publishing, with everyone marked again; a half-minute job that ends exams and releases results; private class and chat files with links that end; account deletion that also removes messages, homework, files and private exams, and closes an owned institution; suspended and closed institutions locked everywhere; passwords of 8 or more, not easy ones. New: `utils/password.ts`, `exam/key.tsx`, `SHUT`, `mustBeOpen`, `useFresh`. Removed: `requireOpenMember`. Tests: `holes.test.ts`. There were no stored files in the live database, so nothing had to be moved. |
| 20 Dec 2026 | Message requests (adults only) moved from their own tab into the chat list, with the question to allow or block inside the chat. Students under 18 still cannot be reached by strangers |
| 20 Dec 2026 | **The six fixes before real students.** Exam answers are kept on the device until the server confirms them; limits are per account; every collection has its indexes and an exam one attempt; development has its own database, with backup and restore; under-18s need a parent's yes and adults reach them only through a shared class; requests over 200 kB are refused, the server does not start without its keys, own icon and splash, the "All screens" list is gone |
| 20 Dec 2026 | **Old code removed.** 251 files from before the redesign: every screen outside `app/ui`, `components`, `redesign`, `theme`, `hooks`, `constants`, `data`; on the server 14 route files with their controllers, services, validators and models, and the old parser. `/users` and `/learning` lost the routes no screen used. New `OLD_CODE_BLUEPRINT.md`; the code is in the git tag `old-code-archive`. No data was touched. |
| 20 Dec 2026 | **Phase 3, importing a paper.** New `modules/exam/import` (rules, no AI), `POST /exams/import`, `PUT /exams/:id/marks`, `PUT /exams/:id/questions/:questionId/check`, `Question.doubts`; publishing needs every right answer. Screens Import a paper and Check questions replace the placeholders. Tests: `import.test.ts`. The old parser is untouched and unused. |
| 20 Dec 2026 | Section 8 added: the professional audit of 19 Dec 2026 (what each feature does now and what is expected). No code changed. |
| 19 Dec 2026 | **Push notifications.** `expo-notifications` installed; `services/push.service.ts`, `Session.pushToken`, `PUT, DELETE /notifications/push`; notifications and chat messages are pushed to closed apps. App: `ui/push.ts`, `google-services.json`, the notifications plugin in `app.json`. The Android package is now `com.mindovia.app`. Privacy page names Expo and Google. Test added to `chat.test.ts`. |
| 19 Dec 2026 | **Phase 8, admin and launch.** New `modules/admin` (`admin.service.ts`, `platform.service.ts`) and `routes/admin.routes.ts`; models `ErrorReport`, `PlatformSetting`, `Report` rewritten; `User.suspendedAt`, `Exam.blocked`. Suspension, institution suspension, exam removal, reports, error reports, maintenance and oldest-version switches, announcements, activity log, public privacy, terms and deletion pages. The old `/users/admin/*` and `/dashboard/admin` routes and `platform-dashboard.service.ts` are gone. App: admin screens rewritten (Home, Users, Exams, Moderation, Settings) and added (account, institutions, institution, error reports, announcement, activity), the Report screen and its four entry points, `ui/gate.tsx`, `ui/errors.ts`, `ui/admin.tsx`, a themed crash screen, Help links. Final deletion clears more. `eas.json` names the server for builds. Tests: `admin.test.ts` (5). |
| 19 Dec 2026 | **Phase 7, chat and notifications.** New messaging engine (`modules/chat`: `Conversation`, `ChatMessage`, `chat.service.ts`) at `/chat`, replacing the old chat and group controllers and routes (deleted). `socket.ts` rewritten to push only. New `Notification` model, `notify.service.ts` and `/notifications`, called from notices, homework, the library, exams, join requests and class lists. App: `ui/live.tsx` (connection and badges), `ui/chat.tsx`, six chat screens and the notifications screen replace their placeholders; `Bell` and the Messages badge in the kit; `Menu` in `ui/dialog.tsx`. Tests: `chat.test.ts` (29 in all). Seen working live in a browser with two accounts; not yet on a phone |
| 19 Dec 2026 | **Phase 6, teaching tools.** New models `Material`, `Homework`, `HomeworkSubmission`; `teaching.controller.ts` with `/materials` and `/homework`; a file uploader for class files. Screens: Library and Homework pages and tiles, add a note or lecture, note and lecture viewer, give or change homework, the homework screen for students and teachers, check homework. The old placeholder screens are replaced (`space/library.tsx` deleted). Tests: `teaching.test.ts` (25 in all) |
| 19 Dec 2026 | Institution fixes after the owner's first try. An institution account's picture and its institution's logo are one picture. Institutions already asked stay in Join an institution, marked Pending. The institution account's Home is the settings (newest members removed). People has three tabs and coloured cards; the person screen is laid out side by side. Admins are no longer made. Join codes have 8 letters and numbers; `upgradeInstitutions` runs when the server starts and **made new codes for every institution and class that had a 6-character one**, and filled missing logos from the account picture |
| 19 Dec 2026 | **Institutions reworked.** Join an institution: public list with search, code box, and the institution's own page before joining; private institutions. Classes can be joined by students (closed, with a class code, or open). The tab strip inside an institution is replaced by a front page with tiles. People are square cards that open a person; the institution's own account is no longer listed as a person. Permissions and roles the institution makes itself replace the fixed staff rules (`utils/membership.ts`); the "Teachers can see the student code" switch became the `invite` permission. New models fields: `Institution.director, roles, settings.showClasses`, `InstitutionMember.roleId`, `InstitutionJoinRequest.classId`, `Class.joining, classCode`. Tests: two new in `spaces.test.ts` (23 in all) |
| 19 Dec 2026 | **Phase 5, subjects.** A class can list its subjects, each with a teacher (`Class.subjects`, three new routes under `/classes/:id/subjects`). The class screen shows them and has a form to add, change and remove one; the class list tells a teacher which subjects they teach. Covered by the classes server test. Not seen on a screen |
| 19 Dec 2026 | **Phase 4, personal learning.** New `QuestionRecord` model, `Learning` service and `/api/practice` routes; Practice, Revision and Progress screens replace their placeholders, with a new sitting screen (`ui/learn/session.tsx`) that checks each answer at once. Questions get a Subject and Topic in the editor. Solutions has a bookmark button. `Chips` in the kit can be controlled from outside. Three new server tests (21 in all). Seen working in a browser at phone size; not yet on a phone |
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

## 8. Professional audit (19 Dec 2026)

A read-only check of the whole codebase against what a professional product is expected to do, done by six independent reviews (security, exams, institutions and admin, chat and notifications, the app, operations). Items marked ✔ were confirmed in the code a second time; the rest are one reviewer's reading and should be re-checked when picked up. Nothing was changed by the audit. A ticked box is fixed; a row starting "Fixed" too.

**Verdict:** the redesigned code is sound at its core, but the app is not ready for real schools: old code left running opened serious holes (removed on 20 Dec 2026), and several things a professional product must have are missing.

### 8.1 Fix before anyone real uses it
- [x] **Old server routes were still open.** Removed on 20 Dec 2026, with the holes they had (listed in `OLD_CODE_BLUEPRINT.md`, section 6). The live server still runs the old code until it is updated.
- [x] **A failed answer save is shown as "Saved"** ✔ (`app/ui/exam/attempt.tsx:138`): any error reply but 409 drops the answer from the unsent queue. Unsent answers are also only in memory, so they are lost if the app is killed. Expected: drop only on a definite refusal, retry 5xx and 429, keep the queue on the device.
- [x] **One request limit for a whole school** ✔ (`app.ts:32`): 500 requests per 15 minutes per network address, 100 for `/auth`. A class on one Wi-Fi exhausts it during an exam, and with the item above loses answers silently. Expected: limit per signed-in user, per address only when signed out.
- [x] **Exam collections have no indexes** ✔ (`Exam`, `ExamAttempt`, `ExamResult`, `Section`; `Question` has none on `examId`). Also missing: `InstitutionJoinRequest` (none at all), `InstitutionMember.userId`, `Class.institutionId/students/teacherId`, `Announcement.institutionId`, `Notification {userId, readAt}`.
- [x] **Development runs on the live database, with no backups.** (Separated; backup and restore tried. Scheduling them is still open.) The Atlas database is the one `npm run dev` uses, and the free tier keeps no backups. Expected: separate development and live databases, scheduled backups, a restore that has been tried.
- [x] **A missing `ENCRYPTION_KEY` destroys chat history** ✔ (`utils/encryption.ts:11`): the server starts with a random key and every message written is unreadable after a restart. Expected: refuse to start without it; all required settings checked in one place at boot (`MONGO_URI`, `CORS_ORIGIN`, mail and Cloudinary keys too).
- [x] **Template artwork and a developer screen in the build** ✔: the splash image is Expo's logo (same file as `expo-logo.png`), the icon and adaptive icon are the template's; the "All screens" list at `/ui` opens for any signed-in user (`_layout.tsx:65`).
- [x] **JSON bodies of 50 MB accepted on every route, before sign-in** ✔ (`app.ts:27`). Expected: about 100 kB by default, more only where needed.

### 8.2 Sign-in and accounts
| Now | Professional norm |
|---|---|
| **Fixed 20 Dec 2026.** Password: 6 characters and a digit | 8 or more, common passwords refused |
| A signed-out device keeps its live connection: only admin actions call `kick` ✔ | Cut the socket whenever a session ends (sign-out, sign out others, password change, expiry) |
| **Fixed 20 Dec 2026.** Nothing shown or recorded at sign-up about Terms and Privacy | Links on the sign-up screen, acceptance stored with version and time (Play policy) |
| Admins sign in like students | A second factor or password re-entry for suspending, making admins, maintenance |
| Changing password, deleting the account and transferring ownership have no guess limit of their own | The same strict limit as sign-in |
| Sign-up says "an account with this email already exists" | A neutral reply; tell the owner by email |
| A session ends 30 days after sign-in whatever the use; one device cannot be signed out by itself; no email on password change or new device | Sliding expiry, per-device sign-out, security emails |
| `GET /users/search` lists every account on the platform | Search only inside shared institutions |
| One secret signs sessions, step tokens and email codes | Separate keys, able to be changed |

### 8.3 Children's safety and privacy (the largest gap for a school app)
| Now | Professional norm |
|---|---|
| **Fixed 20 Dec 2026.** Any adult in an institution can privately message any child, with no oversight (`chat.service.ts` `startDirect`) | Contact limited to class relationships, institution controls (off, class only, hours), a record for staff–student chats |
| **Fixed 20 Dec 2026.** Strangers find accounts by the start of a username and send requests; `messageMe` defaults to `Everyone` ✔ | Off by default for minors; exact username only; no files in requests |
| **Fixed 20 Dec 2026.** A stranger's request shows its text on the lock screen before it is accepted | "New message request" only; a setting to hide previews |
| Anyone adds up to 255 people to a group without consent; no limit on groups | Invite and accept, or "who can add me"; limits per person |
| **Fixed 20 Dec 2026.** A chat once open stays open after a teacher or member leaves the institution | Close or turn back into a request when the shared institution ends |
| **Age fixed 20 Dec 2026; parental consent built and taken out again the same day by the owner's decision.** No age, no guardian collected | Parental consent for under-18s (DPDP Act s.9), or the school consenting under a written agreement |
| `/privacy`, `/terms`, `/delete-account` are drafts: no operator name and address, grievance officer, lawful basis, retention per kind of data, rights, where data is kept, breach notice | A lawyer-reviewed policy covering these |
| **Fixed 20 Dec 2026.** Delete-for-everyone, edit and decline leave no copy, so an abuser can send, be read, unsend | A short, access-controlled moderation copy on a platform with minors |
| No screening of pictures or files; file type trusted from the client | Content check by bytes, malware scan, image screening |
| Last seen, online, read receipts always shown; blocking does not hide presence everywhere or cover shared groups | Per-person switches, off or limited for children; a block hides everything |
| **Fixed 20 Dec 2026.** Final deletion keeps the person's messages, chat memberships, homework files, educator profile, drafts | Deletion that covers every collection and file, matching the public page |

### 8.4 Exams and personal learning
| Now | Professional norm |
|---|---|
| **Fixed 20 Dec 2026.** With immediate results, a student who submits sees the answer key while the window is still open for others | Hold solutions until the window closes |
| **Fixed 20 Dec 2026.** A wrong answer key cannot be corrected once anyone has attempted | Correct, cancel or give bonus on a live exam, then re-score with a record |
| **Fixed 20 Dec 2026.** An expired attempt closes only when someone next opens it; scheduled results have no job | A server job that closes attempts and releases results on time |
| **Fixed 20 Dec 2026.** "One attempt" is check-then-create (`exam-engine.service.ts:493`): a double tap makes two | A unique database rule |
| **Fixed 20 Dec 2026.** `finish` flags the attempt, then marks it: a crash between leaves it without a result for good | Mark and flag together, or repair on read |
| **Fixed 20 Dec 2026.** Everyone gets the same question and option order. A question bank is still open | Per-student shuffle stored on the attempt; a question bank |
| **Fixed 20 Dec 2026.** No re-attempt, reopen or extra time for one student | Per-student overrides, logged |
| **Fixed 20 Dec 2026.** All-or-nothing marking for multiple answers; no rank, percentile, average, item analysis, export; no notice when results are released | These |
| **Fixed 20 Dec 2026.** No images, maths, Hindi, numeric-answer or passage questions | These |
| Leaving the app is reported only by the app; nothing recorded about device, platform or address; two devices can hold one attempt | Treat as deterrence; record client, pin state and device per attempt; one device per attempt |
| The owner of an exam keeps staff rights after leaving the institution | Check active membership on every staff action |
| **Fixed 20 Dec 2026.** Student home lists the three newest published exams of the whole platform ✔ (`student-dashboard.service.ts:84`) | Only exams the person may open |
| The "New exam" notice formats the time on the server with no time zone | Format on the device |
| Back leaves a personal exam silently while the clock runs; no leave warning in the browser | Confirm before leaving, everywhere |
| Revision step advances on any right answer, even five in one sitting; learning routes load every record on each call | Advance only when due; count in the database |

### 8.5 Institutions, classes and teaching
| Now | Professional norm |
|---|---|
| **Fixed 20 Dec 2026.** In a suspended, closing or rejected institution members still approve joins, edit classes, hand in homework ✔ (`memberWith` checks status only when `open` is passed) | Read-only or locked for everyone, in one place; members told |
| **Partly fixed 20 Dec 2026:** it now becomes `Closed` when the account is erased. An owner deleting their account leaves the institution `Closing` and ownerless for good; ownership transfer needs a role nobody can be given any more | Forced hand-over or a clean closure with export; a working transfer |
| **Fixed 20 Dec 2026.** Library files, homework sheets and hand-ins are public Cloudinary links that work forever without signing in | Private delivery with short-lived signed links after a membership check |
| `GET /institutions/:id/members` gives every member to any member, students included, unpaged | Paging and search; students see classmates |
| Removing a member deletes only the membership row: the class keeps its teacher, nothing is logged, an expelled student can rejoin with the same code | Reassign first, a ban flag, a log, a notice to the person |
| **Fixed 20 Dec 2026.** Join requests: no unique rule, two taps make two. Still open: a refused person can ask again at once | Unique pending request; a cool-down |
| Deleting a class or homework destroys every submission, mark and file; the roster is replaced whole on save | Archive; add and remove one at a time; a confirm that says what is lost |
| Any teacher of a class can check or delete another teacher's homework; no hand-in history, no closing date | Ownership by author or class teacher; history; an optional last date |
| A notice always goes to the whole institution, cannot be edited, has no read tracking | Audience by class or role, edit, read receipts |
| Sending to N people runs N count queries inside the request | A background queue in batches |
| Old `PATCH /institutions/:id/settings` writes name, logo, website unvalidated | One validated path |
| **Partly fixed 20 Dec 2026:** attendance, fees (step 1) and exports of both are built. Still missing | Timetable, bulk import by CSV, gradebook, academic years and promotion |

### 8.6 Chat, notifications and push
| Now | Professional norm |
|---|---|
| Every live event makes each device reload the whole inbox and recount (`unread()` runs the full `list()`, up to 300 chats, with writes) | Per-member counters; update from the event; a paged inbox |
| In a group every device answers each message with a delivered receipt sent to all members | No per-member receipts in large groups, or batched to the sender |
| No per-person limit on sending, starting chats, groups, search; no per-socket limit on `typing` and `delivered` | Limits per action |
| Receipt markers are read-then-set and can move backwards; two retries with one `clientId` can give a 500 | `$max` updates; catch the duplicate and return the message |
| **Fixed 20 Dec 2026.** `edit` skips the checks `send` makes (blocked, admins-only, request cap) | The same check |
| Files are uploaded before membership is checked | Authorise first |
| Push: only tickets are read, no receipts, retry or queue; no grouping or badge count; no per-type switches or quiet hours; iPhone not set up | A queue with retries and receipts; preferences |
| Presence and delivery live in one process; `User.isOnline` stays true after a restart | A shared store (Redis) before a second server; reset at boot |
| Outgoing messages live in the screen: leaving loses failed ones; the chat is marked read even when the screen is not in view | A saved outbox; mark read only while focused |
| Inbox and notifications are plain scroll lists; notifications never load past 40 | Virtual lists with paging |

### 8.7 The app
| Now | Professional norm |
|---|---|
| The old screens are gone, but unused packages are still installed (backend: `@google/genai`, `moment`; app: `country-state-city`, `katex`, `marked`, chart and icon libraries and more) | Remove the unused packages |
| Every screen refetches on every visit (`useLoad`), tabs remount, no pull-to-refresh, lists unpaged | A cache layer, kept tabs, pull-to-refresh, virtual paged lists |
| English only; dates fixed to `en-IN` | A string catalogue with Hindi at least |
| A sleeping server shows a bare spinner for up to 70 s; no offline notice or retry | An always-on server; "connecting" and offline states; retry |
| Home-made error reports: no native crashes, no source maps, lost when the server is down | Sentry or Crashlytics; a boundary per screen |
| No app tests, no automatic checks, no over-the-air updates, no staging server | These |
| Hardware back leaves sign-up and forms without asking; any signed-in user can open another role's screens by address | Back mirrors the header; role-aware routes |
| Fixed heights with font scaling on (large system fonts will clip); some tap targets under 48 dp | `minHeight`, tested at 1.3× and 2× |
| Links from server data opened without checking the scheme; chat pictures open in the browser | `https` only; an in-app viewer |
| Notification permission asked at once after sign-in, with no explanation | A short screen first |
| Permissions left to library defaults (camera and microphone may be requested) | Declare the smallest set |
| Toggles and tabs keep the new value when a save fails | Roll back on error |

### 8.8 Running the service
| Now | Professional norm |
|---|---|
| Render free tier: sleeps when idle, so a 9:00 exam starts cold for the whole class; jobs and sockets stop while asleep | An always-on server |
| No shutdown handling; an unhandled error is logged and the server carries on | Drain and close on SIGTERM; exit on an uncaught error |
| `upgradeInstitutions()` runs on every start and can rewrite join codes; no record of what ran | Versioned run-once migrations as a deploy step |
| No automatic checks, lint or deploy file for the server; types checked only at install | A pipeline on every push |
| `console.*` only; no request log, metrics, uptime alert; `/health` says ok with the database down | Structured logs, an uptime monitor, a readiness check |
| Email from a Gmail address, 300 a day, one try | An owned domain with SPF, DKIM and DMARC; a queue with retries |
| Few transactions where several documents change together | Transactions or resumable steps |
| `multer` 1.x, `cloudinary` 1.x, `moment`; about 710 `any` on the server; three code layouts side by side | Updated packages; one layout; typed requests |
| Three parser test files never run; no tests for sockets, jobs, races | Coverage of these |
| 27 MB PDF and design pictures tracked in git | Out of the repository |
| What breaks first: about 100 students, the email limit and cold starts; about 1,000, the missing indexes and the single small server; about 10,000, 512 MB of storage and the need for a second server | — |

### 8.9 Already at a professional level (do not redo)
- Sessions behind every token, checked on each request; email codes; password reset; sign-in that does not reveal whether an account exists.
- The exam clock is the server's; the new engine sends no answers during an attempt; submit cannot happen twice.
- Permission checks inside institutions: no route was found that reaches another institution's data through the new code. Join codes are random and rate-limited.
- Chat: membership checked on every call, targets worked out on the server, messages encrypted at rest with AES-256-GCM, push tied to the session.
- Admin: every route guarded, reasons required, last-admin guard, actions logged.
- The design system: accessibility labels and roles, colour contrast passing AA throughout, token in the phone's keychain.
- No secret was ever committed.

### 8.10 Suggested order
1. ~~Remove the old routes and the dead screens (8.1).~~ Done on 20 Dec 2026; the live server still needs the update.
2. ~~Fix answer saving and the request limit.~~ Done on 20 Dec 2026.
3. ~~Add the indexes and the one-attempt rule.~~ Done on 20 Dec 2026.
4. ~~A separate live database with backups.~~ Done on 20 Dec 2026, by hand. Scheduled backups and an always-on server are open.
5. ~~Close the child-safety gaps in chat.~~ The first rows of 8.3 are done; screening pictures and hiding presence are open.
6. The rest, feature by feature.
