/* Prüft Berechnungsregeln und Datenmodell. Ausführen: node --test tests/ */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Browser-Skripte in einem gemeinsamen Kontext laden (wie im <script>-Tag).
const src = ["config.js", "data.js", "metrics.js"]
  .map((f) => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8").replace(/if \(typeof module[\s\S]*?\n}\n/, ""))
  .join("\n");
const ctx = vm.createContext({ console });
const M = vm.runInContext(
  src +
    "\n;({ largestRemainder, distribution, applyFilters, starDist, itemDist, compareDist, serviceTable, themeCounts, matchThemes, praiseComments, monthlySeries, normalizeRow, parseScaleValue, importCsv, parsePeriodId, periodOptions, switchPeriodType, defaultPeriodId, isoWeek, isoWeekStart, PERIOD_TYPES, DATA_START, SAMPLE_RECORDS, ROLES, ROLE_TYPES, roleCanSee, DEPARTMENTS_MOCK, SERVICE_TO_DEPARTMENT, ALL_SERVICES, ITEMS, STAR_SCALE, AGREE_SCALE, CATALOG, SERVICE_TO_OFFICE, DATA_END, MIN_N_SHOW })",
  ctx
);

const rec = (stars, items = {}, extra = {}) => ({
  id: String(Math.random()), complete: true, date: new Date(2026, 9, 10), service: "Wohnsitz ummelden", office: "Bürgeramt",
  stars, items: { SQ001: null, SQ002: null, SQ003: null, SQ004: null, SQ005: null, ...items }, textNegative: "", textPositive: "", ...extra,
});

test("Prozentwerte einer Verteilung ergeben genau 100", () => {
  const p = M.largestRemainder([1, 1, 1], 3);
  assert.equal(p.reduce((a, b) => a + b, 0), 100);
  for (const counts of [[3, 7, 11, 40, 39], [1, 0, 0, 0, 2], [5, 5, 5, 5, 6]]) {
    const total = counts.reduce((a, b) => a + b, 0);
    assert.equal(M.largestRemainder(counts, total).reduce((a, b) => a + b, 0), 100);
  }
});

test("Gruppenanteile stimmen mit Einzelverteilung überein; fehlende Werte nicht im Nenner", () => {
  const recs = [rec(5), rec(4), rec(4), rec(3), rec(1), rec(null), rec(null)];
  const d = M.starDist(recs);
  assert.equal(d.valid, 5);
  assert.equal(d.missing, 2);
  assert.equal(d.groups.positive.n, 3);
  assert.equal(d.groups.positive.pct, d.pct[3] + d.pct[4]);
  assert.equal(d.groups.critical.pct, d.pct[0] + d.pct[1]);
  assert.equal(d.groups.positive.pct + d.groups.neutral.pct + d.groups.critical.pct, 100);
  assert.equal(d.mean, (5 + 4 + 4 + 3 + 1) / 5, "fehlende Bewertungen zählen nicht als 0 Sterne");
});

test("Keine Daten ergeben null statt 0", () => {
  const d = M.starDist([rec(null)]);
  assert.equal(d.mean, null);
  assert.equal(d.groups.positive.pct, null);
  assert.equal(d.showable, false);
});

test("Skalenwerte aus verschiedenen Exportformaten", () => {
  assert.equal(M.parseScaleValue("4"), 4);
  assert.equal(M.parseScaleValue("A2"), 2);
  assert.equal(M.parseScaleValue("AO05"), 5);
  assert.equal(M.parseScaleValue("Stimme eher nicht zu"), 2);
  assert.equal(M.parseScaleValue(""), null);
  assert.equal(M.parseScaleValue("0"), null);
  assert.equal(M.parseScaleValue("99"), null);
});

test("Zustimmungs-Items werden über den Feldcode zugeordnet, nicht über die Position", () => {
  const r = M.normalizeRow({ id: "1", submitdate: "2026-10-01 10:00:00", Q00: "Gewerbe anmelden", G01Q02: "4",
    "G02Q03[SQ002]": "2", "G02Q03[SQ003]": "3", "G02Q03[SQ004]": "4", "G02Q03[SQ005]": "5", "G02Q03[SQ001]": "1" });
  assert.equal(JSON.stringify(r.items), JSON.stringify({ SQ002: 2, SQ003: 3, SQ004: 4, SQ005: 5, SQ001: 1 }));
  assert.equal(r.office, "Ordnungsamt");
  assert.equal(M.ITEMS.map((i) => i.code).join(), "SQ002,SQ003,SQ004,SQ005,SQ001");
});

test("Nicht abgeschlossene Fragebögen werden nicht ausgewertet", () => {
  const out = M.applyFilters([rec(5), rec(4, {}, { complete: false })], {});
  assert.equal(out.length, 1);
});

test("Jeder Service gehört genau zu einer Dienststelle", () => {
  const all = M.CATALOG.flatMap((c) => c.services);
  assert.equal(new Set(all).size, all.length);
  for (const r of M.SAMPLE_RECORDS) {
    assert.equal(r.office, M.SERVICE_TO_OFFICE[r.service], `${r.service} → ${r.office}`);
  }
});

test("Dienststellen-Filter liefert nur passende Services", () => {
  for (const c of M.CATALOG) {
    const out = M.applyFilters(M.SAMPLE_RECORDS, { office: c.office });
    assert.ok(out.length > 0);
    assert.ok(out.every((r) => c.services.includes(r.service)));
  }
});

test("Lob-Auswahl enthält nur Kommentare von Personen mit 5 Sternen", () => {
  const p = M.praiseComments(M.SAMPLE_RECORDS.filter((r) => r.complete));
  assert.ok(p.length > 0);
  assert.ok(p.every((r) => r.stars === 5 && r.textPositive));
  for (let i = 1; i < p.length; i++) assert.ok(p[i - 1].date >= p[i].date, "neueste zuerst");
});

test("Themenzuordnung ist stichwortbasiert und nachvollziehbar", () => {
  assert.equal(JSON.stringify(M.matchThemes("Das Hochladen der Datei ging nicht")), JSON.stringify(["upload"]));
  assert.equal(JSON.stringify(M.matchThemes("Insgesamt etwas umständlich.")), JSON.stringify([]));
  const t = M.themeCounts([rec(2, {}, { textNegative: "Upload kaputt" }), rec(1, {}, { textNegative: "umständlich" })]);
  assert.equal(t.totalTexts, 2);
  assert.equal(t.unassigned, 1);
});

const BOUNDS = { first: new Date(2024, 10, 1), last: new Date(2026, 9, 31, 23, 59, 59) };
const day = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

test("ISO-Kalenderwochen (Mo–So, KW 1 enthält den 4. Januar)", () => {
  assert.equal(JSON.stringify(M.isoWeek(new Date(2026, 11, 14))), JSON.stringify({ year: 2026, week: 51 }));
  assert.equal(JSON.stringify(M.isoWeek(new Date(2026, 11, 13))), JSON.stringify({ year: 2026, week: 50 }));
  assert.equal(JSON.stringify(M.isoWeek(new Date(2024, 11, 30))), JSON.stringify({ year: 2025, week: 1 }));
  assert.equal(JSON.stringify(M.isoWeek(new Date(2027, 0, 3))), JSON.stringify({ year: 2026, week: 53 }));
  assert.equal(day(M.isoWeekStart(2026, 1)), "2025-12-29");
  const p = M.parsePeriodId("2026-W43", BOUNDS);
  assert.equal(day(p.from), "2026-10-19");
  assert.equal(day(p.to), "2026-10-25");
  assert.equal(p.rangeText, "KW 43 / 2026 (19.10.–25.10.2026)");
  assert.equal(p.prevLabel, "KW 42 / 2026");
  assert.equal(M.parsePeriodId("2025-W53", BOUNDS), null, "2025 hat keine KW 53");
});

test("Zeitraumarten: Woche, Monat, Jahr, Letzte 3 Monate, frei – kein Quartal/Halbjahr", () => {
  assert.equal(JSON.stringify(M.PERIOD_TYPES.map((t) => t.id)), JSON.stringify(["woche", "monat", "jahr", "3m", "frei"]));
  for (const old of ["q", "1m", "12m", "2026-Q3", "2026-H2"]) assert.equal(M.parsePeriodId(old, BOUNDS), null, old);
  assert.equal(M.defaultPeriodId(BOUNDS), "2026-10");
  const m = M.parsePeriodId("2026-10", BOUNDS);
  assert.ok(m.prevLabel.startsWith("Sep") && m.prevLabel.endsWith("2026"), m.prevLabel);
  const three = M.parsePeriodId("3m", BOUNDS);
  assert.equal(day(three.from), "2026-08-01");
  assert.equal(day(three.prev.from), "2026-05-01");
  const y = M.parsePeriodId("2026", BOUNDS);
  assert.ok(y.note.includes("31.10.2026"), "Teiljahr wird gekennzeichnet");
  assert.equal(M.parsePeriodId("2023", BOUNDS), null, "keine Daten");
});

test("Freier Zeitraum: Ende >= Start, Vergleich mit gleich vielen Tagen davor", () => {
  assert.equal(M.parsePeriodId("2026-10-10..2026-10-01", BOUNDS), null);
  assert.equal(M.parsePeriodId("2026-02-30..2026-03-01", BOUNDS), null, "ungültiges Datum");
  const p = M.parsePeriodId("2026-10-01..2026-10-10", BOUNDS);
  assert.equal(day(p.prev.from), "2026-09-21");
  assert.equal(day(p.prev.to), "2026-09-30");
  assert.ok(M.parsePeriodId("2026-10-05..2026-10-05", BOUNDS), "ein einzelner Tag ist erlaubt");
});

test("Auswahllisten und Wechsel der Zeitraumart", () => {
  const weeks = M.periodOptions("woche", BOUNDS);
  assert.equal(weeks[0].id, "2026-W44");
  assert.equal(weeks[weeks.length - 1].id, "2024-W44");
  assert.equal(M.periodOptions("monat", BOUNDS).length, 24);
  assert.equal(JSON.stringify(M.periodOptions("jahr", BOUNDS).map((o) => o.id)), JSON.stringify(["2026", "2025", "2024"]));
  const cur = M.parsePeriodId("2026-08", BOUNDS);
  assert.equal(M.switchPeriodType("woche", cur, BOUNDS), "2026-W36", "31.08.2026 ist ein Montag (KW 36)");
  assert.equal(M.switchPeriodType("jahr", cur, BOUNDS), "2026");
  assert.equal(M.switchPeriodType("frei", cur, BOUNDS), "2026-08-01..2026-08-31");
  assert.equal(M.switchPeriodType("monat", M.parsePeriodId("2026", BOUNDS), BOUNDS), "2026-10");
});

test("CSV-Import mit Spaltenüberschrift „Feldcode. Fragetext“", () => {
  const csv = [
    'id;submitdate. Datum der Abgabe;Q00. Welchen Online-Service haben Sie genutzt?;G01Q02. Wie zufrieden;G02Q03[SQ002]. Schritte;G02Q03[SQ001]. Erledigt;G01Q04. Schlecht;G01Q05. Gut',
    '7;2026-10-02 12:00:00;Fahrzeug zulassen;A2;A4;Stimme voll und ganz zu;"Upload ""hakte""; mehrfach";',
    '8;;Fahrzeug zulassen;;;;;',
    '9;2026-10-03 08:00:00;Unbekannter Dienst;5;;;;Super',
  ].join("\n");
  const res = M.importCsv(csv);
  assert.equal(res.records.length, 3);
  const [a, b, c] = res.records;
  assert.equal(a.stars, 2);
  assert.equal(a.items.SQ002, 4);
  assert.equal(a.items.SQ001, 5);
  assert.equal(a.textNegative, 'Upload "hakte"; mehrfach');
  assert.equal(b.complete, false);
  assert.equal(c.office, "Nicht zugeordnet");
  assert.equal(JSON.stringify(res.unknownServices), JSON.stringify(["Unbekannter Dienst"]));
});

test("Beispieldaten: G01Q04 nur bei weniger als 5 Sternen (Annahme)", () => {
  assert.ok(M.SAMPLE_RECORDS.filter((r) => r.textNegative).every((r) => r.stars != null && r.stars <= 4));
});

test("Stadtkämmerei ist im Katalog und hat Beispieldaten", () => {
  const entry = M.CATALOG.find((c) => c.office === "Stadtkämmerei");
  assert.ok(entry && entry.services.length > 0);
  const n = M.SAMPLE_RECORDS.filter((r) => r.office === "Stadtkämmerei" && r.complete).length;
  assert.ok(n > 100, `nur ${n} Datensätze`);
});

test("Abteilungen (simuliert): jeder Service genau einer Abteilung derselben Dienststelle", () => {
  for (const svc of M.ALL_SERVICES) {
    const deps = M.DEPARTMENTS_MOCK.filter((d) => d.services.includes(svc));
    assert.equal(deps.length, 1, svc);
    assert.equal(deps[0].office, M.SERVICE_TO_OFFICE[svc], svc);
  }
  const r = M.SAMPLE_RECORDS.find((x) => x.service === "Hundesteuer anmelden");
  assert.equal(r.department, "Steueramt");
  const filtered = M.applyFilters(M.SAMPLE_RECORDS, { department: "Stadtkasse" });
  assert.ok(filtered.length > 0 && filtered.every((x) => x.service === "SEPA-Lastschriftmandat erteilen"));
});

test("Rollen zentral definiert: Daten & Methodik nur für Admin und Zentral", () => {
  assert.equal(JSON.stringify(Object.keys(M.ROLE_TYPES)), JSON.stringify(["admin", "zentral", "dienststelle", "abteilung"]));
  for (const r of M.ROLES) {
    assert.equal(M.roleCanSee(r, "daten"), r.type === "admin" || r.type === "zentral", r.id);
    assert.ok(M.roleCanSee(r, "start"), r.id);
    if (r.type === "abteilung") assert.ok(r.office && r.department, r.id);
    if (r.type === "dienststelle") assert.ok(r.office && !r.department, r.id);
  }
});
