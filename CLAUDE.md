# Simons Dashboard

Wand-Dashboard für ein iPad Air 4 im Querformat (1180 × 820, in Safari rund 1180 × 750). Zwei Ansichten: Business und Privat.
Live: https://simon-dashboard-omega.vercel.app. Push auf `main` = Deploy. Die alte Version liegt unter dem Tag `v1-archiv`.

**Das Repo ist öffentlich.** Keine Kundennamen, Beträge, Ziele, Termine oder Schlüssel in Code, Testdaten, Doku oder Commits. Solche Werte stehen in Notion.

## Aufbau
Ohne Build-Schritt und ohne Abhängigkeiten: ES-Module im Browser, CommonJS-Funktionen auf Vercel.

| Datei | Zweck |
|---|---|
| `index.html` | Gerüst |
| `app/main.js` | Kopfzeile, Bedienung, Anmeldung, automatischer Wechsel, Laufbetrieb |
| `app/data.js` | Zustand, API, Warteschlange für Offline, Übernahme alter iPad-Daten |
| `app/business.js` | Umsatzkurve (Eingang, Abschlüsse, Ziel), Monat, Calls, Deals, Kundenanteile, Jahresplan, Als Nächstes |
| `app/privat.js` | Gewohnheiten, Italienisch, Lebenswochen, Monatskalender (12 Monate voraus, auch als Blatt auf Business) |
| `app/sheets.js` | Abschluss, Deal, Geldeingang, Verbindungen |
| `app/motion.js` | `morph()` gleicht das DOM ab, statt es zu ersetzen, damit Übergänge laufen; `num()` für Ziffernwechsel |
| `app/briefing.js` | gesprochenes Briefing |
| `app/draw.js`, `app/util.js` | Icons, Ringe, Wetter; sicheres HTML, Datum, Zahlen |
| `api/_lib/store.js` | Notion-Speicher |
| `api/_lib/auth.js` | PIN-Anmeldung, Cookie |
| `api/_lib/ics.js` | iCal-Leser mit Serien |

Endpunkte: `session`, `state`, `deals`, `finance` (Zoho), `calendar`, `crm`, `todos`, `speak`. Alle verlangen die Anmeldung.
Ausnahme: `POST /api/todos` geht auch mit Header `x-api-key`. **Siri-Kurzbefehle hängen daran, nicht ändern.**

## Daten in Notion (unter der Pipeline-Seite, werden automatisch angelegt)
- `Cockpit Deals`: Phase Gewonnen = Abschluss. Retainer-Betrag ist pro Monat.
- `Cockpit Tage`: Wählversuche, Gespräche, Quali-Calls je Tag.
- `Cockpit Einstellungen`: PIN, Ziele, Kalender-Link. `Privat` ist ein gepacktes Feld, nicht von Hand ändern.
- `Dashboard Todos`.

Ziele und Kalender-Link lassen sich auch im Dashboard eintragen (Zielfeld unter dem Monat; Umsatzzahlen antippen → Verbindungen → Google Kalender).
Das Dashboard hängt am älteren Workspace „Notion von Simon Raphael“. Pipeline und LinkedIn CRM liegen im neueren „Workspace von Simon Raphael“, dort hat die Integration keinen Zugriff.

Vorschau-Deployments nutzen eigene Datenbanken mit dem Zusatz „(Vorschau)“.

Env in Vercel: `NOTION_TOKEN`, `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`; empfohlen `ZOHO_REFRESH_TOKEN`, `GOOGLE_TTS_KEY`, `TODO_API_KEY` (haben noch alte Werte als Fallback im Code, die ersetzt werden sollten).

## Lokal
`node dev/server.mjs` startet http://localhost:4790 mit erfundenen Daten, PIN 12345678. `DEV_EMPTY=1` zeigt den leeren Zustand. `node dev/test-ics.cjs` prüft den Kalenderleser.

## Gestaltung
**Business** folgt Simons Vorlage: schwarze Tafel, Karten `#141416` mit feiner Verlaufskante, Lila `#C4AEF2` und Gelb `#F3D776`, dünne große Zahlen, Schraffuren, Punktraster. Dicht, aber filigran. Jede Anzeige zeigt echte Daten.
**Privat** ist „Warm Linen“: helles Beige mit Punkten, Terrakotta und Oliv, kursive Serifen (New York), vier Gewohnheitskarten oben, oranges Leuchten nach innen, wenn abgehakt. Wochen links vom Kalender.
Nicht: weiße Standardkarten auf blauem Verlauf (als „zu simpel“ abgelehnt), Comic, Emojis als Icons, sinnlose Anzeigen.
Farben auf Business: Lila Hauptwert und Retainer, Gelb Vergleich und Projekt, Grün gut, Rosa überfällig. Schraffiert heißt offen oder geplant.
**Der Schalter Business/Privat bleibt immer an derselben Stelle:** `top 20, right 184, 132 × 96`, auf beiden Seiten gleich, nichts darf ihn überlappen.
Bewegung nur über die Federn `--smooth`, `--snappy`, `--bouncy` in `app/style.css`. Listen mit `data-key` versehen, sonst springt der Übergang.
Nach jeder Änderung bei 1180 × 820 und 1180 × 750 ansehen.
