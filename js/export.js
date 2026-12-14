/* =====================================================================
   Export: jede Grafik als PNG oder PDF, die gefilterte Übersicht als PDF.
   - Bild = Bildschirmansicht der Kachel (html2canvas, vendor/html2canvas, MIT-Lizenz).
     Die Bibliothek wird erst beim ersten Export geladen.
   - PDF wird ohne weitere Bibliothek erzeugt (Bild als JPEG eingebettet, A4).
   - Jede Datei enthält Titel, aktive Filter (Zeitraum, Dienststelle, Abteilung,
     Service, weitere Seitenfilter), simulierte Rolle, N und das Exportdatum.
   ===================================================================== */

const H2C_SRC = "vendor/html2canvas/html2canvas.min.js";
/* Kacheln mit Exportmöglichkeit (Diagramme und Kennzahlen). */
const EXPORTABLE = ".card-hero, .kpi, .card-trend, .insight, .ratings-grid > .card, .office-section";
const A4 = { w: 595.28, h: 841.89 };

let h2cPromise = null;
function loadHtml2canvas() {
  if (window.html2canvas) return Promise.resolve(window.html2canvas);
  if (!h2cPromise)
    h2cPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = H2C_SRC;
      s.onload = () => resolve(window.html2canvas);
      s.onerror = () => {
        h2cPromise = null;
        reject(new Error("Die Exportfunktion konnte nicht geladen werden."));
      };
      document.head.appendChild(s);
    });
  return h2cPromise;
}

/* Fügt nach dem Rendern jeder exportierbaren Kachel einen Export-Knopf hinzu. */
let exportSeq = 0;
function decorateExports(root) {
  $$(EXPORTABLE, root).forEach((card) => {
    const head = card.querySelector(".card-head, .office-head");
    if (!head || head.querySelector(".export-wrap")) return;
    const id = `export-menu-${++exportSeq}`;
    const title = (head.querySelector(".card-title, h3")?.textContent || "Grafik").trim();
    head.insertAdjacentHTML(
      "beforeend",
      `<span class="export-wrap"><button type="button" class="export-btn" data-action="export-menu" aria-expanded="false" aria-controls="${id}" aria-label="${esc(title)} exportieren" title="Exportieren">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg></button>
        <span class="export-pop" id="${id}" hidden>
          <button type="button" data-action="export-card" data-format="png">Als PNG</button>
          <button type="button" data-action="export-card" data-format="pdf">Als PDF</button>
        </span></span>`
    );
  });
}

function closeExportMenus(except = null) {
  $$(".export-btn[aria-expanded='true']").forEach((b) => {
    if (b === except) return;
    b.setAttribute("aria-expanded", "false");
    document.getElementById(b.getAttribute("aria-controls")).hidden = true;
  });
}

function toggleExportMenu(btn) {
  const open = btn.getAttribute("aria-expanded") === "true";
  closeExportMenus(btn);
  btn.setAttribute("aria-expanded", String(!open));
  const pop = document.getElementById(btn.getAttribute("aria-controls"));
  pop.hidden = open;
  if (!open) pop.querySelector("button").focus();
}

/* ---------- Kopfzeile jeder Exportdatei ---------- */

function exportStamp(d = new Date()) {
  return `${fmtDate(d)}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} Uhr`;
}

function exportMeta(st, n) {
  const type = PERIOD_TYPES.find((t) => t.id === st.period.type).label;
  const local = $$("#view-root .filter-line .fchip").map((c) => c.textContent.replace("×", "").replace(/\s+/g, " ").trim());
  return [
    ["Zeitraum", `${type}: ${st.period.rangeText}${st.period.note ? ` (${st.period.note})` : ""}`],
    ["Dienststelle", st.office === "Alle" ? "Alle Dienststellen" : st.office],
    ["Abteilung (simuliert)", st.department === "Alle" ? "Alle Abteilungen" : st.department],
    ["Service", st.service === "Alle" ? "Alle Services" : st.service],
    ...(local.length ? [["Weitere Filter", local.join(" · ")]] : []),
    ["N", fmtInt(n)],
    ["Rolle (simuliert)", currentRole().label],
    ["Exportiert am", exportStamp()],
  ];
}

/* Überträgt die per CSS gesetzten SVG-Stile als Inline-Stile, damit das Bild der Bildschirmansicht entspricht. */
function inlineSvgStyles(orig, clone) {
  const props = ["fill", "stroke", "stroke-width", "font-size", "font-weight", "font-family", "opacity"];
  const o = [...orig.querySelectorAll("svg, svg *")];
  const c = [...clone.querySelectorAll("svg, svg *")];
  o.forEach((el, i) => {
    if (!c[i]) return;
    const cs = getComputedStyle(el);
    c[i].setAttribute("style", props.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";"));
  });
}

/* Inline-SVGs werden als Bild eingesetzt (html2canvas zeichnet CSS-gestylte SVGs nicht zuverlässig). */
function svgToImages(orig, clone) {
  const o = [...orig.querySelectorAll("svg.trend")];
  [...clone.querySelectorAll("svg.trend")].forEach((svg, i) => {
    const r = o[i].getBoundingClientRect();
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.setAttribute("width", r.width);
    svg.setAttribute("height", r.height);
    const img = document.createElement("img");
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    img.alt = svg.getAttribute("aria-label") || "";
    img.style.cssText = `display:block;width:${r.width}px;height:${r.height}px;margin-top:auto`;
    svg.replaceWith(img);
  });
}

function cleanClone(orig) {
  const clone = orig.cloneNode(true);
  inlineSvgStyles(orig, clone);
  svgToImages(orig, clone);
  $$(".export-wrap, .info-wrap, .more-link, .more, .page-actions, .skip-link", clone).forEach((e) => e.remove());
  return clone;
}

/* Baut eine Exportfläche in Bildschirmbreite: Kopf mit Filtern, Inhalt, Fußzeile. */
function buildStage(title, n, nodes, width) {
  const st = getState();
  const meta = exportMeta(st, n);
  const stage = document.createElement("div");
  stage.className = "export-stage";
  stage.style.width = `${width}px`;
  stage.innerHTML = `<header class="export-head">
      <div><p class="export-org">Stadt Augsburg · Bürgerfeedback Online-Services</p><h2>${esc(title)}</h2></div>
      <span class="export-n">N = ${fmtInt(n)}</span>
    </header>
    <dl class="export-meta">${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
  const body = document.createElement("div");
  body.className = "export-body";
  nodes.forEach((x) => body.appendChild(x));
  stage.appendChild(body);
  stage.insertAdjacentHTML(
    "beforeend",
    `<footer class="export-foot">${DATA.source === "sample" ? "Prototyp mit fiktiven Beispieldaten · " : ""}Freiwilliges Feedback nach Nutzung – nicht repräsentativ für alle Augsburger Bürgerinnen und Bürger.</footer>`
  );
  document.body.appendChild(stage);
  return { stage, metaText: `${title}\n${meta.map(([k, v]) => `${k}: ${v}`).join("\n")}` };
}

async function renderStage(stage) {
  const h2c = await loadHtml2canvas();
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  return h2c(stage, {
    scale: 2,
    backgroundColor: "#ffffff",
    logging: false,
    scrollX: 0,
    scrollY: 0,
    windowWidth: document.documentElement.clientWidth,
    onclone: (doc) => {
      const s = doc.querySelector(".export-stage");
      if (s) s.style.visibility = "visible";
    },
  });
}

/* ---------- PDF (ohne Bibliothek): JPEG-Bilder auf A4-Seiten ---------- */

function dataUrlBytes(url) {
  const bin = atob(url.split(",")[1]);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function buildPdf(canvases, { landscape = false } = {}) {
  const W = landscape ? A4.h : A4.w;
  const H = landscape ? A4.w : A4.h;
  const M = 24;
  const enc = new TextEncoder();
  const chunks = [];
  const offsets = [];
  let length = 0;
  const push = (part) => {
    const bytes = typeof part === "string" ? enc.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const obj = (n, body) => {
    offsets[n] = length;
    push(`${n} 0 obj\n`);
    body.forEach(push);
    push("\nendobj\n");
  };
  push("%PDF-1.4\n%\xC3\xA4\xC3\xB6\n");
  const pageIds = canvases.map((_, i) => 3 + i * 3);
  obj(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
  obj(2, [`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${canvases.length} >>`]);
  canvases.forEach((cv, i) => {
    const [pid, cid, iid] = [3 + i * 3, 4 + i * 3, 5 + i * 3];
    const scale = Math.min((W - 2 * M) / cv.width, (H - 2 * M) / cv.height);
    const dw = (cv.width * scale).toFixed(2);
    const dh = (cv.height * scale).toFixed(2);
    const y = (H - M - cv.height * scale).toFixed(2);
    const content = `q ${dw} 0 0 ${dh} ${M} ${y} cm /Im0 Do Q`;
    const jpeg = dataUrlBytes(cv.toDataURL("image/jpeg", 0.92));
    obj(pid, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W.toFixed(2)} ${H.toFixed(2)}] /Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>`]);
    obj(cid, [`<< /Length ${content.length} >>\nstream\n${content}\nendstream`]);
    obj(iid, [`<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, "\nendstream"]);
  });
  const count = 3 + canvases.length * 3;
  const xref = length;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}

/* Teilt ein hohes Bild auf A4-Hochformatseiten; Schnitt möglichst in einer leeren Zeile. */
function sliceForPages(canvas) {
  const pageH = Math.floor(canvas.width * ((A4.h - 48) / (A4.w - 48)));
  if (canvas.height <= pageH) return [canvas];
  const ctx = canvas.getContext("2d");
  const isBlankRow = (y) => {
    const row = ctx.getImageData(0, y, canvas.width, 1).data;
    for (let x = 0; x < row.length; x += 16) if (row[x] < 245 || row[x + 1] < 245 || row[x + 2] < 245) return false;
    return true;
  };
  const pages = [];
  let top = 0;
  while (top < canvas.height) {
    let cut = Math.min(top + pageH, canvas.height);
    if (cut < canvas.height) {
      for (let y = cut; y > top + pageH * 0.6; y -= 2) {
        if (isBlankRow(y)) {
          cut = y;
          break;
        }
      }
    }
    const part = document.createElement("canvas");
    part.width = canvas.width;
    part.height = cut - top;
    part.getContext("2d").drawImage(canvas, 0, top, canvas.width, part.height, 0, 0, canvas.width, part.height);
    pages.push(part);
    top = cut;
  }
  return pages;
}

/* ---------- Ablauf ---------- */

const slug = (s) =>
  String(s)
    .toLowerCase()
    .replace(/[äöüß]/g, (c) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" }[c]))
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

async function runExport({ title, n, nodes, width, format, landscape }) {
  const st = getState();
  const { stage, metaText } = buildStage(title, n, nodes, width);
  toast(`Export „${title}“ wird erstellt …`);
  try {
    const canvas = await renderStage(stage);
    const name = `${slug(title)}_${slug(st.period.rangeText)}_${isoDate(new Date())}.${format}`;
    let blob;
    if (format === "png") blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
    else blob = buildPdf(format === "pdf" && !landscape ? sliceForPages(canvas) : [canvas], { landscape });
    ui.lastExport = { name, format, metaText, width: canvas.width, height: canvas.height, size: blob.size };
    download(blob, name);
    $("#sr-status").textContent = `Export erstellt: ${name}`;
  } catch (err) {
    console.error(err);
    toast(`Export fehlgeschlagen: ${err.message}`);
  } finally {
    stage.remove();
  }
}

function exportCard(btn, format) {
  closeExportMenus();
  const card = btn.closest(EXPORTABLE);
  const head = card.querySelector(".card-head, .office-head");
  const title = (head.querySelector(".card-title, h3")?.textContent || "Grafik").trim();
  const n = Number((card.querySelector(".n-badge-n")?.textContent || "0").replace(/\D/g, ""));
  const page = VIEWS[getState().view];
  const clone = cleanClone(card);
  clone.style.width = `${card.getBoundingClientRect().width}px`;
  runExport({ title: `${page} – ${title}`, n, nodes: [clone], width: card.getBoundingClientRect().width + 48, format, landscape: true });
}

function exportPage() {
  const root = $("#view-root");
  const st = getState();
  const n = baseFilter(st, st.period).length;
  const nodes = [...root.children].filter((el) => !el.classList.contains("page-head")).map(cleanClone);
  runExport({ title: VIEWS[st.view], n, nodes, width: root.getBoundingClientRect().width, format: "pdf", landscape: false });
}
