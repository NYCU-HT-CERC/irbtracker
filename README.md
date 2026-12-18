# IRB Project Overview

A bilingual (**English** / **繁體中文（台灣）**) Principal Investigator (PI) dashboard for tracking Institutional Review Board (IRB) protocols, approval and expiration timelines, and multi-stage renewal reminders—with per-PI isolated cloud storage, CSV import/export, and optional Google Drive JSON backup.

**Live App:** [https://irb-tracker.ai.studio/](https://irb-tracker.ai.studio/)

---

## Features

- **Private Per-PI Workspaces**
  - Sign in with Google via Firebase Authentication.
  - First-time PIs complete a one-time registration and informed consent flow before creating their isolated workspace.
  - Cloud Firestore security rules ensure each PI can only read and modify their own profile and IRB protocols.
- **5-Stage Renewal Reminders (`6M · 3M · 2M · 1.5M · 1M`)**
  - Every **Approved / Active** project displays a compact, single-line 5-step reminder strip (**6 months**, **3 months**, **2 months**, **1.5 months / 6 weeks**, and **1 month** before expiration).
  - Visual states clearly separate **Sent**, **Due**, and **Upcoming** milestones—and any milestone can be clicked to draft or review a reminder email.
- **Frictionless Email Reminders**
  - Pre-filled English or Taiwanese Traditional Chinese reminder drafts open directly in **Gmail** or your **default mail app** (`mailto:`), or can be copied to the clipboard and marked as sent on the dashboard—without requiring extra email API scopes.
- **Portfolio Overview & Filtering**
  - Clickable summary cards for **Active / Approved**, **Expiring < 60 Days**, **Expiring < 30 Days**, **Under Review**, and **In Preparation**.
  - Filter by **Role** (`PI` / `Co-PI`), **Assistant**, or real-time search across project title, protocol ID, and assistant name, with sortable expiration dates.
- **Bilingual UI (EN / 繁體中文)**
  - Switch seamlessly between English and Taiwanese Traditional Chinese (`zh-TW`), including localized dates, UI copy, and email templates.
- **Backup & Data Portability**
  - **CSV Export / Import**: Export all protocols to a 19-column spreadsheet-ready CSV (UTF-8 with BOM and formula-injection sanitization), download an empty template, or import/merge existing CSVs.
  - **Optional Google Drive Backup**: Connect Google Drive (`drive.file` scope) to save or restore a JSON backup file in your own Drive.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript |
| Build Tool | Vite 8 |
| Styling & Icons | Tailwind CSS v4, Lucide React |
| Auth & Database | Firebase SDK v13 (Firebase Auth + Cloud Firestore) |
| Backup & Export | Browser-native CSV parser/exporter, Google Drive REST API (optional) |

---

## Project Structure

```text
.
├── firestore.rules            # Per-PI isolated Cloud Firestore security rules
├── firebase-blueprint.json    # Firestore entity & collection schema reference
├── index.html                 # App entry point
├── package.json
└── src/
    ├── App.tsx                # Main authenticated dashboard & state orchestration
    ├── main.tsx               # React root & LanguageProvider
    ├── components/
    │   ├── PIAuthPortal.tsx       # Google Sign-In & first-time PI consent onboarding
    │   ├── SummaryCards.tsx       # Clickable portfolio status summary cards
    │   ├── ProjectTable.tsx       # IRB table with 5-step horizontal reminder strip
    │   ├── ProjectFormModal.tsx   # Create/edit protocol & manual reminder overrides
    │   ├── ReminderEmailModal.tsx # Bilingual reminder email composer & sent logger
    │   ├── SyncBackupModal.tsx    # Google Drive JSON backup & CSV import/export
    │   ├── PIConsentView.tsx      # Edit PI profile & review active consent
    │   ├── LanguageSwitcher.tsx   # EN / 繁體中文 switcher
    │   └── ErrorBoundary.tsx
    ├── i18n/
    │   ├── LanguageContext.tsx
    │   └── translations.ts        # English & Taiwan Traditional Chinese dictionaries
    ├── services/
    │   ├── firebaseClient.ts      # Firebase Auth & per-PI Firestore CRUD
    │   └── googleWorkspace.ts     # Optional Google Drive backup helpers
    ├── types/
    │   └── irb.ts                 # TypeScript domain models
    └── utils/
        ├── irbHelpers.ts          # Date math, reminder states, sanitization & templates
        └── csvBackup.ts           # RFC-4180 CSV export/import (19 columns)
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ and **npm**
- A **Firebase project** with:
  - **Authentication** enabled (Google sign-in provider)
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

Exported CSV files and the empty CSV template contain **19 columns**:

`protocolCode`, `title` *(required)*, `status`, `piRole`, `responsibleName`, `responsibleEmail`, `expirationDate`, `approvalDate`, `notes`, `reminder6mSent`, `reminder6mSentAt`, `reminder3mSent`, `reminder3mSentAt`, `reminder2mSent`, `reminder2mSentAt`, `reminder1_5mSent`, `reminder1_5mSentAt`, `reminder1mSent`, `reminder1mSentAt`

- **Status values**: `Approved / Active`, `Under Review`, `Preparation`
- **Role values**: `PI`, `Co-PI`
- **Dates**: `YYYY-MM-DD` (leave blank if not yet approved)
- **Column aliases supported on import**: `assistant` / `assistantName` and `assistantEmail` are automatically recognized alongside `responsibleName` / `responsibleEmail`.

---

## Security & Privacy Notice

- **Strict Per-PI Isolation**: All protocol documents live under `piProfiles/{userId}/projects/{projectId}` and are restricted by `firestore.rules` to the authenticated owner (`request.auth.uid == userId`).
- **Non-PHI Boundary**: This application is intended strictly for administrative IRB protocol metadata. **Do not store identifiable patient or study participant Protected Health Information (PHI).**
