/* Übungskatalog, Trainingsplan, Alternativen und Progressionsleitern für zu Hause.
 * Gründe für Alternativen: G = Gerät belegt/fehlt, B = Beschwerden, S = Stagnation, A = Abwechslung.
 * Faktor = grobe Umrechnung des Arbeitsgewichts der Planübung auf die Alternative (für ein vorsichtiges Startgewicht).
 */
window.CATALOG = (function () {
  var EX = {
    /* Planübungen */
    kniebeuge: { n: "Kniebeuge (Langhantel/Multipresse)", t: "kg", leg: 1, m: "Kniebeuge" },
    bankdruecken: { n: "Bankdrücken", t: "kg", m: "Drücken horizontal" },
    latzug_breit: { n: "Latzug breit", t: "kg", m: "Ziehen vertikal" },
    rdl_kh: { n: "Rumän. Kreuzheben (Kurzhanteln)", t: "kg", leg: 1, m: "Hüftstreckung" },
    seitheben_kabel: { n: "Seitheben am Kabel", t: "kg", m: "Isolation Schulter" },
    trizeps_kabel: { n: "Trizepsdrücken Kabel", t: "kg", m: "Isolation Arme" },
    schulterdruecken_kh: { n: "Schulterdrücken (Kurzhanteln)", t: "kg", m: "Drücken vertikal", note: "Gewicht pro Hand" },
    rudern: { n: "Rudern vorgebeugt / Kabel sitzend", t: "kg", m: "Ziehen horizontal" },
    beinpresse: { n: "Beinpresse", t: "kg", leg: 1, m: "Kniebeuge" },
    beinbeuger_liegend: { n: "Beinbeuger liegend", t: "kg", leg: 1, m: "Hüftstreckung" },
    facepull: { n: "Face Pulls", t: "kg", m: "Ziehen horizontal" },
    curl_kh: { n: "Bizepscurls (Kurzhanteln)", t: "kg", m: "Isolation Arme" },
    waden: { n: "Wadenheben", t: "kg", leg: 1, m: "Isolation Beine" },
    kreuzheben: { n: "Kreuzheben (Trap-Bar/Langhantel)", t: "kg", leg: 1, m: "Hüftstreckung" },
    schraeg_kh: { n: "Schrägbankdrücken (Kurzhanteln)", t: "kg", m: "Drücken horizontal", note: "Gewicht pro Hand" },
    latzug_eng: { n: "Latzug eng", t: "kg", m: "Ziehen vertikal" },
    ausfall: { n: "Ausfallschritte / Split Squat", t: "kg", leg: 1, m: "Kniebeuge" },
    kabel_fly: { n: "Kabelziehen (Fly)", t: "kg", m: "Isolation Brust" },
    hammer: { n: "Hammercurls", t: "kg", m: "Isolation Arme" },
    plank: { n: "Plank", t: "time", m: "Rumpf" },

    /* Alternativen im Studio */
    goblet: { n: "Goblet Squat", t: "kg", leg: 1, note: "Eine Kurzhantel vor der Brust, aufrechter Oberkörper, schont den unteren Rücken" },
    hacken: { n: "Hackenschmidt-Kniebeuge", t: "kg", leg: 1, note: "Maschine mit Rückenlehne" },
    bulgarian: { n: "Bulgarian Split Squat (Kurzhanteln)", t: "kg", leg: 1, note: "Gewicht pro Hand, hinterer Fuß auf der Bank" },
    kh_bank: { n: "Kurzhantel-Bankdrücken", t: "kg", note: "Gewicht pro Hand, freie Bahn für die Schulter" },
    brustpresse: { n: "Brustpresse (Maschine)", t: "kg", note: "Geführte Bahn, ohne Partner sicher" },
    multi_bank: { n: "Bankdrücken Multipresse", t: "kg" },
    liegestuetz: { n: "Liegestütz", t: "bw", note: "Zusatzgewicht optional (Weste/Scheibe)" },
    klimmzug: { n: "Klimmzüge", t: "bw", note: "Zusatzgewicht optional, ohne Gewicht Feld leer lassen" },
    latzug_ug: { n: "Latzug Untergriff", t: "kg" },
    pullover: { n: "Kabel-Pullover (gestreckte Arme)", t: "kg", note: "Wenig Last auf Ellbogen und Bizeps" },
    rudermaschine: { n: "Rudermaschine", t: "kg" },
    hipthrust: { n: "Hip Thrust (Langhantel/Maschine)", t: "kg", leg: 1, note: "Hüftstreckung ohne Last auf dem unteren Rücken" },
    hyperext: { n: "45°-Hyperextension", t: "bw", leg: 1, note: "Zusatzgewicht optional (Scheibe vor der Brust)" },
    rdl_lh: { n: "Rumän. Kreuzheben (Langhantel)", t: "kg", leg: 1 },
    seitheben_kh: { n: "Seitheben Kurzhantel", t: "kg", note: "Gewicht pro Hand" },
    seitheben_masch: { n: "Seitheben Maschine", t: "kg", note: "Geführte Bahn, gut bei Schulterbeschwerden" },
    dips_masch: { n: "Dips-Maschine", t: "kg" },
    trizeps_ueberkopf: { n: "Trizeps über Kopf am Kabel", t: "kg", note: "Langer Trizepskopf in Dehnung, neuer Reiz" },
    french_kh: { n: "French Press (Kurzhanteln)", t: "kg", note: "Gewicht pro Hand" },
    schulterpresse: { n: "Schulterpresse (Maschine)", t: "kg" },
    landmine: { n: "Landmine Press einarmig", t: "kg", note: "Schräge Druckbahn, schont die Schulter; Gewicht = Scheiben auf der Stange" },
    arnold: { n: "Arnold Press", t: "kg", note: "Gewicht pro Hand" },
    kh_rudern: { n: "Kurzhantel-Rudern einarmig", t: "kg", note: "Gewicht pro Hand, Knie und Hand auf der Bank" },
    brust_rudern: { n: "Brustgestütztes Rudern", t: "kg", note: "Brust auf der Schrägbank, entlastet den unteren Rücken; Gewicht pro Hand" },
    beinstrecker: { n: "Beinstrecker", t: "kg", leg: 1 },
    beinbeuger_sitzend: { n: "Beinbeuger sitzend", t: "kg", leg: 1 },
    kabel_beinbeuger: { n: "Beinbeuger am Kabel stehend", t: "kg", leg: 1, note: "Gewicht pro Bein" },
    nordic: { n: "Nordic Curl assistiert", t: "bw", leg: 1, note: "Langsam ablassen, mit den Händen abfangen" },
    reverse_butterfly: { n: "Reverse Butterfly (Maschine)", t: "kg", note: "Geführt, schulterfreundlich" },
    reverse_fly_kh: { n: "Reverse Fly (Kurzhanteln)", t: "kg", note: "Gewicht pro Hand, Oberkörper vorgebeugt" },
    band_pullapart: { n: "Band Pull-Apart", t: "bw", note: "Mit Widerstandsband, nur Wiederholungen" },
    kabelcurl: { n: "Kabelcurl", t: "kg" },
    sz_curl: { n: "SZ-Curl", t: "kg" },
    masch_curl: { n: "Bizeps-Maschine", t: "kg", note: "Geführte Bahn, Ellbogen aufgelegt" },
    waden_presse: { n: "Wadenheben an der Beinpresse", t: "kg", leg: 1 },
    waden_sitzend: { n: "Wadenheben sitzend", t: "kg", leg: 1, note: "Betont den tiefen Wadenmuskel" },
    waden_einbeinig: { n: "Wadenheben einbeinig (Kurzhantel)", t: "kg", leg: 1, note: "Kurzhantel in einer Hand" },
    rackpull: { n: "Rack Pull", t: "kg", leg: 1, note: "Start ab Kniehöhe, weniger Last im unteren Rücken" },
    multi_schraeg: { n: "Schrägbankdrücken Multipresse", t: "kg" },
    lh_schraeg: { n: "Schrägbankdrücken Langhantel", t: "kg" },
    liegestuetz_erhoeht: { n: "Liegestütz Füße erhöht", t: "bw", note: "Betont die obere Brust" },
    splitsquat_multi: { n: "Split Squat Multipresse", t: "kg", leg: 1 },
    stepup: { n: "Step-ups (Kurzhanteln)", t: "kg", leg: 1, note: "Gewicht pro Hand, kniefreundlicher als Ausfallschritte" },
    butterfly: { n: "Butterfly-Maschine", t: "kg" },
    kh_fly: { n: "Kurzhantel-Fly", t: "kg", note: "Gewicht pro Hand, Arme leicht gebeugt" },
    kabel_fly_tief: { n: "Kabel-Fly von unten nach oben", t: "kg", note: "Betont die obere Brust" },
    kabelcurl_seil: { n: "Kabelcurl mit Seil", t: "kg" },
    reverse_curl: { n: "Reverse Curl (SZ)", t: "kg", note: "Obergriff, trainiert Unterarm mit" },
    bauchmaschine: { n: "Bauchmaschine", t: "kg" },
    deadbug: { n: "Dead Bug", t: "bw", note: "Wiederholungen pro Seite, unterer Rücken bleibt am Boden" },
    pallof: { n: "Pallof Press (Kabel)", t: "kg", note: "Gegen die Drehung halten, schont den Rücken" },
    seitstuetz: { n: "Seitstütz", t: "time", note: "Sekunden pro Seite" }
  };

  /* Progressionsleitern zu Hause: Stufe 1 ist die leichteste. */
  var LADDERS = {
    h_squat: { n: "Kniebeuge zu Hause", m: "Kniebeuge", t: "reps", start: 3, levels: [
      ["Kniebeuge auf den Stuhl", "Hinsetzen, kurz antippen, wieder aufstehen"],
      ["Kniebeuge frei", "Füße schulterbreit, Fersen bleiben am Boden"],
      ["Kniebeuge mit Rucksack", "Rucksack (8–15 kg Bücher oder Wasserflaschen) vor der Brust halten"],
      ["Kniebeuge mit Rucksack, Tempo 3-1-1", "3 s ablassen, 1 s unten halten, 1 s hoch"],
      ["Bulgarian Split Squat", "Hinterer Fuß auf dem Stuhl, Wiederholungen pro Seite"],
      ["Bulgarian Split Squat mit Rucksack", "Wiederholungen pro Seite"]
    ]},
    h_lunge: { n: "Split Squat zu Hause", m: "Kniebeuge", t: "reps", start: 2, levels: [
      ["Split Squat am Platz", "Hand an der Wand oder am Stuhl, pro Seite"],
      ["Ausfallschritt rückwärts", "Pro Seite, Oberkörper aufrecht"],
      ["Split Squat mit Rucksack", "Pro Seite"],
      ["Ausfallschritt rückwärts mit Rucksack", "Pro Seite"],
      ["Bulgarian Split Squat mit Rucksack", "Hinterer Fuß auf dem Stuhl, pro Seite"]
    ]},
    h_hinge: { n: "Hüftstreckung zu Hause", m: "Hüftstreckung", t: "reps", start: 2, levels: [
      ["Glute Bridge", "Rückenlage, Füße aufgestellt, Hüfte hoch, Po anspannen"],
      ["Hip Thrust am Sofa", "Schulterblätter auf der Sofakante, 1 s oben halten"],
      ["Einbeiniges Kreuzheben mit Rucksack", "Rucksack in der Hand, Rücken gerade, pro Seite"],
      ["Hip Thrust einbeinig", "Pro Seite"],
      ["Hip Thrust einbeinig mit Rucksack", "Rucksack auf der Hüfte, pro Seite"]
    ]},
    h_ham: { n: "Beinbeuger zu Hause", m: "Hüftstreckung", t: "reps", start: 2, levels: [
      ["Glute Bridge, Fersen weit vorn", "Spannung in der Oberschenkelrückseite"],
      ["Handtuch-Beincurl nur ablassen", "Rückenlage, Fersen auf Handtuch (glatter Boden), Hüfte hoch, Beine langsam strecken"],
      ["Handtuch-Beincurl beidbeinig", "Fersen zum Po ziehen und wieder strecken, Hüfte bleibt oben"],
      ["Handtuch-Beincurl einbeinig", "Pro Seite"],
      ["Nordic Curl nur ablassen", "Füße unter dem Sofa fixiert, Kissen unter die Knie, mit den Händen abfangen", "Erst ab Stufe 4 mit 12 sauberen Wiederholungen."]
    ]},
    h_push: { n: "Liegestütz zu Hause", m: "Drücken horizontal", t: "reps", start: 3, levels: [
      ["Liegestütz an der Tischkante", "Körper gerade wie ein Brett"],
      ["Liegestütz am Stuhl", "Stuhl an die Wand stellen, damit er nicht rutscht"],
      ["Liegestütz am Boden", "Ellbogen etwa 45° vom Körper"],
      ["Liegestütz Füße auf dem Stuhl", "Betont die obere Brust"],
      ["Liegestütz mit Rucksack", "Rucksack eng auf dem Rücken"],
      ["Archer-Liegestütz", "Ein Arm arbeitet, der andere stützt gestreckt, pro Seite"]
    ]},
    h_vpush: { n: "Schulterdrücken zu Hause", m: "Drücken vertikal", t: "reps", start: 2, levels: [
      ["Pike-Liegestütz, Hände auf dem Stuhl", "Hüfte hoch, Kopf zwischen die Hände"],
      ["Pike-Liegestütz am Boden", "Kopf Richtung Boden vor die Hände"],
      ["Pike-Liegestütz, Füße auf dem Stuhl", "Mehr Gewicht auf den Schultern"],
      ["Pike, Füße auf dem Stuhl, Tempo 3-1-1", "3 s ablassen, 1 s halten"],
      ["Handstand-Liegestütz an der Wand, nur ablassen", "Kissen unter den Kopf, langsam ablassen, mit den Füßen zurück", "Nur wenn Stufe 4 mit 10 sauberen Wiederholungen sitzt und du sicher in den Handstand an der Wand kommst."]
    ]},
    h_row: { n: "Rudern zu Hause", m: "Ziehen horizontal", t: "reps", start: 2, levels: [
      ["Rucksack-Rudern einarmig", "Eine Hand auf dem Stuhl, Rücken gerade, pro Seite"],
      ["Tisch-Rudern, Knie gebeugt", "Unter dem Tisch liegen, Tischkante greifen, Brust zur Kante ziehen", "Nur unter einem massiven Tisch, der nicht kippt. Vorher prüfen. Sonst bei Stufe 1 bleiben."],
      ["Tisch-Rudern, Beine gestreckt", "Körper gerade"],
      ["Tisch-Rudern, Füße auf dem Stuhl", "Körper waagerecht"],
      ["Tisch-Rudern, 2 s oben halten", "Schulterblätter zusammen"]
    ]},
    h_vpull: { n: "Latzug zu Hause", m: "Ziehen vertikal", t: "reps", start: 3, levels: [
      ["Y-T-W-Heben in Bauchlage", "Arme in Y-, T- und W-Form heben, je 1 Wdh. = Y+T+W"],
      ["Handtuch-Latzug", "Handtuch über Kopf straff auseinanderziehen, zur Brust ziehen, 3 s halten"],
      ["Tisch-Rudern weit, Knie gebeugt", "Weiter Griff, Ellbogen zur Seite", "Nur unter einem massiven Tisch."],
      ["Tisch-Rudern weit, Beine gestreckt", "Weiter Griff"],
      ["Tisch-Rudern weit, Füße erhöht", "Weiter Griff, Füße auf dem Stuhl"]
    ], hint: "Ohne Stange gibt es kein echtes Ziehen von oben. Diese Stufen trainieren den breiten Rückenmuskel so gut es zu Hause geht." },
    h_lateral: { n: "Seitheben zu Hause", m: "Isolation Schulter", t: "reps", start: 1, levels: [
      ["Seitheben mit Wasserflaschen", "Zwei 1,5-l-Flaschen, bis Schulterhöhe"],
      ["Seitheben einarmig mit Rucksack", "Rucksack am Griff, andere Hand am Stuhl, pro Seite"],
      ["Seitheben Flaschen, 3 s ablassen", "Langsam runter"],
      ["Seitheben Rucksack, 3 s ablassen", "Pro Seite"]
    ]},
    h_triceps: { n: "Trizeps zu Hause", m: "Isolation Arme", t: "reps", start: 2, levels: [
      ["Stuhl-Dips, Knie gebeugt", "Hände auf der Stuhlkante, Stuhl an der Wand", "Nur so tief, wie die Schulter schmerzfrei bleibt (Oberarm etwa waagerecht)."],
      ["Stuhl-Dips, Beine gestreckt", "Stuhl an der Wand"],
      ["Enge Liegestütz am Tisch", "Hände schulterbreit, Ellbogen am Körper"],
      ["Enge Liegestütz am Boden", "Ellbogen am Körper"],
      ["Stuhl-Dips, Füße auf zweitem Stuhl", "Beide Stühle sicher stellen"]
    ]},
    h_rear: { n: "Hintere Schulter zu Hause", m: "Ziehen horizontal", t: "reps", start: 1, levels: [
      ["Y-T-W-Heben in Bauchlage", "Daumen zeigen nach oben"],
      ["Reverse Fly mit Wasserflaschen", "Vorgebeugt, Arme seitlich heben"],
      ["Reverse Fly mit Flaschen, 2 s halten", "Oben Schulterblätter zusammen"],
      ["Tisch-Rudern zur Stirn", "Ellbogen hoch, Face-Pull-Bewegung", "Nur unter einem massiven Tisch."]
    ]},
    h_curl: { n: "Bizeps zu Hause", m: "Isolation Arme", t: "reps", start: 2, levels: [
      ["Curls mit Wasserflaschen", "Ellbogen am Körper"],
      ["Rucksack-Curls", "Rucksack am Griff oder an den Trägern"],
      ["Rucksack-Curls, 3 s ablassen", "Langsam runter"],
      ["Tisch-Rudern Untergriff, eng", "Handflächen zu dir, Ellbogen am Körper", "Nur unter einem massiven Tisch."]
    ]},
    h_calf: { n: "Wadenheben zu Hause", m: "Isolation Beine", t: "reps", start: 2, levels: [
      ["Wadenheben am Boden", "Beidbeinig, oben 1 s halten"],
      ["Wadenheben auf der Treppenstufe", "Fersen tief absenken, Hand am Geländer"],
      ["Wadenheben einbeinig auf der Stufe", "Pro Seite"],
      ["Einbeinig auf der Stufe mit Rucksack", "Pro Seite"],
      ["Einbeinig mit Rucksack, 2 s oben halten", "Pro Seite"]
    ]},
    h_fly: { n: "Brust-Fly zu Hause", m: "Isolation Brust", t: "reps", start: 2, levels: [
      ["Breite Liegestütz am Tisch", "Hände weiter als schulterbreit"],
      ["Breite Liegestütz am Boden", "Kontrolliert tief"],
      ["Handtuch-Fly auf den Knien", "Hände auf Handtüchern (glatter Boden), auseinander und zusammen gleiten", "Nur so weit, wie du sicher zurückkommst."],
      ["Handtuch-Fly lang", "Aus dem Liegestütz, kleiner Bewegungsweg"]
    ]},
    h_core: { n: "Rumpf zu Hause", m: "Rumpf", t: "time", start: 2, levels: [
      ["Unterarmstütz auf den Knien", "Körper gerade von Knie bis Kopf"],
      ["Unterarmstütz", "Po anspannen, nicht durchhängen"],
      ["Unterarmstütz mit Beinheben", "Abwechselnd ein Bein kurz anheben"],
      ["Body Saw", "Füße auf dem Handtuch, Körper vor und zurück schieben"],
      ["Unterarmstütz mit maximaler Spannung", "Ellbogen Richtung Füße ziehen, 10–20 s reichen"]
    ]}
  };

  var PLAN = {
    A: { name: "Beine + Druck", ex: [
      { id: "kniebeuge", b: 4, reps: "6–10", rest: "2–3 Min.", home: "h_squat", alts: [["beinpresse", 2.0, "GBA"], ["goblet", 0.4, "GBA"], ["hacken", 1.2, "GSA"], ["bulgarian", 0.25, "SA"]] },
      { id: "bankdruecken", b: 4, reps: "6–10", rest: "2–3 Min.", home: "h_push", alts: [["kh_bank", 0.35, "GBSA"], ["brustpresse", 0.9, "GBA"], ["multi_bank", 0.9, "GA"], ["liegestuetz", null, "GA"]] },
      { id: "latzug_breit", b: 3, reps: "8–12", rest: "2 Min.", home: "h_vpull", alts: [["latzug_ug", 1.0, "SA"], ["klimmzug", null, "GSA"], ["pullover", 0.35, "BA"], ["rudermaschine", 0.9, "G"]] },
      { id: "rdl_kh", b: 3, reps: "8–12", rest: "2 Min.", home: "h_hinge", alts: [["hipthrust", 1.2, "BSA"], ["beinbeuger_liegend", 0.5, "GB"], ["hyperext", null, "GA"], ["rdl_lh", 1.0, "SA"]] },
      { id: "seitheben_kabel", b: 3, reps: "12–15", rest: "60–90 Sek.", home: "h_lateral", alts: [["seitheben_kh", 1.0, "GA"], ["seitheben_masch", 2.0, "GBA"]] },
      { id: "trizeps_kabel", b: 3, reps: "10–15", rest: "60–90 Sek.", home: "h_triceps", alts: [["dips_masch", 1.5, "GA"], ["trizeps_ueberkopf", 0.6, "SA"], ["french_kh", 0.25, "GA"]] }
    ]},
    B: { name: "Schulter + Zug", ex: [
      { id: "schulterdruecken_kh", b: 4, reps: "6–10", rest: "2 Min.", home: "h_vpush", alts: [["schulterpresse", 1.6, "GA"], ["landmine", 1.0, "BA"], ["arnold", 0.85, "SA"]] },
      { id: "rudern", b: 4, reps: "8–12", rest: "2 Min.", home: "h_row", alts: [["rudermaschine", 1.0, "GA"], ["kh_rudern", 0.35, "GSA"], ["brust_rudern", 0.3, "BA"]] },
      { id: "beinpresse", b: 3, reps: "8–12", rest: "2 Min.", home: "h_squat", alts: [["hacken", 0.6, "GA"], ["kniebeuge", 0.35, "SA"], ["goblet", 0.15, "GBA"], ["beinstrecker", 0.35, "G"]] },
      { id: "beinbeuger_liegend", b: 3, reps: "10–12", rest: "90 Sek.", home: "h_ham", alts: [["beinbeuger_sitzend", 1.1, "GA"], ["kabel_beinbeuger", 0.4, "GA"], ["nordic", null, "SA"]] },
      { id: "facepull", b: 3, reps: "12–15", rest: "60 Sek.", home: "h_rear", alts: [["reverse_butterfly", 1.0, "GBA"], ["reverse_fly_kh", 0.2, "GA"], ["band_pullapart", null, "GA"]] },
      { id: "curl_kh", b: 3, reps: "8–12", rest: "60–90 Sek.", home: "h_curl", alts: [["kabelcurl", 1.6, "GA"], ["sz_curl", 1.6, "SA"], ["masch_curl", 1.5, "GBA"]] },
      { id: "waden", b: 3, reps: "10–15", rest: "60 Sek.", home: "h_calf", alts: [["waden_presse", 1.2, "GA"], ["waden_sitzend", 0.5, "SA"], ["waden_einbeinig", 0.2, "GA"]] }
    ]},
    C: { name: "Ganzkörper Kraft", ex: [
      { id: "kreuzheben", b: 3, reps: "5–8", rest: "3 Min.", home: "h_hinge", alts: [["rackpull", 1.1, "BSA"], ["hipthrust", 1.0, "GBA"], ["rdl_lh", 0.75, "GSA"]] },
      { id: "schraeg_kh", b: 3, reps: "8–12", rest: "2 Min.", home: "h_push", alts: [["multi_schraeg", 1.6, "GA"], ["lh_schraeg", 1.6, "SA"], ["liegestuetz_erhoeht", null, "GA"]] },
      { id: "latzug_eng", b: 3, reps: "6–12", rest: "2 Min.", home: "h_vpull", bwAlt: "klimmzug", alts: [["klimmzug", null, "SA"], ["latzug_ug", 1.0, "GA"], ["pullover", 0.35, "BA"], ["rudermaschine", 0.9, "G"]] },
      { id: "ausfall", b: 3, reps: "8–10 pro Seite", rest: "90 Sek.", home: "h_lunge", alts: [["stepup", 0.4, "GBA"], ["splitsquat_multi", 1.2, "SA"], ["goblet", 0.5, "GA"], ["beinstrecker", 0.8, "G"]] },
      { id: "kabel_fly", b: 3, reps: "12–15", rest: "60 Sek.", home: "h_fly", alts: [["butterfly", 2.0, "GA"], ["kh_fly", 0.6, "SA"], ["kabel_fly_tief", 1.0, "A"]] },
      { id: "hammer", b: 3, reps: "10–12", rest: "60 Sek.", home: "h_curl", alts: [["kabelcurl_seil", 1.6, "GA"], ["curl_kh", 0.9, "SA"], ["reverse_curl", 1.3, "A"]] },
      { id: "plank", b: 3, reps: "30–45 Sek.", rest: "60 Sek.", home: "h_core", alts: [["seitstuetz", null, "A"], ["deadbug", null, "BA"], ["pallof", null, "BA"], ["bauchmaschine", null, "G"]] }
    ]}
  };

  var WHY = { G: "Gerät belegt", B: "Beschwerden", S: "Stagnation", A: "Abwechslung" };
  return { EX: EX, LADDERS: LADDERS, PLAN: PLAN, WHY: WHY };
})();
