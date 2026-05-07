let activityCount = 0;
const imageStore = {};
document.addEventListener("DOMContentLoaded", init);

function init() {
  const today = new Date().toISOString().split("T")[0];

  document.getElementById("hmerominia").value = today;

  document
    .getElementById("addActivityBtn")
    .addEventListener("click", addActivity);

  document.getElementById("generateBtn").addEventListener("click", generatePDF);

  addActivity();
}

function addActivity() {
  activityCount++;

  const idx = activityCount;

  const list = document.getElementById("activityList");

  const html = `

    <div class="activity-item" id="activity-${idx}">

      <div class="activity-header">

        <span>
          🔸 Α/Α ${idx} — Δραστηριότητα
        </span>

        <button
          type="button"
          class="delete-btn"
          onclick="removeActivity(${idx})"
        >
          ✕ Διαγραφή
        </button>

      </div>

      <div class="activity-body">

        <div class="form-group">

          <label>Είδος Δραστηριότητας</label>

          <input
            type="text"
            id="eidos-${idx}"
            placeholder="π.χ. Συντήρηση Κτιρίου"
          />

        </div>

        <div class="photo-pair">

          <!-- ΠΡΙΝ -->
          <div>

            <div style="margin-bottom:8px;">

              <span class="tag-before">
                ΠΡΙΝ | Α/Α ${idx}
              </span>

            </div>

            <div class="photo-upload-area">

              <input
                type="file"
                accept="image/*"
                onchange="previewImage(event, 'before-preview-${idx}')"
              />

              <div
                class="upload-hint"
                id="before-preview-${idx}"
              >
                📷 Επιλογή φωτογραφίας ΠΡΙΝ
              </div>

            </div>

          </div>

          <!-- ΜΕΤΑ -->
          <div>

            <div style="margin-bottom:8px;">

              <span class="tag-after">
                ΜΕΤΑ | Α/Α ${idx}
              </span>

            </div>

            <div class="photo-upload-area">

              <input
                type="file"
                accept="image/*"
                onchange="previewImage(event, 'after-preview-${idx}')"
              />

              <div
                class="upload-hint"
                id="after-preview-${idx}"
              >
                📷 Επιλογή φωτογραφίας ΜΕΤΑ
              </div>

            </div>

          </div>

        </div>

      </div>

    </div>

  `;

  list.insertAdjacentHTML("beforeend", html);

  showToast(`Δραστηριότητα ${idx} προστέθηκε`);
}

function removeActivity(idx) {
  const el = document.getElementById(`activity-${idx}`);

  if (el) {
    el.remove();

    showToast("Δραστηριότητα αφαιρέθηκε");
  }
}

function previewImage(event, previewId) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = function (e) {
    // 🔥 FIXED KEY LOGIC
    const key = previewId.replace("-preview-", "-");

    if (!imageStore[key]) {
      imageStore[key] = [];
    }

    imageStore[key].push(e.target.result);

    const preview = document.getElementById(previewId);

    const img = document.createElement("img");
    img.src = e.target.result;
    img.style.width = "60px";
    img.style.height = "60px";
    img.style.objectFit = "cover";
    img.style.margin = "3px";

    preview.appendChild(img);
  };

  reader.readAsDataURL(file);
}
function showToast(message) {
  const toast = document.getElementById("toast");

  toast.textContent = message;

  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

async function generatePDF() {
  const topos = document.getElementById("topos").value || "-";
  const date = document.getElementById("hmerominia").value || "-";
  const skopos = document.getElementById("skopos").value || "-";

  let html = `
    <div id="pdf-content" style="font-family:Arial;padding:20px;">
      <h1>Ενημερωτικός Πίνακας Δραστηριοτήτων</h1>

      <p><b>Τόπος:</b> ${topos}</p>
      <p><b>Ημερομηνία:</b> ${date}</p>
      <p><b>Σκοπός:</b> ${skopos}</p>
      <hr/>
  `;

  const activities = document.querySelectorAll(".activity-item");

  activities.forEach((activity, index) => {
    const idx = index + 1;

    const eidos = document.getElementById(`eidos-${idx}`)?.value || "-";

    html += `<h2>Α/Α ${idx} — ${eidos}</h2>`;

    const beforeImgs = imageStore[`before-${idx}`] || [];
    const afterImgs = imageStore[`after-${idx}`] || [];

    html += `<div style="display:flex;gap:20px;margin-bottom:20px;">`;

    // ΠΡΙΝ
    if (beforeImgs.length > 0) {
      html += `<div><b>ΠΡΙΝ</b><br/>`;

      beforeImgs.forEach((img) => {
        html += `
        <img src="${img}"
          style="width:140px;height:140px;object-fit:cover;border:1px solid #ccc;margin:3px;" />
      `;
      });

      html += `</div>`;
    }

    // ΜΕΤΑ
    if (afterImgs.length > 0) {
      html += `<div><b>ΜΕΤΑ</b><br/>`;

      afterImgs.forEach((img) => {
        html += `
        <img src="${img}"
          style="width:140px;height:140px;object-fit:cover;border:1px solid #ccc;margin:3px;" />
      `;
      });

      html += `</div>`;
    }

    html += `</div>`;
  });

  html += `</div>`;

  // 👇 IMPORTANT: attach to DOM
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);

  const opt = {
    margin: 10,
    filename: "enimerotikos_pinakas.pdf",
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: {
      scale: 2,
      useCORS: true,
      scrollY: 0,
    },
    jsPDF: {
      unit: "mm",
      format: "a4",
      orientation: "portrait",
    },
  };

  await html2pdf().set(opt).from(wrapper).save();

  wrapper.remove(); // cleanup

  showToast("✅ Το PDF δημιουργήθηκε");
}
