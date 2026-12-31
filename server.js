/**
 * ============================================================================
 * IELTS GLOBAL ONLINE EXAM PORTAL — PERSISTENT LOCAL & LAN DATABASE SERVER
 * Port: 8080 (Accessible on Laptop via http://localhost:8080 & Mobile on Wi-Fi)
 *
 * Where All Data Is Stored Automatically:
 * 1. ./data/database.json            (Master JSON Database: Users, Results, Config)
 * 2. ./data/exam_results.csv         (Auto-updated Excel CSV of all Exam Results)
 * 3. ./data/approved_candidates.csv  (Auto-updated Excel CSV of Approved Students)
 * ============================================================================
 */

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8080;
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const DB_FILE = path.join(DATA_DIR, "database.json");
const RESULTS_CSV_FILE = path.join(DATA_DIR, "exam_results.csv");
const APPROVED_CSV_FILE = path.join(DATA_DIR, "approved_candidates.csv");

const ADMIN_EMAIL = "mrahaman27@gmail.com";
const ADMIN_MOBILE = "8801955375501";
const ADMIN_PASSWORD = "Z@rajshahi4512";
const PASS_PERCENTAGE = 60;

function normalizeContact(raw) {
  let val = String(raw || "").trim();
  if (!val) return "";
  if (val.includes("@")) return val.toLowerCase().replace(/\s+/g, "");
  let cleaned = val.replace(/[\s\-().']/g, "");
  if (cleaned.startsWith("00")) cleaned = "+" + cleaned.slice(2);
  return cleaned.toLowerCase();
}

function contactsMatch(aRaw, bRaw) {
  const a = normalizeContact(aRaw);
  const b = normalizeContact(bRaw);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes("@") || b.includes("@")) return false;
  const digitsA = a.replace(/\D/g, "");
  const digitsB = b.replace(/\D/g, "");
  if (digitsA.length >= 10 && digitsB.length >= 10) {
    return digitsA.slice(-10) === digitsB.slice(-10);
  }
  return false;
}

function isAuthorizedAdmin(adminId, password) {
  if (String(password || "") !== ADMIN_PASSWORD) return false;
  const norm = normalizeContact(adminId);
  if (!norm) return false;
  if (norm === ADMIN_EMAIL.toLowerCase()) return true;
  return contactsMatch(norm, ADMIN_MOBILE);
}

function ensureDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const today = new Date().toISOString().slice(0, 10);
    const initialDB = {
      config: {
        requireApproval: true,
        shuffleQuestions: false,
        autoSubmitOnTabLimit: true,
        allowUnlimitedRetake: false
      },
      approvedUsers: [
        { contact: ADMIN_EMAIL, name: "M. Rahaman (Admin)", date: today },
        { contact: ADMIN_MOBILE, name: "M. Rahaman (Admin Mobile)", date: today },
        { contact: "student@gmail.com", name: "Demo Global Candidate", date: today },
        { contact: "+8801700000000", name: "Tanvir Rahman", date: today }
      ],
      results: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialDB, null, 2), "utf8");
    syncCsvExports(initialDB);
    return initialDB;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
  } catch (err) {
    const backupPath = DB_FILE + ".corrupt." + Date.now();
    fs.renameSync(DB_FILE, backupPath);
    return ensureDatabase();
  }
}

function saveDatabase(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf8");
  syncCsvExports(db);
}

function csvEscape(val) {
  return `"${String(val ?? "").replace(/"/g, '""')}"`;
}

function syncCsvExports(db) {
  const approvedHeaders = ["Contact_Email_or_Mobile", "Candidate_Name", "Added_Date_UTC"];
  const approvedRows = (db.approvedUsers || []).map(u =>
    [u.contact, u.name, u.date].map(csvEscape).join(",")
  );
  fs.writeFileSync(APPROVED_CSV_FILE, [approvedHeaders.join(","), ...approvedRows].join("\n"), "utf8");

  const resultHeaders = [
    "Exam_ID", "Candidate_Name", "Login_ID", "Score", "Total",
    "Percentage", "Estimated_Band", "Status", "Attempt",
    "Device", "Timezone", "Time_Taken", "Proctor_Warnings", "Close_Reason", "Timestamp_UTC"
  ];
  const resultRows = (db.results || []).map(r =>
    [
      r.examId || "EXAM_01", r.name, r.contact, r.score, r.total,
      r.percentage, r.band, r.status || (parseFloat(r.percentage) >= PASS_PERCENTAGE ? "PASS" : "FAIL"),
      r.attempt || 1, r.device || "Web", r.timezone || "UTC",
      r.timeTaken, r.tabWarnings || 0, r.closeReason || "Submitted", r.timestamp
    ].map(csvEscape).join(",")
  );
  fs.writeFileSync(RESULTS_CSV_FILE, [resultHeaders.join(","), ...resultRows].join("\n"), "utf8");
}

function handleApiAction(body) {
  const db = ensureDatabase();
  const action = String(body.action || "");

  switch (action) {
    case "getPublicPortalConfig":
      return {
        success: true,
        config: db.config,
        storageInfo: {
          mode: "Persistent Server Disk Database",
          jsonPath: DB_FILE,
          resultsCsvPath: RESULTS_CSV_FILE,
          approvedCsvPath: APPROVED_CSV_FILE
        }
      };

    case "verifyStudentLogin": {
      const norm = normalizeContact(body.contact);
      const targetExam = String(body.examId || "EXAM_01").trim() || "EXAM_01";
      if (!norm) return { success: false, message: "Please enter a valid Email or Mobile Number." };

      const approved = db.approvedUsers.find(u => contactsMatch(u.contact, norm));
      if (db.config.requireApproval && !approved) {
        return {
          success: false,
          message: "Access Denied: Your Email or International Mobile Number is not approved by Admin yet."
        };
      }

      const finalName = approved ? approved.name : (String(body.candidateName || "").trim() || "IELTS Candidate");
      const finalContact = approved ? approved.contact : norm;

      const history = db.results.filter(r =>
        contactsMatch(r.contact, norm) &&
        String(r.examId || "EXAM_01") === targetExam
      );
      const nextAttempt = history.length + 1;

      if (history.length > 0) {
        const latest = history[history.length - 1];
        const pct = parseFloat(String(latest.percentage).replace("%", "")) || ((latest.score / (latest.total || 30)) * 100);
        const passedBefore = pct >= PASS_PERCENTAGE;

        if (passedBefore && !db.config.allowUnlimitedRetake) {
          return {
            success: false,
            alreadyTaken: true,
            canRetake: false,
            message: `You have already completed and PASSED ${targetExam.replace("_", " ")} (≥ 60%).`,
            previousResult: latest
          };
        }

        if (!passedBefore && !body.isRetakeRequest) {
          return {
            success: false,
            alreadyTaken: true,
            canRetake: true,
            message: `Previous score on ${targetExam.replace("_", " ")}: ${latest.score}/${latest.total} (${pct.toFixed(1)}%) — Below 60% Pass Mark. Take preparation or click below to sit for the exam again!`,
            previousResult: latest
          };
        }
      }

      return {
        success: true,
        user: { contact: finalContact, name: finalName, attempt: nextAttempt, examId: targetExam },
        config: db.config
      };
    }

    case "submitExamResult": {
      const data = body.data || body;
      const score = Number(data.score || 0);
      const total = Number(data.total || 30);
      const pctNum = parseFloat(((score / total) * 100).toFixed(1));
      const status = pctNum >= PASS_PERCENTAGE ? "PASS" : "FAIL";
      const utcStr = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";

      db.results.push({
        examId: String(data.examId || "EXAM_01"),
        examTitle: String(data.examTitle || "EXAM 01"),
        timestamp: utcStr,
        name: String(data.name || "IELTS Candidate"),
        contact: normalizeContact(data.contact),
        score,
        total,
        percentage: pctNum.toFixed(1) + "%",
        band: String(data.band || ""),
        status,
        passed: status === "PASS",
        attempt: Number(data.attempt || 1),
        timeTaken: String(data.timeTaken || ""),
        tabWarnings: Number(data.tabWarnings || 0),
        closeReason: String(data.closeReason || "Submitted"),
        device: String(data.device || "Web"),
        timezone: String(data.timezone || "UTC")
      });

      saveDatabase(db);
      return { success: true, timestamp: utcStr };
    }

    case "adminLoginAndFetch": {
      if (!isAuthorizedAdmin(body.adminId, body.password)) {
        return { success: false, message: "Invalid Administrator Email/Mobile or Password." };
      }
      return {
        success: true,
        approvedUsers: db.approvedUsers,
        results: db.results,
        config: db.config,
        storageInfo: {
          mode: "Persistent Server Disk Database",
          jsonPath: DB_FILE,
          resultsCsvPath: RESULTS_CSV_FILE,
          approvedCsvPath: APPROVED_CSV_FILE
        }
      };
    }

    case "adminAddUser": {
      if (!isAuthorizedAdmin(body.adminId, body.password)) {
        return { success: false, message: "Unauthorized Admin Request." };
      }
      const cleanContact = normalizeContact(body.contact);
      const cleanName = String(body.name || "IELTS Candidate").trim() || "IELTS Candidate";
      if (!cleanContact) return { success: false, message: "Email or Mobile Number is required." };

      if (db.approvedUsers.some(u => contactsMatch(u.contact, cleanContact))) {
        return { success: false, message: "This candidate is already in the approved list." };
      }
      db.approvedUsers.push({
        contact: cleanContact,
        name: cleanName,
        date: new Date().toISOString().slice(0, 10)
      });
      saveDatabase(db);
      return {
        success: true,
        approvedUsers: db.approvedUsers,
        results: db.results,
        config: db.config
      };
    }

    case "adminDeleteUser": {
      if (!isAuthorizedAdmin(body.adminId, body.password)) {
        return { success: false, message: "Unauthorized Admin Request." };
      }
      db.approvedUsers = db.approvedUsers.filter(u => !contactsMatch(u.contact, body.contact));
      saveDatabase(db);
      return {
        success: true,
        approvedUsers: db.approvedUsers,
        results: db.results,
        config: db.config
      };
    }

    case "adminUpdateConfig": {
      if (!isAuthorizedAdmin(body.adminId, body.password)) {
        return { success: false, message: "Unauthorized." };
      }
      const newCfg = body.newCfg || {};
      db.config = {
        requireApproval: newCfg.requireApproval !== false,
        shuffleQuestions: !!newCfg.shuffleQuestions,
        autoSubmitOnTabLimit: newCfg.autoSubmitOnTabLimit !== false,
        allowUnlimitedRetake: !!newCfg.allowUnlimitedRetake
      };
      saveDatabase(db);
      return { success: true, config: db.config };
    }

    default:
      return { success: false, message: "Unknown API action: " + action };
  }
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "POST" && parsedUrl.pathname === "/api") {
    let rawBody = "";
    req.on("data", chunk => { rawBody += chunk; });
    req.on("end", () => {
      try {
        const body = JSON.parse(rawBody || "{}");
        const result = handleApiAction(body);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ success: false, message: err.message }));
      }
    });
    return;
  }

  // Serve index.html and static assets with zero caching so updates appear immediately
  let filePath = parsedUrl.pathname === "/" ? "/index.html" : parsedUrl.pathname;
  const fullPath = path.join(ROOT_DIR, path.normalize(filePath).replace(/^(\.\.[\/\\])+/, ""));

  if (!fullPath.startsWith(ROOT_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    return res.end("Not Found");
  }

  const ext = path.extname(fullPath).toLowerCase();
  const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".csv": "text/csv; charset=utf-8"
  };

  res.writeHead(200, { "Content-Type": mimeTypes[ext] || "application/octet-stream" });
  fs.createReadStream(fullPath).pipe(res);
});

ensureDatabase();
server.listen(PORT, "0.0.0.0", () => {
  console.log(`IELTS Portal Persistent Server running at http://localhost:${PORT}`);
  console.log(`Database stored at: ${DB_FILE}`);
});
