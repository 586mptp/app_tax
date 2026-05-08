let report = null;
const DB_NAME = "EnimerotikosDB";
const STORE_NAME = "reportData";

// --- Database Logic ---
function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => reject("Σφάλμα IndexedDB");
    });
}

function dbGet(key) {
    return openDB().then(db => new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject("Σφάλμα ανάγνωσης");
    }));
}

// --- Initialization ---
document.addEventListener("DOMContentLoaded", async () => {
    try {
        report = await dbGet("reportData");
        if (!report) {
            document.body.innerHTML = "<div style='padding:20px; font-family:Arial;'>❌ Δεν βρέθηκαν δεδομένα.</div>";
            return;
        }
        render();
    } catch (e) {
        console.error(e);
    }
});

function render() {
    const container = document.getElementById("pdf-area");
    
    const style = document.createElement('style');
    style.innerHTML = `
        body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; background: white; color: #333; }
        
        #pdf-area { 
            width: 100%; 
            max-width: 1200px; 
            margin: 0 auto; 
            padding: 20px; 
            box-sizing: border-box; 
        }

        .no-print { display: block; }

        @media print { 
            .no-print { display: none !important; } 
            body { background: white; margin: 0; }
            #pdf-area { margin: 0; padding: 10mm; width: 100%; max-width: none; }
        }

        .btn-green-main { 
            background: #28a745; color: white; border: none; padding: 8px 16px; 
            font-weight: bold; border-radius: 4px; cursor: pointer; display: inline-flex; 
            align-items: center; gap: 8px; font-size: 13px; transition: 0.2s;
        }
        .btn-green-main:hover { background: #218838; }

        .photo-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 5px; }
        .img-card { 
            position: relative; border: 1px solid #ddd; padding: 2px; 
            width: calc(50% - 5px); box-sizing: border-box; background: #fff;
        }
    `;
    document.head.appendChild(style);

    const toolbarHtml = `
        <div class="no-print" style="background: #f8f9fa; padding: 12px 25px; border-bottom: 1px solid #ccc; display: flex; align-items: center; gap: 20px; position: sticky; top: 0; z-index: 1000;">
            <button onclick="exportSelectedToPDF()" class="btn-green-main" id="exportBtn">
                📄 Οριστική Δημιουργία PDF
            </button>
            <div style="font-size: 12px; color: #666;">
                💡 Ξεκλικάρετε τις φωτογραφίες που θέλετε να αφαιρέσετε.
            </div>
        </div>
    `;

    let pdfContent = `
        <div style="text-align:center; margin: 25px 0;">
            <h2 style="color: #1a3a5a; text-transform: uppercase; border-bottom: 2px solid #1a3a5a; display: inline-block; padding-bottom: 5px; margin: 0;">
                ΕΝΗΜΕΡΩΤΙΚΟΣ ΠΙΝΑΚΑΣ ΔΡΑΣΤΗΡΙΟΤΗΤΩΝ
            </h2>
        </div>
        
        <div style="font-size: 14px; line-height: 1.6; margin-bottom: 20px; border-bottom: 1.5px solid #000; padding-bottom: 10px;">
            <div><b>Τόπος:</b> ${report.topos || "-"}</div>
            <div><b>Ημερομηνία:</b> ${report.date || "-"}</div>
            <div><b>Σκοπός:</b> ${report.skopos || "-"}</div>
        </div>
    `;

    report.activities.forEach((act, i) => {
        pdfContent += `
            <div style="margin-bottom: 30px; page-break-inside: avoid;">
                <div style="background: #f2f2f2; padding: 8px 12px; border: 1px solid #ccc; font-weight: bold; font-size: 14px; margin-bottom: 15px;">
                    Α/Α ${i + 1} — ${act.eidos || "-"}
                </div>

                <div style="display: flex; gap: 20px;">
                    <div style="flex: 1;">
                        <div style="color: #d9534f; font-weight: bold; font-size: 12px; margin-bottom: 5px; border-bottom: 1px solid #eee;">ΠΡΙΝ</div>
                        <div class="photo-grid">
                            ${renderImages(act.before, i, "before")}
                        </div>
                    </div>

                    <div style="flex: 1;">
                        <div style="color: #28a745; font-weight: bold; font-size: 12px; margin-bottom: 5px; border-bottom: 1px solid #eee;">ΜΕΤΑ</div>
                        <div class="photo-grid">
                            ${renderImages(act.after, i, "after")}
                        </div>
                    </div>
                </div>
            </div>
        `;
    });

    document.body.insertAdjacentHTML('afterbegin', toolbarHtml);
    container.innerHTML = pdfContent;
}

function renderImages(images, activityIndex, type) {
    if (!images || images.length === 0) return '<span style="color: #bbb; font-size: 11px;">-</span>';

    return images.map((img, i) => `
        <div class="img-card" id="img-node-${activityIndex}-${type}-${i}">
            <div class="no-print check-container" style="position: absolute; top: 4px; left: 4px; background: rgba(255,255,255,0.8); padding: 2px; border-radius: 3px; z-index: 10; border: 1px solid #ccc;">
                <input type="checkbox" checked style="cursor:pointer;" 
                       onclick="document.getElementById('img-node-${activityIndex}-${type}-${i}').style.display = this.checked ? 'block' : 'none'">
            </div>
            <img src="${img}" style="width: 100%; height: auto; display: block;" />
        </div>
    `).join("");
}

async function exportSelectedToPDF() {
    const btn = document.getElementById("exportBtn");
    const element = document.getElementById("pdf-area");
    
    // 1. Βρίσκουμε όλα τα κουτάκια των checkboxes
    const checkContainers = document.querySelectorAll('.check-container');

    // 2. Τα ΚΡΥΒΟΥΜΕ χειροκίνητα πριν το PDF
    checkContainers.forEach(el => el.style.display = 'none');

    btn.style.opacity = "0.6";
    btn.innerText = "⏳ Δημιουργία...";
    btn.disabled = true;

    const opt = {
        margin: [10, 5, 10, 5],
        filename: 'Enimerotikos_Pinakas.pdf',
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    try {
        await html2pdf().set(opt).from(element).save();
    } catch (err) {
        console.error(err);
    } finally {
        // 3. Τα ΕΠΑΝΑΦΕΡΟΥΜΕ στην οθόνη μετά την ολοκλήρωση
        checkContainers.forEach(el => el.style.display = 'block');
        
        btn.style.opacity = "1";
        btn.innerHTML = '📄 Οριστική Δημιουργία PDF';
        btn.disabled = false;
    }
}