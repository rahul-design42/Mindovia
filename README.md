# 🧠 Mindovia

> **The Next-Generation AI-Powered Smart Learning, Adaptive Exam Preparation & Institutional Management Platform**

[![Expo](https://img.shields.io/badge/Expo-SDK_56-000000?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![React Native](https://img.shields.io/badge/React_Native-0.85.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactnative.dev)
[![Node.js](https://img.shields.io/badge/Node.js-v18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose_8-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime_Chat-010101?style=for-the-badge&logo=socketdotio&logoColor=white)](https://socket.io)
[![Google Gemini AI](https://img.shields.io/badge/Google_Gemini-AI_Engine-8E75B2?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

---

## 📌 Overview

**Mindovia** is a unified, intelligent educational ecosystem designed to revolutionize learning, test preparation, and academic administration. Engineered for cross-platform seamlessness across **iOS, Android, and Web**, Mindovia fuses cutting-edge **Generative AI (Google Gemini)**, **Real-Time Communication (Socket.IO)**, **Advanced Spaced Repetition (SRS)**, and a robust **Institutional Management System** into a single cohesive platform.

Whether you are a student aiming to master competitive exams, an educator managing classrooms, or an educational institution scaling operations, Mindovia provides all the tools required for success.

---

## 📸 Visual Tour & Showcase

<p align="center">
  <img src="docs/screenshots/dashboard_mockup.png" width="30%" alt="Student Dashboard & AI Tutor" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/screenshots/exam_interface.png" width="30%" alt="Interactive Exam Simulator" />
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/screenshots/institution_panel.png" width="30%" alt="Institutional Admin & Analytics" />
</p>

<p align="center">
  <sub><i>Left: AI-Assisted Learning & Dashboard | Center: Interactive Mock Exam Simulator | Right: Institutional Governance & Moderation</i></sub>
</p>

---

## ✨ Feature Highlights

### 🤖 1. AI-Powered Personal Learning & Tutor Engine
* **Google Gemini AI Integration**: Instant AI query resolution, step-by-step problem breakdowns, and personalized learning guidance.
* **Smart PDF Question Extractor**: Automated parsing of uploaded question papers (PDFs) into structured digital questions with answers and options.
* **Spaced Repetition System (SRS)**: Adaptive revision queues that track question memory decay and surface questions at optimal review intervals.
* **AI-Generated Study Plans**: Dynamic schedules tailored to user strengths, weaknesses, exam targets, and daily progress.

### 🎯 2. Advanced Exam Engine & Practice Suite
* **Real-Time Exam Simulator**: Timed mock tests, subject-wise practice sets, and custom quiz creation.
* **LaTeX & KaTeX Math Rendering**: Full mathematical formula rendering for complex scientific, mathematical, and technical exam questions.
* **Rich Question Metadata**: Tag-based question categorization, difficulty levels, explanation notes, and bookmarking capabilities.
* **Instant Scorecards & Analytics**: In-depth post-exam performance reports detailing accuracy, speed, topic-level proficiency, and solution keys.

### 🏫 3. Enterprise Institutional Management Ecosystem
* **Multi-Tenant Architecture**: Dedicated institutional onboarding, custom rules, and organizational settings.
* **Role-Based Access Control (RBAC)**: Fine-grained permissions for Platform Admins, Institution Admins, Moderators, Educators, and Students.
* **Class & Batch Management**: Automated class assignment rules, batch groupings, and academic calendar scheduling.
* **Bulk Data Import System**: Multi-format CSV/JSON import capabilities for rapid onboarding of student rosters, educator profiles, and question banks.
* **Educator Management Hub**: Comprehensive profile setup, course assignments, and teacher performance tracking.

### 💬 4. Real-Time Communication & Collaboration Suite
* **Socket.IO Real-Time Messaging**: Direct 1-on-1 private messaging and group study channels with instant delivery.
* **Cloudinary Media Sharing**: Native attachment support for images, study documents, and audio notes.
* **Collaborative Study Groups**: Custom student circles, group member roles, study announcements, and thread moderation.
* **Inbox Management**: Support for message requests, muted channels, archived chats, and user blocking.

### 🌐 5. Community Feed & Knowledge Exchange
* **Interactive Community Hub**: Share study notes, ask questions, post updates, and engage in academic discussions.
* **Social Engagement Tools**: Upvotes/downvotes, nested comment threads, post saving, and topic tagging.
* **Daily Current Affairs Feed**: Curated general knowledge and current affairs updates essential for competitive exams.

### 📊 6. Performance Analytics, Streaks & Gamification
* **Visual Progress Charts**: Interactive graph visualizations of learning velocity, test performance, and accuracy trends.
* **Daily Goals & Study Streaks**: Gamified daily target tracking to foster consistent study habits.
* **Achievement Badges**: Milestone-based reward system recognizing test completion, streak milestones, and top performance.

---

## 🛠️ Technology Stack

### **Frontend (Mobile & Web)**
* **Core Framework**: [React Native](https://reactnative.dev) (v0.85.3) & [Expo SDK 56](https://expo.dev)
* **Routing**: [Expo Router](https://docs.expo.dev/router/introduction/) (File-based navigation)
* **Styling & UI**: Custom Design System, `expo-glass-effect`, `expo-linear-gradient`, `react-native-reanimated`
* **Math & Markdown**: `katex`, `react-native-webview`, `marked`
* **Real-time Client**: `socket.io-client`
* **Charts & Visualizations**: `react-native-chart-kit`, `react-native-svg`
* **State & Storage**: React Context API, `@react-native-async-storage/async-storage`, `expo-secure-store`

### **Backend (API Server)**
* **Runtime**: [Node.js](https://nodejs.org) with [TypeScript](https://www.typescriptlang.org)
* **Framework**: [Express.js](https://expressjs.com)
* **Database & ORM**: [MongoDB](https://www.mongodb.com) with [Mongoose 8](https://mongoosejs.com)
* **Real-Time Communication**: [Socket.IO](https://socket.io)
* **AI Intelligence**: [Google Gemini AI API](https://ai.google.dev) (`@google/genai`)
* **File & Media Storage**: Cloudinary via `multer-storage-cloudinary`
* **Document Processing**: `pdf-parse`
* **Authentication**: JSON Web Tokens (JWT) & `bcrypt`

---

## 📁 Repository Directory Structure

```
Mindovia/
├── backend/                  # Node.js & Express TypeScript Backend
│   ├── src/
│   │   ├── config/           # Database, Cloudinary & App Configurations
│   │   ├── controllers/      # Route Controllers (Auth, AI, Exam, Chat, etc.)
│   │   ├── models/           # Mongoose Data Schemas & Models (45+ Models)
│   │   ├── routes/           # RESTful API Endpoint Definitions
│   │   ├── services/         # Business Logic, AI, Parsing & SRS Algorithms
│   │   ├── socket.ts         # Socket.IO Real-Time Handler
│   │   └── server.ts         # Backend Application Entry Point
│   ├── package.json
│   └── tsconfig.json
│
├── frontend/                 # Expo React Native Cross-Platform Client
│   ├── src/
│   │   ├── app/              # Expo Router File-Based Pages & Layouts
│   │   │   ├── (auth)/       # Authentication & Onboarding Screens
│   │   │   ├── (tabs)/       # Core Navigation Tabs (Home, Learn, Feed, Profile)
│   │   │   ├── (admin)/      # Platform Administration Center
│   │   │   ├── (moderator)/  # Content & Community Moderation Panel
│   │   │   ├── chat/         # Real-time Chat & Group Messaging Screens
│   │   │   ├── exam/         # Interactive Test & Exam Simulator Screens
│   │   │   ├── institution/  # Institutional Dashboard & Batch Management
│   │   │   └── learning/     # Personal Learning & AI Tutor Screens
│   │   ├── components/       # Reusable UI Components
│   │   ├── context/          # Global Context Providers (Auth, Theme)
│   │   └── services/         # API Service Wrappers & Axios Clients
│   ├── package.json
│   └── app.json
│
└── docs/                     # Documentation & Parser Specifications
```

---

## 🚀 Quick Start Guide

### Prerequisites
Make sure you have the following installed on your machine:
* [Node.js](https://nodejs.org/) (v18.0 or higher)
* [npm](https://www.npmjs.com/) or [yarn](https://yarnpkg.com/)
* [MongoDB](https://www.mongodb.com/) (Local server or MongoDB Atlas URI)
* [Expo Go](https://expo.dev/go) app on your mobile device (optional, for testing on physical devices)

---

### 1. Setting Up the Backend

1. Navigate to the `backend` directory:
   ```bash
   cd backend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the `backend` folder and populate it with your configuration:
   ```env
   PORT=5000
   MONGO_URI=mongodb://localhost:27017/mindovia
   JWT_SECRET=your_jwt_secret_key_here
   ENCRYPTION_KEY=64_hex_characters
   BREVO_API_KEY=your_brevo_api_key
   MAIL_FROM=an_address_verified_in_brevo
   CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
   CLOUDINARY_API_KEY=your_cloudinary_api_key
   CLOUDINARY_API_SECRET=your_cloudinary_api_secret
   ```

4. Start the backend development server:
   ```bash
   npm run dev
   ```
   The backend API server will start on `http://localhost:5000`.

   No MongoDB installed? `npm run dev:local` starts the server with its own local
   database, kept in `backend/.localdb`. Emails are printed in the terminal.

   Other commands: `npm test`, `npm run make-admin -- <email>` (turn an account into
   the platform admin) and `npm run db:reset` (shows, then clears, the database).

---

### 2. Setting Up the Frontend

1. Navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Create a `.env` file in the `frontend` folder:
   ```env
   EXPO_PUBLIC_API_URL=http://localhost:5000/api
   EXPO_PUBLIC_SOCKET_URL=http://localhost:5000
   ```

4. Start the Expo development server:
   ```bash
   npm run start
   ```

5. Run on your preferred environment:
   * Press `w` to open in **Web Browser**.
   * Press `a` to run on **Android Emulator**.
   * Press `i` to run on **iOS Simulator**.
   * Scan the QR code using **Expo Go** on your physical iOS or Android device.

---

## 🔑 Key API Modules Overview

| Endpoint Module | Description |
| :--- | :--- |
| `/api/auth` | User registration, login, token verification, and role selection |
| `/api/ai` | Gemini AI query resolution, tutor response generation, and paper parsing |
| `/api/tests` & `/api/papers` | Exam paper creation, question fetching, submissions, and scorecard analytics |
| `/api/personal-learning` | SRS review queue management, personal study plans, and daily goals |
| `/api/institution` | Institution onboarding, batch assignments, teacher profiles, and calendar |
| `/api/chat` & `/api/groups` | Real-time direct messaging, group chat channels, and member permissions |
| `/api/community` | Community post creation, upvoting, commenting, and topic feeds |
| `/api/import` | CSV/JSON bulk import handler for questions, students, and educators |

---

## 📄 License

This project is licensed under the **MIT License**. See the [LICENSE](LICENSE) file for complete details.

---

<p align="center">
  Made with ❤️ by the <b>Mindovia</b> Development Team
</p>
