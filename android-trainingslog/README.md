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
- **Daten:** Sicherung als JSON-Datei, Laden, Woche als Text teilen, Übernahme von Daten aus dem
  ursprünglichen Web-Artefakt, Hell/Dunkel.

Alle Daten bleiben auf dem Gerät (`state.json` im App-Speicher).

## Installieren

`release/Trainingslog-1.1.apk` aufs Handy laden und öffnen (Installation aus unbekannten Quellen erlauben).

## Bauen

```bash
echo "sdk.dir=/pfad/zum/android-sdk" > local.properties
./gradlew assembleRelease   # -> app/build/outputs/apk/release/app-release.apk
```

Die Oberfläche liegt in `app/src/main/assets/` (HTML/CSS/JS), die native Hülle in
`app/src/main/java/de/trainingslog/app/MainActivity.java`. Signiert wird mit dem mitgelieferten
Debug-Schlüssel (`app/debug.keystore`, Passwort `android`), damit Updates über die installierte App
installiert werden können. Für eine Veröffentlichung im Play Store einen eigenen Schlüssel verwenden.
