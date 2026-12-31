# Deployment Guide: Google Drive + Firebase + GitHub Pages

This portal is already wired to save **all data** (learner registrations, 50-MCQ lecture banks, exam attempts, 5-minute timer outcomes, and 3-hour lockouts) to **Google Drive** and **Firebase Firestore**, and deploy automatically via **GitHub Pages**.

---

## 1. Google Drive Sync Setup (2 minutes)
1. Open [script.google.com](https://script.google.com) and create a **New Project**.
2. Paste the contents of [`GoogleDriveBridge.gs`](./GoogleDriveBridge.gs) into `Code.gs` and save.
3. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
4. Copy the generated Web App URL (`https://script.google.com/macros/s/.../exec`).
5. Open the portal → **Admin & AI Generator → Cloud Sync (Drive + Firebase)** → paste the URL → click **Save Drive URL** and **Sync All to Google Drive**.
   - Your Drive will automatically contain folder **`IELTS_Exam_Portal_Data`** with:
     - `ielts_portal_latest_backup.json` (full snapshot of all lectures, progress, lockouts & history)
     - `IELTS_Exam_Attempts_Log` (Google Sheet log of every registration, attempt & 3-hour lockout)

*(Optional: paste the URL into `DEFAULT_CLOUD_CONFIG.googleDriveScriptUrl` in `cloud-sync.js` before pushing to GitHub so every visitor syncs automatically.)*

---

## 2. Firebase Firestore Setup
1. Create a project in [Firebase Console](https://console.firebase.google.com) and enable **Firestore Database**.
2. Deploy the generated security rules from [`firestore.rules`](./firestore.rules) (or paste them into **Firestore → Rules**).
3. Under **Project Settings → Your Apps → Web App**, copy the `firebaseConfig` JSON object.
4. Open the portal → **Admin & AI Generator → Cloud Sync (Drive + Firebase)** → paste the JSON → click **Save Firebase Config** and **Push All to Firebase**.
   - Collections created automatically:
     - `ielts_learners`
     - `ielts_lectures`
     - `ielts_attempts`
     - `ielts_lockouts`

---

## 3. Publish on GitHub Pages
1. Sign in to GitHub (in the Antigravity Plugins Manager, or via `gh auth login`).
2. Create a new repository (e.g. `ielts-reading-exam-portal`).
3. Push this folder to the `main` branch:
   ```powershell
   cd "C:\Users\1\.gemini\antigravity\scratch\ielts-exam-portal"
   git init
   git add .
   git commit -m "Initial IELTS Reading AI Exam Portal with Drive, Firebase & GitHub Pages"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/ielts-reading-exam-portal.git
   git push -u origin main
   ```
4. In GitHub repo **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
5. The included workflow [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) will automatically publish your live site!
