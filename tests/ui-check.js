/* UI-Prüfung im Browser (Playwright). Voraussetzung: lokaler Server auf Port 8080.
   Ausführen: python3 -m http.server 8080 &  dann  node tests/ui-check.js [Screenshot-Ordner] */
const { chromium } = require('playwright');
const SP = process.argv[2] || require('os').tmpdir();
const results = [];
const check = (name, ok, info = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${info && !ok ? ' – ' + info : ''}`);

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const U = 'http://localhost:8080/';
  const wait = (ms = 150) => p.waitForTimeout(ms);
  const go = async (h) => { await p.goto(U + h); await p.reload(); await wait(200); };
  const url = () => decodeURIComponent(p.url().replace(/\+/g, ' '));

  // Ticket 1/2/3: Startseite – wichtigste Ergebnisse ohne Scrollen, eine Kachel für positive Bewertungen
  await go('#/start');
  const inFold = async (sel) => p.$eval(sel, (el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; });
  check('T1: Gesamtzufriedenheit ohne Scrollen sichtbar', await inFold('.card-hero'));
  check('T1: Kennzahlen ohne Scrollen sichtbar', await inFold('.kpi-stack'));
  check('T1: Verlauf ohne Scrollen sichtbar', await inFold('.card-trend'));
  check('T1: Ergebnis-Kacheln ohne Scrollen sichtbar', await inFold('.insights'));
  const titles = await p.$$eval('.card-title', (t) => t.map((x) => x.textContent.trim()));
  check('T2: Kachel „Positive Bewertungen“ vorhanden', titles.includes('Positive Bewertungen'));
  check('T2: Keine separate Kachel „Kritische Bewertungen“', !titles.some((t) => /Kritische/.test(t)), titles.join('|'));
  const bars = await p.$$eval('.card-hero .sb-row', (r) => r.map((x) => x.querySelector('.sb-label').textContent.trim()));
  check('T3: Horizontale Verteilung 5 ★ bis 1 ★', bars.join() === '5 ★,4 ★,3 ★,2 ★,1 ★', bars.join());
  const pcts = await p.$$eval('.card-hero .sb-val b', (v) => v.map((x) => parseInt(x.textContent)));
  const pos = parseInt(await p.textContent('.kpi-primary .big-value'));
  check('T3/T7: Verteilung ergibt 100 %, Positiv = 5 ★ + 4 ★', pcts.reduce((a, c) => a + c, 0) === 100 && pos === pcts[0] + pcts[1], `${pcts} / ${pos}`);
  check('T3: Anzahl Bewertungen kompakt angegeben', /\d[\d.]* Bewertungen/.test(await p.textContent('.card-hero .star-summary')));
  check('T7: Keine Kategorie „ohne Angabe“ in der Verteilung', !(await p.innerText('.card-hero .star-bars')).includes('ohne Angabe'));
  await go('#/start?dienststelle=Standesamt');
  const nStand = await p.textContent('.card-hero .star-summary .muted');
  await go('#/start');
  const nAll = await p.textContent('.card-hero .star-summary .muted');
  check('T3: Verteilung berücksichtigt aktive Filter', nStand !== nAll);

  // Ticket 4: keine Layoutanpassung
  check('T4: Keine Bedienelemente zur Layoutanpassung', (await p.$$('[data-action^="tile"], [data-action="toggle-customize"], [draggable="true"]')).length === 0);

  // Ticket 5: kurze Überschriften, Info-Element per Klick und Tastatur
  const eyebrows = await p.$$('.eyebrow');
  check('T5: Keine doppelten Überschriften („Was läuft gut?“)', eyebrows.length === 0 && !(await p.textContent('#view-root')).includes('Was läuft gut?'));
  const infoBtn = await p.$('.card-hero .info-btn');
  await infoBtn.click(); await wait(80);
  const popId = await infoBtn.getAttribute('aria-controls');
  check('T5: Info-Element öffnet per Klick', await p.isVisible('#' + popId));
  await p.keyboard.press('Escape'); await wait(80);
  check('T5: Info-Element schließt per Escape, Fokus bleibt', (await p.isHidden('#' + popId)) && (await p.evaluate(() => document.activeElement.classList.contains('info-btn'))));
  await infoBtn.focus(); await p.keyboard.press('Enter'); await wait(80);
  check('T5: Info-Element per Tastatur (Enter) bedienbar', await p.isVisible('#' + popId));
  await p.keyboard.press('Escape');
  check('T5: Zeitraum und N kompakt sichtbar', /N = [\d.]+/.test(await p.textContent('.context')));

  // Ticket 6: Bezeichnung
  const navLabel = (await p.textContent('.nav-item[data-view="bewertungen"] span')).replace(/\u00AD/g, '').trim();
  await go('#/bewertungen');
  const heading = (await p.textContent('.page-title')).trim();
  check('T6: Navigation und Überschrift „Bewertungsübersicht“', navLabel === 'Bewertungsübersicht' && heading === 'Bewertungsübersicht', `${navLabel} / ${heading}`);

  // Ticket 8: Detailbewertungen als 5 Säulen
  const aspectCols = await p.$$eval('.aspect', (a) => a.map((x) => x.querySelectorAll('.acol').length));
  check('T8: 5 Aspekte mit je 5 Säulen', aspectCols.length === 5 && aspectCols.every((n) => n === 5), aspectCols.join());
  const labels = await p.$$eval('.aspect:nth-child(2) .acol-label', (l) => l.map((x) => x.textContent.trim()));
  check('T8: Säulen beschriftet', labels.length === 5 && labels.every(Boolean), labels.join('|'));
  check('T8: Keine kumulierten Seitenbalken mehr', (await p.$$('.stack')).length === 0);
  check('T7: Keine Kategorie „ohne Angabe“ in der Bewertungsübersicht', !(await p.innerText('.ratings-grid')).includes('ohne Angabe'));
  const aspectPct = await p.$$eval('.aspect', (a) => a.map((x) => [...x.querySelectorAll('.acol-val')].reduce((s, v) => s + parseInt(v.textContent), 0)));
  check('T8: Säulen je Aspekt summieren sich auf 100 %', aspectPct.every((s) => s === 100), aspectPct.join());

  // Ticket 9: Einzelbewertungen getrennt
  check('T9: Keine lange Liste in der Bewertungsübersicht', (await p.$$('#view-root table')).length === 0);

  // Ticket 10: Diagrammauswahl filtert
  await p.click('.sb-row[data-star="5"]'); await wait();
  check('T10: Klick auf 5 ★-Balken filtert', url().includes('sterne=5') && (await p.getAttribute('.sb-row[data-star="5"]', 'aria-pressed')) === 'true');
  await p.click('.aspect:nth-child(2) .acol[data-value="5"]'); await wait();
  check('T10: Klick auf Säule filtert nach Antwort', url().includes('aussage=SQ002') && url().includes('wert=5'));
  check('T10: Aktive Filter als Chips sichtbar', (await p.$$('.filter-line .fchip')).length === 2);
  const btnText = await p.textContent('.page-actions .btn');
  await p.click('.page-actions .btn'); await wait();
  check('T9: Zugang führt zu „Alle Bewertungen“ mit Filtern', url().includes('#/alle-bewertungen') && url().includes('sterne=5') && url().includes('wert=5'), url());
  const rowStars = await p.$$eval('tbody .stars-exact', (s) => s.map((x) => x.getAttribute('aria-label')));
  check('T9: Liste entspricht den Filtern', rowStars.length > 0 && rowStars.every((l) => l.startsWith('5 von')));
  check('T9: Anzahl im Zugang stimmt mit Liste überein', btnText.includes(` ${(await p.textContent('.card .n-badge-n')).replace('N = ', '')} `), btnText);
  await p.click('.back-link'); await wait();
  check('T9: Rückweg behält Filter', url().includes('#/bewertungen') && url().includes('sterne=5') && url().includes('wert=5'));
  await p.click('.filter-line .btn-link'); await wait();
  check('T10: Bereichsfilter zurücksetzen', !/[?&](sterne|aussage|wert)=/.test(url()), url());
  await p.focus('.sb-row[data-star="2"]'); await p.keyboard.press('Space'); await wait();
  check('T10: Diagrammauswahl per Tastatur', url().includes('sterne=2'));

  // Globale Filter
  await go('#/bewertungen?dienststelle=Standesamt');
  check('Globale Filter: Zurücksetzen sichtbar und wirksam', await p.isVisible('#reset-filters'));
  await p.click('#reset-filters'); await wait();
  check('Globale Filter: zurückgesetzt', !url().includes('dienststelle') && (await p.isHidden('#reset-filters')));
  await p.selectOption('#filter-service', 'Fahrzeug zulassen'); await wait();
  await p.selectOption('#filter-office', 'Bürgeramt'); await wait(200);
  check('Dienststelle ↔ Service: ungültige Auswahl zurückgesetzt', !url().includes('service='));
  await go('#/start?dienststelle=Standesamt&service=Fahrzeug%20zulassen');
  check('Dienststelle ↔ Service: widersprüchliche URL korrigiert', !url().includes('service='));

  // Ticket 11/12: Textfeedback
  await go('#/textfeedback');
  const heads = await p.$$eval('.text-section-head h3', (h) => h.map((x) => x.textContent.trim()));
  check('T11: Bereiche „Lob“ und „Kritik“ beschriftet', heads.join() === 'Lob,Kritik', heads.join());
  check('T11: Unterscheidung auch ohne Farbe (Symbol + Text)', (await p.$$eval('.text-symbol', (s) => s.map((x) => x.textContent.trim()))).join() === '+,−');
  check('T5: Kein Erklärungsabsatz unter „Textfeedback“', (await p.$$('.view-desc, .page-head p:not(.context)')).length === 0);
  check('T12: Eine gemeinsame Filterleiste', (await p.$$('.text-filters')).length === 1 && (await p.$$('.text-section .chip, .text-section input')).length === 0);
  await p.click('.text-filters .chip[data-star="3"]'); await wait();
  const lobStars = await p.$$eval('.text-lob .comment .stars-exact', (s) => s.map((x) => x.getAttribute('aria-label')));
  const kritikStars = await p.$$eval('.text-kritik .comment .stars-exact', (s) => s.map((x) => x.getAttribute('aria-label')));
  check('T12: Sterne-Filter wirkt gleich auf Lob und Kritik', lobStars.length > 0 && kritikStars.length > 0 && [...lobStars, ...kritikStars].every((l) => l.startsWith('3 von')));
  check('T12: Zurücksetzen sichtbar', await p.isVisible('[data-action="reset-text"]'));
  await p.click('[data-action="reset-text"]'); await wait();
  check('T12: Filter zurückgesetzt', !url().includes('sterne'));
  check('R3-T04: Keine zweite, lokale Suche im Textfeedback', (await p.$$('#view-root input[type="search"]')).length === 0);
  check('T5: Kommentar zeigt zugehörige Sterne', (await p.$$('.comment .stars-exact')).length > 0);
  await p.focus('.text-kritik .comment'); await p.keyboard.press('Enter'); await wait();
  const modal = await p.textContent('#modal-body');
  check('Detailansicht: Bewertung und Kommentar gemeinsam', modal.includes('Gesamtzufriedenheit') && modal.includes('Kritik') && modal.includes('Detailbewertungen'));
  await p.keyboard.press('Escape'); await wait();
  check('Detailansicht: Escape, Fokus zurück', (await p.isHidden('#modal')) && (await p.evaluate(() => document.activeElement.classList.contains('comment'))));
  await go('#/textfeedback?thema=upload');
  check('Themenfilter von der Startseite als Chip', (await p.textContent('.text-filters')).includes('Thema: Hochladen von Nachweisen'));

  // Ticket 13/14: Services
  await go('#/services?zeitraum=3m');
  const officeH = await p.$$eval('.office-head h3', (h) => h.map((x) => parseFloat(getComputedStyle(x).fontSize)));
  check('T13: Dienststellen als hervorgehobene Abschnitte', officeH.length === 6 && officeH.every((s) => s >= 20));
  check('T14: Kein Punkt-/Liniendiagramm mehr', (await p.$$('.dot, .dot-track, .ref-line')).length === 0);
  const svcOk = await p.$$eval('.svc-bar', (rows) => rows.every((r) => r.querySelector('.svc-bar-val b').textContent.includes('★') && r.querySelector('.svc-bar-val small').textContent.startsWith('N =')));
  check('T14: Balken mit Wert, Einheit und N beschriftet', svcOk);
  const widths = await p.$$eval('.svc-bar', (rows) => rows.map((r) => {
    const fill = r.querySelector('.svc-bar-fill'); const track = r.querySelector('.svc-bar-track');
    return { w: fill ? fill.getBoundingClientRect().width / track.getBoundingClientRect().width : 0, v: parseFloat(r.querySelector('.svc-bar-val b').textContent.replace(',', '.')) };
  }));
  check('T14: Gemeinsame Skala 0–5 (Länge = Wert/5)', widths.every((x) => Math.abs(x.w - x.v / 5) < 0.02));
  await p.click('.svc-bar'); await wait();
  check('Service-Balken öffnet Bewertungsübersicht des Services', url().includes('#/bewertungen') && url().includes('service='));

  // Runde 3 – T01: eigener Menüpunkt
  await go('#/start?dienststelle=Standesamt');
  await p.click('.nav-item[data-view="alle-bewertungen"]'); await wait();
  check('R3-T01: Menüpunkt „Alle Bewertungen“ mit eigener Route', url().includes('#/alle-bewertungen') && (await p.textContent('.page-title')).trim() === 'Alle Bewertungen');
  check('R3-T01: Globale Filter gelten dort', url().includes('dienststelle=Standesamt') && (await p.$$eval('tbody tr', (r) => r.length)) > 0);
  const ths = await p.$$eval('.resp-table thead th', (t) => t.map((x) => x.innerText.replace(/\s*i$/, '').trim()));
  check('R3-T02: Spalte „Kommentar“ statt „Lob/Kritik“', ths.includes('Kommentar') && !ths.some((t) => t.includes('Lob/Kritik')) && (await p.$$('.btn-mini[data-action="detail"]')).length === 0, ths.join('|'));
  const rowSel = '.resp-row:has(.cpv)';
  const prevH = await p.$eval(rowSel + ' .cpv-text', (e) => e.getBoundingClientRect().height);
  check('R3-T02: Vorschau einzeilig', prevH < 26, String(prevH));
  check('R3-T02: Lob/Kritik mit Symbol und Wort, nicht nur Farbe', /^[+−]\s(Lob|Kritik)$/.test((await p.textContent(rowSel + ' .kind-tag')).trim()), await p.textContent(rowSel + ' .kind-tag'));
  await p.click(rowSel + ' td:first-child'); await wait(80);
  const detId = await p.getAttribute(rowSel + ' .row-toggle', 'aria-controls');
  check('R3-T02: Klick in die Zeile klappt Kommentar aus', (await p.isVisible('#' + detId)) && (await p.getAttribute(rowSel + ' .row-toggle', 'aria-expanded')) === 'true');
  await p.focus(rowSel + ' .row-toggle'); await p.keyboard.press('Enter'); await wait(80);
  check('R3-T02: Zuklappen per Tastatur', await p.isHidden('#' + detId));
  // T03: Spaltenfilter
  await go('#/alle-bewertungen?zeitraum=3m');
  const n0 = await p.$$eval('tbody .resp-row', (r) => r.length);
  await p.focus('#cf-service'); await p.selectOption('#cf-service', 'Fahrzeug zulassen'); await wait(200);
  check('R3-T03: Service-Spaltenfilter setzt passende Dienststelle', url().includes('spalte_service=Fahrzeug zulassen') && url().includes('spalte_dienststelle=Kfz-Zulassungsstelle'));
  check('R3-T03: Fokus bleibt im Spaltenfilter', await p.evaluate(() => document.activeElement.id === 'cf-service'));
  const svcs = await p.$$eval('tbody .resp-row td:nth-child(3)', (c) => [...new Set(c.map((x) => x.textContent.trim()))]);
  check('R3-T03: Tabelle nach Service gefiltert', svcs.length === 1 && svcs[0] === 'Fahrzeug zulassen', svcs.join());
  await p.selectOption('#cf-stars', '1'); await wait(150);
  await p.selectOption('#cf-comment', 'kritik'); await wait(150);
  const okRows = await p.$$eval('tbody .resp-row', (rows) => rows.every((r) => r.querySelector('.stars-exact').getAttribute('aria-label').startsWith('1 von') && r.querySelector('.kind-kritik')));
  check('R3-T03: Bewertung und Lob/Kritik filtern', okRows);
  check('R3-T03: Aktive Spaltenfilter als Chips', (await p.$$('.filter-line .fchip')).length === 4, String((await p.$$('.filter-line .fchip')).length));
  await p.fill('#cf-von', '2026-10-15'); await p.dispatchEvent('#cf-von', 'change'); await wait(150);
  await p.fill('#cf-bis', '2026-10-01'); await p.dispatchEvent('#cf-bis', 'change'); await wait(150);
  check('R3-T03: Datum: Ende vor Start wird abgewiesen', (await p.textContent('#cf-date-error')).includes('nicht vor') && !url().includes('bis='));
  await p.fill('#cf-bis', '2026-10-20'); await p.dispatchEvent('#cf-bis', 'change'); await wait(150);
  const dates = await p.$$eval('tbody .resp-row td:first-child', (c) => c.map((x) => x.textContent.trim()));
  check('R3-T03: Datumsfilter wirkt', dates.every((d) => { const [dd, mm] = d.split('.'); return mm === '10' && +dd >= 15 && +dd <= 20; }), dates.join());
  await p.click('.filter-line .btn-link'); await wait(150);
  check('R3-T03: Alle Spaltenfilter zurücksetzen', !/spalte_|kommentar=|von=|bis=|sterne=/.test(url()) && (await p.$$eval('tbody .resp-row', (r) => r.length)) === n0, url());
  await go('#/alle-bewertungen?dienststelle=Standesamt');
  check('R3-T03: Spaltenfilter innerhalb der globalen Filter', (await p.isDisabled('#cf-office')) && (await p.$$eval('#cf-service option', (o) => o.length)) === 4);
  // T06: Filterleiste hervorgehoben + sticky
  await go('#/alle-bewertungen?dienststelle=Standesamt');
  await p.evaluate(() => window.scrollTo(0, 1500)); await wait(100);
  const fb = await p.$eval('.filterbar', (e) => e.getBoundingClientRect().top);
  check('R3-T06: Filterleiste bleibt beim Scrollen sichtbar', Math.abs(fb) < 2 && (await p.isVisible('#filter-office')), String(fb));
  const sty = await p.$eval('#filter-office', (e) => { const c = getComputedStyle(e); return { fs: parseFloat(c.fontSize), bw: parseFloat(c.borderTopWidth) }; });
  check('R3-T06: Größere Schrift und dicke Umrandung', sty.fs >= 15 && sty.bw >= 2, JSON.stringify(sty));
  check('R3-T06: Aktiver Filter auch ohne Farbe erkennbar', (await p.$eval('#filter-office', (e) => getComputedStyle(e.closest('.filter').querySelector('span'), '::after').content)).includes('aktiv'));
  // T07: Zeitraum zweistufig
  await go('#/start');
  check('R3-T07: Standard = letzter vollständiger Monat', url().includes('zeitraum=2026-10') && (await p.inputValue('#filter-period-type')) === 'monat');
  const types = await p.$$eval('#filter-period-type option', (o) => o.map((x) => x.textContent));
  check('R3-T07: Arten Woche | Monat | Jahr | Letzte 3 Monate | Freier Zeitraum, kein Quartal', types.join('|') === 'Woche|Monat|Jahr|Letzte 3 Monate|Freier Zeitraum' && !(await p.content()).includes('Quartal'), types.join('|'));
  await p.selectOption('#filter-period-type', 'woche'); await wait(200);
  check('R3-T07: Woche als ISO-KW lesbar', url().includes('zeitraum=2026-W44') && /KW 44 \/ 2026/.test(await p.textContent('#filter-period option:checked')) && /KW 44 \/ 2026/.test(await p.textContent('.context')));
  await p.selectOption('#filter-period-type', 'frei'); await wait(200);
  check('R3-T07: Freier Zeitraum mit Datumsfeldern', (await p.isVisible('#filter-from')) && (await p.isHidden('#filter-period')));
  await p.fill('#filter-from', '2026-10-01'); await p.dispatchEvent('#filter-from', 'change'); await wait(150);
  await p.fill('#filter-to', '2026-09-01'); await p.dispatchEvent('#filter-to', 'change'); await wait(150);
  check('R3-T07: Validierung Ende >= Start', (await p.textContent('#period-error')).includes('nicht vor') && !url().includes('2026-09-01'));
  await p.fill('#filter-to', '2026-10-15'); await p.dispatchEvent('#filter-to', 'change'); await wait(150);
  check('R3-T07: Freier Zeitraum übernommen und lesbar', url().includes('zeitraum=2026-10-01..2026-10-15') && (await p.textContent('.context')).includes('01.10.2026 – 15.10.2026'));
  await go('#/start?zeitraum=q');
  check('R3-T07: Alter Quartals-Parameter fällt auf Standard zurück', url().includes('zeitraum=2026-10'));
  await go('#/start?zeitraum=3m');
  check('R3-T07: „Letzte 3 Monate“ weiter wählbar', (await p.inputValue('#filter-period-type')) === '3m' && (await p.isVisible('#period-hint')));
  // T08: Service ↔ Dienststelle verknüpft
  await go('#/start');
  await p.selectOption('#filter-service', 'Hundesteuer anmelden'); await wait(200);
  check('R3-T08: Service setzt Dienststelle automatisch', (await p.inputValue('#filter-office')) === 'Stadtkämmerei' && url().includes('dienststelle=Stadtkämmerei'));
  await go('#/start?dienststelle=Stadtkämmerei');
  const svcList = await p.$$eval('#filter-service option', (o) => o.map((x) => x.value).filter((v) => v !== 'Alle'));
  check('R3-T08: Service-Liste zeigt nur Services der Dienststelle', svcList.join() === 'Hundesteuer anmelden,SEPA-Lastschriftmandat erteilen', svcList.join());
  await p.selectOption('#filter-service', 'Hundesteuer anmelden'); await wait(200);
  await p.selectOption('#filter-office', 'Alle'); await wait(200);
  check('R3-T08: „Alle Dienststellen“ hebt den Service auf (kein Widerspruch)', !url().includes('service=') && !url().includes('dienststelle='));
  await go('#/start?service=Gewerbe%20anmelden');
  check('R3-T08: URL nur mit Service ergänzt die Dienststelle', url().includes('dienststelle=Ordnungsamt'));
  // T09: Abteilung (simuliert)
  await go('#/start');
  const order = await p.$$eval('.filters .filter', (f) => f.map((x) => x.querySelector('select:not(#filter-period-type)')?.id || x.querySelector('select').id));
  check('R3-T09: Abteilung zwischen Dienststelle und Service', order.join() === 'filter-period,filter-office,filter-department,filter-service', order.join());
  check('R3-T09: Als simuliert gekennzeichnet, Hinweis hinter i', (await p.textContent('.filter-department .sim-tag')).includes('simuliert') && (await p.isHidden('#info-abteilung')));
  await p.click('.filter-department .info-btn'); await wait(80);
  check('R3-T09: Hinweis per Klick lesbar', (await p.isVisible('#info-abteilung')) && (await p.textContent('#info-abteilung')).includes('Mock-Daten'));
  await p.keyboard.press('Escape');
  await p.selectOption('#filter-department', 'Zulassung'); await wait(200);
  check('R3-T09: Abteilung setzt Dienststelle', (await p.inputValue('#filter-office')) === 'Kfz-Zulassungsstelle');
  const depSvcs = await p.$$eval('#filter-service option', (o) => o.map((x) => x.value).filter((v) => v !== 'Alle'));
  check('R3-T09: Service-Liste nur Services der Abteilung', depSvcs.join() === 'Fahrzeug zulassen,Fahrzeug außer Betrieb setzen', depSvcs.join());
  await p.selectOption('#filter-office', 'Bürgeramt'); await wait(200);
  check('R3-T09: Dienststellenwechsel hebt fremde Abteilung auf', !url().includes('abteilung=') && (await p.$$eval('#filter-department option', (o) => o.map((x) => x.value).filter((v) => v !== 'Alle'))).join() === 'Meldewesen,Bürgerservice');
  await go('#/start');
  await p.selectOption('#filter-service', 'Wunschkennzeichen reservieren'); await wait(200);
  check('R3-T09: Service setzt Abteilung und Dienststelle', url().includes('abteilung=Kennzeichenvergabe') && url().includes('dienststelle=Kfz-Zulassungsstelle'));
  await go('#/start?dienststelle=Standesamt&abteilung=Zulassung');
  check('R3-T09: Widersprüchliche URL korrigiert', !url().includes('abteilung=Zulassung'));
  // T10: Rollenkonzept
  await go('#/start');
  const roleTypes = await p.$$eval('#demo-role optgroup', (g) => g.map((x) => x.label));
  check('R3-T10: Rollen Admin, Zentral, Dienststelle, Abteilung (simuliert)', roleTypes.join('|') === 'Übergreifend|Dienststelle|Abteilung (simuliert)' && (await p.$$eval('#demo-role option', (o) => o.map((x) => x.value))).includes('admin'));
  await p.selectOption('#demo-role', 'ds-Ordnungsamt'); await wait(250);
  check('R3-T10: Dienststelle vorbelegt und gesperrt', (await p.isDisabled('#filter-office')) && (await p.inputValue('#filter-office')) === 'Ordnungsamt');
  const svcR = await p.$$eval('#filter-service option', (o) => o.map((x) => x.value).filter((v) => v !== 'Alle'));
  check('R3-T10: Dienststelle sieht nur eigene Services', svcR.join() === 'Bewohnerparkausweis beantragen,Gewerbe anmelden', svcR.join());
  check('R3-T10: Daten/Methodik im Menü ausgeblendet', await p.isHidden('.nav-item[data-view="daten"]'));
  await go('#/daten');
  check('R3-T10: Daten/Methodik-Route gesperrt', url().includes('#/start'));
  await go('#/alle-bewertungen?dienststelle=Standesamt');
  const offR = await p.$$eval('tbody .resp-row td:nth-child(2)', (c) => [...new Set(c.map((x) => x.textContent.trim()))]);
  check('R3-T10: Fremde Dienststelle per URL nicht sichtbar', offR.join() === 'Ordnungsamt', offR.join());
  await p.selectOption('#demo-role', 'ab-Zulassung'); await wait(250);
  check('R3-T10: Abteilung: Dienststelle und Abteilung gesperrt', (await p.isDisabled('#filter-office')) && (await p.isDisabled('#filter-department')) && (await p.inputValue('#filter-department')) === 'Zulassung');
  const svcA = await p.$$eval('#filter-service option', (o) => o.map((x) => x.value).filter((v) => v !== 'Alle'));
  check('R3-T10: Abteilung sieht nur eigene Services', svcA.join() === 'Fahrzeug zulassen,Fahrzeug außer Betrieb setzen', svcA.join());
  await go('#/services');
  check('R3-T10: Servicevergleich nur eigene Services', (await p.$$('.svc-bar')).length === 2);
  await p.selectOption('#demo-role', 'admin'); await wait(250);
  check('R3-T10: Admin sieht Daten/Methodik', await p.isVisible('.nav-item[data-view="daten"]'));
  await p.selectOption('#demo-role', 'zentral'); await wait(200);
  // T04: Globale Suche
  await go('#/alle-bewertungen?zeitraum=3m');
  check('R3-T04: Suchfeld global im Kopfbereich', await p.isVisible('.topbar #global-search'));
  await p.fill('#global-search', 'kfz'); await p.keyboard.press('Enter'); await wait(250);
  check('R3-T04: Trefferseite, globale Filter bleiben', url().includes('#/suche') && url().includes('q=kfz') && url().includes('zeitraum=3m'));
  const srcs = await p.$$eval('.hit-src', (h) => h.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  check('R3-T04: Treffer in Dienststellen-Namen mit Quelle', srcs.includes('Treffer in: Dienststelle'), srcs.join('|'));
  await p.fill('#global-search', 'zulass'); await p.keyboard.press('Enter'); await wait(250);
  const srcs2 = await p.$$eval('.hit-src', (h) => h.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  check('R3-T04: Treffer in Service-Namen mit Quelle', srcs2.includes('Treffer in: Service') && srcs2.includes('Treffer in: Abteilung (simuliert)'), srcs2.join('|'));
  await p.fill('#global-search', 'hochladen'); await p.keyboard.press('Enter'); await wait(250);
  const srcs3 = await p.$$eval('.hit-src', (h) => h.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  check('R3-T04: Treffer in Kommentartext mit Quelle (Lob/Kritik)', srcs3.length > 0 && srcs3.every((x) => /^Treffer in: Kommentar [+−] (Lob|Kritik)$/.test(x)) && (await p.$$('.hit-text mark')).length > 0, srcs3.slice(0, 3).join('|'));
  await p.click('.hit-comment'); await wait(150);
  check('R3-T04: Kommentar-Treffer öffnet Rückmeldung', await p.isVisible('#modal'));
  await p.keyboard.press('Escape');
  await go('#/suche?q=Standesamt&dienststelle=Bürgeramt');
  check('R3-T04: Suche respektiert globale Filter', (await p.$$('.hit-src')).length === 0);
  await go('#/suche?q=Hundesteuer');
  await p.click('.hit:has-text("Hundesteuer")'); await wait(200);
  check('R3-T04: Service-Treffer setzt Filter', url().includes('#/start') && url().includes('service=Hundesteuer anmelden'));
  // T13: N bei jedem Diagramm und jeder Kennzahl
  for (const [h, sel] of [['#/start', '.card-hero, .kpi, .card-trend, .insight'], ['#/bewertungen', '.ratings-grid > .card'], ['#/textfeedback', '.text-section'], ['#/services?zeitraum=3m', '.office-section']]) {
    await go(h);
    const missing = await p.$$eval(sel, (cards) => cards.filter((c) => !/N = [\d.]+/.test(c.querySelector('.n-badge')?.textContent || '')).length);
    check(`R3-T13: N am Titel aller Kacheln (${h})`, missing === 0, String(missing));
  }
  await go('#/start');
  const nb = await p.$eval('.card-hero .n-badge', (e) => ({ fs: parseFloat(getComputedStyle(e).fontSize), fw: getComputedStyle(e).fontWeight }));
  check('R3-T13: N gut lesbar (≥ 13 px, fett)', nb.fs >= 13 && +nb.fw >= 700, JSON.stringify(nb));
  const nHero = await p.textContent('.card-hero .n-badge');
  check('R3-T13: N entspricht der Bewertungszahl', (await p.textContent('.card-hero .star-summary')).includes(nHero.replace('N = ', '') + ' Bewertungen'));
  // T05: Export
  await go('#/start?abteilung=Meldewesen&zeitraum=2026-W43');
  const expCards = await p.$$eval('.card-hero, .kpi, .card-trend, .insight', (c) => c.filter((x) => x.querySelector('.export-btn')).length);
  check('R3-T05: Jede Grafik/Kennzahl der Übersicht exportierbar', expCards === 7, String(expCards));
  await p.focus('.card-trend .export-btn'); await p.keyboard.press('Enter'); await wait(80);
  check('R3-T05: Exportmenü per Tastatur, Fokus auf „Als PNG“', await p.evaluate(() => document.activeElement.dataset.format === 'png'));
  const fs = require('fs');
  const dlPng = await Promise.all([p.waitForEvent('download'), p.keyboard.press('Enter')]).then(([d]) => d);
  const pngPath = `${SP}/export-test.png`; await dlPng.saveAs(pngPath);
  const png = fs.readFileSync(pngPath);
  const ex1 = await p.evaluate(() => ui.lastExport);
  check('R3-T05: Grafik als PNG', dlPng.suggestedFilename().endsWith('.png') && png.slice(1, 4).toString() === 'PNG' && ex1.width > 600, dlPng.suggestedFilename());
  check('R3-T05: PNG enthält Filter, Exportdatum und N', ['Zeitraum: Woche: KW 43 / 2026', 'Dienststelle: Bürgeramt', 'Abteilung (simuliert): Meldewesen', 'Service: Alle Services', 'N: ', 'Exportiert am: '].every((t) => ex1.metaText.includes(t)), ex1.metaText);
  await p.click('.card-hero .export-btn');
  const [dlPdf] = await Promise.all([p.waitForEvent('download'), p.click('.card-hero .export-pop [data-format="pdf"]')]);
  const pdfPath = `${SP}/export-test.pdf`; await dlPdf.saveAs(pdfPath);
  check('R3-T05: Grafik als PDF', fs.readFileSync(pdfPath).slice(0, 5).toString() === '%PDF-' && dlPdf.suggestedFilename().endsWith('.pdf'));
  const ex2 = await p.evaluate(() => ui.lastExport);
  check('R3-T05: N im Export = N der Grafik', ex2.metaText.includes(`N: ${(await p.textContent('.card-hero .n-badge')).replace('N = ', '')}`), ex2.metaText);
  const [dlPage] = await Promise.all([p.waitForEvent('download'), p.click('[data-action="export-page"]')]);
  await dlPage.saveAs(`${SP}/export-uebersicht.pdf`);
  const ex3 = await p.evaluate(() => ui.lastExport);
  check('R3-T05: Gefilterte Übersicht als PDF', dlPage.suggestedFilename().startsWith('uebersicht_') && ex3.metaText.includes('Abteilung (simuliert): Meldewesen') && ex3.width >= 2000, `${dlPage.suggestedFilename()} ${ex3.width}`);
  check('R3-T05: Exportfläche wieder entfernt', (await p.$$('.export-stage')).length === 0);
  await go('#/bewertungen?sterne=5');
  await p.click('.aspect .export-btn');
  await Promise.all([p.waitForEvent('download'), p.click('.aspect .export-pop [data-format="png"]')]);
  check('R3-T05: Seitenfilter (Diagrammauswahl) im Export', (await p.evaluate(() => ui.lastExport.metaText)).includes('Weitere Filter: Sterne: 5 ★'));
  check('R3-T11: Menü und Titel „Services vergleichen“', (await p.textContent('.nav-item[data-view="services"] span')).trim() === 'Services vergleichen');

  // Logo, Demo-Rolle, Tastatur, Responsiv
  await go('#/services');
  await p.click('.brand a'); await wait();
  check('Logo führt zur Übersicht', url().includes('#/start'));
  await p.selectOption('#demo-role', 'ds-Standesamt'); await wait(200);
  check('Demo-Rolle sperrt Dienststelle', (await p.isDisabled('#filter-office')) && (await p.inputValue('#filter-office')) === 'Standesamt');
  await p.selectOption('#demo-role', 'zentral'); await wait(200);
  await go('#/start');
  const seen = new Set();
  for (let i = 0; i < 14; i++) { await p.keyboard.press('Tab'); seen.add(await p.evaluate(() => document.activeElement.id || document.activeElement.className)); }
  check('Tab erreicht Navigation, Rolle und Filter', [...seen].some((s) => String(s).includes('nav-item')) && seen.has('filter-period') && seen.has('demo-role'), [...seen].join('|'));

  for (const [w, h, name] of [[390, 844, 'Smartphone'], [1000, 900, 'Tablet']]) {
    const m = await b.newPage({ viewport: { width: w, height: h } });
    m.on('pageerror', (e) => errs.push(e.message));
    let ok = true;
    for (const v of ['start', 'bewertungen', 'textfeedback', 'services']) {
      await m.goto(U + '#/' + v); await m.waitForTimeout(150);
      if (await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) ok = false;
    }
    check(`${name}: kein horizontales Scrollen`, ok);
    await m.goto(U + '#/start'); await m.waitForTimeout(150);
    await m.screenshot({ path: `${SP}/${name}.png`, fullPage: true });
  }

  check('Keine JS-Fehler', errs.length === 0, errs.join(' | '));
  console.log(results.join('\n'));
  console.log(`\n${results.filter((r) => r.startsWith('PASS')).length}/${results.length} bestanden`);
  await b.close();
  process.exitCode = results.some((r) => r.startsWith('FAIL')) ? 1 : 0;
})();
