# Trainingslog (Android)

Android-App zum 10-Wochen-Wiedereinstiegsplan (3 Einheiten/Woche, Tage A/B/C).

## Funktionen

- **Training:** jeder Satz einzeln mit kg und Wiederholungen (bzw. Sekunden), Haken pro Satz,
  Sätze hinzufügen/entfernen, Gefühl pro Übung (leicht/passend/schwer), Aufwärmen und Cardio abhaken.
  Leere Felder zeigen den Vorschlag; der Haken übernimmt ihn. Nach jedem Satz startet ein Pausen-Timer
  (Pausenzeit aus dem Plan, vibriert am Ende).
- **Fortschritt:** Kennzahlen, Volumen pro Woche, Verlauf je Übung (geschätztes 1RM nach Epley),
  Körpergewicht mit Trend, Bestwerte je Übung.
- **Empfehlungen:** nächste Einheit mit Gewichten pro Übung (doppelte Progression: oberes Ende in allen
  Sätzen → +2,5 kg / Beine +5 kg; zweimal unter dem unteren Ende → −10 %; Deload in Woche 10),
  Hinweise zu Leistungsabfall, Stagnation, Pausen, Cardio, Protein und Abnehmtempo.
- **Übung wechseln (seit 1.2):** Zu jeder Planübung 2–4 Alternativen nach Bewegungsmuster, markiert mit
  dem Grund (Gerät belegt, Beschwerden, Stagnation, Abwechslung). Vorsichtiges Startgewicht aus der Planübung
  (Faktor × 90 %). Sätze werden unter der tatsächlich gemachten Übung gespeichert. Die App schlägt selbst eine
  Alternative vor, wenn Beschwerden gemeldet wurden, zweimal „schwer“ kam oder eine Übung seit 3 Einheiten stagniert.
- **Zuhause ohne Geräte (seit 1.2):** Schalter pro Einheit oder dauerhaft. Jede Übung hat eine Stufenleiter
  mit Stuhl, Tisch, Rucksack und Handtuch; erfasst wird Stufe + Wiederholungen/Sekunden. Steigerung: oberes Ende in
  allen Sätzen mit Reserve → nächste Stufe, sonst +1 Wiederholung.
- **Übersicht (seit 1.3):** nächste Einheit, Wochenziel (3 Einheiten), Trainingswochen in Folge, Zyklusfortschritt,
  neueste Bestwerte, Tipp des Tages.
- **Beschreibungen (seit 1.3):** Tipp auf den Übungsnamen öffnet Muskeln, Start, Ausführung, Fehler, Tipps und eigene Notiz,
  für alle Studioübungen und jede Home-Stufe. Alle Texte: [UEBUNGEN.md](UEBUNGEN.md).
- **Fortschritt (seit 1.3):** zusätzlich Sätze pro Muskelgruppe mit Richtwert, Gleichgewicht (Drücken/Ziehen, Knie/Hüfte),
  Körpergewicht als 7-Tage-Mittel, Umfänge, Kalender, Monats- und Zyklus-Rückblick.
- **Abwechslung (seit 1.3):** Hauptübungen bleiben; für Zubehör nach 4 Einheiten ein Wechselvorschlag (höchstens 2 pro Einheit).
  Plan anpassen (tauschen, Sätze, ergänzen, entfernen) gilt ab der aktuellen Woche. Neuer Zyklus mit 95 % der Gewichte vor dem Deload.
- **Hilfen (seit 1.3):** Aufwärm-, Scheiben- und 1RM-Rechner, Begriffe, Fragen, Ernährung, „Wenig Zeit“ (ca. 30 Min.),
  Pausen-Alarm bei gesperrtem Bildschirm, Trainings-Erinnerungen (standardmäßig aus), +/−-Tasten.
- **Fotos (seit 1.4, optional):** aufnehmen oder aus der Galerie, Ansicht vorn/Seite/hinten, zwei Fotos vergleichen.
  Liegen nur im privaten App-Speicher: nicht in der Galerie, nicht in der Google-Sicherung, ohne Aufnahmeort.
  „Mit Fotos sichern (ZIP)“ nimmt sie auf ein neues Handy mit.
- **Health Connect (seit 1.4, optional, ab Android 14):** sendet fertige Einheiten und Körpergewicht, übernimmt Gewicht
  anderer Apps aus den letzten 30 Tagen. Eigene Einträge haben Vorrang. Standardmäßig aus. „Dort löschen“ entfernt
  ausschließlich Einträge dieser App.
- **Daten:** CSV-Export, automatische Sicherungen, Sicherung als JSON-Datei, Laden, Woche als Text teilen, Übernahme von Daten aus dem
  ursprünglichen Web-Artefakt, Hell/Dunkel.

Alle Daten bleiben auf dem Gerät (`state.json` im App-Speicher). Die App hat kein Internet-Recht.

## Übungen

| Tag | Planübung | Muster | Alternativen im Studio (Grund) | Zuhause: Stufenleiter (Start) |
|---|---|---|---|---|
| A | Kniebeuge (Langhantel/Multipresse) | Kniebeuge | Beinpresse (Gerät belegt, Beschwerden, Abwechslung)<br>Goblet Squat (Gerät belegt, Beschwerden, Abwechslung)<br>Hackenschmidt-Kniebeuge (Gerät belegt, Stagnation, Abwechslung)<br>Bulgarian Split Squat (Kurzhanteln) (Stagnation, Abwechslung) | 1. Kniebeuge auf den Stuhl<br>2. Kniebeuge frei<br>3. Kniebeuge mit Rucksack<br>4. Kniebeuge mit Rucksack, Tempo 3-1-1<br>5. Bulgarian Split Squat<br>6. Bulgarian Split Squat mit Rucksack (Start 3) |
| A | Bankdrücken | Drücken horizontal | Kurzhantel-Bankdrücken (Gerät belegt, Beschwerden, Stagnation, Abwechslung)<br>Brustpresse (Maschine) (Gerät belegt, Beschwerden, Abwechslung)<br>Bankdrücken Multipresse (Gerät belegt, Abwechslung)<br>Liegestütz (Gerät belegt, Abwechslung) | 1. Liegestütz an der Tischkante<br>2. Liegestütz am Stuhl<br>3. Liegestütz am Boden<br>4. Liegestütz Füße auf dem Stuhl<br>5. Liegestütz mit Rucksack<br>6. Archer-Liegestütz (Start 3) |
| A | Latzug breit | Ziehen vertikal | Latzug Untergriff (Stagnation, Abwechslung)<br>Klimmzüge (Gerät belegt, Stagnation, Abwechslung)<br>Kabel-Pullover (gestreckte Arme) (Beschwerden, Abwechslung)<br>Rudermaschine (Gerät belegt) | 1. Y-T-W-Heben in Bauchlage<br>2. Handtuch-Latzug<br>3. Tisch-Rudern weit, Knie gebeugt<br>4. Tisch-Rudern weit, Beine gestreckt<br>5. Tisch-Rudern weit, Füße erhöht (Start 3) |
| A | Rumän. Kreuzheben (Kurzhanteln) | Hüftstreckung | Hip Thrust (Langhantel/Maschine) (Beschwerden, Stagnation, Abwechslung)<br>Beinbeuger liegend (Gerät belegt, Beschwerden)<br>45°-Hyperextension (Gerät belegt, Abwechslung)<br>Rumän. Kreuzheben (Langhantel) (Stagnation, Abwechslung) | 1. Glute Bridge<br>2. Hip Thrust am Sofa<br>3. Einbeiniges Kreuzheben mit Rucksack<br>4. Hip Thrust einbeinig<br>5. Hip Thrust einbeinig mit Rucksack (Start 2) |
| A | Seitheben am Kabel | Isolation Schulter | Seitheben Kurzhantel (Gerät belegt, Abwechslung)<br>Seitheben Maschine (Gerät belegt, Beschwerden, Abwechslung) | 1. Seitheben mit Wasserflaschen<br>2. Seitheben einarmig mit Rucksack<br>3. Seitheben Flaschen, 3 s ablassen<br>4. Seitheben Rucksack, 3 s ablassen (Start 1) |
| A | Trizepsdrücken Kabel | Isolation Arme | Dips-Maschine (Gerät belegt, Abwechslung)<br>Trizeps über Kopf am Kabel (Stagnation, Abwechslung)<br>French Press (Kurzhanteln) (Gerät belegt, Abwechslung) | 1. Stuhl-Dips, Knie gebeugt<br>2. Stuhl-Dips, Beine gestreckt<br>3. Enge Liegestütz am Tisch<br>4. Enge Liegestütz am Boden<br>5. Stuhl-Dips, Füße auf zweitem Stuhl (Start 2) |
| B | Schulterdrücken (Kurzhanteln) | Drücken vertikal | Schulterpresse (Maschine) (Gerät belegt, Abwechslung)<br>Landmine Press einarmig (Beschwerden, Abwechslung)<br>Arnold Press (Stagnation, Abwechslung) | 1. Pike-Liegestütz, Hände auf dem Stuhl<br>2. Pike-Liegestütz am Boden<br>3. Pike-Liegestütz, Füße auf dem Stuhl<br>4. Pike, Füße auf dem Stuhl, Tempo 3-1-1<br>5. Handstand-Liegestütz an der Wand, nur ablassen (Start 2) |
| B | Rudern vorgebeugt / Kabel sitzend | Ziehen horizontal | Rudermaschine (Gerät belegt, Abwechslung)<br>Kurzhantel-Rudern einarmig (Gerät belegt, Stagnation, Abwechslung)<br>Brustgestütztes Rudern (Beschwerden, Abwechslung) | 1. Rucksack-Rudern einarmig<br>2. Tisch-Rudern, Knie gebeugt<br>3. Tisch-Rudern, Beine gestreckt<br>4. Tisch-Rudern, Füße auf dem Stuhl<br>5. Tisch-Rudern, 2 s oben halten (Start 2) |
| B | Beinpresse | Kniebeuge | Hackenschmidt-Kniebeuge (Gerät belegt, Abwechslung)<br>Kniebeuge (Langhantel/Multipresse) (Stagnation, Abwechslung)<br>Goblet Squat (Gerät belegt, Beschwerden, Abwechslung)<br>Beinstrecker (Gerät belegt) | 1. Kniebeuge auf den Stuhl<br>2. Kniebeuge frei<br>3. Kniebeuge mit Rucksack<br>4. Kniebeuge mit Rucksack, Tempo 3-1-1<br>5. Bulgarian Split Squat<br>6. Bulgarian Split Squat mit Rucksack (Start 3) |
| B | Beinbeuger liegend | Hüftstreckung | Beinbeuger sitzend (Gerät belegt, Abwechslung)<br>Beinbeuger am Kabel stehend (Gerät belegt, Abwechslung)<br>Nordic Curl assistiert (Stagnation, Abwechslung) | 1. Glute Bridge, Fersen weit vorn<br>2. Handtuch-Beincurl nur ablassen<br>3. Handtuch-Beincurl beidbeinig<br>4. Handtuch-Beincurl einbeinig<br>5. Nordic Curl nur ablassen (Start 2) |
| B | Face Pulls | Ziehen horizontal | Reverse Butterfly (Maschine) (Gerät belegt, Beschwerden, Abwechslung)<br>Reverse Fly (Kurzhanteln) (Gerät belegt, Abwechslung)<br>Band Pull-Apart (Gerät belegt, Abwechslung) | 1. Y-T-W-Heben in Bauchlage<br>2. Reverse Fly mit Wasserflaschen<br>3. Reverse Fly mit Flaschen, 2 s halten<br>4. Tisch-Rudern zur Stirn (Start 1) |
| B | Bizepscurls (Kurzhanteln) | Isolation Arme | Kabelcurl (Gerät belegt, Abwechslung)<br>SZ-Curl (Stagnation, Abwechslung)<br>Bizeps-Maschine (Gerät belegt, Beschwerden, Abwechslung) | 1. Curls mit Wasserflaschen<br>2. Rucksack-Curls<br>3. Rucksack-Curls, 3 s ablassen<br>4. Tisch-Rudern Untergriff, eng (Start 2) |
| B | Wadenheben | Isolation Beine | Wadenheben an der Beinpresse (Gerät belegt, Abwechslung)<br>Wadenheben sitzend (Stagnation, Abwechslung)<br>Wadenheben einbeinig (Kurzhantel) (Gerät belegt, Abwechslung) | 1. Wadenheben am Boden<br>2. Wadenheben auf der Treppenstufe<br>3. Wadenheben einbeinig auf der Stufe<br>4. Einbeinig auf der Stufe mit Rucksack<br>5. Einbeinig mit Rucksack, 2 s oben halten (Start 2) |
| C | Kreuzheben (Trap-Bar/Langhantel) | Hüftstreckung | Rack Pull (Beschwerden, Stagnation, Abwechslung)<br>Hip Thrust (Langhantel/Maschine) (Gerät belegt, Beschwerden, Abwechslung)<br>Rumän. Kreuzheben (Langhantel) (Gerät belegt, Stagnation, Abwechslung) | 1. Glute Bridge<br>2. Hip Thrust am Sofa<br>3. Einbeiniges Kreuzheben mit Rucksack<br>4. Hip Thrust einbeinig<br>5. Hip Thrust einbeinig mit Rucksack (Start 2) |
| C | Schrägbankdrücken (Kurzhanteln) | Drücken horizontal | Schrägbankdrücken Multipresse (Gerät belegt, Abwechslung)<br>Schrägbankdrücken Langhantel (Stagnation, Abwechslung)<br>Liegestütz Füße erhöht (Gerät belegt, Abwechslung) | 1. Liegestütz an der Tischkante<br>2. Liegestütz am Stuhl<br>3. Liegestütz am Boden<br>4. Liegestütz Füße auf dem Stuhl<br>5. Liegestütz mit Rucksack<br>6. Archer-Liegestütz (Start 3) |
| C | Latzug eng | Ziehen vertikal | Klimmzüge (Stagnation, Abwechslung)<br>Latzug Untergriff (Gerät belegt, Abwechslung)<br>Kabel-Pullover (gestreckte Arme) (Beschwerden, Abwechslung)<br>Rudermaschine (Gerät belegt) | 1. Y-T-W-Heben in Bauchlage<br>2. Handtuch-Latzug<br>3. Tisch-Rudern weit, Knie gebeugt<br>4. Tisch-Rudern weit, Beine gestreckt<br>5. Tisch-Rudern weit, Füße erhöht (Start 3) |
| C | Ausfallschritte / Split Squat | Kniebeuge | Step-ups (Kurzhanteln) (Gerät belegt, Beschwerden, Abwechslung)<br>Split Squat Multipresse (Stagnation, Abwechslung)<br>Goblet Squat (Gerät belegt, Abwechslung)<br>Beinstrecker (Gerät belegt) | 1. Split Squat am Platz<br>2. Ausfallschritt rückwärts<br>3. Split Squat mit Rucksack<br>4. Ausfallschritt rückwärts mit Rucksack<br>5. Bulgarian Split Squat mit Rucksack (Start 2) |
| C | Kabelziehen (Fly) | Isolation Brust | Butterfly-Maschine (Gerät belegt, Abwechslung)<br>Kurzhantel-Fly (Stagnation, Abwechslung)<br>Kabel-Fly von unten nach oben (Abwechslung) | 1. Breite Liegestütz am Tisch<br>2. Breite Liegestütz am Boden<br>3. Handtuch-Fly auf den Knien<br>4. Handtuch-Fly lang (Start 2) |
| C | Hammercurls | Isolation Arme | Kabelcurl mit Seil (Gerät belegt, Abwechslung)<br>Bizepscurls (Kurzhanteln) (Stagnation, Abwechslung)<br>Reverse Curl (SZ) (Abwechslung) | 1. Curls mit Wasserflaschen<br>2. Rucksack-Curls<br>3. Rucksack-Curls, 3 s ablassen<br>4. Tisch-Rudern Untergriff, eng (Start 2) |
| C | Plank | Rumpf | Seitstütz (Abwechslung)<br>Dead Bug (Beschwerden, Abwechslung)<br>Pallof Press (Kabel) (Beschwerden, Abwechslung)<br>Bauchmaschine (Gerät belegt) | 1. Unterarmstütz auf den Knien<br>2. Unterarmstütz<br>3. Unterarmstütz mit Beinheben<br>4. Body Saw<br>5. Unterarmstütz mit maximaler Spannung (Start 2) |

Faktoren für das Startgewicht stehen in `app/src/main/assets/catalog.js`.

## Datenformat (Version 4)

Format 4 = Format 3 plus neue Felder. Kein vorhandenes Feld ändert Namen oder Bedeutung. Beispiel (Werte erfunden):

```text
vorher  { "v": 3, "logs": { "2-A-1": {…} }, "body": […] }
nachher { "v": 4, "logs": { "2-A-1": {…} }, "body": […],      unverändert
          "cycle": 1, "cycles": [],                           laufender Zyklus, archivierte Zyklen (logs, dates, … je Zyklus)
          "notes": { "2-A": "Knie warm machen" },             Notiz je Einheit
          "exNotes": { "beinpresse": "Sitz 4" },              Notiz je Übung
          "short": { "2-A": true },                           kurze Einheit
          "planEdit": { "A-4": [ { "from": 5, "ds": 1, "off": false } ] },   ab Woche 5 ein Satz mehr
          "planAdd": { "A": [ { "id": "waden_sitzend", "b": 3, "from": 5, … } ] },
          "rot": {}, "meas": [ { "date": "2026-01-05", "waist": 90 } ],
          "set": {…}, "remind": {…}, "seen": "1.3", "lastExport": "" }
```

Version 1.4 bleibt bei Format 4 und ergänzt drei Felder (Werte erfunden):

```text
"photos": [ { "id": "1767600000000", "date": "2026-01-05", "pose": "vorn" } ],   Bild: files/photos/<id>.jpg
"times": { "5-A": [1767600000000, 1767603000000] },                              Beginn, Ende aus den Haken
"hc": { "on": false, "sent": {}, "skip": {} }                                    Abgleichstand Health Connect
```

Übernommene Gewichte tragen `"hc": true` und werden nicht zurückgeschickt. Trainings gehen nur mit echter Uhrzeit an
Health Connect, Einheiten von vor 1.4 daher nicht.

Vor der Migration entsteht `backup-v3.json`. Weitere automatische Sicherungen: vor Zykluswechsel, vor dem Wiederherstellen
oder Laden und einmal pro Woche. Unbekannte Felder bleiben erhalten.

### Grundlage: Format 3

```json
{
  "v": 3,
  "logs": {
    "4-A-1": { "ex": "kh_bank", "sets": [ { "kg": "25", "reps": "8", "done": true, "ex": "kh_bank" } ] },
    "5-B-0": { "lvl": 3, "sets": [ { "reps": "10", "done": true, "ex": "home:h_vpush", "lvl": 3 } ] }
  },
  "feel": { "4-A-1": 2 }, "pain": {}, "pref": { "A-1": "kh_bank" },
  "homeSess": { "5-B": true }, "homeDefault": false
}
```

Der Schlüssel `Woche-Tag-Index` ist die Position im Plan (Zuordnung zur Planübung). `ex` am Satz ist die tatsächlich
gemachte Übung. Fehlt es (Format 2), gilt die Planübung im Studio.

Migration 2 → 3 (`migrate()` in `app.js`), Beispiel (Werte erfunden):

```text
vorher  "1-C-2": { "sets": [ { "kg": "0",  "reps": "5",  "done": true } ] }
nachher "1-C-2": { "sets": [ { "kg": "",   "reps": "5",  "done": true, "ex": "klimmzug" } ] }
vorher  "4-C-2": { "sets": [ { "kg": "60", "reps": "10", "done": true } ] }
nachher "4-C-2": { "sets": [ { "kg": "60", "reps": "10", "done": true, "ex": "latzug_eng" } ] }
```

Vor der Migration speichert die App den alten Stand als `backup-v2.json` und bietet unter „Daten“ die
Wiederherstellung an. Die Migration ist idempotent: Mehrfaches Ausführen ändert nichts.

## Installieren

`release/Trainingslog-1.4.apk` aufs Handy laden und öffnen (Installation aus unbekannten Quellen erlauben).

## Bauen

```bash
echo "sdk.dir=/pfad/zum/android-sdk" > local.properties
./gradlew assembleRelease   # -> app/build/outputs/apk/release/app-release.apk
```

Die Oberfläche liegt in `app/src/main/assets/` (HTML/CSS/JS), die native Hülle in
`app/src/main/java/de/trainingslog/app/` (`MainActivity.java`, `Alarms.java`, `Photos.java`, `CaptureProvider.java`, `Health.java`). Signiert wird mit dem mitgelieferten
Debug-Schlüssel (`app/debug.keystore`, Passwort `android`), damit Updates über die installierte App
installiert werden können. Für eine Veröffentlichung im Play Store einen eigenen Schlüssel verwenden.

## Gerätetest

`app/src/androidTest/` prüft Fotos und Health Connect auf einem Emulator mit Android 14 oder neuer.
Aufruf steht am Anfang von `SelfTest.java`. Er schreibt und löscht echte Einträge, also nicht auf dem eigenen Handy starten.
