/**
 * ============================================================================
 * IELTS GLOBAL ONLINE EXAM PORTAL — GOOGLE APPS SCRIPT BACKEND (Code.gs)
 * Organization: WWW.MASSBD.ORG
 *
 * Global & Cross-Device Capabilities:
 * 1. Dual Delivery:
 *    - Direct Web App (doGet) for mobile & laptop browsers worldwide
 *    - CORS-compatible JSON REST API (doPost) so index.html hosted on ANY
 *      custom domain (www.massbd.org, Netlify, Vercel, cPanel) works globally
 *      on iPhone Safari, Android Chrome, Windows, and Mac without iframe blocks
 * 2. International Phone (+1, +44, +61, +880, +91, etc.) & Email Normalization
 *    with Google Sheets '+' formula-injection protection
 * 3. Standardized UTC Timestamps + Candidate Local Timezone & Device Telemetry
 * ============================================================================
 */

const ADMIN_EMAIL = "mrahaman27@gmail.com";
const ADMIN_MOBILE = "8801955375501";
const ADMIN_PASSWORD = "Z@rajshahi4512"; // Official Administrator Password
const PASS_PERCENTAGE = 60;              // 60% Minimum Pass Mark (18 / 30)

/**
 * Serves the full responsive mobile/laptop Web App directly
 */
function doGet(e) {
  ensureDatabaseSheets_();

  // Optional JSON health check (?ping=1)
  if (e && e.parameter && e.parameter.ping === "1") {
    return jsonResponse_({ ok: true, service: "IELTS Global Exam Portal API", utc: new Date().toISOString() });
  }

  return HtmlService.createHtmlOutputFromFile("index")
    .setTitle("IELTS GLOBAL ONLINE EXAM PORTAL - WWW.MASSBD.ORG")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag("viewport", "width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover");
}

/**
 * Worldwide HTTPS JSON REST API (for external hosting on www.massbd.org / Netlify / Vercel)
 * Uses text/plain JSON body so browsers send a CORS-safe simple POST request from any mobile/laptop.
 */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = String(body.action || "");

    switch (action) {
      case "getPublicPortalConfig":
        return jsonResponse_({ success: true, config: getPublicPortalConfig() });

      case "verifyStudentLogin":
        return jsonResponse_(verifyStudentLogin(body.contact, body.candidateName, body.isRetakeRequest, body.examId));

      case "submitExamResult":
        return jsonResponse_(submitExamResult(body.data || body));

      case "adminLoginAndFetch":
        return jsonResponse_(adminLoginAndFetch(body.adminId, body.password));

      case "adminAddUser":
        return jsonResponse_(adminAddUser(body.adminId, body.password, body.contact, body.name));

      case "adminDeleteUser":
        return jsonResponse_(adminDeleteUser(body.adminId, body.password, body.contact));

      case "adminUpdateConfig":
        return jsonResponse_(adminUpdateConfig(body.adminId, body.password, body.newCfg || {}));

      default:
        return jsonResponse_({ success: false, message: "Unknown API action: " + action });
    }
  } catch (err) {
    return jsonResponse_({ success: false, message: "Server Error: " + err.message });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Normalizes international phone numbers (+44, +1, +880, 0044...) and emails
 */
function normalizeContact_(raw) {
  let val = String(raw || "").trim();
  if (!val) return "";
  if (val.indexOf("@") !== -1) {
    return val.toLowerCase().replace(/\s+/g, "");
  }
  let cleaned = val.replace(/[\s\-().']/g, "");
  if (cleaned.indexOf("00") === 0) {
    cleaned = "+" + cleaned.substring(2);
  }
  return cleaned.toLowerCase();
}

/**
 * Matches emails strictly and international phone numbers with last-10-digit tolerance
 */
function contactsMatch_(aRaw, bRaw) {
  const a = normalizeContact_(aRaw);
  const b = normalizeContact_(bRaw);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.indexOf("@") !== -1 || b.indexOf("@") !== -1) return false;

  const digitsA = a.replace(/\D/g, "");
  const digitsB = b.replace(/\D/g, "");
  if (digitsA.length >= 10 && digitsB.length >= 10) {
    return digitsA.slice(-10) === digitsB.slice(-10);
  }
  return false;
}

/**
 * Prevents Google Sheets from treating '+447911123456' as a formula
 */
function safeSheetCell_(text) {
  const str = String(text || "").trim();
  if (str.indexOf("+") === 0 || str.indexOf("=") === 0) {
    return "'" + str;
  }
  return str;
}

/**
 * Ensures required Google Sheet tabs exist with global telemetry headers
 */
function ensureDatabaseSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let approvedSheet = ss.getSheetByName("ApprovedUsers");
  if (!approvedSheet) {
    approvedSheet = ss.insertSheet("ApprovedUsers");
    approvedSheet.appendRow(["Contact", "Name", "AddedDateUTC"]);
    approvedSheet.getRange("A1:C1").setFontWeight("bold");
    const todayUtc = Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd");
    approvedSheet.appendRow([ADMIN_EMAIL, "M. Rahaman (Admin)", todayUtc]);
    approvedSheet.appendRow([ADMIN_MOBILE, "M. Rahaman (Admin Mobile)", todayUtc]);
  }

  let resultsSheet = ss.getSheetByName("ExamResults");
  if (!resultsSheet) {
    resultsSheet = ss.insertSheet("ExamResults");
    resultsSheet.appendRow([
      "TimestampUTC",
      "Name",
      "Contact",
      "Score",
      "Total",
      "Percentage",
      "Band",
      "Status",
      "Attempt",
      "TimeTaken",
      "TabWarnings",
      "CloseReason",
      "Device",
      "CandidateTimezone",
      "ExamID"
    ]);
    resultsSheet.getRange("A1:O1").setFontWeight("bold");
  }

  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty("PORTAL_CONFIG")) {
    const defaultCfg = {
      requireApproval: true,
      shuffleQuestions: false,
      autoSubmitOnTabLimit: true,
      allowUnlimitedRetake: false
    };
    props.setProperty("PORTAL_CONFIG", JSON.stringify(defaultCfg));
  }

  return { ss, approvedSheet, resultsSheet };
}

function getPortalConfig_() {
  ensureDatabaseSheets_();
  const raw = PropertiesService.getScriptProperties().getProperty("PORTAL_CONFIG");
  try {
    return JSON.parse(raw);
  } catch (e) {
    return {
      requireApproval: true,
      shuffleQuestions: false,
      autoSubmitOnTabLimit: true,
      allowUnlimitedRetake: false
    };
  }
}

function getPublicPortalConfig() {
  return getPortalConfig_();
}

/**
 * Verifies student login from any country/device & handles 60% pass/fail retake eligibility
 */
function verifyStudentLogin(contact, candidateName, isRetakeRequest, examId) {
  const { approvedSheet, resultsSheet } = ensureDatabaseSheets_();
  const config = getPortalConfig_();
  const normContact = normalizeContact_(contact);
  const targetExam = String(examId || "EXAM_01").trim() || "EXAM_01";

  if (!normContact) {
    return { success: false, message: "Please enter a valid Email or International Mobile Number." };
  }

  // 1. Check ApprovedUsers list
  const approvedValues = approvedSheet.getDataRange().getValues();
  let matchedUser = null;
  for (let i = 1; i < approvedValues.length; i++) {
    const rowContact = String(approvedValues[i][0] || "").trim();
    if (contactsMatch_(rowContact, normContact)) {
      matchedUser = {
        contact: rowContact,
        name: String(approvedValues[i][1] || "IELTS Candidate")
      };
      break;
    }
  }

  if (config.requireApproval && !matchedUser) {
    return {
      success: false,
      message: "Access Denied: Your Email or International Mobile Number is not approved by Admin yet."
    };
  }

  const finalName = matchedUser ? matchedUser.name : (String(candidateName || "").trim() || "IELTS Candidate");
  const finalContact = matchedUser ? matchedUser.contact : normContact;

  // 2. Check previous attempts in ExamResults
  const resultValues = resultsSheet.getDataRange().getValues();
  const userAttempts = [];

  for (let i = 1; i < resultValues.length; i++) {
    const rContact = String(resultValues[i][2] || "").trim();
    const rExam = String(resultValues[i][14] || "EXAM_01").trim() || "EXAM_01";
    if (contactsMatch_(rContact, normContact) && rExam === targetExam) {
      userAttempts.push({
        examId: rExam,
        timestamp: String(resultValues[i][0] || ""),
        name: String(resultValues[i][1] || finalName),
        contact: rContact || finalContact,
        score: Number(resultValues[i][3] || 0),
        total: Number(resultValues[i][4] || 30),
        percentage: String(resultValues[i][5] || "0%"),
        band: String(resultValues[i][6] || "4.0"),
        status: String(resultValues[i][7] || "FAIL"),
        attempt: Number(resultValues[i][8] || userAttempts.length + 1),
        timeTaken: String(resultValues[i][9] || ""),
        tabWarnings: Number(resultValues[i][10] || 0),
        device: String(resultValues[i][12] || "Web"),
        timezone: String(resultValues[i][13] || "UTC")
      });
    }
  }

  const nextAttemptNum = userAttempts.length + 1;

  if (userAttempts.length > 0) {
    const latest = userAttempts[userAttempts.length - 1];
    const pctNum = parseFloat(String(latest.percentage).replace("%", "")) ||
                   ((latest.score / (latest.total || 30)) * 100);
    const hasPassed = pctNum >= PASS_PERCENTAGE;

    if (hasPassed && !config.allowUnlimitedRetake) {
      return {
        success: false,
        alreadyTaken: true,
        canRetake: false,
        message: "You have already completed and PASSED this IELTS exam (≥ 60%).",
        previousResult: latest
      };
    }

    if (!hasPassed && !isRetakeRequest) {
      return {
        success: false,
        alreadyTaken: true,
        canRetake: true,
        message: "Previous score: " + latest.score + "/" + latest.total + " (" + pctNum.toFixed(1) + "%) — Below 60% Pass Mark. Take preparation or click below to sit for the exam again.",
        previousResult: latest
      };
    }
  }

  return {
    success: true,
    user: {
      contact: finalContact,
      name: finalName,
      attempt: nextAttemptNum,
      examId: targetExam
    },
    config: config
  };
}

/**
 * Records completed or auto-closed exam result in UTC with Device & Timezone
 */
function submitExamResult(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const { resultsSheet } = ensureDatabaseSheets_();
    const score = Number(data.score || 0);
    const total = Number(data.total || 30);
    const pctNum = parseFloat(((score / total) * 100).toFixed(1));
    const status = pctNum >= PASS_PERCENTAGE ? "PASS" : "FAIL";
    const utcStr = Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd HH:mm:ss") + " UTC";

    resultsSheet.appendRow([
      utcStr,
      safeSheetCell_(data.name || "IELTS Candidate"),
      safeSheetCell_(normalizeContact_(data.contact)),
      score,
      total,
      pctNum.toFixed(1) + "%",
      String(data.band || ""),
      status,
      Number(data.attempt || 1),
      String(data.timeTaken || ""),
      Number(data.tabWarnings || 0),
      String(data.closeReason || "Submitted"),
      String(data.device || "Web"),
      String(data.timezone || "UTC"),
      String(data.examId || "EXAM_01")
    ]);

    return { success: true, timestamp: utcStr };
  } finally {
    lock.releaseLock();
  }
}

function isAuthorizedAdmin_(adminId, password) {
  if (String(password || "") !== ADMIN_PASSWORD) return false;
  const norm = normalizeContact_(adminId);
  if (!norm) return false;
  if (norm === ADMIN_EMAIL.toLowerCase()) return true;
  return contactsMatch_(norm, ADMIN_MOBILE);
}

/**
 * Admin authentication & dashboard payload
 */
function adminLoginAndFetch(adminId, password) {
  if (!isAuthorizedAdmin_(adminId, password)) {
    return { success: false, message: "Invalid Administrator Email/Mobile or Password." };
  }
  return buildAdminPayload_();
}

function adminAddUser(adminId, password, contact, name) {
  if (!isAuthorizedAdmin_(adminId, password)) {
    return { success: false, message: "Unauthorized Admin Request." };
  }

  const cleanContact = normalizeContact_(contact);
  const cleanName = String(name || "IELTS Candidate").trim() || "IELTS Candidate";
  if (!cleanContact) {
    return { success: false, message: "Email or International Mobile Number is required." };
  }

  const { approvedSheet } = ensureDatabaseSheets_();
  const rows = approvedSheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (contactsMatch_(rows[i][0], cleanContact)) {
      return { success: false, message: "This candidate is already in the approved list." };
    }
  }

  const dateUtc = Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd");
  approvedSheet.appendRow([safeSheetCell_(cleanContact), safeSheetCell_(cleanName), dateUtc]);
  return buildAdminPayload_();
}

function adminDeleteUser(adminId, password, contact) {
  if (!isAuthorizedAdmin_(adminId, password)) {
    return { success: false, message: "Unauthorized Admin Request." };
  }

  const { approvedSheet } = ensureDatabaseSheets_();
  const rows = approvedSheet.getDataRange().getValues();

  for (let i = rows.length - 1; i >= 1; i--) {
    if (contactsMatch_(rows[i][0], contact)) {
      approvedSheet.deleteRow(i + 1);
    }
  }

  return buildAdminPayload_();
}

function adminUpdateConfig(adminId, password, newCfg) {
  if (!isAuthorizedAdmin_(adminId, password)) {
    return { success: false, message: "Unauthorized." };
  }
  const merged = {
    requireApproval: newCfg.requireApproval !== false,
    shuffleQuestions: !!newCfg.shuffleQuestions,
    autoSubmitOnTabLimit: newCfg.autoSubmitOnTabLimit !== false,
    allowUnlimitedRetake: !!newCfg.allowUnlimitedRetake
  };
  PropertiesService.getScriptProperties().setProperty("PORTAL_CONFIG", JSON.stringify(merged));
  return { success: true, config: merged };
}

function buildAdminPayload_() {
  const { approvedSheet, resultsSheet } = ensureDatabaseSheets_();
  const approvedRows = approvedSheet.getDataRange().getValues();
  const approvedUsers = [];

  for (let i = 1; i < approvedRows.length; i++) {
    if (!approvedRows[i][0]) continue;
    approvedUsers.push({
      contact: String(approvedRows[i][0]),
      name: String(approvedRows[i][1] || ""),
      date: String(approvedRows[i][2] || "")
    });
  }

  const resultRows = resultsSheet.getDataRange().getValues();
  const results = [];

  for (let i = 1; i < resultRows.length; i++) {
    if (!resultRows[i][2]) continue;
    results.push({
      timestamp: String(resultRows[i][0] || ""),
      name: String(resultRows[i][1] || ""),
      contact: String(resultRows[i][2] || ""),
      score: Number(resultRows[i][3] || 0),
      total: Number(resultRows[i][4] || 30),
      percentage: String(resultRows[i][5] || "0%"),
      band: String(resultRows[i][6] || ""),
      status: String(resultRows[i][7] || ""),
      attempt: Number(resultRows[i][8] || 1),
      timeTaken: String(resultRows[i][9] || ""),
      tabWarnings: Number(resultRows[i][10] || 0),
      closeReason: String(resultRows[i][11] || ""),
      device: String(resultRows[i][12] || "Web"),
      timezone: String(resultRows[i][13] || "UTC"),
      examId: String(resultRows[i][14] || "EXAM_01")
    });
  }

  return {
    success: true,
    approvedUsers: approvedUsers,
    results: results,
    config: getPortalConfig_()
  };
}
