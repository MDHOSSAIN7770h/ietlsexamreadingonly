// =============================================================================
// IELTS Reading AI-Based Exam Portal — Cloud Sync (Google Drive + Firebase)
// =============================================================================

(function () {
  "use strict";

  const CLOUD_STORAGE_KEYS = {
    DRIVE_SCRIPT_URL: "ielts_portal_drive_script_url_v1",
    FIREBASE_CONFIG: "ielts_portal_firebase_config_v1",
    LAST_DRIVE_SYNC: "ielts_portal_last_drive_sync_v1",
    LAST_FIREBASE_SYNC: "ielts_portal_last_firebase_sync_v1",
  };

  // Optional: Paste your default URLs/config here before publishing to GitHub Pages
  // so every visitor automatically connects without typing anything in Admin.
  const DEFAULT_CLOUD_CONFIG = {
    googleDriveScriptUrl: "https://script.google.com/macros/s/AKfycbyJI6VHpNW7_aaQULXofiOB2exsIE8HRSXJ0C4USd0NKsRiesSmSAHBcwNFrwhagU8DUw/exec",
    firebaseConfig: {
      apiKey: "AIzaSyB47tV3eqjZZABfVHpcekqqMFrH5bUJbGQ",
      authDomain: "post-facto-approval.firebaseapp.com",
      databaseURL: "https://post-facto-approval-default-rtdb.firebaseio.com",
      projectId: "post-facto-approval",
      storageBucket: "post-facto-approval.firebasestorage.app",
      messagingSenderId: "323011444189",
      appId: "1:323011444189:web:abdb2ccc8d7b576b30ca34",
      measurementId: "G-TL4S6LNT7G",
    },
  };

  let firebaseApp = null;
  let firestoreDb = null;
  let firebaseAuth = null;
  let firebaseSdkPromise = null;

  function getDriveScriptUrl() {
    return (
      localStorage.getItem(CLOUD_STORAGE_KEYS.DRIVE_SCRIPT_URL) ||
      DEFAULT_CLOUD_CONFIG.googleDriveScriptUrl ||
      ""
    ).trim();
  }

  function setDriveScriptUrl(url) {
    localStorage.setItem(CLOUD_STORAGE_KEYS.DRIVE_SCRIPT_URL, (url || "").trim());
  }

  function getFirebaseConfig() {
    const raw = localStorage.getItem(CLOUD_STORAGE_KEYS.FIREBASE_CONFIG);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return DEFAULT_CLOUD_CONFIG.firebaseConfig || null;
  }

  function setFirebaseConfig(configObj) {
    if (!configObj) {
      localStorage.removeItem(CLOUD_STORAGE_KEYS.FIREBASE_CONFIG);
      firebaseApp = null;
      firestoreDb = null;
      return;
    }
    localStorage.setItem(CLOUD_STORAGE_KEYS.FIREBASE_CONFIG, JSON.stringify(configObj));
    firebaseApp = null;
    firestoreDb = null;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === "true") return resolve();
        existing.addEventListener("load", resolve, { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => {
        s.dataset.loaded = "true";
        resolve();
      };
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  async function ensureFirestore() {
    const config = getFirebaseConfig();
    if (!config || !config.apiKey || !config.projectId) {
      return null;
    }
    if (firestoreDb) return firestoreDb;

    if (!firebaseSdkPromise) {
      firebaseSdkPromise = Promise.all([
        loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"),
        loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"),
        loadScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js"),
      ]);
    }
    await firebaseSdkPromise;

    if (!window.firebase) throw new Error("Firebase SDK failed to initialize.");
    if (!firebaseApp) {
      const existing = window.firebase.apps.find((a) => a.name === "ieltsPortal");
      firebaseApp = existing || window.firebase.initializeApp(config, "ieltsPortal");
    }
    firebaseAuth = firebaseApp.auth();
    if (!firebaseAuth.currentUser) {
      try {
        await firebaseAuth.signInAnonymously();
      } catch {
        // Anonymous auth may be disabled in console; Firestore rules determine access
      }
    }
    firestoreDb = firebaseApp.firestore();
    return firestoreDb;
  }

  async function signInFirebaseAdmin(email, password) {
    await ensureFirestore();
    if (!firebaseAuth) throw new Error("Firebase Auth is not initialized.");
    const cred = await firebaseAuth.signInWithEmailAndPassword(email, password);
    return cred.user;
  }

  async function signOutFirebaseAuth() {
    if (firebaseAuth) {
      await firebaseAuth.signOut();
    }
  }

  function getFirebaseAuthUser() {
    return firebaseAuth?.currentUser || null;
  }

  function buildFullSnapshot(state) {
    return {
      exportedAt: new Date().toISOString(),
      app: "IELTS Reading AI Exam Portal",
      rules: typeof EXAM_RULES !== "undefined" ? EXAM_RULES : {},
      learner: state.learner,
      lectures: state.lectures || [],
      progress: state.progress || {},
      lockouts: state.lockouts || {},
      history: state.history || [],
    };
  }

  // Push full snapshot or event to Google Drive (via Google Apps Script Web App)
  async function syncToGoogleDrive(eventType, state, extraPayload = null) {
    const url = getDriveScriptUrl();
    if (!url) {
      return { skipped: true, reason: "Google Drive Apps Script URL not configured." };
    }

    const payload = {
      eventType,
      timestamp: new Date().toISOString(),
      extra: extraPayload,
      snapshot: buildFullSnapshot(state),
    };

    try {
      // text/plain avoids CORS preflight issues with Google Apps Script Web Apps
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      });
      const text = await resp.text();
      let result = {};
      try {
        result = JSON.parse(text);
      } catch {
        result = { ok: resp.ok, raw: text.slice(0, 200) };
      }
      if (!resp.ok || result.ok === false) {
        throw new Error(result.error || `Drive sync HTTP ${resp.status}`);
      }
      localStorage.setItem(CLOUD_STORAGE_KEYS.LAST_DRIVE_SYNC, new Date().toISOString());
      return { ok: true, result };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  // Push data to Firebase Firestore
  async function syncToFirebase(eventType, state, extraPayload = null) {
    try {
      const db = await ensureFirestore();
      if (!db) {
        return { skipped: true, reason: "Firebase config not set." };
      }

      const nowIso = new Date().toISOString();
      const uid = firebaseAuth?.currentUser?.uid || null;

      // 1. Save active learner
      if (state.learner && extraPayload?.learnerKey) {
        await db
          .collection("ielts_learners")
          .doc(extraPayload.learnerKey)
          .set(
            {
              ...state.learner,
              learnerKey: extraPayload.learnerKey,
              ...(uid ? { uid } : {}),
              updatedAt: nowIso,
            },
            { merge: true }
          );
      }

      // 2. Save latest attempt
      if (eventType === "attempt" && extraPayload?.attempt) {
        const a = extraPayload.attempt;
        const attemptId = `${a.learnerKey}_${a.timestamp}`;
        await db.collection("ielts_attempts").doc(attemptId).set({
          ...a,
          ...(uid ? { uid } : {}),
          syncedAt: nowIso,
        });
      }

      // 3. Save lockout record
      if (eventType === "lockout" && extraPayload?.learnerKey && extraPayload?.lockout) {
        await db
          .collection("ielts_lockouts")
          .doc(extraPayload.learnerKey)
          .set(
            {
              ...extraPayload.lockout,
              learnerKey: extraPayload.learnerKey,
              ...(uid ? { uid } : {}),
              updatedAt: nowIso,
            },
            { merge: true }
          );
      }

      // 4. Save lectures (50-MCQ banks) when admin adds/deletes or does full sync
      if (eventType === "lectures" || eventType === "full_sync") {
        const batch = db.batch();
        (state.lectures || []).forEach((lecture) => {
          const ref = db.collection("ielts_lectures").doc(lecture.id);
          batch.set(ref, { ...lecture, updatedAt: nowIso }, { merge: true });
        });
        await batch.commit();
      }

      // 5. Full sync also pushes recent history & active lockouts
      if (eventType === "full_sync") {
        const lockKeys = Object.keys(state.lockouts || {});
        for (const lk of lockKeys) {
          await db
            .collection("ielts_lockouts")
            .doc(lk)
            .set({ ...state.lockouts[lk], learnerKey: lk, updatedAt: nowIso }, { merge: true });
        }
        const recent = (state.history || []).slice(0, 50);
        for (const a of recent) {
          const attemptId = `${a.learnerKey}_${a.timestamp}`;
          await db.collection("ielts_attempts").doc(attemptId).set({ ...a, syncedAt: nowIso }, { merge: true });
        }
      }

      localStorage.setItem(CLOUD_STORAGE_KEYS.LAST_FIREBASE_SYNC, nowIso);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  // Pull lectures & attempts from Firebase Firestore
  async function pullFromFirebase() {
    const db = await ensureFirestore();
    if (!db) throw new Error("Firebase is not configured yet.");

    const [lecSnap, lockSnap, histSnap] = await Promise.all([
      db.collection("ielts_lectures").get(),
      db.collection("ielts_lockouts").get(),
      db.collection("ielts_attempts").orderBy("timestamp", "desc").limit(100).get(),
    ]);

    const lectures = [];
    lecSnap.forEach((doc) => lectures.push(doc.data()));

    const lockouts = {};
    lockSnap.forEach((doc) => {
      const data = doc.data();
      if (data.until && data.until > Date.now()) {
        lockouts[doc.id] = data;
      }
    });

    const history = [];
    histSnap.forEach((doc) => history.push(doc.data()));

    localStorage.setItem(CLOUD_STORAGE_KEYS.LAST_FIREBASE_SYNC, new Date().toISOString());
    return { lectures, lockouts, history };
  }

  async function syncAll(eventType, state, extraPayload = null) {
    const [drive, firebase] = await Promise.all([
      syncToGoogleDrive(eventType, state, extraPayload),
      syncToFirebase(eventType, state, extraPayload),
    ]);
    return { drive, firebase };
  }

  function downloadJsonBackup(state) {
    const snapshot = buildFullSnapshot(state);
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ielts_portal_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function getStatusSummary() {
    return {
      driveConfigured: Boolean(getDriveScriptUrl()),
      driveUrl: getDriveScriptUrl(),
      lastDriveSync: localStorage.getItem(CLOUD_STORAGE_KEYS.LAST_DRIVE_SYNC),
      firebaseConfigured: Boolean(getFirebaseConfig()?.projectId),
      firebaseProjectId: getFirebaseConfig()?.projectId || "",
      lastFirebaseSync: localStorage.getItem(CLOUD_STORAGE_KEYS.LAST_FIREBASE_SYNC),
    };
  }

  window.CloudSync = {
    getDriveScriptUrl,
    setDriveScriptUrl,
    getFirebaseConfig,
    setFirebaseConfig,
    syncToGoogleDrive,
    syncToFirebase,
    syncAll,
    pullFromFirebase,
    signInFirebaseAdmin,
    signOutFirebaseAuth,
    getFirebaseAuthUser,
    downloadJsonBackup,
    getStatusSummary,
    buildFullSnapshot,
  };
})();
