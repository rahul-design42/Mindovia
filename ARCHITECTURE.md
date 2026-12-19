# Mindovia: architecture and progress

**Update this file in the same piece of work as every code change:** the phase table, the section the change touches, and one line in the change log. It describes the code as it is now, not as planned. `PROJECT_BRIEF.md` holds the product idea; where its status notes disagree with this file, this file is right.

Last updated: 18 December 2026

## 1. Phases

| # | Phase | Covers | Status |
|---|---|---|---|
| 1 | **Accounts and security** | Sign-up, email codes, sign-in, password reset, devices, account deletion, roles, institution approval and joining | **Built and tested on the laptop. Not live yet** |
| 2 | Exam engine | Make, edit, publish, take and mark exams; results and solutions | **Built and tested on the laptop (18 Dec 2026). Not live yet, not yet tried on a phone.** Making an exam from a PDF is phase 3 |
| 3 | Question paper parser | Turn PDFs and scans into questions, with a review step | Not started. Old parser cannot finish an import and rejects scanned PDFs |
| 4 | Personal learning | Practice, revision, progress, weak topics | **Built and tested on the laptop (19 Dec 2026). Not live yet, not yet tried on a phone.** No AI tutor or study plan |
| 5 | Institutions and classes | Finding and joining, classes, subjects, calendar, announcements, people, roles | **Built: finding and joining an institution, its public page, front page with tiles, classes (with subjects and three ways in), notices, calendar, people, roles and permissions, settings (reworked 19 Dec 2026).** Server tests pass; screens seen in a browser on a test server, not on a phone |
| 6 | Teaching tools | Notes, lecture videos, homework | **Built and tested on the laptop (19 Dec 2026): class library (notes, files, lecture links) and homework (give, hand in, check).** Not yet tried on a phone; file upload never run for real. Lectures are links (YouTube plays in the app); uploading video files waits for storage (Cloudflare R2) |
| 7 | Chat and notifications | Messages, groups, notifications | **Built and tested on the laptop (19 Dec 2026): direct chats, groups, message requests, blocking, live delivery with ticks, typing and online, and the notification bell.** Not yet tried on a phone; attachments never sent for real. Notifications for a closed app (push) are not built: they need `expo-notifications` and a development build |
| 8 | Admin and launch | Platform admin tools, error reports, Play Store | Built and checked in a browser on sample data. Not yet tried on a phone or on the real database. No store build has been made. Push notifications are not built |

### Phase 2: still to be tested by the owner
Built and covered by server tests, but not yet tried by hand. The owner will test these later.
- [ ] Institution exams in the app. Needs an institution on the demo accounts (`demo_institution` opens one, `rahul` approves it, `demo_teacher` and `demo_student` join). Then: publish to it, the start time and "Clock starts at this time for everyone", the leave limit with its warning and early ending, the back-button block, submissions, marking written answers, releasing marks and marks at a set time
- [ ] The exam lock (Android screen pinning, `frontend/modules/exam-lock`). Never compiled or run: it needs an Android build of the app, not Expo Go
- [ ] On a real phone: hold-and-drag on a long section, the day and time picker, the exam cards in My exams, the Save button's "Saved" state, and the app reaching the top and bottom edges
- [ ] Square option letters while taking an exam (seen only in solutions), and the question palette's numbering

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

### Launch checklist (Play Store)
- [ ] Deploy the server and check `https://mindovia.onrender.com/privacy` opens
- [ ] In Platform settings: support email, store link once the listing exists
- [ ] Play Console: privacy policy link = `/privacy`, account deletion link = `/delete-account`, data safety form (name, email, pictures, messages, exam answers; no ads, nothing sold)
- [ ] `app.json`: the Android adaptive icon background is still Expo's default `#E6F4FE`; the package is `com.rahul_saha.Mindovia` and cannot change after the first upload
- [ ] `eas build -p android --profile production` (the server address is set in `eas.json`); try the `preview` APK on a phone first
- [ ] Push notifications need `expo-notifications`, a Firebase project and server work; not started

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
- What a person may do is a list of **permissions**: `requests` (answer join requests), `members` (remove people, see emails), `roles`, `invite` (see the student code), `classes.create`, `classes.all` (run every class), `exams.publish`, `notices.post`, `notices.manage` (delete anyone's), `calendar.add`, `calendar.manage`, `settings`.
- The roles are **Owner**, **Teacher**, **Student** and the ones the institution makes. Nobody is made an admin any more (an `Institution Admin` member from before still works and the owner can make them a teacher again). The **owner** holds every permission. **Students** hold none. **Teacher** is a built-in role whose permissions the institution edits (default: open classes, publish exams, post notices, add dates, see the student code). The institution also **makes its own roles** (`Institution.roles`: a name and permissions) and gives one to a teacher from that person's card (`InstitutionMember.roleId`); the role's name is shown as the person's title. Removing a role turns its holders back into plain teachers.
- Limits: nobody can put into a role, or hand out, a permission they do not hold themselves; roles are for teachers only.
- Things a person does to their own work need no permission: a class teacher runs their class, an author deletes their own notice or date.
- The server checks every action with `memberWith(institutionId, userId, permission)`. The app gets the list as `myPermissions` and shows only what is allowed (`can(space).may(...)` in `ui/space/shared.tsx`).
- Routes: `GET, POST /institutions/:id/roles`, `PUT, DELETE /institutions/:id/roles/:roleId` (`teacher` as the id edits the built-in role), `PATCH /institutions/:id/members/:memberId/role` with `roleId` or (owner) `role`.

### The institution page (`app/ui/space/index.tsx`, `space/section.tsx`, parts in `ui/space/`)
The front page shows the logo and numbers, then **eight tiles** (Classes, Exams, Library, Homework, Notices, Calendar, People, About), then the latest notice and next dates. A tile opens a page of its own (`space/section?part=`); About opens the institution's public page. There is no tab strip. Each task has one place.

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

### Teaching tools (`controllers/teaching.controller.ts`, routes `/materials` and `/homework`, screens in `app/ui/space/`)
Two more tiles on the institution's front page, **Library** and **Homework**; both show the person's classes together, with a class filter. A class's own screen links to the same two pages narrowed to that class.
- **Who adds:** the class teacher, the teacher of one of the class's subjects, and whoever may run every class (`classes.all`). No separate permission. **Who reads:** the class's students and every teacher of the institution.
- **Library** (`Material`). A *note* is a title with text, one file, a link, or any mix; a *lecture* is a title and a video link. A YouTube link plays inside the app (`space/lecture`, a web view); any other link opens in the browser. Whoever may add may remove.
- **Homework** (`Homework`, `HomeworkSubmission`). The teacher gives a title, what to do, a time to hand in, optional marks and one file; it can be changed (marks cannot drop below marks already given) and removed. A student hands in text, up to 3 files, or both, and may change it **until it is checked**. Handing in after the time is allowed and marked *late*. States: `todo`, `missing` (time up, nothing in), `submitted`, `checked`.
- **Checking** (`space/check-homework`): marks (when the homework has them; halves allowed) and a remark. "Give it back" removes the check so the student can hand in again.
- The Homework tile counts what waits: for a student, homework not handed in whose time is not up; for a teacher, unchecked work for homework they gave.
- **Files** (`uploadFile` in `utils/cloudinary.ts`, `ui/files.tsx` in the app): PDF, pictures, Word, PowerPoint, Excel and text, up to 10 MB, kept in Cloudinary under `mindovia/files`, and deleted there when the note, homework or answer that holds them goes.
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
- **Who may write to whom.** People who share an institution write freely. Anyone else is found only by the start of their username, and their chat arrives as a *request*: kept in its own tab, up to 3 messages, no read receipt or online status until accepted; the receiver accepts, deletes or blocks. A person can refuse requests altogether (Chat settings, `privacySettings.messageMe`). Blocking (`Block`) stops direct messages both ways without telling the other person.
- **Groups.** Owner, admins, members; up to 256. Admins rename, set the picture and description, add people (only people they share an institution or a chat with), remove members, and may let only admins write. The owner makes and unmakes admins. Leaving as owner passes the group on; the last one out deletes it. Each change writes a line in the chat ("Kavya added Arjun"). Someone added later does not see earlier messages.
- **Messages.** Reply, copy, edit one's own for 15 minutes, delete for oneself, delete for everyone (own for 24 hours; a group admin any time). Up to 5 files of 10 MB.
- **An institution's own account** appears as the institution (its name and logo, flag `org`), never as a person.
- **In the app.** `ui/live.tsx` holds the one connection and the badge counts (`useLive`, `useCounts`); `ui/chat.tsx` has the shared pieces. Screens: inbox (`chat/index.tsx`), conversation, new chat (`find.tsx`), new group and add people (`create-group.tsx`), group or chat information (`group-info.tsx`), chat settings.
- Not built: push to a closed app, reactions, forwarding, search inside a chat, voice notes, reporting, automatic class groups. The old models `Chat`, `Message`, `Group`, `MessageRequest`, `MutedChat`, `ArchivedChat` are still used only by the unreviewed community backend and the admin dashboard counts.

| Routes (under `/chat`) | For |
|---|---|
| `GET /conversations`, `GET /unread` | Inbox (chats and requests); the badge numbers, including notifications |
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
- **Suspending an institution**: status `Suspended` with `reviewNote`; its owner is told. **Removing an exam**: `Exam.blocked` and `blockedReason`; students stop seeing it, the owner keeps it marked "Removed by Mindovia".
- **Reports** (`Report`: kind `user`, `message` or `institution`, a reason, optional details, a snapshot of what was reported). Sent from `app/ui/report.tsx`, reached from a chat's info, a group member's menu, a message's long-press menu and an institution's page. One open report per reporter and target. An admin dismisses, deletes the message, or suspends; the reporter is told.
- **Error reports** (`ErrorReport`): the app sends crashes and failed server calls (`ui/errors.ts`, off in development, at most 8 a run), the server records its own 5xx errors and unhandled rejections. The same fault is one line with a count; kept 60 days.
- **Platform settings** (`PlatformSetting`, one document, cached 15 s): closed for maintenance and its message, oldest app version allowed, store link, support email. `GET /app/status?version=` is public; `ui/gate.tsx` covers the app with "Back soon" or "Update Mindovia". While closed, every `/api` call but sign-in, status and error reports answers 503 unless the caller is a platform admin.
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

### Personal learning (`modules/exam/services/learning.service.ts`, routes in `routes/practice.routes.ts`, screens in `app/ui/learn/`)
Practice, revision and progress, all worked out from one record per person per question (`QuestionRecord`): right and wrong counts, the last answer, when it is next due, and whether it is bookmarked. Written questions are left out: there is no right or wrong to count.
- **Subject and topic.** The question editor has a Subject and a Topic field. A new question starts with those of the question before it in its section, and earlier ones are offered to tap. Everything below is grouped by them; a question without a subject can still be practised, but is in no topic.
- **What can be practised.** Questions in the exams a person published themselves, and questions they have already answered in any exam. Nobody else's.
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
- Admin: no way to delete an account or an institution outright, no export of data, and error reports carry no device model. The privacy, terms and deletion pages are drafts.
- Personal learning: a published exam cannot be given subjects afterwards (unpublish it, or copy it); the old `/api/personal-learning` routes and the `Bookmark` and `RevisionQueue` models are no longer used by any screen and have not been removed; no AI tutor or study plan.
- The older exam routes and the community backend have not been reviewed since the redesign.
- Notifications reach only an open app. Nothing is pushed to a closed one, and chat messages do not ring.
- Exams: no images, maths or Hindi typing in questions; no per-class audience (an institution exam goes to all its students); nothing is emailed or pushed when an exam is published.

## 7. Change log

| Date | Change |
|---|---|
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
