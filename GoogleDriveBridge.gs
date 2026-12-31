/**
 * GoogleDriveBridge.gs — IELTS Reading AI-Based Exam Portal
 * (USE THIS FILE — DO NOT MIX WITH THE OLD LEGACY Code.gs!)
 *
 * HOW TO DEPLOY (takes ~2 minutes):
 * 1. Go to https://script.google.com and create a **NEW** standalone Project.
 * 2. Delete everything in Code.gs and paste ONLY this entire file. Click Save (Ctrl+S).
 * 3. (Optional Test) Select "testSetup" from the top toolbar dropdown and click Run.
 *    This immediately authorizes permissions and creates your Drive folder & Sheet!
 * 4. Click Deploy → New deployment → Select type: Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Copy the generated Web App URL: https://script.google.com/macros/s/.../exec
 * 6. Paste that URL into Admin Panel → Cloud Sync → Google Drive Apps Script Web App URL.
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
  while (folders.hasNext()) {
    var f = folders.next();
    if (!f.isTrashed()) {
      return f;
    }
  }
  return DriveApp.createFolder(FOLDER_NAME);
}

function getOrCreateSheet_(folder) {
  var files = folder.getFilesByName(MASTER_SHEET_NAME);
  var ss = null;
  while (files.hasNext()) {
    var f = files.next();
    if (!f.isTrashed()) {
      ss = SpreadsheetApp.openById(f.getId());
      break;
    }
  }
  if (!ss) {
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
      "Timed Out"
    ]);
  }
  return ss.getSheetByName("Attempts") || ss.getActiveSheet();
}

function saveLatestJson_(folder, snapshot) {
  var jsonStr = JSON.stringify(snapshot, null, 2);
  var existing = folder.getFilesByName(MASTER_BACKUP_FILE);
  while (existing.hasNext()) {
    var file = existing.next();
    if (!file.isTrashed()) {
      file.setContent(jsonStr);
      return file.getId();
    }
  }
  var created = folder.createFile(MASTER_BACKUP_FILE, jsonStr, "application/json");
  return created.getId();
}

/**
 * Run this function manually inside Apps Script Editor to verify setup & permissions.
 */
function testSetup() {
  var folder = getOrCreateFolder_();
  var sheet = getOrCreateSheet_(folder);
  Logger.log("SUCCESS! Folder: " + folder.getName() + " (" + folder.getUrl() + ")");
  Logger.log("SUCCESS! Sheet: " + sheet.getParent().getName() + " (" + sheet.getParent().getUrl() + ")");
  return {
    ok: true,
    folderUrl: folder.getUrl(),
    sheetUrl: sheet.getParent().getUrl()
  };
}

function doGet() {
  try {
    var folder = getOrCreateFolder_();
    var files = folder.getFilesByName(MASTER_BACKUP_FILE);
    var hasBackup = false;
    while (files.hasNext()) {
      if (!files.next().isTrashed()) {
        hasBackup = true;
        break;
      }
    }
    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        service: "IELTS Exam Portal Google Drive Bridge",
        folder: FOLDER_NAME,
        folderUrl: folder.getUrl(),
        hasBackup: hasBackup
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
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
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
        "'" + String(a.whatsapp || ""),
        a.email || "",
        a.lectureTitle || "",
        a.score,
        a.total,
        a.percent,
        a.passed ? "PASSED" : "FAILED",
        a.elapsedSec || "",
        a.timedOut ? "YES" : "NO"
      ]);
    } else if (evt === "lockout" && extra.lockout) {
      var l = extra.lockout;
      sheet.appendRow([
        nowIso,
        "LOCKOUT_3H",
        l.learnerName || "",
        "'" + String(l.whatsapp || ""),
        l.email || "",
        l.lectureTitle || "",
        "",
        "",
        "",
        "BLOCKED 3 HOURS",
        "",
        ""
      ]);
    } else if (evt === "register" && payload.snapshot && payload.snapshot.learner) {
      var u = payload.snapshot.learner;
      sheet.appendRow([
        nowIso,
        "REGISTER",
        u.name || "",
        "'" + String(u.whatsapp || ""),
        u.email || "",
        "",
        "",
        "",
        "",
        "REGISTERED",
        "",
        ""
      ]);
    }

    return ContentService.createTextOutput(
      JSON.stringify({
        ok: true,
        folder: FOLDER_NAME,
        backupFileId: fileId,
        eventType: evt
      })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
