# Bürgerfeedback-Dashboard Online-Services (Prototyp)

Interaktiver Prototyp eines Dashboards für die Stadt Augsburg. Er wertet den Feedbackfragebogen aus, der nach der Nutzung eines Online-Services angezeigt wird. Ohne eigene Datei arbeitet er mit **fiktiven Beispieldaten**; das Logo dient nur der Demonstration.

Das Dashboard beantwortet auf der Startseite drei Fragen: **Was läuft gut? Wo gibt es Verbesserungspotenzial? Wo besteht Handlungsbedarf?** Es vergleicht Services, keine Personen.

## Aufbau

| Bereich | Inhalt |
| --- | --- |
| Filterleiste (oben, bleibt beim Scrollen sichtbar) | Zeitraum zweistufig (Woche, Monat, Jahr, Letzte 3 Monate, Freier Zeitraum), Dienststelle, Abteilung (simuliert), Online-Service – miteinander verknüpft. Daneben die globale Suche. |
| Übersicht | Gesamtzufriedenheit mit Sterneverteilung, positive Bewertungen, „Anliegen erledigt“, Verlauf; darunter „Das läuft gut“, „Verbesserungspotenzial“, „Handlungsbedarf“. Export als PDF. |
| Bewertungsübersicht | Sterne und fünf Detailbewertungen als Säulen. Ein Klick auf Balken oder Säule filtert; die Auswahl lässt sich in „Alle Bewertungen“ öffnen. |
| Alle Bewertungen | Tabelle aller Rückmeldungen mit Spaltenfiltern und aufklappbarer Kommentar-Vorschau (Lob/Kritik) |
| Textfeedback | Lob und Kritik nebeneinander mit gemeinsamer Filterleiste (Sterne, Thema) |
| Services vergleichen | Ø Sterne je Service als Balken (Skala 0–5), gegliedert nach Dienststellen |
| Suche | Treffer in Kommentaren sowie Namen von Dienststellen, Abteilungen und Services, jeweils mit Quelle |
| Daten & Methodik | Datenquelle, Definitionen, Zuordnungen, CSV-Import und -Export (nur Rollen Admin und Zentral) |

Jede Grafik und Kennzahl zeigt ihre Fallzahl („N = …“) und lässt sich als PNG oder PDF exportieren.

Technik: statisches HTML/CSS/JavaScript ohne Build-Schritt.

- `js/config.js`: Fragebogen-Schema, Skalen, Service-Katalog, Abteilungen (Mock), Zeiträume, Rollen, Themen
- `js/data.js`: Beispieldaten im Exportformat, Normalisierung, CSV-Import
- `js/metrics.js`: Berechnungen
- `js/export.js`: Export als PNG/PDF
- `js/app.js`: Oberfläche
- `vendor/html2canvas/`: html2canvas 1.4.1 (MIT-Lizenz) für den Bildexport, wird erst beim ersten Export geladen

## Lokal starten

```bash
python3 -m http.server 8080
```

Dann `http://localhost:8080` öffnen.

## Prüfungen

```bash
node --test tests/*.test.js
```

Browser-Prüfung (benötigt Playwright und einen laufenden lokalen Server):

```bash
node tests/ui-check.js
```

## Weiterentwicklung

Umgesetzte Verbesserungen, Annahmen, offene fachliche Fragen und Hinweise für den nächsten Nutzertest: [docs/WEITERENTWICKLUNG.md](docs/WEITERENTWICKLUNG.md).

## GitHub Pages

Veröffentlichung aus dem `main`-Branch (Ordner `/`); vor dem Deployment laufen die Unit-Tests.
