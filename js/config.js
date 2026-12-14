/* =====================================================================
   Fachliche Konfiguration: Fragebogen-Schema, Skalen, Service-Katalog,
   Zeiträume, Themen für Verbesserungspotenziale.
   Alles, was fachlich bestätigt werden muss, ist mit ANNAHME markiert.
   ===================================================================== */

/* ---------- Fragebogen-Felder (Feldcodes aus dem LimeSurvey-Export) ---------- */
const FIELD = {
  id: "id",
  submitdate: "submitdate",
  lastpage: "lastpage",
  startlanguage: "startlanguage",
  seed: "seed",
  startdate: "startdate",
  datestamp: "datestamp",
  service: "Q00",
  stars: "G01Q02",
  textNegative: "G01Q04",
  textPositive: "G01Q05",
};

const QUESTION_TEXT = {
  Q00: "Welchen Online-Service haben Sie genutzt?",
  G01Q02: "Wie zufrieden sind Sie insgesamt mit diesem Online-Service?",
  G02Q03:
    "Abschließend würde uns Ihre Einschätzung im Detail interessieren. Wie sehr stimmen Sie den folgenden fünf Aussagen zu?",
  G01Q04:
    "Es tut uns leid, dass Sie mit dem Online-Service nicht vollständig zufrieden waren. Was war aus Ihrer Sicht besonders schlecht?",
  G01Q05: "Was hat Ihnen am Online-Service besonders gut gefallen?",
};

/* Zustimmungsaussagen G02Q03[SQxxx] – Reihenfolge wie im Export (SQ002 … SQ005, SQ001).
   `label` ist eine Kurzbezeichnung, die direkt aus dem Fragetext abgeleitet ist
   (kein neues Konstrukt). ANNAHME: fachliche Bestätigung der Kurzbezeichnungen steht aus. */
const ITEMS = [
  { code: "SQ002", field: "G02Q03[SQ002]", label: "Nachvollziehbare Schritte",
    text: "Die einzelnen Schritte beim Ausfüllen des Online-Services waren für mich nachvollziehbar." },
  { code: "SQ003", field: "G02Q03[SQ003]", label: "Klarheit der erforderlichen Angaben",
    text: "Ich wusste jederzeit, welche Angaben und Nachweise erforderlich sind." },
  { code: "SQ004", field: "G02Q03[SQ004]", label: "Verständliche Hinweise",
    text: "Die Erläuterungen und Hinweise waren verständlich formuliert." },
  { code: "SQ005", field: "G02Q03[SQ005]", label: "Zuverlässigkeit",
    text: "Der Online-Service funktionierte während meiner Nutzung zuverlässig." },
  { code: "SQ001", field: "G02Q03[SQ001]", label: "Anliegen erfolgreich erledigt",
    text: "Ich konnte mein Anliegen mit diesem Online-Service erfolgreich erledigen." },
];

/* ---------- Skalen ----------
   ANNAHME: G01Q02 ist eine 5-stufige Sternebewertung (1 = schlechteste, 5 = beste).
   ANNAHME: G02Q03 ist eine 5-stufige Zustimmungsskala (1 = stimme überhaupt nicht zu,
   5 = stimme voll und ganz zu); „keine Angabe“ wird als fehlend behandelt.
   Darstellung immer von links (negativ) nach rechts (positiv). */
const STAR_SCALE = {
  values: [1, 2, 3, 4, 5],
  labels: { 1: "1 Stern", 2: "2 Sterne", 3: "3 Sterne", 4: "4 Sterne", 5: "5 Sterne" },
  groups: {
    critical: { label: "Kritische Bewertungen", short: "Kritisch", values: [1, 2], desc: "1 oder 2 Sterne" },
    neutral: { label: "Mittlere Bewertungen", short: "Mittel", values: [3], desc: "3 Sterne" },
    positive: { label: "Positive Bewertungen", short: "Positiv", values: [4, 5], desc: "4 oder 5 Sterne" },
  },
};

const AGREE_SCALE = {
  values: [1, 2, 3, 4, 5],
  labels: {
    1: "Stimme überhaupt nicht zu",
    2: "Stimme eher nicht zu",
    3: "Teils/teils",
    4: "Stimme eher zu",
    5: "Stimme voll und ganz zu",
  },
  groups: {
    critical: { label: "Ablehnung", short: "Ablehnung", values: [1, 2], desc: "„stimme überhaupt nicht zu“ oder „stimme eher nicht zu“" },
    neutral: { label: "Teils/teils", short: "Teils/teils", values: [3], desc: "„teils/teils“" },
    positive: { label: "Zustimmung", short: "Zustimmung", values: [4, 5], desc: "„stimme eher zu“ oder „stimme voll und ganz zu“" },
  },
};

/* Farben je Skalenstufe 1…5 (rot = kritisch, grau = mittel, grün = positiv) –
   identisch für Sterne und Zustimmung, damit die Richtung überall gleich ist. */
const SCALE_COLORS = { 1: "#a8231d", 2: "#e47466", 3: "#b8bdb9", 4: "#5fa673", 5: "#165a32" };
const SCALE_TEXT_ON = { 1: "#fff", 2: "#3b0d09", 3: "#1c2a22", 4: "#0d2b18", 5: "#fff" };

/* ---------- Mindestfallzahlen ----------
   ANNAHME: Unter 30 Antworten gilt eine Fallzahl als gering (Hinweis);
   unter 5 werden keine Mittelwerte/Anteile gezeigt. */
const MIN_N_RELIABLE = 30;
const MIN_N_SHOW = 5;

/* ---------- Dienststellen und Online-Services ----------
   Q00 liefert nur den Service. Die Dienststelle wird über diesen Katalog eindeutig
   zugeordnet (ein Service gehört genau zu einer Dienststelle).
   BEISPIELDATEN: Zuordnung ist fiktiv und muss fachlich ersetzt werden. */
const CATALOG = [
  { office: "Bürgeramt", services: ["Meldebescheinigung beantragen", "Wohnsitz ummelden", "Führungszeugnis beantragen"] },
  { office: "Standesamt", services: ["Geburtsurkunde bestellen", "Eheurkunde bestellen", "Sterbeurkunde bestellen"] },
  { office: "Kfz-Zulassungsstelle", services: ["Fahrzeug zulassen", "Fahrzeug außer Betrieb setzen", "Wunschkennzeichen reservieren"] },
  { office: "Ordnungsamt", services: ["Bewohnerparkausweis beantragen", "Gewerbe anmelden"] },
  { office: "Ausländerbehörde", services: ["Aufenthaltstitel verlängern", "Verpflichtungserklärung abgeben"] },
  // Ergänzt nach Nutzerfeedback. Schreibweise „Stadtkämmerei“ (nicht „Städtekämmerei“) in der Abstimmung zur Feedbackrunde bestätigt.
  // BEISPIELDATEN: Services der Stadtkämmerei sind fiktiv.
  { office: "Stadtkämmerei", services: ["Hundesteuer anmelden", "SEPA-Lastschriftmandat erteilen"] },
];
/* ---------- Abteilungen (SIMULIERT) ----------
   MOCK-DATEN: Der Fragebogen liefert nur den Service (Q00). Abteilungen und ihre
   Zuordnung zu Services sind frei erfunden, damit Filter und Rollen erprobt werden können.
   TODO(Klärung): Echte Organisationsstruktur (Abteilungen je Dienststelle, Zuordnung der
   Services) und Berechtigungen je Abteilung liefern lassen und diese Liste ersetzen. */
const DEPARTMENTS_MOCK = [
  { office: "Bürgeramt", name: "Meldewesen", services: ["Meldebescheinigung beantragen", "Wohnsitz ummelden"] },
  { office: "Bürgeramt", name: "Bürgerservice", services: ["Führungszeugnis beantragen"] },
  { office: "Standesamt", name: "Urkundenstelle", services: ["Geburtsurkunde bestellen", "Eheurkunde bestellen", "Sterbeurkunde bestellen"] },
  { office: "Kfz-Zulassungsstelle", name: "Zulassung", services: ["Fahrzeug zulassen", "Fahrzeug außer Betrieb setzen"] },
  { office: "Kfz-Zulassungsstelle", name: "Kennzeichenvergabe", services: ["Wunschkennzeichen reservieren"] },
  { office: "Ordnungsamt", name: "Verkehrsangelegenheiten", services: ["Bewohnerparkausweis beantragen"] },
  { office: "Ordnungsamt", name: "Gewerbeangelegenheiten", services: ["Gewerbe anmelden"] },
  { office: "Ausländerbehörde", name: "Aufenthalt", services: ["Aufenthaltstitel verlängern"] },
  { office: "Ausländerbehörde", name: "Einreise und Verpflichtungserklärungen", services: ["Verpflichtungserklärung abgeben"] },
  { office: "Stadtkämmerei", name: "Steueramt", services: ["Hundesteuer anmelden"] },
  { office: "Stadtkämmerei", name: "Stadtkasse", services: ["SEPA-Lastschriftmandat erteilen"] },
];
const DEPARTMENTS = DEPARTMENTS_MOCK.map((d) => d.name);
const DEPARTMENT_TO_OFFICE = Object.fromEntries(DEPARTMENTS_MOCK.map((d) => [d.name, d.office]));
const SERVICE_TO_DEPARTMENT = Object.fromEntries(DEPARTMENTS_MOCK.flatMap((d) => d.services.map((s) => [s, d.name])));

const OFFICES = CATALOG.map((c) => c.office);
const SERVICE_TO_OFFICE = Object.fromEntries(CATALOG.flatMap((c) => c.services.map((s) => [s, c.office])));
const ALL_SERVICES = CATALOG.flatMap((c) => c.services);
const UNASSIGNED_OFFICE = "Nicht zugeordnet";

/* ---------- Themen für Verbesserungspotenziale ----------
   Regelbasierte Bündelung der offenen Antworten aus G01Q04 per Stichwort.
   Ein Kommentar kann mehreren Themen zugeordnet sein; Kommentare ohne Treffer
   erscheinen unter „Nicht zugeordnet“. Keine KI, keine erfundenen Zusammenfassungen. */
const THEMES = [
  { id: "technik", label: "Technische Fehler und Abbrüche",
    keywords: ["fehler", "abgestürzt", "absturz", "hängt", "hing", "abgebrochen", "abbruch", "geflogen", "lädt nicht", "ladezeit", "server"] },
  { id: "upload", label: "Hochladen von Nachweisen",
    keywords: ["upload", "hochladen", "hochgeladen", "datei", "dokument", "pdf", "foto"] },
  { id: "verstaendlich", label: "Verständlichkeit von Texten und Begriffen",
    keywords: ["unverständlich", "verstanden", "begriff", "fachbegriff", "behördendeutsch", "unklar", "erklärung", "verwirrend"] },
  { id: "angaben", label: "Unklare Anforderungen und Pflichtangaben",
    keywords: ["pflichtfeld", "nachweis", "welche unterlagen", "nicht klar, welche", "angaben", "vorher wissen"] },
  { id: "login", label: "Anmeldung und Konto (z. B. BundID)",
    keywords: ["login", "anmeldung", "anmelden", "bundid", "konto", "passwort", "ausweisfunktion", "eid"] },
  { id: "mobil", label: "Nutzung auf Smartphone/Tablet",
    keywords: ["handy", "smartphone", "tablet", "mobil", "bildschirm", "zu klein"] },
  { id: "dauer", label: "Dauer und Rückmeldung nach dem Absenden",
    keywords: ["dauer", "dauert", "lange", "wartezeit", "keine rückmeldung", "bestätigung", "status"] },
  { id: "bezahlung", label: "Bezahlung",
    keywords: ["bezahl", "zahlung", "gebühr", "paypal", "kreditkarte", "giropay"] },
];

/* ---------- Zeiträume ----------
   Zweistufige Auswahl: erst die Art, dann der konkrete Zeitraum.
   Arten: Woche (ISO-Kalenderwoche, Mo–So) | Monat | Jahr (Kalenderjahr) |
   Letzte 3 Monate | Freier Zeitraum (von/bis, tagesgenau).
   Quartale und Halbjahre gibt es bewusst nicht.
   Wert im URL-Parameter `zeitraum`: 2026-W44 | 2026-10 | 2026 | 3m | 2026-08-01..2026-10-31.
   Vergleich jeweils mit dem vorhergehenden Zeitraum gleicher Art (Vorwoche, Vormonat,
   Vorjahr, vorherige 3 Monate; freier Zeitraum: gleich viele Tage direkt davor).
   Datenbestand der Beispieldaten: 01.11.2024 – 31.10.2026. */
const DATA_START = new Date(2024, 10, 1);
const DATA_END = new Date(2026, 9, 31, 23, 59, 59);
const SAMPLE_LAST_UPDATED = "01.11.2026, 06:00 Uhr";

const PERIOD_TYPES = [
  { id: "woche", label: "Woche" },
  { id: "monat", label: "Monat" },
  { id: "jahr", label: "Jahr" },
  { id: "3m", label: "Letzte 3 Monate" },
  { id: "frei", label: "Freier Zeitraum" },
];

const DAY_MS = 864e5;
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayEnd = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const pad2c = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad2c(d.getMonth() + 1)}-${pad2c(d.getDate())}`;
const dm = (d) => `${pad2c(d.getDate())}.${pad2c(d.getMonth() + 1)}.`;
const dmy = (d) => `${dm(d)}${d.getFullYear()}`;
const MONTH_SHORT = (d) => d.toLocaleDateString("de-DE", { month: "short" });
const MONTH_LONG = (d) => d.toLocaleDateString("de-DE", { month: "long" });

function monthRange(y, m, months) {
  const from = new Date(y, m, 1);
  const to = new Date(y, m + months, 0, 23, 59, 59);
  return { from, to };
}

function monthsBetween(range) {
  return (range.to.getFullYear() - range.from.getFullYear()) * 12 + range.to.getMonth() - range.from.getMonth() + 1;
}

/* ISO-8601-Kalenderwoche: Woche beginnt Montag; KW 1 enthält den 4. Januar. */
function isoWeek(d) {
  const thu = addDays(dayStart(d), 3 - ((d.getDay() + 6) % 7));
  const year = thu.getFullYear();
  return { year, week: 1 + Math.round((thu - isoWeekStart(year, 1)) / (7 * DAY_MS) - 3 / 7) };
}
function isoWeekStart(year, week) {
  const jan4 = new Date(year, 0, 4);
  return addDays(jan4, -((jan4.getDay() + 6) % 7) + (week - 1) * 7);
}
const weekId = (w) => `${w.year}-W${pad2c(w.week)}`;

function rangeLabel(r) {
  const a = `${MONTH_SHORT(r.from)} ${r.from.getFullYear()}`;
  const b = `${MONTH_SHORT(r.to)} ${r.to.getFullYear()}`;
  if (a === b) return a;
  if (r.from.getFullYear() === r.to.getFullYear()) return `${MONTH_SHORT(r.from)} – ${b}`;
  return `${a} – ${b}`;
}

/* Letzter vollständiger Monat im Datenbestand. */
function lastFullMonth(bounds) {
  const l = bounds.last;
  const isLastDay = addDays(l, 1).getMonth() !== l.getMonth();
  return isLastDay ? new Date(l.getFullYear(), l.getMonth(), 1) : new Date(l.getFullYear(), l.getMonth() - 1, 1);
}

function defaultPeriodId(bounds) {
  const m = lastFullMonth(bounds);
  return `${m.getFullYear()}-${pad2c(m.getMonth() + 1)}`;
}

/* Hinweis bei Zeiträumen, die nur teilweise im Datenbestand liegen (z. B. laufendes Jahr). */
function coverageNote(r, bounds) {
  const first = dayStart(bounds.first);
  const last = dayEnd(bounds.last);
  if (r.from >= first && r.to <= last) return "";
  const a = r.from < first ? first : r.from;
  const b = r.to > last ? last : r.to;
  return `Daten ${dm(a)}–${dmy(b)}`;
}

/* Wandelt den URL-Wert in einen Zeitraum um; null, wenn ungültig oder ohne Daten. */
function parsePeriodId(id, bounds) {
  const s = String(id || "");
  let p = null;
  let m;
  if ((m = s.match(/^(\d{4})-W(\d{2})$/))) {
    const year = +m[1];
    const week = +m[2];
    const from = isoWeekStart(year, week);
    if (week < 1 || isoWeek(from).year !== year || isoWeek(from).week !== week) return null;
    const pf = addDays(from, -7);
    const pw = isoWeek(pf);
    p = {
      type: "woche", from, to: dayEnd(addDays(from, 6)),
      rangeText: `KW ${week} / ${year} (${dm(from)}–${dmy(addDays(from, 6))})`,
      prev: { from: pf, to: dayEnd(addDays(pf, 6)) }, prevLabel: `KW ${pw.week} / ${pw.year}`,
    };
  } else if ((m = s.match(/^(\d{4})-(\d{2})$/))) {
    const y = +m[1];
    const mo = +m[2] - 1;
    if (mo < 0 || mo > 11) return null;
    const r = monthRange(y, mo, 1);
    const pr = monthRange(y, mo - 1, 1);
    p = { type: "monat", ...r, rangeText: rangeLabel(r), prev: pr, prevLabel: rangeLabel(pr) };
  } else if ((m = s.match(/^(\d{4})$/))) {
    const y = +m[1];
    const r = monthRange(y, 0, 12);
    p = { type: "jahr", ...r, rangeText: String(y), prev: monthRange(y - 1, 0, 12), prevLabel: String(y - 1) };
    // TODO(Klärung): Bei einem Teiljahr (z. B. laufendes Jahr) wird mit dem ganzen Vorjahr verglichen.
  } else if (s === "3m") {
    const lm = lastFullMonth(bounds);
    const r = monthRange(lm.getFullYear(), lm.getMonth() - 2, 3);
    const pr = monthRange(lm.getFullYear(), lm.getMonth() - 5, 3);
    p = { type: "3m", ...r, rangeText: rangeLabel(r), prev: pr, prevLabel: rangeLabel(pr) };
  } else if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})\.\.(\d{4})-(\d{2})-(\d{2})$/))) {
    const from = new Date(+m[1], +m[2] - 1, +m[3]);
    const toDay = new Date(+m[4], +m[5] - 1, +m[6]);
    if (isoDate(from) !== `${m[1]}-${m[2]}-${m[3]}` || isoDate(toDay) !== `${m[4]}-${m[5]}-${m[6]}`) return null;
    if (toDay < from) return null; // Ende muss am oder nach dem Start liegen
    const days = Math.round((toDay - from) / DAY_MS) + 1;
    const pf = addDays(from, -days);
    const pt = addDays(from, -1);
    p = {
      type: "frei", from, to: dayEnd(toDay),
      rangeText: `${dmy(from)} – ${dmy(toDay)}`,
      prev: { from: pf, to: dayEnd(pt) }, prevLabel: `${dmy(pf)} – ${dmy(pt)}`,
    };
  }
  if (!p) return null;
  if (p.to < dayStart(bounds.first) || p.from > dayEnd(bounds.last)) return null; // keine Daten im Zeitraum
  const note = coverageNote(p, bounds);
  const typeLabel = PERIOD_TYPES.find((t) => t.id === p.type).label;
  return { ...p, id: s, note, label: `${typeLabel}: ${p.rangeText}${note ? ` (${note})` : ""}` };
}

/* Auswahlliste für die zweite Stufe, neueste zuerst. */
function periodOptions(type, bounds) {
  const out = [];
  if (type === "woche") {
    for (let d = dayStart(bounds.last); d >= addDays(dayStart(bounds.first), -6); d = addDays(d, -7)) {
      const w = isoWeek(d);
      const from = isoWeekStart(w.year, w.week);
      const to = addDays(from, 6);
      const short = (d) => `${d.getDate()}.${d.getMonth() + 1}.`;
      const span = from.getMonth() === to.getMonth() ? `${from.getDate()}.–${short(to)}` : `${short(from)}–${short(to)}`;
      out.push({ id: weekId(w), label: `KW ${w.week} / ${w.year} · ${span}` });
    }
  } else if (type === "monat") {
    for (let d = new Date(bounds.last.getFullYear(), bounds.last.getMonth(), 1); d >= new Date(bounds.first.getFullYear(), bounds.first.getMonth(), 1); d = new Date(d.getFullYear(), d.getMonth() - 1, 1)) {
      out.push({ id: `${d.getFullYear()}-${pad2c(d.getMonth() + 1)}`, label: `${MONTH_LONG(d)} ${d.getFullYear()}` });
    }
  } else if (type === "jahr") {
    for (let y = bounds.last.getFullYear(); y >= bounds.first.getFullYear(); y--) {
      const note = coverageNote(monthRange(y, 0, 12), bounds);
      out.push({ id: String(y), label: `${y}${note ? ` (${note.replace(/^Daten /, "")})` : ""}` });
    }
  }
  return out.filter((o) => parsePeriodId(o.id, bounds));
}

/* Wechsel der Art: der neue Zeitraum enthält möglichst das Ende des bisherigen. */
function switchPeriodType(type, current, bounds) {
  const end = current && current.to < bounds.last ? current.to : bounds.last;
  if (type === "woche") return weekId(isoWeek(end));
  if (type === "monat") return current && current.type === "jahr" && current.to > bounds.last ? defaultPeriodId(bounds) : `${end.getFullYear()}-${pad2c(end.getMonth() + 1)}`;
  if (type === "jahr") return String(end.getFullYear());
  if (type === "3m") return "3m";
  const from = current && current.from > bounds.first ? current.from : bounds.first;
  return `${isoDate(from)}..${isoDate(end)}`;
}

/* ---------- Rollen (zentral definiert, nur „Rolle simulieren“) ----------
   Simuliert Zugriffsrechte – KEINE echte Anmeldung und keine echte Rechteprüfung.
   Regeln je Rollentyp:
   - admin, zentral: sehen alle Dienststellen und den Bereich „Daten & Methodik“.
   - dienststelle: sieht nur Services der eigenen Dienststelle; Dienststellen-Filter vorbelegt und gesperrt;
     kein Zugriff auf „Daten & Methodik“ (Menü und Route).
   - abteilung (simuliert): wie dienststelle, eine Ebene tiefer; Dienststelle und Abteilung vorbelegt und gesperrt.
   TODO(Klärung): Fachlicher Unterschied zwischen Admin und Zentral ist offen – beide haben vorerst dieselben Rechte.
   TODO(Klärung): Berechtigungen je Abteilung sind fachlich offen; Abteilungen sind Mock-Daten. */
const ROLE_TYPES = {
  admin: { label: "Admin", views: "alle", lock: [] },
  zentral: { label: "Zentral", views: "alle", lock: [] },
  dienststelle: { label: "Dienststelle", views: ["start", "bewertungen", "alle-bewertungen", "textfeedback", "services", "suche"], lock: ["dienststelle"] },
  abteilung: { label: "Abteilung (simuliert)", views: ["start", "bewertungen", "alle-bewertungen", "textfeedback", "services", "suche"], lock: ["dienststelle", "abteilung"] },
};
const ROLES = [
  { id: "admin", type: "admin", label: "Admin", office: null, department: null },
  { id: "zentral", type: "zentral", label: "Zentral (alle Dienststellen)", office: null, department: null },
  ...OFFICES.map((o) => ({ id: `ds-${o}`, type: "dienststelle", label: `Dienststelle: ${o}`, office: o, department: null })),
  ...DEPARTMENTS_MOCK.map((d) => ({ id: `ab-${d.name}`, type: "abteilung", label: `Abteilung: ${d.name} (${d.office})`, office: d.office, department: d.name })),
];
const DEFAULT_ROLE_ID = "zentral";

function roleCanSee(role, view) {
  const v = ROLE_TYPES[role.type].views;
  return v === "alle" || v.includes(view);
}
