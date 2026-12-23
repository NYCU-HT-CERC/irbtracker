# IRB Project Overview

A bilingual (**English** / **繁體中文（台灣）**) Principal Investigator (PI) dashboard for tracking Institutional Review Board (IRB) protocols, approval and expiration timelines, and multi-stage renewal reminders—with per-PI isolated cloud storage, automatic rolling daily cloud snapshots, LINE/email reminders, and CSV import/export backup.

---

## Features

- **Private Per-PI Workspaces & Flexible Sign-In**
  - Sign in with **Google** or **Username / Email & Password** via Firebase Authentication.
  - Optional verified **Admin PI Account Provisioning** (`Manage PIs`) to create PI accounts without signing out.
  - First-time PIs complete a one-time registration and informed consent flow before creating their isolated workspace.
  - Cloud Firestore security rules ensure each PI can only read and modify their own profile, protocols, custom categories/statuses, and backup snapshots.
- **9-Stage Renewal Reminders (`6M–1M` Monthly & `4W–1W` Weekly)**
  - Every **Approved / Active** project tracks nine renewal milestones before expiration: **6M**, **3M**, **2M**, **1.5M (6 Weeks)**, **1M**, **4W**, **3W**, **2W**, and **1W**.
  - Visual states clearly separate **Sent**, **Due**, and **Upcoming** milestones—and any milestone can be clicked to draft, share, or record a reminder.
- **Frictionless Email & LINE Reminders**
  - Pre-filled English or Taiwanese Traditional Chinese (`zh-TW`) reminder drafts open directly in **Gmail**, your **default mail app** (`mailto:`), or **Share to LINE**—with automatic CC population for the supervising professor and PI email.
  - **Share to LINE**: Opens the installed LINE mobile app directly on iOS/Android; on Windows/macOS desktop, opens LINE's official Web Share picker **and** copies the full reminder message to the clipboard for instant `Ctrl+V` pasting into the desktop LINE app (no LINE API token or bot required).
  - Supports **Copy Email** and one-click **Mark as Sent** (including LINE-only reminders without an assistant email).
- **Portfolio Overview, Custom Categories & Statuses**
  - Summary overview strip for **Active / Approved**, **Expiring < 60 Days**, **Expiring < 30 Days**, **Overdue**, **Under Review**, and **In Preparation**.
  - Built-in IRB statuses: **Approved / Active** (`已核准／執行中`), **Under Review** (`審查中`), **Amending** (`修正中`), **Preparation** (`準備送審`), **Withdrawal** (`撤案`), and **Terminate** (`結案`), plus per-PI **custom statuses**.
  - Built-in study categories: **Observational Study** (`觀察性研究`), **New Medical Device** (`新醫療器材`), and **Other** (`其他`), plus per-PI **custom categories**.
  - Tracks **Assistant** and **Supervising Professor** (`管理博士`) contact details, with real-time search, multi-filter toolbar (Status, Role `PI`/`Co-PI`, Assistant, Category), and sortable expiration dates.
- **Automatic Daily Cloud Snapshots & Safe Data Portability**
  - **Automatic Rolling Daily Snapshots**: Whenever projects change, automatically saves at most **1 snapshot per calendar day** in your private Firestore workspace, keeping the latest **14 days** and automatically pruning older snapshots to keep storage compact (skips writing when unchanged).
  - **Download-Only Safety**: Cloud snapshots are strictly **download-only (CSV)** to prevent accidental one-click overwrites; bulk deletion and full-workspace overwrite are disabled by design.
  - **CSV Export / Import (30 Columns)**: Export all protocols to a spreadsheet-ready CSV (UTF-8 with BOM and spreadsheet formula-injection sanitization), download an empty 30-column CSV template, or safely merge imported CSV records into your existing workspace.
- **Bilingual UI (EN / 繁體中文)**
  - Switch seamlessly between English and authentic Taiwanese Traditional Chinese (`zh-TW`), including localized dates, statuses, categories, UI copy, and reminder templates.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript |
| Build Tool | Vite 8 |
| Styling & Icons | Tailwind CSS v4, Lucide React |
| Auth & Database | Firebase SDK v13 (Firebase Auth + Cloud Firestore) |
| Backup & Export | Automatic rolling Firestore snapshots + browser-native RFC-4180 CSV parser/exporter |

---

## Project Structure

```text
.
├── firestore.rules            # Per-PI isolated Cloud Firestore security rules
├── firebase-blueprint.json    # Firestore entity & collection schema reference
├── index.html                 # App entry point
├── package.json
└── src/
    ├── App.tsx                # Main authenticated dashboard, auto-backup & state orchestration
    ├── main.tsx               # React root & LanguageProvider
    ├── components/
    │   ├── PIAuthPortal.tsx       # Google & Username/Password sign-in + PI consent onboarding
    │   ├── AdminUserModal.tsx     # Admin-only isolated PI account provisioning
    │   ├── SummaryCards.tsx       # Portfolio status & expiry summary cards
    │   ├── ProjectTable.tsx       # IRB table with 9-stage monthly/weekly reminder strip
    │   ├── ProjectFormModal.tsx   # Create/edit protocol, custom categories/statuses & reminders
    │   ├── ReminderEmailModal.tsx # Bilingual Gmail, Mail App, Copy & Share to LINE composer
    │   ├── SyncBackupModal.tsx    # Daily cloud snapshot history, CSV export/import & workspace info
    │   ├── PIConsentView.tsx      # Edit PI profile & review active consent
    │   ├── LanguageSwitcher.tsx   # EN / 繁體中文 switcher
    │   └── ErrorBoundary.tsx
    ├── i18n/
    │   ├── LanguageContext.tsx
    │   └── translations.ts        # English & Taiwan Traditional Chinese dictionaries
    ├── services/
    │   └── firebaseClient.ts      # Firebase Auth, per-PI Firestore CRUD & rolling daily snapshots
    ├── types/
    │   └── irb.ts                 # TypeScript domain models
    └── utils/
        ├── irbHelpers.ts          # Date math, status/category normalization, sanitization & templates
        └── csvBackup.ts           # RFC-4180 CSV export/import (30 columns)
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ and **npm**
- A **Firebase project** with:
  - **Authentication** enabled (**Google** and **Email/Password** sign-in providers)
  - **Cloud Firestore** database created

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Firebase

Ensure `firebase-applet-config.json` in the project root contains your Firebase web app credentials and Firestore database ID:

```json
{
  "apiKey": "YOUR_FIREBASE_API_KEY",
  "authDomain": "YOUR_PROJECT.firebaseapp.com",
  "projectId": "YOUR_PROJECT_ID",
  "appId": "YOUR_FIREBASE_APP_ID",
  "firestoreDatabaseId": "(default)"
}
```

Deploy the included Firestore security rules to your Firebase project so per-PI access isolation is enforced:

```bash
firebase deploy --only firestore:rules
```

You can also lint the security rules locally before deploying:

```bash
npx eslint firestore.rules
```

### 3. Run Locally

```bash
npm run dev
```

The development server runs at `http://localhost:3000`.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server on port `3000` |
| `npm run build` | Build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |

---

## CSV Columns Reference

Exported CSV files and the empty CSV template contain **30 columns**:

`protocolCode`, `title` *(required)*, `projectCategory`, `status`, `piRole`, `responsibleName`, `responsibleEmail`, `professorName`, `professorEmail`, `expirationDate`, `approvalDate`, `notes`, `reminder6mSent`, `reminder6mSentAt`, `reminder3mSent`, `reminder3mSentAt`, `reminder2mSent`, `reminder2mSentAt`, `reminder1_5mSent`, `reminder1_5mSentAt`, `reminder1mSent`, `reminder1mSentAt`, `reminder4wSent`, `reminder4wSentAt`, `reminder3wSent`, `reminder3wSentAt`, `reminder2wSent`, `reminder2wSentAt`, `reminder1wSent`, `reminder1wSentAt`

- **Built-in Status values**: `Approved / Active`, `Under Review`, `Amending`, `Preparation`, `Withdrawal`, `Terminate` *(Chinese equivalents and custom statuses are also supported)*
- **Built-in Category values**: `觀察性研究`, `新醫療器材`, `其他` *(English equivalents and custom categories are also supported)*
- **Role values**: `PI`, `Co-PI`
- **Dates**: `YYYY-MM-DD` (or `YYYY/MM/DD` on import; leave blank if not yet approved)
- **Column aliases supported on import**: `assistant` / `assistantName`, `assistantEmail`, `professor` / `管理博士`, `professorEmail` / `管理博士電子信箱`, and `category` / `計畫類別` are automatically recognized.

---

## Security & Privacy Notice

- **Strict Per-PI Isolation**: All PI records live under `piProfiles/{userId}` (`projects`, `categories`, `statuses`, and `backups` subcollections) and are restricted by `firestore.rules` to the authenticated owner (`request.auth.uid == userId`).
- **Accidental Data Loss Safeguards**: Bulk deletion and one-click snapshot overwrites are intentionally disabled—projects are deleted individually, CSV imports merge non-destructively, and daily cloud snapshots are download-only.
- **Non-PHI Boundary**: This application is intended strictly for administrative IRB protocol metadata. **Do not store identifiable patient or study participant Protected Health Information (PHI).**
