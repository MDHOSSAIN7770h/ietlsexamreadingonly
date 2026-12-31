# IELTS Global Online Exam Portal (`WWW.MASSBD.ORG`)

A Pro-Level Computer-Based IELTS Online Exam Platform engineered for **seamless access from any Mobile Phone (iOS/Android), Tablet, or Laptop/Desktop from anywhere in the world**.

## Core Highlights
- **30 IELTS Standard MCQs** | **Strict 15:00 (900s) Auto-Close Timer** | **60% Pass Threshold (`18/30`)**
- **Fail (`< 60%`) Workflow:** Shows personalized IELTS skill preparation advice + **Sit for Exam Again (Retake)** button.
- **Mobile + Laptop Adaptive UI:**
  - **Mobile Phones:** Auto-activates thumb-friendly *Single Question Focus*, `16px` zero-zoom iOS inputs, safe-area padding, and a **Sticky Bottom Navigation Bar + Slide-Up 1–30 Question Palette Drawer**.
  - **Laptops/Desktops:** Split-screen CBT layout with sticky right Question Palette + keyboard shortcuts (`A–D` or `1–4` to answer, `←/→` to navigate, `F` to flag).
- **Worldwide Access Logic:**
  - **International Phone & Email Normalization:** Country-code quick picker (`+1`, `+44`, `+61`, `+880`, `+91`, `+971`, etc.) and smart E.164 normalization.
  - **UTC + Local Timezone Telemetry:** Logs standardized `UTC` timestamps alongside the candidate's detected **Device Type** (`Mobile`, `Tablet`, `Laptop/Desktop`) and **IANA Timezone**.
  - **Offline Mobile Data Resilience:** If a candidate's 3G/4G/Wi-Fi connection drops at `00:00` auto-close, the exam still closes on time, shows their result on click, queues the submission locally, and **auto-syncs to the Cloud DB** as soon as connection returns.

---

## Deployment Options for Worldwide Mobile & Laptop Access

### Method A: Direct Google Cloud Web App Link (Free, Instant Global URL)
1. Open [sheets.new](https://sheets.new) to create your master Google Sheet database.
2. Click **Extensions → Apps Script**.
3. Paste `Code.gs` into `Code.gs` (set your `ADMIN_PASSWORD` at the top).
4. Create an HTML file named `index` (`index.html`) and paste `index.html`.
5. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
6. Share the generated `https://script.google.com/macros/s/.../exec` link — candidates on **any mobile or laptop worldwide** can log in immediately.

### Method B: Host `index.html` on Your Own Domain (`WWW.MASSBD.ORG`, Netlify, Vercel, or cPanel)
*(Recommended for best iPhone Safari & mobile full-screen performance without Google iframe wrappers!)*
1. Complete steps 1–5 above in Google Sheets Apps Script to get your `/exec` Cloud API URL.
2. In `index.html`, set `const DEFAULT_CLOUD_API_URL = "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec";` (or paste it inside **Admin Panel → Settings → Worldwide Cloud API URL**).
3. Upload `index.html` to `www.massbd.org`, Netlify, Vercel, Cloudflare Pages, or GitHub Pages. Every mobile & laptop user around the world will connect directly over HTTPS to your central Google Sheet database.
