// ============================================================
//  ΕΝΗΜΕΡΩΤΙΚΟΣ ΠΙΝΑΚΑΣ — script.js  (Διορθωμένη Έκδοση)
//  Διορθώσεις:
//  1. IndexedDB αντί localStorage (χωρίς όριο 5MB)
//  2. Blob URLs δεν περνάνε στο νέο tab → base64 στο IndexedDB
//  3. Διαγράφηκε το διπλό/αχρησιμοποίητο input + changeImage bug
//  4. Spinner σωστά εμφανίζεται/κρύβεται
//  5. Καλύτερο error handling παντού
// ============================================================

let activityCount = 0;

// imageStore: κρατά { before: [base64, ...], after: [base64, ...] } ανά activity idx
const imageStore = {};

// ── IndexedDB setup ──────────────────────────────────────────
const DB_NAME = "EnimerotikosDB";
const DB_VERSION = 1;
const STORE_NAME = "reportData";
let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (db) { resolve(db); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      e.target.result.createObjectStore(STORE_NAME);
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });
}

function dbSet(key, value) {
  return openDB().then(database => new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  }));
}

function dbGet(key) {
  return openDB().then(database => new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function dbDelete(key) {
  return openDB().then(database => new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  }));
}

// ── Init ─────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", init);

function init() {
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("hmerominia").value = today;

  document.getElementById("addActivityBtn").addEventListener("click", addActivity);
  document.getElementById("generateBtn").addEventListener("click", generatePDF);

  addActivity();
}

// ── Δραστηριότητες ───────────────────────────────────────────
function addActivity() {
  activityCount++;
  const idx = activityCount;
  imageStore[idx] = { before: [], after: [] };

  const list = document.getElementById("activityList");

  const html = `
  <div class="activity-item" id="activity-${idx}">
    <div class="activity-header">
      <span>🔸 Α/Α ${idx} — Δραστηριότητα</span>
      <button type="button" class="delete-btn" onclick="removeActivity(${idx})">✕ Διαγραφή</button>
    </div>
    <div class="activity-body">
      <div class="form-group">
        <label>Είδος Δραστηριότητας</label>
        <input type="text" id="eidos-${idx}" placeholder="π.χ. Συντήρηση Κτιρίου" />
      </div>
      <div class="photo-pair">
        <div>
          <div style="margin-bottom:8px;"><span class="tag-before">ΠΡΙΝ | Α/Α ${idx}</span></div>
          <div class="photo-upload-area" id="before-area-${idx}">
            <input type="file" accept="image/*" multiple onchange="handleImages(event, ${idx}, 'before')" />
            <div class="upload-hint" id="before-preview-${idx}">📷 Επιλογή φωτογραφίας ΠΡΙΝ</div>
          </div>
        </div>
        <div>
          <div style="margin-bottom:8px;"><span class="tag-after">ΜΕΤΑ | Α/Α ${idx}</span></div>
          <div class="photo-upload-area" id="after-area-${idx}">
            <input type="file" accept="image/*" multiple onchange="handleImages(event, ${idx}, 'after')" />
            <div class="upload-hint" id="after-preview-${idx}">📷 Επιλογή φωτογραφίας ΜΕΤΑ</div>
          </div>
        </div>
      </div>
    </div>
  </div>`;

  list.insertAdjacentHTML("beforeend", html);
  showToast(`Δραστηριότητα ${idx} προστέθηκε`);
}

function removeActivity(idx) {
  delete imageStore[idx];
  const el = document.getElementById(`activity-${idx}`);
  if (el) {
    el.remove();
    showToast("Δραστηριότητα αφαιρέθηκε");
  }
}

// ── Φωτογραφίες: resize → base64 → imageStore ────────────────
const MAX_WIDTH = 1200;
const JPEG_QUALITY = 0.82;

function handleImages(event, idx, type) {
  const files = Array.from(event.target.files);
  if (!files.length) return;

  files.forEach(file => processImage(file, idx, type));

  // Reset το input ώστε να μπορεί να ξαναεπιλεγεί το ίδιο αρχείο
  event.target.value = "";
}

function processImage(file, idx, type) {
  const reader = new FileReader();

  reader.onload = function (e) {
    const imgEl = new Image();
    imgEl.src = e.target.result;

    imgEl.onload = function () {
      const canvas = document.createElement("canvas");
      let w = imgEl.width;
      let h = imgEl.height;

      if (w > MAX_WIDTH) {
        h = Math.round(h * MAX_WIDTH / w);
        w = MAX_WIDTH;
      }

      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(imgEl, 0, 0, w, h);

      const base64 = canvas.toDataURL("image/jpeg", JPEG_QUALITY);

      // Αποθήκευση στο imageStore (in-memory)
      if (!imageStore[idx]) imageStore[idx] = { before: [], after: [] };
      imageStore[idx][type].push(base64);

      // Εμφάνιση thumbnail
      const previewEl = document.getElementById(`${type}-preview-${idx}`);
      if (previewEl) {
        const thumb = document.createElement("img");
        thumb.src = base64;
        thumb.style.cssText = "width:60px;height:60px;object-fit:cover;margin:3px;border-radius:4px;";
        previewEl.appendChild(thumb);
      }
    };

    imgEl.onerror = () => showToast("❌ Σφάλμα φόρτωσης εικόνας");
  };

  reader.onerror = () => showToast("❌ Σφάλμα ανάγνωσης αρχείου");
  reader.readAsDataURL(file);
}

// ── Προεπισκόπηση — περνά δεδομένα μέσω IndexedDB ───────────
async function openPreviewPage() {
  const report = buildReport();

  try {
    showToast("⏳ Προετοιμασία προεπισκόπησης...");
    await dbSet("reportData", report);
    window.open("./pdfPreview/index.html", "_blank");
  } catch (e) {
    console.error(e);
    alert("Σφάλμα αποθήκευσης δεδομένων. Δοκιμάστε με λιγότερες φωτογραφίες.");
  }
}

function buildReport() {
  const report = {
    topos: document.getElementById("topos").value.trim() || "-",
    date: document.getElementById("hmerominia").value || "-",
    skopos: document.getElementById("skopos").value.trim() || "-",
    activities: []
  };

  document.querySelectorAll(".activity-item").forEach((item) => {
    const idx = parseInt(item.id.split("-")[1]);
    report.activities.push({
      id: idx,
      eidos: document.getElementById(`eidos-${idx}`)?.value.trim() || "-",
      before: imageStore[idx]?.before || [],
      after: imageStore[idx]?.after || []
    });
  });

  return report;
}

// ── Άμεση Δημιουργία PDF ─────────────────────────────────────
async function generatePDF() {
  const btn = document.getElementById("generateBtn");
  const spinner = document.getElementById("spinner");

  btn.disabled = true;
  spinner.style.display = "inline-block";

  const report = buildReport();

  let html = `
    <div style="font-family:Arial;padding:20px;max-width:800px;margin:auto;">
      <h1 style="text-align:center;margin-bottom:10px;">ΕΝΗΜΕΡΩΤΙΚΟΣ ΠΙΝΑΚΑΣ</h1>
      <p><b>Τόπος:</b> ${report.topos}</p>
      <p><b>Ημερομηνία:</b> ${report.date}</p>
      <p><b>Σκοπός:</b> ${report.skopos}</p>
      <hr style="margin:16px 0;"/>`;

  report.activities.forEach(act => {
    html += `
      <div style="margin-bottom:20px;page-break-inside:avoid;">
        <h3 style="margin-bottom:10px;">Α/Α ${act.id} — ${act.eidos}</h3>
        <div style="display:flex;gap:20px;">
          <div style="flex:1;">
            <p style="color:#c8860a;font-weight:bold;margin-bottom:6px;">ΠΡΙΝ</p>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${act.before.map(src => `<img src="${src}" style="width:130px;height:130px;object-fit:cover;border:1px solid #ccc;border-radius:4px;">`).join("") || "<i>Καμία φωτογραφία</i>"}
            </div>
          </div>
          <div style="flex:1;">
            <p style="color:#2a6b3a;font-weight:bold;margin-bottom:6px;">ΜΕΤΑ</p>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${act.after.map(src => `<img src="${src}" style="width:130px;height:130px;object-fit:cover;border:1px solid #ccc;border-radius:4px;">`).join("") || "<i>Καμία φωτογραφία</i>"}
            </div>
          </div>
        </div>
      </div>`;
  });

  html += `</div>`;

  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  wrapper.style.position = "absolute";
  wrapper.style.left = "-9999px";
  document.body.appendChild(wrapper);

  try {
    await html2pdf().set({
      margin: 10,
      filename: "enimerotikos_pinakas.pdf",
      image: { type: "jpeg", quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, allowTaint: true, logging: false },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    }).from(wrapper).save();

    showToast("✅ Το PDF δημιουργήθηκε επιτυχώς");
  } catch (e) {
    console.error(e);
    showToast("❌ Σφάλμα δημιουργίας PDF");
  } finally {
    wrapper.remove();
    btn.disabled = false;
    spinner.style.display = "none";
  }
}

// ── Toast ─────────────────────────────────────────────────────
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2800);
}