/**
 * GoogleDriveBridge.gs — IELTS Reading AI-Based Exam Portal
 *
 * HOW TO DEPLOY (takes ~2 minutes):
 * 1. Go to https://script.google.com and create a New Project.
 * 2. Paste this entire file into Code.gs and save.
 * 3. Click Deploy → New deployment → Type: Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the generated Web App URL (https://script.google.com/macros/s/.../exec)
 * 5. Paste that URL into Admin Panel → Cloud Sync (Google Drive & Firebase).
 *
 * Every learner registration, exam attempt, 3-hour lockout, and 50-MCQ lecture
 * bank is automatically saved inside your Google Drive folder:
 *   "IELTS_Exam_Portal_Data"
 */

var FOLDER_NAME = "IELTS_Exam_Portal_Data";
var MASTER_BACKUP_FILE = "ielts_portal_latest_backup.json";
var MASTER_SHEET_NAME = "IELTS_Exam_Attempts_Log";

function getOrCreateFolder_() {
  var folders = DriveApp.getFoldersByName(FOLDER_NAME);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(FOLDER_NAME);
}

function getOrCreateSheet_(folder) {
  var files = folder.getFilesByName(MASTER_SHEET_NAME);
  var ss;
  if (files.hasNext()) {
    ss = SpreadsheetApp.openById(files.next().getId());
  } else {
    ss = SpreadsheetApp.create(MASTER_SHEET_NAME);
    DriveApp.getFileById(ss.getId()).moveTo(folder);
    var sheet = ss.getActiveSheet();
    sheet.setName("Attempts");
    sheet.appendRow([
      "Timestamp (UTC)",
      "Event Type",
      "Learner Name",
      "WhatsApp",
      "Email",
      "Lecture Title",
      "Score",
      "Total",
      "Percent (%)",
      "Status",
      "Time Taken (s)",
      "Timed Out",
    ]);
  }
  return ss.getSheetByName("Attempts") || ss.getActiveSheet();
}

function saveLatestJson_(folder, snapshot) {
  var jsonStr = JSON.stringify(snapshot, null, 2);
  var existing = folder.getFilesByName(MASTER_BACKUP_FILE);
  if (existing.hasNext()) {
    var file = existing.next();
    file.setContent(jsonStr);
    return file.getId();
  }
  var created = folder.createFile(MASTER_BACKUP_FILE, jsonStr, MimeType.PLAIN_TEXT);
  return created.getId();
}

function doGet() {
  try {
    var folder = getOrCreateFolder_();
    var files = folder.getFilesByName(MASTER_BACKUP_FILE);
    var hasBackup = files.hasNext();
    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        service: "IELTS Exam Portal Google Drive Bridge",
        folder: FOLDER_NAME,
        hasBackup: hasBackup,
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    var raw = e.postData && e.postData.contents ? e.postData.contents : "{}";
    var payload = JSON.parse(raw);
    var folder = getOrCreateFolder_();

    // 1. Always update latest full JSON backup in Google Drive
    var fileId = "";
    if (payload.snapshot) {
      fileId = saveLatestJson_(folder, payload.snapshot);
    }

    // 2. Append structured row to Google Sheet log for attempts, lockouts & registrations
    var sheet = getOrCreateSheet_(folder);
    var evt = payload.eventType || "sync";
    var extra = payload.extra || {};
    var nowIso = payload.timestamp || new Date().toISOString();

    if (evt === "attempt" && extra.attempt) {
      var a = extra.attempt;
      sheet.appendRow([
        nowIso,
        "ATTEMPT",
        a.learnerName || "",
        a.whatsapp || "",
        a.email || "",
        a.lectureTitle || "",
        a.score,
        a.total,
        a.percent,
        a.passed ? "PASSED" : "FAILED",
        a.elapsedSec || "",
        a.timedOut ? "YES" : "NO",
      ]);
    } else if (evt === "lockout" && extra.lockout) {
      var l = extra.lockout;
      sheet.appendRow([
        nowIso,
        "LOCKOUT_3H",
        l.learnerName || "",
        l.whatsapp || "",
        l.email || "",
        l.lectureTitle || "",
        "",
        "",
        "",
        "BLOCKED 3 HOURS",
        "",
        "",
      ]);
    } else if (evt === "register" && payload.snapshot && payload.snapshot.learner) {
      var u = payload.snapshot.learner;
      sheet.appendRow([
        nowIso,
        "REGISTER",
        u.name || "",
        u.whatsapp || "",
        u.email || "",
        "",
        "",
        "",
        "",
        "REGISTERED",
        "",
        "",
      ]);
    }

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        folder: FOLDER_NAME,
        backupFileId: fileId,
        eventType: evt,
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
