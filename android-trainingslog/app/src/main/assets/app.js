(function () {
  "use strict";

  var C = window.CATALOG, G = window.GUIDE, EX = C.EX, LADDERS = C.LADDERS, PLAN = C.PLAN, WHY = C.WHY;
  /* Zielwerte Woche 3: [kg, Wdh. bzw. Sek., Hinweis] */
  var TARGETS3 = {
    A: [["45", "8–10"], ["80", "8"], ["110", "10–12"], ["80", "10–12"], ["15", "12"], ["40", "10–12"]],
    B: [["25", "8"], ["105", "10"], ["150", "10–12"], ["20", "12"], ["50", "14–15"], ["17,5", "8–10"], ["100", "12–15"]],
    C: [["80", "6–8"], ["30", "8–10"], [null, "6–10", "Latzug eng statt Klimmzüge, mit Gewicht"], ["45", "8"], ["17,5–20", "12"], ["15", "12"], [null, "60"]]
  };
  var DAYS = ["A", "B", "C"], WEEKS = 10, VERSION = 4;
  var STORE = "trainingslog-app-v2";
  /* Hauptübungen bleiben über den Block gleich; bei wenig Zeit bleiben die ersten drei Positionen */
  var MAIN = { "A-0": 1, "A-1": 1, "B-0": 1, "B-1": 1, "C-0": 1 }, SHORT_N = 3;
  var PT = { k: "Kniebeuge", h: "Hüftstreckung", p: "Drücken", z: "Ziehen", i: "Isolation", c: "Rumpf" };
  var FEEL = { 1: "leicht", 2: "passend", 3: "schwer" };
  var APP_VERSION = "1.4";

  var bridge = window.AndroidBridge || null;
  var S = blank();
  var sysDark = false;

  function blank() {
    return { v: VERSION, week: 1, day: "A", tab: "train", logs: {}, feel: {}, pain: {}, dates: {}, body: [],
      pref: {}, homeSess: {}, homeDefault: false, theme: "auto", pick: "", seeded: false, t: 0,
      /* seit Format 4, alles zusätzlich */
      cycle: 1, cycles: [], notes: {}, exNotes: {}, short: {}, planEdit: {}, planAdd: {}, rot: {}, meas: [],
      set: { keepOn: true, bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] },
      remind: { on: false, days: [1, 3, 5], time: "17:00" }, seen: "", lastExport: "", asked: false,
      /* seit 1.4: Fotos (Dateien liegen getrennt), Trainingszeiten [Beginn, Ende] je Einheit, Health Connect */
      photos: [], times: {}, hc: { on: false, sent: {}, skip: {}, last: "", err: "" } };
  }
  /* Lesezugriffe gehen auf den laufenden Zyklus oder, innerhalb von within(), auf einen archivierten */
  var ctx = null;
  function D() { return ctx || S; }
  function within(c, fn) { var o = ctx; ctx = c; try { return fn(); } finally { ctx = o; } }
  function eachCycle(fn) { S.cycles.concat([null]).forEach(function (c) { within(c, function () { fn(c ? c.n : S.cycle, !c); }); }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function $(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(v) { if (v == null || v === "") return null; var n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : null; }
  function fmt(n, d) { if (n == null) return "–"; return n.toLocaleString("de-DE", { maximumFractionDigits: d == null ? 1 : d }); }
  function round(x, step) { return Math.round(x / step) * step; }
  function roundKg(x) { return x >= 20 ? round(x, 2.5) : Math.max(1, Math.round(x)); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function dateDe(iso) { if (!iso) return ""; var p = iso.split("-"); return p[2] + "." + p[1] + "."; }
  function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }

  /* ---------- Plan- und Übungshilfen ---------- */
  function key(w, d, i) { return w + "-" + d + "-" + i; }
  function altsFor(id) {
    var out = null, g = G.EX[id];
    DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (sl) { if (!out && sl.id === id) out = sl.alts; }); });
    if (out) return out;
    return Object.keys(EX).filter(function (x) { return x !== id && G.EX[x].p[0] === g.p[0] && G.EX[x].pt === g.pt; }).slice(0, 5).map(function (x) { return [x, null, "GA"]; });
  }
  /* Planpositionen eines Tages; ergänzte Übungen hängen hinten an, damit die Schlüssel stabil bleiben */
  function slots(d) {
    var add = D().planAdd && D().planAdd[d];
    if (!add || !add.length) return PLAN[d].ex;
    return PLAN[d].ex.concat(add.map(function (a) { return { id: a.id, b: a.b, reps: a.reps, rest: a.rest, home: a.home, from: a.from, added: true, alts: altsFor(a.id) }; }));
  }
  function slot(d, i) { return slots(d)[i]; }
  function isMain(d, i) { return !!MAIN[d + "-" + i]; }
  function cfg(w, d, i) { var r = { ds: 0, off: false }; ((D().planEdit || {})[d + "-" + i] || []).forEach(function (e) { if (e.from <= w) r = e; }); return r; }
  function isShort(w, d) { return !!(D().short && D().short[w + "-" + d]); }
  function visible(w, d, i) {
    if (sets(w, d, i).some(logged)) return true;
    var sl = slot(d, i);
    if (cfg(w, d, i).off || (sl.added && sl.from > w)) return false;
    return !(isShort(w, d) && i >= SHORT_N);
  }
  function planId(d, i) { return slot(d, i).id; }
  function isLadder(id) { return String(id).indexOf("home:") === 0; }
  function ladderOf(id) { return LADDERS[String(id).slice(5)]; }
  function info(id) {
    if (isLadder(id)) { var L = ladderOf(id); return { n: L.n, t: L.t === "time" ? "lvlt" : "lvl", m: L.m, ladder: L }; }
    return EX[id] || { n: id, t: "kg" };
  }
  function name(id) { return info(id).n; }
  function isTime(id) { var t = info(id).t; return t === "time" || t === "lvlt"; }
  function range(sl) { var m = String(sl.reps).match(/\d+/g) || []; var lo = +m[0] || 0; return { lo: lo, hi: +m[m.length - 1] || lo }; }
  function rangeFor(sl, id) {
    var r = range(sl);
    if (!isLadder(id)) return r;
    /* Ohne Gewicht sind die Stufen grob, daher etwas breitere Spanne */
    if (isTime(id)) return { lo: Math.max(r.lo, 30), hi: Math.max(r.hi, 60) };
    return { lo: Math.max(r.lo, 8), hi: Math.max(r.hi, 15) };
  }
  function repsText(sl, id) { var r = rangeFor(sl, id); return r.lo + "–" + r.hi + (isTime(id) ? " Sek." : / pro Seite/.test(sl.reps) ? " pro Seite" : ""); }
  function restSec(sl) { var n = parseInt(sl.rest, 10) || 60; return /Min/.test(sl.rest) ? n * 60 : n; }
  function setsFor(w, d, i) {
    var b = slot(d, i).b, ds = cfg(w, d, i).ds || 0, n = w <= 3 ? 2 + ds : w <= 9 ? b + ds : Math.ceil((b + ds) / 2);
    n = Math.max(1, Math.min(6, n));
    return isShort(w, d) ? Math.min(n, isMain(d, i) ? 3 : 2) : n;
  }
  function cardioMin(w, d) { return d && isShort(w, d) ? 0 : w <= 2 ? 20 : 30; }
  function targetFor(w, d, i) { return (w === 3 && S.cycle === 1 && TARGETS3[d] && TARGETS3[d][i]) || null; }
  function pos(w, d) { return w * 3 + DAYS.indexOf(d); }
  function phase(w) {
    if (w === 1) return { name: "Einstieg", rir: "3–4", text: "2 Sätze, Technik und Sehnen. Noch 3–4 Wiederholungen in Reserve." };
    if (w === 2) return { name: "Einstieg", rir: "3", text: "2 Sätze, noch 3 Wiederholungen in Reserve." };
    if (w === 3) return { name: "Einstieg", rir: "2", text: "2 Sätze, noch 2 Wiederholungen in Reserve. Zielwerte stehen bei jeder Übung." };
    if (w <= 9) return { name: "Aufbau", rir: "2", text: "3–4 Sätze, noch 2 in Reserve, letzter Satz 1. Die Empfehlung pro Übung sagt dir, ob du steigern sollst." };
    return { name: "Deload", rir: "3–4", text: "Sätze halbiert, Gewichte 10 % unter Woche 9. Das ist kein Rückschritt: Muskeln und Sehnen holen auf, danach geht es stärker weiter." };
  }

  /* ---------- Ort und aktive Übung ---------- */
  function isHome(w, d) { var k = w + "-" + d; return (k in D().homeSess) ? !!D().homeSess[k] : !!S.homeDefault; }
  function entry(w, d, i) { var e = D().logs[key(w, d, i)]; return e && typeof e === "object" ? e : null; }
  function activeEx(w, d, i) {
    if (isHome(w, d)) return "home:" + slot(d, i).home;
    var e = entry(w, d, i);
    if (e && e.ex) return e.ex;
    var own = ((e && e.sets) || []).filter(function (s) { return logged(s) && s.ex && !isLadder(s.ex); })[0];
    return (own && own.ex) || D().pref[d + "-" + i] || planId(d, i);
  }

  /* ---------- Daten pro Satz ---------- */
  function sets(w, d, i) { var e = entry(w, d, i); return (e && e.sets) || []; }
  function ensure(w, d, i) {
    var k = key(w, d, i), e = S.logs[k];
    if (!e || typeof e !== "object") e = S.logs[k] = { sets: [] };
    if (!e.sets) e.sets = [];
    return e;
  }
  function logged(s) { return !!s && (s.done || num(s.reps) != null); }
  function setEx(s, d, i) { return (s && s.ex) || planId(d, i); }
  function work(w, d, i, id) {
    return sets(w, d, i).filter(function (s) { return logged(s) && num(s.reps) != null && (!id || setEx(s, d, i) === id); })
      .map(function (s) { return { kg: num(s.kg) || null, reps: num(s.reps), lvl: s.lvl || null, ex: setEx(s, d, i) }; });
  }
  function e1rm(kg, reps) { return kg && reps ? kg * (1 + Math.min(reps, 15) / 30) : null; }
  function best(ws) {
    var b = null;
    ws.forEach(function (s) { var e = e1rm(s.kg, s.reps); if (e && (!b || e > b.e)) b = { e: e, kg: s.kg, reps: s.reps }; });
    return b;
  }
  function volume(ws) { return ws.reduce(function (a, s) { return a + (s.kg && s.reps && info(s.ex).t === "kg" ? s.kg * s.reps : 0); }, 0); }
  function topKg(ws) { var t = null; ws.forEach(function (s) { if (s.kg != null && (t == null || s.kg > t)) t = s.kg; }); return t; }
  function topLvl(ws) { var t = 0; ws.forEach(function (s) { if ((s.lvl || 1) > t) t = s.lvl || 1; }); return t; }

  /* Alle Einheiten einer Übung, chronologisch, unabhängig vom Plan-Slot */
  function exSessions(id) {
    var out = [];
    for (var w = 1; w <= WEEKS; w++) DAYS.forEach(function (d) {
      slots(d).forEach(function (sl, i) {
        var ws = work(w, d, i, id);
        if (ws.length) out.push({ w: w, d: d, i: i, p: pos(w, d), ws: ws, dt: D().dates[w + "-" + d] || "" });
      });
    });
    return out;
  }
  /* Verlauf über alle Zyklen */
  function exHistory(id) { var out = []; eachCycle(function (n) { exSessions(id).forEach(function (s) { s.c = n; out.push(s); }); }); return out; }
  function label(s) { return (S.cycles.length ? "Z" + s.c + " " : "") + "W" + s.w + s.d; }
  /* Letzter Stand vor dem Deload aus einem früheren Zyklus (Basis für den Neustart mit 95 %) */
  function cycleBase(id) {
    for (var j = S.cycles.length - 1; j >= 0; j--) {
      var ss = within(S.cycles[j], function () { return exSessions(id); }), b = ss.filter(function (s) { return s.w < 10; });
      if (b.length) { var l = b[b.length - 1]; l.c = S.cycles[j].n; return l; }
    }
    return null;
  }
  function prevOf(id, w, d) {
    var all = exSessions(id).filter(function (s) { return s.p < pos(w, d); });
    return { last: all[all.length - 1] || null, before: all[all.length - 2] || null, all: all };
  }
  /* Kennzahl für Verlauf und Bestwerte */
  function metric(id, ws) {
    var t = info(id).t;
    if (t === "kg") { var b = best(ws); if (b) return { y: b.e, txt: fmt(b.kg, 2) + " × " + b.reps, unit: "kg" }; }
    if (t === "lvl" || t === "lvlt") {
      var lv = topLvl(ws), r = Math.max.apply(null, ws.filter(function (s) { return (s.lvl || 1) === lv; }).map(function (s) { return s.reps; }));
      var hi = t === "lvlt" ? 60 : 15;
      return { y: lv + Math.min(r, hi) / (hi + 1), txt: "Stufe " + lv + " · " + r + (t === "lvlt" ? " s" : " Wdh."), unit: "Stufe" };
    }
    var m = Math.max.apply(null, ws.map(function (s) { return s.reps; })), mk = topKg(ws);
    return { y: m, txt: (t === "time" ? m + " Sek." : m + " Wdh.") + (mk ? " (+" + fmt(mk, 2) + " kg)" : ""), unit: t === "time" ? "Sek." : "Wdh." };
  }

  function sessionCount(w, d) {
    var total = 0, done = 0;
    slots(d).forEach(function (sl, i) {
      if (!visible(w, d, i)) return;
      var n = setsFor(w, d, i), c = sets(w, d, i).filter(logged).length;
      if (cfg(w, d, i).off || (isShort(w, d) && i >= SHORT_N)) n = Math.min(n, c);
      total += n; done += Math.min(c, n);
    });
    return { done: done, total: total };
  }
  function sessionDone(w, d) { var c = sessionCount(w, d); return c.total > 0 && c.done >= c.total; }
  function sessionStarted(w, d) { return sessionCount(w, d).done > 0; }
  function sessionMinutes(w, d) {
    var sec = 0;
    slots(d).forEach(function (sl, i) { if (visible(w, d, i)) sec += setsFor(w, d, i) * (40 + restSec(sl)); });
    return Math.round(sec / 60 / 5) * 5 + (isShort(w, d) ? 5 : 10);
  }

  /* ---------- Empfehlungen ---------- */
  function startEstimate(d, i, altId) {
    var sl = slot(d, i), alt = null;
    sl.alts.forEach(function (a) { if (a[0] === altId) alt = a; });
    if (altId === sl.id) alt = null;
    var t = info(altId).t, r = range(sl);
    if (t === "bw") return { kind: "start", label: "Start", text: "Ohne Zusatzgewicht beginnen, Ziel " + r.lo + "–" + r.hi + " Wdh. Schaffst du mehr als " + r.hi + ", kommt Zusatzgewicht dazu." };
    if (t === "time") return { kind: "start", label: "Start", reps: Math.max(20, r.lo), text: "Mit " + Math.max(20, r.lo) + " Sek. beginnen, sauber halten." };
    var base = prevOf(planId(d, i), 99, "C").last || cycleBase(planId(d, i)), bk = base && topKg(base.ws);
    if (!alt || !alt[1] || !bk) {
      return { kind: "start", label: "Start", text: "Noch keine Werte. Leicht beginnen: Der erste Satz ist ein Probesatz, bei dem 3 Wdh. übrig bleiben. Danach anpassen." };
    }
    var raw = bk * alt[1], kg = roundKg(raw * 0.9), note = info(altId).note || "", per = note.match(/pro (Hand|Bein)/);
    return { kind: "start", label: "Start ~" + fmt(kg, 2) + " kg", kg: kg, reps: r.lo,
      text: "Geschätzt aus " + name(planId(d, i)) + " " + fmt(bk, 2) + " kg × " + fmt(alt[1], 2) + " = " + fmt(raw, 1) + " kg, davon 90 % zur Sicherheit"
        + (per ? " (" + per[0] + ")" : "") + ". Erster Satz ist ein Probesatz: Es sollten 3 Wdh. übrig bleiben." };
  }

  function recommendLadder(w, d, i, id) {
    var sl = slot(d, i), L = ladderOf(id), r = rangeFor(sl, id), unit = isTime(id) ? " Sek." : " Wdh.", n = setsFor(w, d, i);
    var pv = prevOf(id, w, d), prev = pv.last, max = L.levels.length;
    function lvName(l) { return "Stufe " + l + ": " + L.levels[l - 1][0]; }
    var cb = prev ? null : cycleBase(id);
    if (cb) {
      var cl = topLvl(cb.ws);
      return { kind: "start", label: "Stufe " + cl, lvl: cl, reps: r.lo, text: lvName(cl) + ". Neuer Zyklus: gleiche Stufe wie in Zyklus " + cb.c + " (W" + cb.w + cb.d + "), wieder mit " + r.lo + unit + " beginnen." };
    }
    if (!prev) {
      return { kind: "start", label: "Stufe " + L.start, lvl: L.start, reps: r.lo,
        text: lvName(L.start) + ". Üblicher Einstieg nach einer Pause. Schaffst du gleich mehr als " + r.hi + unit + " mit Reserve, nimm direkt die nächste Stufe." };
    }
    var lv = topLvl(prev.ws), reps = prev.ws.filter(function (s) { return (s.lvl || 1) === lv; }).map(function (s) { return s.reps; });
    var minR = Math.min.apply(null, reps), feel = S.feel[key(prev.w, prev.d, prev.i)], base = " (Basis W" + prev.w + prev.d + ")";
    if (w === 10) return { kind: "deload", label: "Deload", lvl: lv, reps: r.lo, text: lvName(lv) + ", nur " + n + " Sätze mit " + r.lo + unit + ", locker bleiben." };
    var step = isTime(id) ? 5 : 1;
    if (minR >= r.hi && feel !== 3 && (w > 3 || feel === 1 || w === 3)) {
      if (lv < max) return { kind: "up", label: "↑ Stufe " + (lv + 1), lvl: lv + 1, reps: r.lo, text: lvName(lv + 1) + ", Ziel " + r.lo + "–" + r.hi + unit + ". Oberes Ende in allen Sätzen geschafft" + base + "." };
      return { kind: "up", label: "↑ Tempo", lvl: lv, reps: r.hi, text: "Höchste Stufe erreicht: Tempo 3-1-1, kürzere Pausen oder schwererer Rucksack" + base + "." };
    }
    if (minR >= r.hi) return { kind: "hold", label: "= Stufe " + lv, lvl: lv, reps: r.hi, text: lvName(lv) + " wiederholen. Oberes Ende geschafft, aber " + (feel === 3 ? "es war schwer" : "in der Einstiegsphase erst steigern, wenn es leicht ist") + base + "." };
    var below = minR < r.lo, twice = false;
    if (below && pv.before && topLvl(pv.before.ws) === lv) {
      twice = Math.min.apply(null, pv.before.ws.filter(function (s) { return (s.lvl || 1) === lv; }).map(function (s) { return s.reps; })) < r.lo;
    }
    if (below && lv > 1 && (feel === 3 || twice || minR <= r.lo - 3 * step)) {
      return { kind: "down", label: "↓ Stufe " + (lv - 1), lvl: lv - 1, reps: r.lo, text: lvName(lv - 1) + ", Ziel " + r.lo + "–" + r.hi + unit + ". " + (twice ? "Zweimal in Folge" : "Deutlich") + " unter " + r.lo + unit + base + "." };
    }
    var tr = Math.min(r.hi, minR + step);
    return { kind: "hold", label: "= +" + step + (isTime(id) ? " s" : " Wdh."), lvl: lv, reps: tr, text: lvName(lv) + ", Ziel " + tr + unit + " pro Satz" + base + "." };
  }

  /* Bei gemeldeten Beschwerden nie steigern */
  function recommend(w, d, i) {
    var r = recommendBase(w, d, i), id = activeEx(w, d, i), last = prevOf(id, w, d).last;
    var pain = S.pain[key(w, d, i)] || (last && S.pain[key(last.w, last.d, last.i)]);
    if (pain && r.kind === "up") {
      var keep = isLadder(id) ? { lvl: Math.max(1, r.lvl - (r.label.indexOf("Stufe") >= 0 ? 1 : 0)) } : { kg: last && topKg(last.ws) };
      return { kind: "hold", label: "= Nicht steigern", kg: keep.kg, lvl: keep.lvl, reps: r.reps,
        text: "Wegen gemeldeter Beschwerden nicht steigern" + (keep.kg ? ": " + fmt(keep.kg, 2) + " kg" : "") + ". Nur schmerzfreie Wiederholungen, sonst eine schonende Alternative." };
    }
    return r;
  }
  function recommendBase(w, d, i) {
    var id = activeEx(w, d, i);
    if (isLadder(id)) return recommendLadder(w, d, i, id);
    var sl = slot(d, i), r = range(sl), t = info(id).t, inc = info(id).leg ? 5 : 2.5, n = setsFor(w, d, i), p = phase(w);
    var pv = prevOf(id, w, d), prev = pv.last, isPlan = id === planId(d, i);
    var tg = isPlan ? targetFor(w, d, i) : null;
    if (w === 10) {
      var t9 = prev && topKg(prev.ws);
      if (t9) { var dk = roundKg(t9 * 0.9); return { kind: "deload", label: "Deload", kg: dk, reps: r.lo, text: n + " Sätze mit " + fmt(dk, 2) + " kg × " + r.lo + "–" + r.hi + ", locker bleiben." }; }
      return { kind: "deload", label: "Deload", text: n + " Sätze, Gewicht 10 % unter Woche 9." };
    }
    if (tg) {
      var tt = t === "time" ? tg[1] + " Sek." : (tg[0] ? tg[0] + " kg × " + tg[1] : tg[1] + " Wdh.");
      return { kind: "start", label: "Ziel W3", kg: num(tg[0]), reps: num(tg[1]), text: tt + (tg[2] ? " · " + tg[2] : "") + ". Erhöhe nur, wenn noch ~2 Wdh. übrig sind." };
    }
    var cb = prev ? null : cycleBase(id);
    if (cb) {
      var ck = topKg(cb.ws), src = " (Zyklus " + cb.c + ", W" + cb.w + cb.d + ")";
      if (ck) { var nk0 = roundKg(ck * 0.95); return { kind: "start", label: "95 %", kg: nk0, reps: r.lo, text: fmt(nk0, 2) + " kg × " + r.lo + "–" + r.hi + ". Neuer Zyklus: 95 % von " + fmt(ck, 2) + " kg" + src + ", damit Technik und Sehnen mitkommen." }; }
      return { kind: "start", label: "Neustart", reps: r.lo, text: "Mit " + r.lo + (t === "time" ? " Sek." : " Wdh.") + " beginnen und wieder aufbauen" + src + "." };
    }
    if (!prev) {
      if (!isPlan || slot(d, i).added) return startEstimate(d, i, id);
      return { kind: "start", label: "Start", text: "Noch keine Werte. Gewicht so wählen, dass noch " + p.rir + " Wdh. in Reserve bleiben." };
    }
    var feel = S.feel[key(prev.w, prev.d, prev.i)], early = w <= 3, base = " (Basis W" + prev.w + prev.d + ")";
    if (t === "time") {
      var bs = Math.max.apply(null, prev.ws.map(function (s) { return s.reps; }));
      if (bs >= r.hi) return { kind: "up", label: "↑ Steigern", reps: bs + 5, text: "Ziel " + (bs + 5) + " Sek. oder schwerere Variante" + base + "." };
      return { kind: "hold", label: "= Halten", reps: Math.min(r.hi, bs + 5), text: "Ziel " + Math.min(r.hi, bs + 5) + " Sek. pro Satz" + base + "." };
    }
    var top = topKg(prev.ws);
    var atTop = top == null ? prev.ws : prev.ws.filter(function (s) { return s.kg === top; });
    var reps = atTop.map(function (s) { return s.reps; });
    var minR = Math.min.apply(null, reps), allUpper = minR >= r.hi, below = minR < r.lo;
    if (top == null) {
      if (allUpper) return { kind: "up", label: "↑ Steigern", reps: r.lo, text: "Oberes Ende erreicht: Zusatzgewicht oder schwerere Variante" + base + "." };
      return { kind: "hold", label: "= +1 Wdh.", reps: Math.min(r.hi, minR + 1), text: "Ziel " + Math.min(r.hi, minR + 1) + " Wdh. pro Satz" + base + "." };
    }
    if (allUpper && feel !== 3 && (!early || feel === 1 || w === 3)) {
      var nk = top + inc;
      return { kind: "up", label: "↑ +" + fmt(inc) + " kg", kg: nk, reps: r.lo, text: fmt(nk, 2) + " kg × " + r.lo + "–" + r.hi + ". Oberes Ende in allen Sätzen geschafft" + (feel === 1 ? " und es war leicht" : "") + base + "." };
    }
    if (allUpper && feel === 3) return { kind: "hold", label: "= Halten", kg: top, reps: r.hi, text: fmt(top, 2) + " kg × " + r.hi + " wiederholen. Oberes Ende erreicht, aber es war schwer" + base + "." };
    if (allUpper && early) return { kind: "hold", label: "= Halten", kg: top, reps: r.hi, text: fmt(top, 2) + " kg halten. In der Einstiegsphase erst steigern, wenn es sich leicht anfühlt" + base + "." };
    if (below) {
      var twice = false;
      if (pv.before && topKg(pv.before.ws) === top) {
        twice = Math.min.apply(null, pv.before.ws.filter(function (s) { return s.kg === top; }).map(function (s) { return s.reps; })) < r.lo;
      }
      if (feel === 3 || twice || minR <= r.lo - 3) {
        var dk2 = Math.min(top - (top >= 20 ? 2.5 : 1), roundKg(top * 0.9));
        return { kind: "down", label: "↓ −10 %", kg: dk2, reps: r.lo, text: fmt(dk2, 2) + " kg × " + r.lo + "–" + r.hi + ". " + (twice ? "Zweimal in Folge unter " + r.lo + " Wdh." : "Deutlich unter " + r.lo + " Wdh.") + base + "." };
      }
      return { kind: "hold", label: "= Halten", kg: top, reps: r.lo, text: fmt(top, 2) + " kg halten, Ziel mindestens " + r.lo + " Wdh. in jedem Satz" + base + "." };
    }
    var tr2 = Math.min(r.hi, minR + 1);
    return { kind: "hold", label: "= +1 Wdh.", kg: top, reps: tr2, text: fmt(top, 2) + " kg × " + tr2 + ". Gewicht halten, eine Wiederholung mehr pro Satz" + base + "." };
  }

  /* Aktiver Vorschlag für eine Alternative (Beschwerden, wiederholt schwer, Stagnation) */
  function stalled(id, w, d) {
    var all = prevOf(id, w, d).all;
    if (all.length < 4 || all[all.length - 1].w < 5) return false;
    var v = all.slice(-4).map(function (s) { return metric(id, s.ws).y; });
    return Math.max(v[1], v[2], v[3]) <= v[0] * 1.005;
  }
  function suggestAlt(w, d, i) {
    if (isHome(w, d)) return null;
    var id = activeEx(w, d, i), all = prevOf(id, w, d).all, last = all[all.length - 1], prev2 = all[all.length - 2];
    var reason = null, tag = null;
    if (S.pain[key(w, d, i)]) { reason = "Beschwerden gemeldet"; tag = "B"; }
    else if (last && S.pain[key(last.w, last.d, last.i)]) { reason = "Beim letzten Mal Beschwerden gemeldet"; tag = "B"; }
    else if (last && prev2 && S.feel[key(last.w, last.d, last.i)] === 3 && S.feel[key(prev2.w, prev2.d, prev2.i)] === 3) { reason = "Zweimal in Folge schwer"; tag = "B"; }
    else if (stalled(id, w, d)) { reason = "Seit 3 Einheiten kein Fortschritt"; tag = "S"; }
    if (!tag) return null;
    var alts = slot(d, i).alts.filter(function (a) { return a[0] !== id && a[2].indexOf(tag) >= 0; });
    if (!alts.length && id !== planId(d, i)) alts = [[planId(d, i), null, tag]];
    if (!alts.length) return null;
    return { id: alts[0][0], reason: reason, tag: tag };
  }

  /* ---------- Speichern, Sicherung, Migration ---------- */
  var saveT = null;
  function queueSave() {
    S.t = Date.now();
    try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {}
    clearTimeout(saveT);
    saveT = setTimeout(flushSave, 500);
  }
  function flushSave() {
    clearTimeout(saveT);
    if (bridge) { try { bridge.save(JSON.stringify(S)); } catch (e) {} }
  }
  window.flushSave = flushSave;
  document.addEventListener("visibilitychange", function () { if (document.hidden) flushSave(); else { if (adoptPhotos()) refreshBody(); syncHealth(); } });

  /* Sicherungen auf dem Gerät: Name, Beschreibung */
  var BACKUPS = [
    ["backup-1.3.json", "Vor dem Update auf 1.4"], ["backup-v3.json", "Vor dem Update auf 1.3"], ["backup-v2.json", "Vor dem Update auf 1.2"],
    ["backup-cycle.json", "Vor dem letzten neuen Zyklus"], ["backup-restore.json", "Vor der letzten Wiederherstellung oder dem letzten Laden"],
    ["backup-auto.json", "Automatisch, einmal pro Woche"]
  ];
  function saveBackup(file, raw, overwrite) {
    var b = JSON.stringify({ date: today(), raw: raw }), k = STORE + "-" + file;
    try { if (overwrite || !localStorage.getItem(k)) localStorage.setItem(k, b); } catch (e) {}
    if (bridge && bridge.saveNamed) { try { if (overwrite || !bridge.loadNamed(file)) bridge.saveNamed(file, b); } catch (e) {} }
  }
  function loadBackup(file) {
    var b = null;
    if (bridge && bridge.loadNamed) { try { b = bridge.loadNamed(file); } catch (e) {} }
    if (!b) { try { b = localStorage.getItem(STORE + "-" + file); } catch (e) {} }
    try { return b ? JSON.parse(b) : null; } catch (e) { return null; }
  }
  function autoBackup() {
    if (!Object.keys(S.logs).length && !S.cycles.length) return;
    var b = loadBackup("backup-auto.json");
    if (!b || daysBetween(b.date, today()) >= 7) saveBackup("backup-auto.json", JSON.stringify(S), true);
  }

  /* Bringt jedes bekannte Format verlustfrei auf Version 4. Mehrfaches Ausführen ändert nichts. */
  function migrate(o) {
    if (!o || typeof o !== "object") return null;
    if (o.state && o.state.logs) o = o.state;
    if (!o.logs) return null;
    var n = blank();
    n.week = Math.min(WEEKS, Math.max(1, +o.week || 1)); n.day = DAYS.indexOf(o.day) >= 0 ? o.day : "A";
    ["feel", "pain", "dates", "pref", "homeSess", "notes", "exNotes", "short", "planEdit", "planAdd", "rot", "times"].forEach(function (f) { if (o[f] && typeof o[f] === "object") n[f] = clone(o[f]); });
    ["meas", "cycles", "photos"].forEach(function (f) { if (Array.isArray(o[f])) n[f] = clone(o[f]); });
    ["set", "remind", "hc"].forEach(function (f) { if (o[f] && typeof o[f] === "object") Object.keys(o[f]).forEach(function (k) { n[f][k] = clone(o[f][k]); }); });
    n.cycle = Math.max(1, +o.cycle || 1); n.seen = o.seen || ""; n.lastExport = o.lastExport || ""; n.asked = !!o.asked;
    /* Unbekannte Felder (z. B. aus einer neueren Version) nicht verlieren */
    Object.keys(o).forEach(function (k) { if (!(k in n)) n[k] = clone(o[k]); });
    n.body = Array.isArray(o.body) ? JSON.parse(JSON.stringify(o.body)) : [];
    n.homeDefault = !!o.homeDefault;
    n.theme = o.theme || "auto"; n.pick = o.pick && !/^[ABC]-\d$/.test(o.pick) ? o.pick : "bankdruecken"; n.t = o.t || 0; n.seeded = !!o.seeded;
    if (o.tab) n.tab = o.tab;
    Object.keys(o.logs).forEach(function (k) {
      var e = o.logs[k];
      if (typeof e === "boolean") { n.logs[k] = e; return; }
      if (!e || typeof e !== "object") return;
      var p = k.split("-"), d = p[1], i = +p[2], sl = PLAN[d] && PLAN[d].ex[i];
      var arr;
      if (Array.isArray(e.sets)) arr = JSON.parse(JSON.stringify(e.sets));
      else {
        /* Format aus dem Artefakt: ein kg/Wdh.-Wert plus Anzahl erledigter Sätze */
        var c = +e.sets || 0; arr = [];
        if (!c && (e.kg || e.reps)) c = 1;
        for (var s = 0; s < c; s++) arr.push({ kg: e.kg || "", reps: e.reps || "", done: true });
      }
      var ne = { sets: arr };
      if (e.ex) ne.ex = e.ex;
      if (e.lvl) ne.lvl = e.lvl;
      if (sl) arr.forEach(function (st) {
        if (num(st.kg) === 0) st.kg = "";                         /* 0 kg = ohne Zusatzgewicht */
        if (!st.ex && logged(st)) {
          /* Alte Einträge zählen als Planübung im Studio; ohne Gewicht im Slot "Latzug eng" waren es Klimmzüge */
          st.ex = sl.bwAlt && num(st.kg) == null ? sl.bwAlt : sl.id;
        }
      });
      n.logs[k] = ne;
    });
    return n;
  }
  window.__migrate = migrate;

  function load() {
    var raws = [], bestO = null, bestRaw = null;
    if (bridge) { try { raws.push(bridge.load()); } catch (e) {} }
    try { raws.push(localStorage.getItem(STORE)); } catch (e) {}
    raws = raws.filter(Boolean);
    /* Es gibt zwei Kopien (Datei und WebView-Speicher). Die neuere gewinnt. */
    raws.forEach(function (raw) {
      var o = null; try { o = JSON.parse(raw); } catch (e) { saveBackup("backup-defekt.json", raw, false); }
      if (o && o.logs && (!bestO || (o.t || 0) > (bestO.t || 0))) { bestO = o; bestRaw = raw; }
    });
    if (!bestO) return;
    var old = (bestO.v || 0) < VERSION;
    if (old && Object.keys(bestO.logs).length) saveBackup((bestO.v || 0) >= 3 ? "backup-v3.json" : "backup-v2.json", bestRaw, false);
    else if (bestO.seen === "1.3" && Object.keys(bestO.logs).length) saveBackup("backup-1.3.json", bestRaw, false);
    var m = migrate(bestO);
    if (m) { S = m; if (old) { queueSave(); flushSave(); } }
  }
  /* Einmalige Übernahme mitgelieferter Daten (assets/seed.js, nur in persönlichen Builds, nicht im Repo).
     Ergänzt nur fehlende Einträge, überschreibt nichts. */
  function applySeed() {
    if (!window.SEED || S.seeded) return;
    var m = migrate(window.SEED);
    S.seeded = true;
    if (m) {
      var fresh = !Object.keys(S.logs).length;
      Object.keys(m.logs).forEach(function (k) { if (!(k in S.logs)) S.logs[k] = m.logs[k]; });
      ["feel", "pain", "dates"].forEach(function (f) { Object.keys(m[f]).forEach(function (k) { if (!(k in S[f])) S[f][k] = m[f][k]; }); });
      if (fresh) { S.week = m.week; S.day = m.day; }
      setTimeout(function () { toast("Daten aus dem Artefakt übernommen"); }, 400);
    }
    queueSave(); flushSave();
  }

  /* ---------- Theme ---------- */
  function applyTheme() {
    var dark = S.theme === "dark" || (S.theme === "auto" && sysDark);
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    if (bridge) { try { bridge.setDark(dark); } catch (e) {} }
  }
  window.onSystemTheme = function (d) { sysDark = !!d; applyTheme(); };

  /* ---------- Toast & Tooltip ---------- */
  var toastT = null;
  function toast(msg) { var t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2800); }
  function showTip(el) {
    var tip = $("tip"), r = el.getBoundingClientRect();
    tip.textContent = el.getAttribute("data-tip");
    tip.hidden = false;
    var x = Math.max(80, Math.min(window.innerWidth - 80, r.left + r.width / 2));
    tip.style.left = x + "px"; tip.style.top = Math.max(40, r.top - 6) + "px";
  }
  function hideTip() { $("tip").hidden = true; }

  /* ---------- Pausen-Timer ---------- */
  var timer = { end: 0, total: 0, label: "", iv: null, buzzed: false };
  function saveRest() { try { if (timer.end) localStorage.setItem(STORE + "-rest", JSON.stringify({ end: timer.end, total: timer.total, label: timer.label })); else localStorage.removeItem(STORE + "-rest"); } catch (e) {} }
  function nativeRest() { if (!bridge || !bridge.restStart) return; try { if (timer.end > Date.now()) bridge.restStart(timer.end, timer.label); else bridge.restStop(); } catch (e) {} }
  function runTimer() { $("timer").hidden = false; document.body.classList.add("timing"); clearInterval(timer.iv); timer.iv = setInterval(tick, 250); tick(); }
  function startTimer(sec, label) {
    timer.end = Date.now() + sec * 1000; timer.total = sec; timer.label = label; timer.buzzed = false;
    if (bridge && bridge.notifyState && !S.asked) { S.asked = true; try { if (bridge.notifyState() !== "granted") bridge.askNotify(); } catch (e) {} }
    saveRest(); nativeRest(); runTimer();
  }
  function shiftTimer(sec) {
    timer.end = Math.max(Date.now(), timer.end + sec * 1000);
    if (sec > 0) { timer.total += sec; timer.buzzed = false; }
    saveRest(); nativeRest(); tick();
  }
  function stopTimer() { clearInterval(timer.iv); timer.end = 0; saveRest(); nativeRest(); $("timer").hidden = true; $("timer").classList.remove("over"); document.body.classList.remove("timing"); }
  function resumeTimer() {
    var r = null; try { r = JSON.parse(localStorage.getItem(STORE + "-rest")); } catch (e) {}
    if (r && r.end > Date.now()) { timer.end = r.end; timer.total = r.total || 60; timer.label = r.label || ""; timer.buzzed = false; runTimer(); }
  }
  function tick() {
    var left = Math.round((timer.end - Date.now()) / 1000), over = left <= 0, a = Math.abs(left);
    $("timerTime").textContent = (over && left < 0 ? "+" : "") + Math.floor(a / 60) + ":" + String(a % 60).padStart(2, "0");
    $("timerLabel").textContent = (over ? "Pause vorbei · " : "Pause · ") + timer.label;
    $("timer").classList.toggle("over", over);
    $("timerBar").style.width = Math.max(0, Math.min(100, 100 - left / timer.total * 100)) + "%";
    if (over && !timer.buzzed) {
      timer.buzzed = true;
      /* Im Hintergrund und bei gesperrtem Bildschirm meldet sich der Android-Wecker */
      if (!document.hidden) { if (bridge) { try { bridge.vibrate(350); } catch (e) {} } else if (navigator.vibrate) navigator.vibrate([300, 150, 300]); }
    }
    if (left < -300) stopTimer();
  }
  /* Bildschirm anlassen, solange in den letzten 20 Minuten ein Satz eingetragen wurde */
  var lastLog = 0;
  function updateKeepOn() { if (bridge && bridge.keepOn) { try { bridge.keepOn(!!S.set.keepOn && S.tab === "train" && Date.now() - lastLog < 20 * 60000); } catch (e) {} } }
  setInterval(updateKeepOn, 60000);

  /* ---------- Rendering: Training ---------- */
  function guideOf(id, lvl) {
    if (isLadder(id)) { var a = G.LV[String(id).slice(5)]; return a[Math.max(0, Math.min(a.length, lvl || 1) - 1)]; }
    return G.EX[id] || null;
  }
  function switchBar(act, on, title, sub, icon) {
    return "<button type='button' class='homebar' data-act='" + act + "' aria-pressed='" + on + "'><span class='sw' aria-hidden='true'><i></i></span><span><strong>" + title + "</strong><small>" + sub + "</small></span></button>";
  }
  var rotNow = {};
  function renderTrain() {
    var w = S.week, d = S.day, p = phase(w), home = isHome(w, d), sh = isShort(w, d), h = "";
    rotNow = rotationsFor(w, d);
    h += "<nav class='weeks' aria-label='Woche wählen'>";
    for (var x = 1; x <= WEEKS; x++) {
      h += "<button type='button' class='wk" + (x === 10 ? " deload" : "") + "' data-act='week' data-w='" + x + "' aria-label='Woche " + x + "' aria-pressed='" + (x === w) + "'><b>W" + x + "</b><span class='pips'>"
        + DAYS.map(function (dd) { return "<i class='pip" + (sessionDone(x, dd) ? " on" : sessionStarted(x, dd) ? " half" : "") + "'></i>"; }).join("") + "</span></button>";
    }
    h += "</nav>";
    h += "<section class='phase'><h2>Woche " + w + " · " + p.name + "</h2><p>" + p.text + "</p><p class='mono'>RIR " + p.rir + " · ca. " + sessionMinutes(w, d) + " Min. inkl. Aufwärmen" + (sh ? "" : " · Cardio " + cardioMin(w) + " Min.") + "</p>"
      + "<p class='note' style='color:inherit;opacity:.8'>RIR = Wiederholungen in Reserve: so viele hättest du noch geschafft.</p></section>";
    h += "<nav class='days' aria-label='Trainingstag wählen'>" + DAYS.map(function (dd) {
      var dt = S.dates[w + "-" + dd];
      return "<button type='button' class='day" + (sessionDone(w, dd) ? " done" : "") + "' data-act='day' data-d='" + dd + "' aria-pressed='" + (dd === d) + "'><b>" + dd + (isHome(w, dd) ? " <i class='homeic' aria-label='zu Hause'>⌂</i>" : "") + "</b><span>" + PLAN[dd].name + "</span>" + (dt ? "<small>" + dateDe(dt) + "</small>" : "") + "</button>";
    }).join("") + "</nav>";
    h += switchBar("home", home, "Zuhause ohne Geräte", home ? "Diese Einheit mit Stuhl, Tisch, Rucksack und Handtuch" + (S.homeDefault ? " (dauerhaft, änderbar unter Daten)" : "") : "Für diese Einheit umschalten. Dauerhaft unter Daten.");
    h += switchBar("short", sh, "Wenig Zeit", sh ? "Kurze Einheit: die wichtigsten Übungen, weniger Sätze. Zählt voll." : "Rund 30 Min., die Hauptübungen bleiben");

    h += "<section class='session'>";
    h += toggleHtml("warm", "Aufwärmen", home ? "10 Min.: Marschieren oder Hampelmann, Arm- und Hüftkreisen, 1 leichter Satz der ersten Übung" : sh ? "5 Min.: Mobility und 2 leichte Sätze der ersten Übung" : "10 Min.: Rudergerät, Mobility, 2 leichte Sätze der ersten Übung");
    slots(d).forEach(function (sl, i) { if (visible(w, d, i)) h += exHtml(w, d, i); });
    if (!sh) h += toggleHtml("cardio", "Cardio", home ? cardioMin(w) + " Min. zügig gehen oder Treppen steigen, du kannst noch sprechen" : cardioMin(w) + " Min. locker laufen, du kannst noch sprechen");
    h += "<div class='summary'><span id='sumText'></span><span id='sumPct'></span></div><div class='bar'><i id='sumBar'></i></div>";
    h += "<div id='sumDone'></div>";
    h += "</section>";
    h += "<section class='section'><h2>Zur Einheit</h2>"
      + "<div class='field'><label for='sessDate'>Datum</label><input class='inp' id='sessDate' type='date' value='" + esc(S.dates[w + "-" + d] || "") + "'></div>"
      + "<div class='field'><label for='sessNote'>Notiz</label><textarea class='small' id='sessNote' placeholder='z. B. wenig geschlafen, neue Schuhe'>" + esc(S.notes[w + "-" + d] || "") + "</textarea></div>"
      + "<div class='btns'><button type='button' class='btn ghost' data-act='plan-open'>Plan anpassen</button></div></section>";
    $("view").innerHTML = h;
    updateSummary();
    var cur = document.querySelector(".wk[aria-pressed='true']");
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest", inline: "center" });
  }
  function toggleHtml(t, title, sub) {
    var on = !!S.logs[S.week + "-" + S.day + "-" + t];
    return "<button type='button' class='toggle' data-act='toggle' data-t='" + t + "' aria-pressed='" + on + "'><span class='box'></span><span><strong>" + title + "</strong><small>" + esc(sub) + "</small></span></button>";
  }
  function fmtSet(id, s) {
    var t = info(id).t;
    if (t === "lvl" || t === "lvlt") return "S" + (s.lvl || 1) + "·" + s.reps + (t === "lvlt" ? "s" : "");
    if (t === "time") return s.reps + "s";
    return (s.kg != null ? fmt(s.kg, 2) + "×" : "") + s.reps;
  }
  function curLvl(w, d, i, rec) { var e = entry(w, d, i); return (e && e.lvl) || rec.lvl || 1; }
  function firstOpen(arr, rows) { for (var s = 0; s < rows; s++) if (!(arr[s] && arr[s].done)) return s; return -1; }
  function exHtml(w, d, i) {
    var sl = slot(d, i), id = activeEx(w, d, i), k = key(w, d, i), n = setsFor(w, d, i), arr = sets(w, d, i), rows = Math.max(n, arr.length);
    var rec = recommend(w, d, i), prev = prevOf(id, w, d).last, p = phase(w), it = info(id), ladder = isLadder(id);
    var done = arr.filter(logged).length, hist = prev || cycleBase(id);
    var h = "<article class='ex' id='ex-" + k + "'>";
    h += "<div class='ex-head'><div><h3><button type='button' class='exname' data-act='info' data-k='" + k + "' aria-label='" + esc(it.n) + ", Beschreibung öffnen'>" + esc(it.n) + "</button></h3>"
      + (id !== planId(d, i) ? "<p class='xsub'>statt " + esc(name(planId(d, i))) + "</p>" : "")
      + "<p class='meta'>" + n + " × " + esc(repsText(sl, id)) + " · Pause " + esc(sl.rest) + " · RIR " + p.rir + "</p></div>"
      + "<span class='cnt" + (done >= n ? " full" : "") + "' id='cnt-" + k + "'>" + done + "/" + n + "</span></div>";
    if (ladder) {
      var L = it.ladder, lv = curLvl(w, d, i, rec), lvd = L.levels[lv - 1];
      h += "<div class='stepper'><button type='button' class='stp' data-act='lvl' data-k='" + k + "' data-v='-1' aria-label='Leichtere Stufe'" + (lv <= 1 ? " disabled" : "") + ">−</button>"
        + "<div class='stp-mid'><b>Stufe " + lv + " von " + L.levels.length + ": " + esc(lvd[0]) + "</b><small>" + esc(lvd[1]) + "</small></div>"
        + "<button type='button' class='stp' data-act='lvl' data-k='" + k + "' data-v='1' aria-label='Schwerere Stufe'" + (lv >= L.levels.length ? " disabled" : "") + ">+</button></div>";
      if (lvd[2]) h += "<p class='safety'>⚠ " + esc(lvd[2]) + "</p>";
      if (L.hint) h += "<p class='alt'>" + esc(L.hint) + "</p>";
    } else if (it.note) h += "<p class='alt'>" + esc(it.note) + "</p>";
    if (S.exNotes[id]) h += "<p class='exnote'>✎ " + esc(S.exNotes[id]) + "</p>";
    h += "<div class='rec " + rec.kind + "'><span class='badge'>" + esc(rec.label) + "</span><span>" + esc(rec.text) + "</span></div>";
    if (!hist && !done) h += "<p class='alt'>Neu für dich: Tippe auf den Namen für Ausführung und häufige Fehler. Der erste Satz ist ein Probesatz.</p>";
    var sug = suggestAlt(w, d, i), rot = !sug && !done && rotNow[i];
    if (sug) h += "<div class='sug'><span>Vorschlag: <b>" + esc(name(sug.id)) + "</b> · " + esc(sug.reason) + "</span><button type='button' class='link' data-act='use-alt' data-k='" + k + "' data-id='" + sug.id + "'>Wechseln</button></div>";
    else if (rot) h += "<div class='sug soft'><span>Zeit für Abwechslung? <b>" + esc(name(rot.id)) + "</b> trainiert dasselbe Muster. Du machst " + esc(it.n) + " seit " + rot.n + " Einheiten.</span><span class='btns'><button type='button' class='link' data-act='use-rot' data-k='" + k + "' data-id='" + rot.id + "'>Wechseln</button><button type='button' class='link' data-act='rot-no' data-k='" + k + "'>Dabei bleiben</button></span></div>";
    if (hist) h += "<p class='last'>Zuletzt " + (prev ? "" : "Zyklus " + hist.c + ", ") + "W" + hist.w + hist.d + ": <b>" + hist.ws.map(function (s) { return fmtSet(id, s); }).join(" · ") + "</b></p>";
    var act = firstOpen(arr, rows);
    h += "<div class='sets'>";
    for (var s = 0; s < rows; s++) h += setHtml(w, d, i, s, arr[s], rec, prev, id, s === act);
    h += "</div>";
    h += "<div class='set-actions'><button type='button' class='link' data-act='addset' data-k='" + k + "'>+ Satz</button>"
      + (arr.length > n ? "<button type='button' class='link' data-act='delset' data-k='" + k + "'>− Satz</button>" : "")
      + (isHome(w, d) ? "" : "<button type='button' class='link swap' data-act='alts' data-k='" + k + "'>⇄ Übung wechseln</button>")
      + (it.t === "kg" ? "<button type='button' class='link' data-act='calc' data-id='" + id + "' data-kg='" + (rec.kg || (hist && topKg(hist.ws)) || "") + "'>Rechner</button>" : "")
      + "<button type='button' class='link' data-act='exnote' data-k='" + k + "'>Notiz</button></div>";
    var f = S.feel[k];
    h += "<div class='feel' role='group' aria-label='Wie hat es sich angefühlt?'><span>Gefühl</span>" + [1, 2, 3].map(function (v) {
      return "<button type='button' class='fchip' data-act='feel' data-k='" + k + "' data-v='" + v + "' aria-pressed='" + (f === v) + "'>" + FEEL[v] + "</button>";
    }).join("") + "<button type='button' class='fchip pain' data-act='pain' data-k='" + k + "' aria-pressed='" + !!S.pain[k] + "'>Beschwerden</button></div>";
    h += "</article>";
    return h;
  }
  function placeholders(rec, prev, s, id) {
    var ps = prev && prev.ws[Math.min(s, prev.ws.length - 1)];
    var kg = rec.kg != null ? rec.kg : (ps && ps.kg != null && info(id).t === "kg" ? ps.kg : null);
    var reps = rec.reps != null ? rec.reps : (ps ? ps.reps : null);
    return { kg: kg, reps: reps };
  }
  /* +/−-Tasten für den Satz, der gerade dran ist */
  function stepsHtml(k, s) {
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], st = sets(w, d, i)[s], id = logged(st) ? setEx(st, d, i) : activeEx(w, d, i), t = info(id).t;
    var hasKg = t === "kg" || t === "bw", r = isTime(id) ? 5 : 1, h = "<div class='steps' id='steps-" + k + "'>";
    function b(f, v, txt, al) { return "<button type='button' data-act='inc' data-k='" + k + "' data-s='" + s + "' data-f='" + f + "' data-v='" + v + "' aria-label='" + al + "'>" + txt + "</button>"; }
    if (hasKg) h += "<span>" + b("kg", -2.5, "−2,5", "2,5 kg weniger") + b("kg", 2.5, "+2,5", "2,5 kg mehr") + "</span>";
    h += "<span>" + b("reps", -r, "−" + r, r + " weniger") + b("reps", r, "+" + r, r + " mehr") + "</span>";
    if (isMain(d, i) && w >= 4 && w <= 9 && s === setsFor(w, d, i) - 1 && s > 0 && !isLadder(id) && !S.pain[k]) h += "<small>Letzter Satz: darf schwer werden. Aufhören, wenn noch 1 saubere Wdh. übrig ist.</small>";
    return h + "</div>";
  }
  function placeSteps(k, s) {
    var o = $("steps-" + k), row = $("set-" + k + "-" + s);
    if (o && row && o.parentNode === row) return;
    if (o) o.remove();
    if (row && s >= 0) row.insertAdjacentHTML("beforeend", stepsHtml(k, s));
  }
  function setHtml(w, d, i, s, st, rec, prev, id, active) {
    var k = key(w, d, i), ph = placeholders(rec, prev, s, id), on = !!(st && st.done), t = info(id).t;
    var own = logged(st) ? setEx(st, d, i) : id, foreign = own !== id;
    var et = info(own).t, hasKg = et === "kg" || et === "bw", timeU = et === "time" || et === "lvlt";
    var h = "<div class='set" + (hasKg ? "" : " time") + (on ? " done" : "") + (foreign ? " foreign" : "") + (st && st.done && isPr(w, d, i, s) ? " pr" : "") + "' id='set-" + k + "-" + s + "'><span class='no'>" + (s + 1) + "</span>";
    if (hasKg) {
      var kph = foreign ? "" : (ph.kg != null ? fmt(ph.kg, 2) : (et === "bw" ? "+kg" : "kg"));
      h += "<span class='unit' data-u='kg'><input inputmode='decimal' autocomplete='off' aria-label='Satz " + (s + 1) + (et === "bw" ? " Zusatzgewicht" : " Gewicht") + " in kg' data-k='" + k + "' data-s='" + s + "' data-f='kg' placeholder='" + esc(kph) + "' value='" + esc(st ? st.kg : "") + "'></span>";
    }
    h += "<span class='unit' data-u='" + (timeU ? "Sek" : "Wdh") + "'><input inputmode='numeric' autocomplete='off' aria-label='Satz " + (s + 1) + (timeU ? " Sekunden" : " Wiederholungen") + "' data-k='" + k + "' data-s='" + s + "' data-f='reps' placeholder='" + (!foreign && ph.reps != null ? esc(ph.reps) : "") + "' value='" + esc(st ? st.reps : "") + "'></span>";
    h += "<button type='button' class='check' data-act='check' data-k='" + k + "' data-s='" + s + "' aria-label='Satz " + (s + 1) + " erledigt' aria-pressed='" + on + "'>✓</button>";
    if (foreign) h += "<span class='cap'>↳ " + esc(name(own)) + (st.lvl ? " · Stufe " + st.lvl : "") + "</span>";
    else if ((t === "lvl" || t === "lvlt") && logged(st) && st.lvl && st.lvl !== curLvl(w, d, i, rec)) h += "<span class='cap'>↳ Stufe " + st.lvl + "</span>";
    if (active) h += stepsHtml(k, s);
    return h + "</div>";
  }
  function updateSummary() {
    var c = sessionCount(S.week, S.day), el = $("sumText");
    if (!el) return;
    el.textContent = c.done + " von " + c.total + " Sätzen";
    $("sumPct").textContent = Math.round(c.done / Math.max(1, c.total) * 100) + " %";
    $("sumBar").style.width = (c.done / Math.max(1, c.total) * 100) + "%";
    var fin = $("sumDone");
    if (fin) {
      if (!sessionDone(S.week, S.day)) fin.innerHTML = "";
      else {
        var v = 0; slots(S.day).forEach(function (sl, i) { v += volume(work(S.week, S.day, i)); });
        var pr = allPrs().filter(function (x) { return x.c === S.cycle && x.w === S.week && x.d === S.day; });
        fin.innerHTML = "<div class='card fin'><span class='ic' aria-hidden='true'>✓</span><div><strong>Einheit geschafft</strong><p>" + c.done + " Sätze" + (v ? ", " + fmt(v / 1000, 1) + " t bewegt" : "") + "."
          + (pr.length ? " Neue Bestwerte: " + pr.map(function (x) { return esc(name(x.id)) + " " + esc(x.txt); }).join(", ") + "." : "") + "</p></div></div>";
      }
    }
    document.querySelectorAll(".wk").forEach(function (b) {
      var x = +b.dataset.w;
      b.querySelectorAll(".pip").forEach(function (pip, j) { pip.className = "pip" + (sessionDone(x, DAYS[j]) ? " on" : sessionStarted(x, DAYS[j]) ? " half" : ""); });
    });
    document.querySelectorAll(".day").forEach(function (b) { b.classList.toggle("done", sessionDone(S.week, b.dataset.d)); });
  }
  function updateExCount(k) {
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], n = setsFor(w, d, i), done = sets(w, d, i).filter(logged).length;
    var el = $("cnt-" + k); if (el) { el.textContent = done + "/" + n; el.classList.toggle("full", done >= n); }
  }
  function rerenderEx(k) {
    var p = k.split("-"), el = $("ex-" + k); if (!el) return;
    var tmp = document.createElement("div"); tmp.innerHTML = exHtml(+p[0], p[1], +p[2]); el.replaceWith(tmp.firstChild);
    updateSummary();
  }
  function markDate(w, d) { lastLog = Date.now(); if (!S.dates[w + "-" + d]) { S.dates[w + "-" + d] = today(); var sd = $("sessDate"); if (sd && w === S.week && d === S.day) sd.value = today(); syncRemind(); } }
  /* Beginn und Ende der Einheit aus den Haken. Nachträge an anderen Tagen und nach langer Unterbrechung zählen nicht. */
  function markTime(w, d, now) {
    var k = w + "-" + d, t = S.times[k];
    if (S.dates[k] !== today()) return;
    if (!t) S.times[k] = [now, now];
    else if (now >= t[1] && now - t[1] < 90 * 60000) t[1] = now;
  }
  /* Satz bekommt beim ersten Eintrag die aktive Übung (und Stufe) */
  function claim(w, d, i, st) {
    if (logged(st)) return;
    var id = activeEx(w, d, i), e = ensure(w, d, i);
    st.ex = id;
    if (isLadder(id)) st.lvl = curLvl(w, d, i, recommend(w, d, i)); else delete st.lvl;
    if (!isHome(w, d) && !e.ex) e.ex = id;
  }

  /* ---------- Bestwerte ---------- */
  /* Neuer Bestwert = besser als alle früheren Einheiten und alle früheren Sätze dieser Einheit; das erste Mal zählt nicht */
  function isPr(w, d, i, s) {
    var st = sets(w, d, i)[s]; if (!st || num(st.reps) == null) return false;
    var id = setEx(st, d, i), one = function (x) { return metric(id, [{ kg: num(x.kg) || null, reps: num(x.reps), lvl: x.lvl || null, ex: id }]); };
    var before = exHistory(id).filter(function (h) { return h.c < S.cycle || h.p < pos(w, d); });
    if (!before.length) return false;
    var m = one(st), mx = -Infinity;
    before.forEach(function (h) { var x = metric(id, h.ws); if (x.unit === m.unit && x.y > mx) mx = x.y; });
    if (mx === -Infinity) return false;
    sets(w, d, i).slice(0, s).forEach(function (x) { if (logged(x) && num(x.reps) != null && setEx(x, d, i) === id) mx = Math.max(mx, one(x).y); });
    return m.y > mx + 1e-6;
  }
  function allPrs() {
    var out = [];
    Object.keys(usedIds()).forEach(function (id) {
      var mx = {}, first = true;
      exHistory(id).forEach(function (h) {
        var m = metric(id, h.ws), was = mx[m.unit];
        if (!first && was != null && m.y > was + 1e-6) out.push({ id: id, c: h.c, w: h.w, d: h.d, p: h.p, dt: h.dt, txt: m.txt, y: m.y, prev: was, unit: m.unit });
        mx[m.unit] = was == null ? m.y : Math.max(was, m.y); first = false;
      });
    });
    out.sort(function (a, b) { return b.c - a.c || b.p - a.p; });
    return out;
  }

  /* ---------- Abwechslung: Zubehör alle 3–4 Wochen tauschen, Hauptübungen bleiben ---------- */
  function rotation(w, d, i) {
    if (w < 4 || w >= WEEKS || isMain(d, i) || isHome(w, d) || sets(w, d, i).some(logged)) return null;
    var id = activeEx(w, d, i), n = 0;
    for (var x = w - 1; x >= 1; x--) {
      var ids = work(x, d, i).map(function (s) { return s.ex; }).filter(function (e) { return !isLadder(e); });
      if (!ids.length) continue;
      if (ids[0] !== id) break;
      n++;
    }
    var no = S.rot[d + "-" + i];
    if (n < 4 || (no != null && w - no < 3)) return null;
    var cand = slot(d, i).alts.filter(function (a) { return a[2].indexOf("A") >= 0; }).map(function (a) { return a[0]; });
    if (id !== planId(d, i)) cand.push(planId(d, i));
    var here = {}; slots(d).forEach(function (sl, j) { if (j !== i && visible(w, d, j)) here[activeEx(w, d, j)] = 1; });
    cand = cand.filter(function (c) { return c !== id && !here[c]; });
    if (!cand.length) return null;
    function lastUse(c) { var hh = exHistory(c); return hh.length ? hh[hh.length - 1].c * 1000 + hh[hh.length - 1].p : 0; }
    cand.sort(function (a, b) { return lastUse(a) - lastUse(b); });
    return { id: cand[0], n: n };
  }
  /* Höchstens zwei Wechsel pro Einheit, damit der Plan wiedererkennbar bleibt */
  function rotationsFor(w, d) {
    var all = [], out = {};
    slots(d).forEach(function (sl, i) { if (!visible(w, d, i) || suggestAlt(w, d, i)) return; var r = rotation(w, d, i); if (r) all.push({ i: i, r: r }); });
    all.sort(function (a, b) { return b.r.n - a.r.n; }).slice(0, 2).forEach(function (x) { out[x.i] = x.r; });
    return out;
  }

  /* ---------- Auswahlblätter und Dialog ---------- */
  var sheetK = null, sheetBack = null, opener = null;
  function openSheet(title, body, back) {
    if ($("sheet").hidden) opener = document.activeElement;
    sheetBack = back || null;
    $("sheet").innerHTML = "<div class='sheet-in' role='dialog' aria-modal='true' aria-label='" + esc(title) + "'><div class='sheet-head'><h2>" + esc(title) + "</h2><button type='button' class='del big' data-act='sheet-close' aria-label='Schließen'>✕</button></div>" + body + "</div>";
    $("sheet").hidden = false; document.body.classList.add("locked");
    var c = $("sheet").querySelector("[data-act='sheet-close']"); if (c) c.focus({ preventScroll: true });
  }
  function closeSheet() {
    if (onb >= 0) { S.seen = APP_VERSION; onb = -1; queueSave(); }
    $("sheet").hidden = true; $("sheet").innerHTML = ""; sheetK = null; document.body.classList.remove("locked");
    var b = sheetBack; sheetBack = null; if (b) b();
    if (opener && opener.isConnected && $("sheet").hidden) opener.focus({ preventScroll: true });
  }
  var dlgCb = null;
  function ask(text, yes, cb, danger) {
    dlgCb = cb;
    $("dlg").innerHTML = "<div class='dlg-in' role='alertdialog' aria-modal='true' aria-label='Bestätigen'><p>" + esc(text) + "</p><div class='btns'><button type='button' class='btn ghost' data-act='dlg-no'>Abbrechen</button><button type='button' class='btn" + (danger ? " danger" : "") + "' data-act='dlg-yes'>" + esc(yes) + "</button></div></div>";
    $("dlg").hidden = false; $("dlg").querySelector("button").focus();
  }
  function closeDlg(yes) { var cb = dlgCb; dlgCb = null; $("dlg").hidden = true; $("dlg").innerHTML = ""; if (yes && cb) cb(); }

  function openAlts(k, remember, back) {
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], sl = slot(d, i), cur = activeEx(w, d, i), pid = sl.id;
    var pattern = info(pid).m || (guideOf(pid) ? PT[guideOf(pid).pt] : "");
    var h = "<p class='note'>Bewegungsmuster: " + esc(pattern) + ". Bereits eingetragene Sätze bleiben bei ihrer Übung.</p><div class='altlist'>";
    function item(id, tags, est) {
      var it = info(id);
      return "<div class='altitem" + (id === cur ? " cur" : "") + "'><div><b>" + esc(it.n) + "</b>"
        + "<span class='tags'>" + (tags ? tags.split("").map(function (t) { return "<span class='tag t" + t + "'>" + WHY[t] + "</span>"; }).join("") : "<span class='tag'>Planübung</span>") + "</span>"
        + (it.note ? "<small>" + esc(it.note) + "</small>" : "")
        + (est ? "<small class='est'>" + esc(est) + "</small>" : "") + "</div>"
        + (id === cur ? "<span class='curlbl'>aktiv</span>" : "<button type='button' class='btn ghost' data-act='pick-alt' data-id='" + id + "'>Wählen</button>") + "</div>";
    }
    h += item(pid, "", "");
    sl.alts.forEach(function (a) {
      var hh = exHistory(a[0]).filter(function (x) { return x.c < S.cycle || x.p < pos(w, d); }), pv = hh[hh.length - 1], est;
      if (pv) est = "Zuletzt " + label(pv) + ": " + pv.ws.map(function (s) { return fmtSet(a[0], s); }).join(" · ");
      else est = startEstimate(d, i, a[0]).text;
      h += item(a[0], a[2], est);
    });
    h += "</div><label class='remember'><input type='checkbox' id='remember'" + (remember || (S.pref[d + "-" + i] && S.pref[d + "-" + i] !== pid) ? " checked" : "") + "> Auch für die kommenden Einheiten an Tag " + d + " verwenden</label>"
      + "<p class='note'>Bei Schmerzen nur schmerzfreie Varianten wählen. Hält eine Beschwerde länger als 2 Tage an, ärztlich abklären lassen.</p>";
    openSheet("Übung wechseln", h, back); sheetK = k;
  }
  function pickAlt(k, id, remember) {
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], pid = planId(d, i), pk = d + "-" + i;
    if (remember === true) { if (id === pid) delete S.pref[pk]; else S.pref[pk] = id; }
    else if (remember === false) delete S.pref[pk];
    /* Für diese Einheit explizit festhalten, damit der Merker für Folgeeinheiten sie nicht überschreibt */
    ensure(w, d, i).ex = id;
    queueSave(); rerenderEx(k); toast(name(id) + " gewählt");
  }

  /* ---------- Übungskarte: Beschreibung, Muskelbild, Tipps, Notiz ---------- */
  function muscleMap(g) {
    function c(m) { return g.p.indexOf(m) >= 0 ? "mm p" : g.s.indexOf(m) >= 0 ? "mm s" : "mm"; }
    function el(m, x, y, rx, ry) { return "<ellipse class='" + c(m) + "' cx='" + x + "' cy='" + y + "' rx='" + rx + "' ry='" + ry + "'/>"; }
    function body(o) { return "<g transform='translate(" + o + ",0)'><circle class='mm b' cx='50' cy='14' r='10'/><rect class='mm b' x='45' y='23' width='10' height='8'/><path class='mm b' d='M33,32H67L63,62L65,92H35L37,62Z'/><rect class='mm b' x='19' y='74' width='8' height='26' rx='4'/><rect class='mm b' x='73' y='74' width='8' height='26' rx='4'/><rect class='mm b' x='36' y='146' width='11' height='36' rx='5'/><rect class='mm b' x='53' y='146' width='11' height='36' rx='5'/></g>"; }
    var f = body(0) + el("schulter", 29, 38, 7, 8) + el("schulter", 71, 38, 7, 8) + el("brust", 42, 43, 8, 7) + el("brust", 58, 43, 8, 7) + el("bizeps", 25, 58, 5, 12) + el("bizeps", 75, 58, 5, 12)
      + "<rect class='" + c("rumpf") + "' x='42' y='53' width='16' height='32' rx='5'/>" + el("quad", 41, 117, 8, 27) + el("quad", 59, 117, 8, 27);
    var b = "<g transform='translate(110,0)'>" + el("schulter", 29, 38, 7, 8) + el("schulter", 71, 38, 7, 8) + "<path class='" + c("ruecken") + "' d='M36,34H64L62,60L55,80H45L38,60Z'/>" + el("trizeps", 25, 58, 5, 12) + el("trizeps", 75, 58, 5, 12)
      + el("po", 42, 92, 9, 9) + el("po", 58, 92, 9, 9) + el("ham", 41, 123, 7, 21) + el("ham", 59, 123, 7, 21) + el("waden", 41, 161, 6, 14) + el("waden", 59, 161, 6, 14) + "</g>";
    return "<svg class='mmap' viewBox='0 0 210 190' role='img' aria-label='Beanspruchte Muskeln: " + esc(g.p.concat(g.s).map(function (m) { return G.MUSCLE[m]; }).join(", ")) + "'>" + f + body(110) + b + "<text x='50' y='189' text-anchor='middle'>vorn</text><text x='160' y='189' text-anchor='middle'>hinten</text></svg>";
  }
  function ul(a) { return "<ul>" + a.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>"; }
  function infoHtml(id, lvl, k) {
    var g = guideOf(id, lvl), it = info(id), h = "";
    if (!g) return "<p>Keine Beschreibung vorhanden.</p>";
    if (isLadder(id)) h += "<p class='lead'>Stufe " + lvl + ": " + esc(it.ladder.levels[lvl - 1][0]) + "</p>";
    h += "<div class='infotop'><div class='musc'><p><b>Hauptmuskeln</b><br>" + g.p.map(function (m) { return G.MUSCLE[m]; }).join(", ") + "</p>" + (g.s.length ? "<p><b>Helfen mit</b><br>" + g.s.map(function (m) { return G.MUSCLE[m]; }).join(", ") + "</p>" : "") + "</div>" + muscleMap(g) + "</div>";
    h += "<div class='inf'><h3>Start</h3><p>" + esc(g.start) + "</p><h3>Ausführung</h3><p>" + esc(g.exec) + "</p><h3>Häufige Fehler</h3>" + ul(g.err) + "<h3>Tipps</h3>" + ul(g.tip) + "</div>";
    if (g.safe) h += "<p class='safety'>⚠ " + esc(g.safe) + "</p>";
    var hh = exHistory(id);
    if (hh.length) {
      var ms = hh.map(function (s) { return { s: s, m: metric(id, s.ws) }; }), bb = ms.reduce(function (a, x) { return x.m.y > a.m.y ? x : a; });
      h += "<p class='last'>Dein Bestwert: <b>" + esc(bb.m.txt) + "</b> (" + label(bb.s) + ") · " + hh.length + " Einheit" + (hh.length > 1 ? "en" : "") + "</p>";
    }
    h += "<div class='field'><label for='exNote'>Deine Notiz zu dieser Übung</label><textarea class='small' id='exNote' data-id='" + esc(id) + "' placeholder='z. B. Sitzhöhe 5, enger Griff'>" + esc(S.exNotes[id] || "") + "</textarea></div>";
    return h;
  }
  function openInfo(k, focusNote) {
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], id = activeEx(w, d, i), lvl = isLadder(id) ? curLvl(w, d, i, recommend(w, d, i)) : 0, was = S.exNotes[id] || "";
    openSheet(name(id), infoHtml(id, lvl, k), function () { if ((S.exNotes[id] || "") !== was) rerenderEx(k); });
    if (focusNote) { $("exNote").focus(); $("exNote").scrollIntoView({ block: "center" }); }
  }

  /* ---------- Rechner ---------- */
  var BARBELL = { kniebeuge: 1, bankdruecken: 1, kreuzheben: 1, rdl_lh: 1, lh_schraeg: 1, rackpull: 1, hipthrust: 1 };
  function warmups(kg, bar) {
    return [[0.4, 8], [0.6, 5], [0.8, 2]].map(function (x) { return { kg: Math.max(bar || 0, kg >= 20 ? round(kg * x[0], 2.5) : Math.max(0.5, round(kg * x[0], 0.5))), reps: x[1] }; });
  }
  function platesFor(kg, bar) {
    var side = Math.round((kg - bar) / 2 * 1000) / 1000, out = [], left = side;
    if (side < 0) return null;
    S.set.plates.slice().sort(function (a, b) { return b - a; }).forEach(function (p) { while (left >= p - 1e-9) { out.push(p); left = Math.round((left - p) * 1000) / 1000; } });
    return { list: out, left: left, near: kg - left * 2 };
  }
  var calc = { kg: "", bar: 20, rk: "", rr: "" };
  function openCalc(kg, id) {
    calc.kg = kg ? String(kg).replace(".", ",") : ""; calc.bar = !id || BARBELL[id] ? S.set.bar : 0; calc.rk = calc.kg; calc.rr = "";
    var h = "<div class='field'><label for='cKg'>Arbeitsgewicht in kg</label><input class='inp' id='cKg' inputmode='decimal' value='" + esc(calc.kg) + "' placeholder='z. B. 60'></div>"
      + "<div class='field'><label>Stange</label><div class='chips'>" + [[20, "20 kg"], [15, "15 kg"], [10, "10 kg"], [0, "Maschine / Hantel"]].map(function (b) { return "<button type='button' class='fchip' data-act='calc-bar' data-v='" + b[0] + "' aria-pressed='" + (calc.bar === b[0]) + "'>" + b[1] + "</button>"; }).join("") + "</div></div>"
      + "<div id='cOut'></div>"
      + "<div class='inf'><h3>1RM schätzen</h3></div><div class='row2 two'><div class='field'><label for='cRk'>kg</label><input class='inp' id='cRk' inputmode='decimal' value='" + esc(calc.rk) + "'></div><div class='field'><label for='cRr'>Wiederholungen</label><input class='inp' id='cRr' inputmode='numeric' placeholder='z. B. 8'></div></div><div id='cRm'></div>";
    openSheet("Rechner", h); calcOut();
  }
  function calcOut() {
    var kg = num(calc.kg), h = "";
    if (kg && kg > 0) {
      h += "<div class='inf'><h3>Aufwärmsätze</h3><div class='tw'><table><thead><tr><th>Satz</th><th>Gewicht</th><th>Wdh.</th></tr></thead><tbody>" + (calc.bar ? "<tr><td>1</td><td>leere Stange</td><td>10</td></tr>" : "")
        + warmups(kg, calc.bar).map(function (x, j) { return "<tr><td>" + (j + 1 + (calc.bar ? 1 : 0)) + "</td><td>" + fmt(x.kg, 2) + " kg</td><td>" + x.reps + "</td></tr>"; }).join("") + "</tbody></table></div><p class='note'>40 %, 60 % und 80 % vom Arbeitsgewicht. Kurze Pausen, das soll nicht ermüden.</p></div>";
      if (calc.bar) {
        var p = platesFor(kg, calc.bar);
        h += "<div class='inf'><h3>Scheiben pro Seite</h3>";
        if (!p) h += "<p>Weniger als die leere Stange (" + calc.bar + " kg).</p>";
        else if (!p.list.length && !p.left) h += "<p>Nur die leere Stange.</p>";
        else h += "<p class='plates'>" + p.list.map(function (x) { return "<span>" + fmt(x, 2) + "</span>"; }).join("") + "</p>" + (p.left > 0.001 ? "<p class='note'>Geht mit deinen Scheiben nicht genau auf. Am nächsten darunter: " + fmt(p.near, 2) + " kg.</p>" : "");
        h += "<details><summary>Vorhandene Scheiben</summary><div class='chips' style='margin-top:10px'>" + [25, 20, 15, 10, 5, 2.5, 1.25, 0.5].map(function (x) { return "<button type='button' class='fchip' data-act='plate' data-v='" + x + "' aria-pressed='" + (S.set.plates.indexOf(x) >= 0) + "'>" + fmt(x, 2) + "</button>"; }).join("") + "</div></details></div>";
      }
    } else h = "<p class='note'>Arbeitsgewicht eingeben, dann stehen hier Aufwärmsätze und Scheiben.</p>";
    var op = $("cOut").querySelector("details"), wasOpen = op && op.open;
    $("cOut").innerHTML = h;
    if (wasOpen && $("cOut").querySelector("details")) $("cOut").querySelector("details").open = true;
    rmOut();
  }
  function rmOut() {
    var a = num(calc.rk), b = num(calc.rr), e = e1rm(a, b);
    $("cRm").innerHTML = e ? "<p class='lead'>Etwa " + fmt(e) + " kg für 1 Wiederholung</p><div class='tw'><table><thead><tr><th>Wdh.</th><th>Gewicht</th></tr></thead><tbody>" + [3, 5, 8, 10, 12].map(function (n) { return "<tr><td>" + n + "</td><td>" + fmt(roundKg(e / (1 + n / 30)), 2) + " kg</td></tr>"; }).join("") + "</tbody></table></div><p class='note'>Schätzung nach Epley. Am genauesten bis etwa 10 Wiederholungen." + (b > 15 ? " Über 15 Wiederholungen wird mit 15 gerechnet." : "") + "</p>" : "<p class='note'>Gewicht und Wiederholungen aus deinem besten Satz eingeben.</p>";
  }

  /* ---------- Plan anpassen ---------- */
  var planDay = "A";
  function planFrom(d) { return Math.min(WEEKS, sessionDone(S.week, d) ? S.week + 1 : S.week); }
  function editPlan(d, i, ch) {
    var k = d + "-" + i, w = planFrom(d), c = cfg(w, d, i), n = { from: w, ds: "ds" in ch ? ch.ds : c.ds, off: "off" in ch ? ch.off : c.off };
    S.planEdit[k] = (S.planEdit[k] || []).filter(function (e) { return e.from < w; }).concat([n]); queueSave();
  }
  function openPlan(d) {
    planDay = d || planDay; d = planDay;
    var w = planFrom(d), h = "<div class='seg' role='group' aria-label='Tag'>" + DAYS.map(function (x) { return "<button type='button' data-act='plan-day' data-d='" + x + "' aria-pressed='" + (x === d) + "'>Tag " + x + "</button>"; }).join("") + "</div>"
      + "<p class='note'>Änderungen gelten ab Woche " + w + ". Frühere Einheiten bleiben, wie sie sind. In Einstieg und Deload rechnet die App die Sätze automatisch herunter.</p><div class='altlist'>";
    var off = [];
    slots(d).forEach(function (sl, i) {
      var c = cfg(w, d, i), b = Math.max(1, Math.min(6, sl.b + (c.ds || 0))), id = S.pref[d + "-" + i] || sl.id;
      if (c.off) { off.push([i, id]); return; }
      h += "<div class='altitem plan'><div><b>" + esc(name(id)) + "</b><small>" + (isMain(d, i) ? "Hauptübung, bleibt den ganzen Block" : sl.added ? "Von dir ergänzt" : "Zubehör") + " · " + esc(sl.reps) + "</small></div>"
        + "<div class='pctl'><button type='button' class='stp' data-act='plan-sets' data-i='" + i + "' data-v='-1' aria-label='Ein Satz weniger'" + (b <= 1 ? " disabled" : "") + ">−</button><span class='mono'>" + b + " Sätze</span><button type='button' class='stp' data-act='plan-sets' data-i='" + i + "' data-v='1' aria-label='Ein Satz mehr'" + (b >= 6 ? " disabled" : "") + ">+</button></div>"
        + "<div class='btns'><button type='button' class='link' data-act='plan-swap' data-i='" + i + "'>Tauschen</button>" + (isMain(d, i) ? "" : "<button type='button' class='link' data-act='plan-off' data-i='" + i + "'>Entfernen</button>") + "</div></div>";
    });
    h += "</div><div class='btns'><button type='button' class='btn' data-act='plan-add'>Übung ergänzen</button></div>";
    if (off.length) h += "<div class='inf'><h3>Entfernt</h3></div><div class='btns'>" + off.map(function (o) { return "<button type='button' class='link' data-act='plan-on' data-i='" + o[0] + "'>+ " + esc(name(o[1])) + "</button>"; }).join("") + "</div>";
    openSheet("Plan anpassen", h, function () { if (S.tab === "train") renderTrain(); });
  }
  function openAdd() {
    var d = planDay, w = planFrom(d), here = {}, groups = {};
    slots(d).forEach(function (sl, i) { if (!cfg(w, d, i).off) here[S.pref[d + "-" + i] || sl.id] = 1; });
    Object.keys(EX).forEach(function (id) { if (!here[id]) { var m = G.EX[id].p[0]; (groups[m] = groups[m] || []).push(id); } });
    var h = "<p class='note'>Für Tag " + d + " ab Woche " + w + ". 5–7 Übungen pro Einheit reichen in 45–60 Minuten.</p>" + Object.keys(G.MUSCLE).filter(function (m) { return groups[m]; }).map(function (m) {
      return "<details><summary>" + G.MUSCLE[m] + "</summary><div class='altlist' style='margin-top:10px'>" + groups[m].map(function (id) { return "<div class='altitem'><div><b>" + esc(name(id)) + "</b><small>" + esc(G.EX[id].exec.split(". ")[0]) + ".</small></div><button type='button' class='btn ghost' data-act='plan-pick' data-id='" + id + "'>Wählen</button></div>"; }).join("") + "</div></details>";
    }).join("");
    openSheet("Übung ergänzen", h, function () { openPlan(); });
  }
  var HOME_OF = { brust: "h_push", ruecken: "h_row", schulter: "h_lateral", bizeps: "h_curl", trizeps: "h_triceps", quad: "h_squat", ham: "h_ham", po: "h_hinge", waden: "h_calf", rumpf: "h_core" };
  function addToPlan(id) {
    var g = G.EX[id], d = planDay, heavy = "khpz".indexOf(g.pt) >= 0, time = isTime(id);
    (S.planAdd[d] = S.planAdd[d] || []).push({ id: id, b: 3, reps: time ? "30–45 Sek." : heavy ? "8–12" : "10–15", rest: heavy ? "90 Sek." : "60 Sek.", home: g.p[0] === "schulter" && g.pt === "p" ? "h_vpush" : g.p[0] === "schulter" && g.pt === "z" ? "h_rear" : HOME_OF[g.p[0]], from: planFrom(d) });
    queueSave(); toast(name(id) + " ergänzt");
  }

  /* ---------- Neuer Zyklus ---------- */
  function startCycle(variants) {
    saveBackup("backup-cycle.json", JSON.stringify(S), true);
    var ds = Object.keys(S.dates).map(function (k) { return S.dates[k]; }).sort(), c = { n: S.cycle, start: ds[0] || "", end: ds[ds.length - 1] || "" };
    ["logs", "feel", "pain", "dates", "notes", "homeSess", "short", "times", "pref", "planEdit", "planAdd"].forEach(function (f) { c[f] = clone(S[f]); });
    var pref = {}, edits = {}, adds = {};
    DAYS.forEach(function (d) {
      var here = {};
      slots(d).forEach(function (sl, i) { here[S.pref[d + "-" + i] || sl.id] = 1; });
      slots(d).forEach(function (sl, i) {
        var k = d + "-" + i, cur = S.pref[k] || sl.id, last = cfg(WEEKS, d, i), next = cur;
        if (variants && !isMain(d, i) && !last.off) {
          var cand = sl.alts.filter(function (a) { return a[2].indexOf("A") >= 0 && !here[a[0]]; }).map(function (a) { return a[0]; });
          if (cand.length) { next = cand[0]; here[next] = 1; }
        }
        if (next !== sl.id) pref[k] = next;
        if (last.off || last.ds) edits[k] = [{ from: 1, ds: last.ds, off: last.off }];
      });
      if (S.planAdd[d]) adds[d] = clone(S.planAdd[d]).map(function (a) { a.from = 1; return a; });
    });
    S.cycles.push(c); S.cycle++;
    ["logs", "feel", "pain", "dates", "notes", "homeSess", "short", "times", "rot"].forEach(function (f) { S[f] = {}; });
    S.pref = pref; S.planEdit = edits; S.planAdd = adds; S.week = 1; S.day = "A";
    queueSave(); flushSave(); go("train"); toast("Zyklus " + S.cycle + " gestartet. Alle alten Werte bleiben im Verlauf.");
  }
  function undoCycle() {
    var c = S.cycles.pop(); if (!c) return;
    ["logs", "feel", "pain", "dates", "notes", "homeSess", "short", "times", "pref", "planEdit", "planAdd"].forEach(function (f) { S[f] = c[f] || {}; });
    S.cycle = c.n; S.week = WEEKS; S.day = "C"; queueSave(); flushSave(); renderData(); toast("Zyklus " + c.n + " ist wieder offen");
  }
  function openCycle() {
    var c = 0, open = nextSession(); allSessions().forEach(function (s) { if (s.done) c++; });
    openSheet("Neuer Zyklus", "<p>Zyklus " + S.cycle + ": " + c + " von 30 Einheiten komplett." + (open ? " Offen ist noch W" + open.w + open.d + ", das ist kein Hindernis." : "") + "</p>"
      + "<p>Der neue Zyklus beginnt wieder mit Woche 1. Startgewichte sind 95 % vom letzten Stand vor dem Deload. Alle bisherigen Sätze, Bestwerte und Diagramme bleiben im Verlauf.</p>"
      + "<div class='altlist'><div class='altitem'><div><b>Gleiche Übungen</b><small>Gut, wenn du bei allen Übungen noch Fortschritt siehst.</small></div><button type='button' class='btn' data-act='cycle-go' data-v='0'>Starten</button></div>"
      + "<div class='altitem'><div><b>Neue Varianten beim Zubehör</b><small>Hauptübungen bleiben, das Zubehör wechselt auf die nächste Alternative. Einzeln änderbar unter „Plan anpassen“.</small></div><button type='button' class='btn' data-act='cycle-go' data-v='1'>Starten</button></div></div>"
      + "<p class='note'>Vorher wird automatisch gesichert. Solange du noch nichts eingetragen hast, lässt sich der Start unter „Daten“ zurücknehmen.</p>");
  }

  /* ---------- Diagramme (SVG, eine Datenreihe, Tipp für Werte) ---------- */
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  function chartWidth() { return Math.max(260, Math.min(680, ($("view").clientWidth || 340) - 26)); }
  function chart(pts, opt) {
    var W = chartWidth(), H = 170, L = 40, R = 10, T = 14, B = 24, iw = W - L - R, ih = H - T - B;
    var vals = pts.map(function (p) { return p.y; }).concat(pts.map(function (p) { return p.raw; })).filter(function (v) { return v != null; });
    if (!vals.length) return "<p class='note'>Noch keine Werte.</p>";
    var lo = opt.type === "bar" ? 0 : Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (opt.type !== "bar") { var pad = Math.max((hi - lo) * 0.15, hi * 0.03, opt.minPad || 1); lo = Math.max(0, lo - pad); hi = hi + pad; }
    var top = opt.type === "bar" ? niceMax(hi) : hi, span = top - lo || 1;
    var n = pts.length, step = iw / n;
    function X(j) { return L + step * j + step / 2; }
    function Y(v) { return T + ih - (v - lo) / span * ih; }
    var s = "<svg class='chart' viewBox='0 0 " + W + " " + H + "' width='100%' role='img' aria-label='" + esc(opt.label) + "'>";
    for (var g = 0; g <= 3; g++) {
      var gv = lo + span * g / 3, gy = Y(gv);
      s += "<line class='grid' x1='" + L + "' x2='" + (W - R) + "' y1='" + gy + "' y2='" + gy + "'/>";
      s += "<text class='axis' x='" + (L - 6) + "' y='" + (gy + 4) + "' text-anchor='end'>" + esc(opt.fmtAxis ? opt.fmtAxis(gv) : fmt(gv, 0)) + "</text>";
    }
    var every = Math.ceil(n / Math.max(1, Math.floor(iw / (String(pts[0].x).length > 4 ? 52 : 38))));
    pts.forEach(function (p, j) { if (j % every === 0 || j === n - 1) s += "<text class='axis' x='" + X(j) + "' y='" + (H - 6) + "' text-anchor='middle'>" + esc(p.x) + "</text>"; });
    var maxJ = -1, maxV = -Infinity;
    pts.forEach(function (p, j) { if (p.y != null && p.y >= maxV) { maxV = p.y; maxJ = j; } });
    if (opt.type === "bar") {
      var bw = Math.min(28, step * 0.6);
      pts.forEach(function (p, j) {
        if (p.y == null || p.y <= 0) return;
        var y = Y(p.y), x = X(j) - bw / 2, hgt = T + ih - y, rr = Math.min(4, hgt, bw / 2);
        s += "<path class='br' d='M" + x + "," + (T + ih) + "V" + (y + rr) + "Q" + x + "," + y + " " + (x + rr) + "," + y + "H" + (x + bw - rr) + "Q" + (x + bw) + "," + y + " " + (x + bw) + "," + (y + rr) + "V" + (T + ih) + "Z'/>";
      });
    } else {
      var path = "", started = false;
      pts.forEach(function (p, j) { if (p.y == null) return; path += (started ? "L" : "M") + X(j) + "," + Y(p.y); started = true; });
      pts.forEach(function (p, j) { if (p.raw != null) s += "<circle class='rawdot' cx='" + X(j) + "' cy='" + Y(p.raw) + "' r='3.5'/>"; });
      s += "<path class='ln' d='" + path + "'/>";
      pts.forEach(function (p, j) { if (p.y != null) s += "<circle class='dot' cx='" + X(j) + "' cy='" + Y(p.y) + "' r='4.5'/>"; });
    }
    if (opt.last) pts.forEach(function (p, j) { if (p.y != null) { maxJ = j; maxV = p.y; } });
    if (maxJ >= 0) s += "<text class='lbl' x='" + Math.min(W - R - 30, Math.max(L + 30, X(maxJ))) + "' y='" + (Y(maxV) - 8) + "' text-anchor='middle'>" + esc(opt.fmtVal ? opt.fmtVal(maxV, pts[maxJ]) : fmt(maxV)) + "</text>";
    pts.forEach(function (p, j) {
      if (p.y == null) return;
      s += "<rect class='hit' x='" + (X(j) - step / 2) + "' y='" + T + "' width='" + step + "' height='" + ih + "' data-tip='" + esc(p.tip) + "'/>";
    });
    return s + "</svg>";
  }

  /* ---------- Rendering: Fortschritt ---------- */
  function sessionIsHome(w, d) { return slots(d).some(function (sl, i) { return sets(w, d, i).some(function (s) { return logged(s) && isLadder(s.ex || ""); }); }); }
  function allSessions() {
    var out = [];
    for (var w = 1; w <= WEEKS; w++) DAYS.forEach(function (d) { if (sessionStarted(w, d)) out.push({ w: w, d: d, p: pos(w, d), done: sessionDone(w, d), home: sessionIsHome(w, d), dt: D().dates[w + "-" + d] || "", share: sessionCount(w, d) }); });
    return out;
  }
  function everySession() { var out = []; eachCycle(function (n) { allSessions().forEach(function (s) { s.c = n; out.push(s); }); }); return out; }
  function cycleOf(n) { return n === S.cycle ? null : S.cycles.filter(function (c) { return c.n === n; })[0] || null; }
  function usedIds() {
    var seen = {};
    eachCycle(function () {
      var L = D().logs;
      Object.keys(L).forEach(function (k) {
        var e = L[k]; if (!e || !e.sets) return;
        var p = k.split("-"), d = p[1], i = +p[2]; if (!PLAN[d] || !slot(d, i)) return;
        e.sets.forEach(function (s) { if (logged(s) && num(s.reps) != null) seen[setEx(s, d, i)] = 1; });
      });
    });
    return seen;
  }
  function sessVolume(w, d) { var v = 0; slots(d).forEach(function (sl, i) { v += volume(work(w, d, i)); }); return v; }
  function weekVolume(w) { return DAYS.reduce(function (a, d) { return a + sessVolume(w, d); }, 0); }
  function countSets(L) { var n = 0; Object.keys(L).forEach(function (k) { var e = L[k]; if (e && e.sets) n += e.sets.filter(logged).length; }); return n; }
  function totalSets() { var n = 0; eachCycle(function () { n += countSets(D().logs); }); return n; }
  function records() {
    var used = usedIds(), out = [];
    Object.keys(used).forEach(function (id) {
      var ss = exHistory(id); if (!ss.length) return;
      var ms = ss.map(function (s) { return { s: s, m: metric(id, s.ws) }; });
      var b = ms.reduce(function (a, x) { return x.m.y > a.m.y ? x : a; });
      out.push({ id: id, n: name(id), txt: b.m.txt, w: label(b.s), first: ms[0].m.y, last: ms[ms.length - 1].m.y, unit: b.m.unit });
    });
    var order = [];
    DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (sl) { order.push(sl.id); }); });
    function rank(x) { var o = order.indexOf(x.id); return o >= 0 ? o : (isLadder(x.id) ? 200 : 100); }
    out.sort(function (a, b) { return rank(a) - rank(b); });
    return out;
  }
  function sortedBody() { return S.body.slice().sort(function (a, c) { return a.date < c.date ? -1 : 1; }); }
  /* Mittel der letzten 7 Tage je Eintrag, glättet Wasserschwankungen */
  function smoothBody() {
    var b = sortedBody();
    return b.map(function (x) { var w = b.filter(function (y) { var g = daysBetween(y.date, x.date); return g >= 0 && g < 7; }); return { date: x.date, kg: x.kg, hc: x.hc, avg: w.reduce(function (a, y) { return a + y.kg; }, 0) / w.length }; });
  }
  function bodyTrend() {
    var b = smoothBody();
    if (b.length < 2) return null;
    var last = b[b.length - 1], from = null;
    for (var j = b.length - 2; j >= 0; j--) { if (daysBetween(b[j].date, last.date) >= 10) { from = b[j]; break; } }
    if (!from) from = b[0];
    var days = daysBetween(from.date, last.date);
    if (days < 6) return null;
    return { perWeek: (last.avg - from.avg) / days * 7, days: days };
  }

  /* ---------- Wochenziel, Serie, Muskelgruppen ---------- */
  function addDays(iso, n) { return new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10); }
  function monday(iso) { return addDays(iso, -((new Date(Date.parse(iso)).getUTCDay() + 6) % 7)); }
  function counts(s) { return s.done || s.share.done / Math.max(1, s.share.total) >= 0.5; }
  function weekDone() { var m = monday(today()); return everySession().filter(function (s) { return s.dt && monday(s.dt) === m && counts(s); }); }
  /* Trainingswochen in Folge mit mindestens 2 Einheiten. Die laufende Woche bricht die Serie nie.
     Alte Einträge ohne Datum zählen über ihre Planwoche. */
  function streak() {
    var by = {}, un = {}, ss = everySession().filter(counts), first = null, n = 0;
    ss.forEach(function (s) {
      if (s.dt) { var m = monday(s.dt); by[m] = (by[m] || 0) + 1; if (!first || s.dt < first.dt) first = s; }
      else { var k = s.c * 100 + s.w; un[k] = (un[k] || 0) + 1; }
    });
    var cur = monday(today()), chain = true, start = first ? monday(first.dt) : null;
    if (first) {
      if ((by[cur] || 0) >= 2) n++;
      for (var m = addDays(cur, -7); m >= start; m = addDays(m, -7)) {
        var have = by[m] || 0;
        if (m === start && have) have += un[first.c * 100 + first.w] || 0;
        if (have >= 2) n++; else { chain = false; break; }
      }
      if (start === cur && !(by[cur] >= 2) && by[cur] + (un[first.c * 100 + first.w] || 0) >= 2) n++;
      if (!chain) return n;
    }
    var keys = Object.keys(un).map(Number).filter(function (k) { return !first || k < first.c * 100 + first.w; }).sort(function (a, b) { return b - a; });
    var exp = first ? first.c * 100 + first.w - 1 : keys[0];
    for (var j = 0; j < keys.length; j++) { if (keys[j] !== exp || un[keys[j]] < 2) { if (!first && j === 0) { exp = keys[j] - 1; continue; } break; } n++; exp--; }
    return n;
  }
  function muscleWeek(w) {
    var m = {}, pt = { k: 0, h: 0, p: 0, z: 0 };
    Object.keys(G.MUSCLE).forEach(function (x) { m[x] = 0; });
    DAYS.forEach(function (d) { slots(d).forEach(function (sl, i) { work(w, d, i).forEach(function (s) {
      var g = guideOf(s.ex, s.lvl); if (!g) return;
      g.p.forEach(function (x) { m[x] += 1; }); g.s.forEach(function (x) { m[x] += 0.5; });
      if (g.pt in pt) pt[g.pt]++;
      else if (g.pt === "i" && g.p[0] === "ham") pt.h++; else if (g.pt === "i" && g.p[0] === "quad") pt.k++;
    }); }); });
    return { m: m, pt: pt };
  }
  function targetOf(m, w) { var f = w <= 3 ? 0.5 : w === WEEKS ? 0.4 : 1; return [Math.max(1, Math.round(G.TARGET[m][0] * f)), Math.round(G.TARGET[m][1] * (w <= 3 ? 0.75 : f))]; }
  function lastWeek() { var l = 0; allSessions().forEach(function (s) { if (s.w > l) l = s.w; }); return l; }
  function balance(w) {
    var out = [], mw = muscleWeek(w), miss = DAYS.filter(function (d) { return !sessionDone(w, d); });
    if (DAYS.length - miss.length < 2) return [{ k: "info", t: "Für die Auswertung braucht es mindestens zwei komplette Einheiten in Woche " + w + "." }];
    var low = Object.keys(mw.m).filter(function (m) { return mw.m[m] < targetOf(m, w)[0]; });
    if (low.length && miss.length) out.push({ k: "warn", t: low.map(function (m) { return G.MUSCLE[m]; }).join(", ") + " unter dem Richtwert, weil Tag " + miss.join(" und ") + " noch fehlt. Mit der Einheit passt es wieder." });
    else low.forEach(function (m) {
      var hit = null;
      DAYS.forEach(function (d) { slots(d).forEach(function (sl, i) { if (hit || isMain(d, i) || !visible(w, d, i)) return; var id = activeEx(w, d, i), g = guideOf(id, 1); if (g && g.p.indexOf(m) >= 0) hit = { d: d, n: name(id) }; }); });
      var gap = Math.ceil(targetOf(m, w)[0] - mw.m[m]);
      out.push({ k: "warn", t: G.MUSCLE[m] + ": " + fmt(mw.m[m]) + " von mindestens " + targetOf(m, w)[0] + " Sätzen. " + (hit ? "Vorschlag: " + (gap > 1 ? "1–2 Sätze" : "1 Satz") + " mehr bei " + hit.n + " (Tag " + hit.d + ")." : "Vorschlag: unter „Plan anpassen“ eine Übung ergänzen.") });
    });
    if (!miss.length) {
      var p = mw.pt.p, z = mw.pt.z, k = mw.pt.k, h = mw.pt.h;
      if (p && z / p < 0.8) out.push({ k: "warn", t: "Mehr Drücken als Ziehen (" + p + ":" + z + " Sätze). Vorschlag: ein Satz Rudern oder Face Pulls mehr, das hält die Schultern gesund." });
      if (z && p / z < 0.6) out.push({ k: "warn", t: "Deutlich mehr Ziehen als Drücken (" + z + ":" + p + " Sätze). Vorschlag: ein Satz Brust- oder Schulterdrücken mehr." });
      if (k && h / k < 0.6) out.push({ k: "warn", t: "Mehr Knie- als Hüftübungen (" + k + ":" + h + " Sätze). Vorschlag: ein Satz Rumänisches Kreuzheben oder Beinbeuger mehr." });
      if (h && k / h < 0.6) out.push({ k: "warn", t: "Mehr Hüft- als Knieübungen (" + h + ":" + k + " Sätze). Vorschlag: ein Satz Kniebeuge oder Beinpresse mehr." });
    }
    if (!out.length) out.push({ k: "ok", t: "Ausgewogen: Drücken " + mw.pt.p + " zu Ziehen " + mw.pt.z + " Sätze, Knie " + mw.pt.k + " zu Hüfte " + mw.pt.h + "." });
    return out;
  }

  var P = { tab: "kraft", metric: "e1", mw: 0, cal: "", rev: "", all: false };
  function renderProgress() {
    var h = "<div class='chips scroll' role='group' aria-label='Bereich'>" + [["kraft", "Kraft"], ["muskeln", "Muskeln"], ["koerper", "Körper"], ["kalender", "Kalender"], ["rueckblick", "Rückblick"]].map(function (t) { return "<button type='button' class='fchip' data-act='ptab' data-v='" + t[0] + "' aria-pressed='" + (P.tab === t[0]) + "'>" + t[1] + "</button>"; }).join("") + "</div>";
    h += P.tab === "muskeln" ? muscleHtml() : P.tab === "koerper" ? bodyHtml() : P.tab === "kalender" ? calHtml() : P.tab === "rueckblick" ? reviewHtml() : strengthHtml();
    $("view").innerHTML = h;
    if (P.tab === "koerper") loadPhotos();
    var on = document.querySelector(".chips.scroll [aria-pressed='true']");
    if (on) on.parentNode.scrollLeft = on.offsetLeft - 60;
  }
  function strengthHtml() {
    var done = allSessions().filter(function (s) { return s.done; }).length, totalVol = 0;
    everySession().forEach(function (s) { totalVol += within(cycleOf(s.c), function () { return sessVolume(s.w, s.d); }); });
    var recs = records(), improved = recs.filter(function (r) { return r.last > r.first; }).length;
    var h = "<div class='tiles'>"
      + tile(done + "<small style='font-size:18px'>/30</small>", "Einheiten komplett" + (S.cycles.length ? " (Zyklus " + S.cycle + ")" : ""))
      + tile(fmt(totalSets(), 0), "Sätze eingetragen")
      + tile(fmt(totalVol / 1000, 1) + " t", "Bewegtes Gewicht")
      + tile(improved + "/" + recs.length, "Übungen verbessert")
      + "</div>";

    var wp = [];
    for (var x = 1; x <= WEEKS; x++) { var v = weekVolume(x); wp.push({ x: "W" + x, y: v || null, tip: "W" + x + ": " + fmt(v / 1000, 2) + " t" }); }
    h += "<section class='section'><span class='eyebrow'>Gewicht × Wiederholungen, Übungen mit Gewicht</span><h2>Volumen pro Woche" + (S.cycles.length ? " · Zyklus " + S.cycle : "") + "</h2><div class='chart-box'>"
      + chart(wp, { type: "bar", label: "Trainingsvolumen pro Woche in Tonnen", fmtAxis: function (v) { return fmt(v / 1000, 1) + "t"; }, fmtVal: function (v) { return fmt(v / 1000, 1) + " t"; } }) + "</div></section>";

    var used = usedIds(), pick = S.pick && (EX[S.pick] || (isLadder(S.pick) && ladderOf(S.pick))) ? S.pick : "bankdruecken";
    var groups = [["Plan (Studio)", []], ["Alternativen (Studio)", []], ["Zuhause", []]], planIds = {};
    DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (sl) { if (!planIds[sl.id]) { planIds[sl.id] = 1; groups[0][1].push(sl.id); } }); });
    Object.keys(used).forEach(function (id) { if (isLadder(id)) groups[2][1].push(id); else if (!planIds[id]) groups[1][1].push(id); });
    var it = info(pick), ss = exHistory(pick), lad = it.t === "lvl" || it.t === "lvlt", kgEx = it.t === "kg", mt = kgEx ? P.metric : "e1";
    var kind = mt === "top" ? "Schwerstes Gewicht der Einheit" : mt === "vol" ? "Gewicht × Wiederholungen der Einheit" : kgEx ? "Geschätztes 1RM (Epley) aus dem besten Satz" : lad ? "Stufe + Fortschritt innerhalb der Stufe" : it.t === "time" ? "Längster Satz" : "Meiste Wiederholungen";
    h += "<section class='section'><span class='eyebrow'>" + kind + "</span><h2>Übung im Verlauf</h2>";
    h += "<select id='pick' aria-label='Übung wählen'>" + groups.filter(function (g) { return g[1].length; }).map(function (g) {
      return "<optgroup label='" + g[0] + "'>" + g[1].map(function (id) { return "<option value='" + id + "'" + (id === pick ? " selected" : "") + ">" + esc(name(id)) + (used[id] ? "" : " (keine Einträge)") + "</option>"; }).join("") + "</optgroup>";
    }).join("") + "</select>";
    if (kgEx) h += "<div class='seg' role='group' aria-label='Kennzahl'>" + [["e1", "1RM"], ["top", "Gewicht"], ["vol", "Volumen"]].map(function (m) { return "<button type='button' data-act='pmetric' data-v='" + m[0] + "' aria-pressed='" + (mt === m[0]) + "'>" + m[1] + "</button>"; }).join("") + "</div>";
    if (kgEx && mt === "e1") h += "<p class='note'>1RM = geschätztes Gewicht für genau eine Wiederholung, berechnet aus deinem besten Satz.</p>";
    if (!ss.length) h += "<p class='note'>Für diese Übung gibt es noch keine Einträge.</p>";
    else {
      var pts = ss.map(function (s) {
        var m = metric(pick, s.ws), y = mt === "top" ? topKg(s.ws) : mt === "vol" ? volume(s.ws) : m.y, tail = mt === "vol" ? fmt(y, 0) + " kg gesamt" : m.txt + (kgEx && mt === "e1" ? " → " + fmt(m.y) + " kg" : "");
        return { x: label(s), y: y, tip: label(s) + (s.dt ? " (" + dateDe(s.dt) + ")" : "") + ": " + tail, m: m };
      });
      h += "<div class='chart-box'>" + chart(pts, { type: "line", label: "Verlauf " + it.n, minPad: lad ? 0.3 : 1,
        fmtAxis: lad ? function (v) { return "S" + fmt(v, 1); } : null,
        fmtVal: function (v, p) { return mt === "vol" ? fmt(v, 0) + " kg" : kgEx ? fmt(v) + " kg" : p.m.txt; } }) + "</div>";
      if (lad) h += "<p class='note'>Ganze Zahl = Stufe, Nachkommastelle = wie nah du am oberen Ende der Stufe bist.</p>";
      h += "<div class='tw'><table><thead><tr><th>Einheit</th><th>Sätze</th>" + (kgEx ? "<th>1RM</th><th>Volumen</th>" : "") + "</tr></thead><tbody>"
        + ss.map(function (s) {
          return "<tr><td>" + label(s) + "</td><td>" + s.ws.map(function (x) { return fmtSet(pick, x); }).join(" ") + "</td>"
            + (kgEx ? "<td>" + (best(s.ws) ? fmt(best(s.ws).e) : "–") + "</td><td>" + fmt(volume(s.ws), 0) + "</td>" : "") + "</tr>";
        }).join("") + "</tbody></table></div>";
    }
    h += "</section>";

    h += "<section class='section'><span class='eyebrow'>Bester Satz je Übung</span><h2>Bestwerte</h2>";
    if (!recs.length) h += "<p class='note'>Noch keine Einträge.</p>";
    else h += "<div class='tw'><table class='pr'><thead><tr><th>Übung</th><th>Bestwert</th><th>Wann</th><th>Seit Start</th></tr></thead><tbody>" + recs.map(function (r) {
      var diff = r.last - r.first, pct = r.first ? diff / r.first * 100 : 0;
      var since = r.unit === "Stufe" ? (diff > 0 ? "+" + fmt(diff, 1) + " St." : diff < 0 ? fmt(diff, 1) + " St." : "±0") : (diff > 0 ? "+" + fmt(pct, 0) + " %" : diff < 0 ? fmt(pct, 0) + " %" : "±0");
      return "<tr><td class='name'>" + esc(r.n) + "</td><td>" + esc(r.txt) + "</td><td>" + r.w + "</td><td>" + since + "</td></tr>";
    }).join("") + "</tbody></table></div><p class='note'>Jede Übung wird für sich gezählt. Alternativen und Home-Varianten werden nicht vermischt.</p>";
    return h + "</section>";
  }
  function tile(v, l) { return "<div class='tile'><b>" + v + "</b><span>" + l + "</span></div>"; }

  function muscleHtml() {
    var lw = lastWeek() || S.week, w = P.mw || lw, mw = muscleWeek(w), mx = 0;
    var ms = Object.keys(G.MUSCLE); ms.forEach(function (m) { mx = Math.max(mx, mw.m[m], targetOf(m, w)[1]); });
    var h = "<section class='section'><span class='eyebrow'>Sätze pro Muskelgruppe</span><h2>Woche " + w + "</h2>"
      + "<div class='btns'><button type='button' class='btn ghost' data-act='mw' data-v='-1'" + (w <= 1 ? " disabled" : "") + " aria-label='Vorige Woche'>‹ W" + Math.max(1, w - 1) + "</button><button type='button' class='btn ghost' data-act='mw' data-v='1'" + (w >= WEEKS ? " disabled" : "") + " aria-label='Nächste Woche'>W" + Math.min(WEEKS, w + 1) + " ›</button></div>"
      + "<div class='mbars'>" + ms.map(function (m) {
        var t = targetOf(m, w), v = mw.m[m], st = v < t[0] ? "unter" : v > t[1] ? "über" : "im";
        return "<div class='mbar' role='img' aria-label='" + G.MUSCLE[m] + ": " + fmt(v) + " Sätze, Richtwert " + t[0] + " bis " + t[1] + "'><span class='ml'>" + G.MUSCLE[m] + "</span><span class='mt'><i class='band' style='left:" + t[0] / mx * 100 + "%;width:" + (t[1] - t[0]) / mx * 100 + "%'></i><i class='fill' style='width:" + v / mx * 100 + "%'></i></span><span class='mv'><b>" + fmt(v) + "</b> <small>" + (st === "im" ? "✓" : st === "unter" ? "↓" : "↑") + " " + t[0] + "–" + t[1] + "</small></span></div>";
      }).join("") + "</div><p class='note'>Balken = deine Sätze, helles Feld = Richtwert" + (w <= 3 ? " für den Einstieg" : w === WEEKS ? " für den Deload" : "") + ". Hauptmuskeln zählen ganz, Hilfsmuskeln halb. ✓ im Bereich, ↓ darunter, ↑ darüber.</p></section>";
    h += "<section class='section'><h2>Gleichgewicht</h2><div class='cards'>" + balance(w).map(function (b) { return "<div class='card " + (b.k === "warn" ? "warn" : "") + "'><span class='ic' aria-hidden='true'>" + (b.k === "ok" ? "✓" : b.k === "warn" ? "!" : "i") + "</span><div><p>" + esc(b.t) + "</p></div></div>"; }).join("") + "</div>"
      + "<div class='tw'><table><thead><tr><th>Muster</th><th>Sätze</th></tr></thead><tbody><tr><td>Drücken : Ziehen</td><td>" + mw.pt.p + " : " + mw.pt.z + "</td></tr><tr><td>Knie : Hüfte</td><td>" + mw.pt.k + " : " + mw.pt.h + "</td></tr></tbody></table></div></section>";
    return h;
  }

  var MEAS = [["waist", "Bauchumfang"], ["chest", "Brust"], ["arm", "Oberarm"], ["thigh", "Oberschenkel"]];
  function bodyHtml() {
    var bs = smoothBody(), tr = bodyTrend();
    var h = "<section class='section'><span class='eyebrow'>Ziel: 0,3–0,5 kg weniger pro Woche</span><h2>Körpergewicht</h2>";
    h += "<div class='row2 bw'><div class='field'><label for='bwKg'>kg</label><input class='inp' id='bwKg' inputmode='decimal' placeholder='" + (bs.length ? esc(fmt(bs[bs.length - 1].kg)) : "kg") + "'></div>"
      + "<div class='field'><label for='bwDate'>Datum</label><input class='inp' id='bwDate' type='date' value='" + today() + "'></div>"
      + "<button type='button' class='btn' data-act='bw-add'>Eintragen</button></div>";
    if (bs.length) {
      h += "<div class='chart-box'>" + chart(bs.slice(-30).map(function (b) { return { x: dateDe(b.date), y: b.avg, raw: b.kg, tip: dateDe(b.date) + ": " + fmt(b.kg) + " kg, Mittel " + fmt(b.avg) + " kg" }; }), { type: "line", label: "Körpergewicht, 7-Tage-Mittel", last: true, fmtAxis: function (v) { return fmt(v, 1); }, fmtVal: function (v) { return fmt(v) + " kg"; } })
        + "<p class='legend'><span class='k-line'></span>7-Tage-Mittel <span class='k-dot'></span>Einzelwerte</p></div>";
      if (tr) h += "<p class='note'>Trend: <b>" + (tr.perWeek > 0 ? "+" : "") + fmt(tr.perWeek, 2) + " kg pro Woche</b> (Mittelwerte über " + tr.days + " Tage).</p>";
      h += "<div class='tw'><table><thead><tr><th>Datum</th><th>kg</th><th>Mittel</th><th></th></tr></thead><tbody>" + bs.slice().reverse().slice(0, 12).map(function (b) {
        return "<tr><td>" + dateDe(b.date) + b.date.slice(0, 4) + (b.hc ? " <small class='src'>Health Connect</small>" : "") + "</td><td>" + fmt(b.kg) + "</td><td>" + fmt(b.avg) + "</td><td><button type='button' class='del' data-act='bw-del' data-date='" + b.date + "' aria-label='Eintrag vom " + dateDe(b.date) + " löschen'>×</button></td></tr>";
      }).join("") + "</tbody></table></div>";
    } else h += "<p class='note'>Einmal pro Woche oder öfter morgens wiegen. Die Linie zeigt das 7-Tage-Mittel, weil einzelne Tage durch Wasser um 1–2 kg schwanken.</p>";
    h += "</section>";
    var ms = S.meas.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }), last = ms[ms.length - 1], first = ms[0];
    h += "<section class='section'><span class='eyebrow'>Optional, in cm</span><h2>Umfänge</h2><p class='note'>Alle 2–4 Wochen reicht. Leere Felder werden nicht gespeichert.</p><div class='row2 two'>"
      + MEAS.map(function (m) { return "<div class='field'><label for='m-" + m[0] + "'>" + m[1] + "</label><input class='inp' id='m-" + m[0] + "' inputmode='decimal' placeholder='" + (last && last[m[0]] ? esc(fmt(last[m[0]])) : "cm") + "'></div>"; }).join("")
      + "</div><div class='btns'><button type='button' class='btn' data-act='meas-add'>Umfänge eintragen</button></div>";
    if (ms.length) {
      var wv = ms.filter(function (m) { return m.waist; });
      if (wv.length > 1) h += "<div class='chart-box'>" + chart(wv.slice(-20).map(function (m) { return { x: dateDe(m.date), y: m.waist, tip: dateDe(m.date) + ": " + fmt(m.waist) + " cm" }; }), { type: "line", label: "Bauchumfang", fmtVal: function (v) { return fmt(v) + " cm"; } }) + "<p class='legend'>Bauchumfang in cm</p></div>";
      h += "<div class='tw'><table><thead><tr><th>Datum</th>" + MEAS.map(function (m) { return "<th>" + m[1] + "</th>"; }).join("") + "<th></th></tr></thead><tbody>" + ms.slice().reverse().slice(0, 12).map(function (x) {
        return "<tr><td>" + dateDe(x.date) + x.date.slice(0, 4) + "</td>" + MEAS.map(function (m) { return "<td>" + (x[m[0]] ? fmt(x[m[0]]) : "–") + "</td>"; }).join("") + "<td><button type='button' class='del' data-act='meas-del' data-date='" + x.date + "' aria-label='Maße vom " + dateDe(x.date) + " löschen'>×</button></td></tr>";
      }).join("") + "</tbody></table></div>";
      if (ms.length > 1) { var df = MEAS.filter(function (m) { return first[m[0]] && last[m[0]]; }).map(function (m) { var x = last[m[0]] - first[m[0]]; return m[1] + " " + (x > 0 ? "+" : "") + fmt(x) + " cm"; }); if (df.length) h += "<p class='note'>Seit dem ersten Eintrag: " + df.join(", ") + ".</p>"; }
    }
    return h + "</section>" + photosHtml();
  }

  /* ---------- Fotos ---------- */
  /* S.photos = [{id, date, pose}]. Die Bilder liegen als Dateien im privaten App-Speicher und werden einzeln geladen. */
  var POSES = [["vorn", "Vorn"], ["seite", "Seite"], ["hinten", "Hinten"]], onDisk = {}, thumbs = {};
  function photoFiles() { if (!bridge || !bridge.photoList) return []; try { return JSON.parse(bridge.photoList()); } catch (e) { return []; } }
  /* Dateien ohne Eintrag (App beim Fotografieren beendet, älterer Stand geladen) wieder aufnehmen */
  function adoptPhotos() {
    var known = {}, n = 0; onDisk = {};
    S.photos.forEach(function (f) { known[f.id] = 1; });
    photoFiles().forEach(function (id) { onDisk[id] = 1; if (!known[id]) { var d = new Date(+id); S.photos.push({ id: id, date: isoOf(d), pose: "vorn" }); n++; } });
    if (n) queueSave();
    return n;
  }
  function isoOf(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function myPhotos() { return S.photos.filter(function (f) { return onDisk[f.id]; }).sort(function (a, b) { return a.date === b.date ? (a.id < b.id ? -1 : 1) : a.date < b.date ? -1 : 1; }); }
  function poseDe(p) { return (POSES.filter(function (x) { return x[0] === p; })[0] || POSES[0])[1]; }
  /* Gewicht am nächsten zum Fotodatum, höchstens 7 Tage entfernt */
  function weightNear(date) { var b = null; smoothBody().forEach(function (x) { var g = Math.abs(daysBetween(x.date, date)); if (g <= 7 && (!b || g <= b.g)) b = { g: g, avg: x.avg }; }); return b ? b.avg : null; }
  function photosHtml() {
    var all = myPhotos(), can = bridge && bridge.photoTake;
    var h = "<section class='section'><span class='eyebrow'>Optional, nur in dieser App</span><h2>Fotos</h2>";
    if (!can) return h + "<p class='note'>Fotos gibt es nur in der installierten App.</p></section>";
    h += "<p class='note'>Alle 4 Wochen reicht. Gleicher Ort, gleiches Licht, gleiche Haltung. Die Bilder erscheinen nicht in der Galerie und bleiben hier zugedeckt, bis du sie öffnest.</p><div class='btns'><button type='button' class='btn' data-act='ph-take'>Foto aufnehmen</button><button type='button' class='btn ghost' data-act='ph-pick'>Aus Galerie</button>";
    if (all.length) h += "<button type='button' class='btn ghost' data-act='ph-show' aria-expanded='" + !!P.photos + "'>" + (P.photos ? "Fotos zudecken" : all.length === 1 ? "1 Foto ansehen" : all.length + " Fotos ansehen") + "</button>";
    h += "</div>";
    if (all.length && P.photos) {
      var fl = P.pose || "", list = all.filter(function (f) { return !fl || f.pose === fl; }).reverse(), lim = P.phAll ? list.length : 12;
      h += "<div class='chips'>" + [["", "Alle"]].concat(POSES).map(function (p) { return "<button type='button' class='fchip' data-act='ph-pose' data-v='" + p[0] + "' aria-pressed='" + (fl === p[0]) + "'>" + p[1] + "</button>"; }).join("") + "</div>";
      if (all.length > 1) h += "<div class='btns'><button type='button' class='btn' data-act='ph-cmp'>Vergleichen</button></div>";
      h += list.length ? "<div class='phgrid'>" + list.slice(0, lim).map(function (f) { return "<button type='button' class='ph' data-act='ph-open' data-id='" + f.id + "' aria-label='Foto " + poseDe(f.pose) + " vom " + dateDe(f.date) + f.date.slice(0, 4) + "'><img data-ph='" + f.id + "' alt=''><span>" + dateDe(f.date) + f.date.slice(2, 4) + " · " + poseDe(f.pose) + "</span></button>"; }).join("") + "</div>" : "<p class='note'>Noch kein Foto in dieser Ansicht.</p>";
      if (list.length > lim) h += "<div class='btns'><button type='button' class='btn ghost' data-act='ph-all'>Alle " + list.length + " zeigen</button></div>";
    }
    return h + "</section>";
  }
  /* Nacheinander laden, damit die Seite sofort bedienbar bleibt */
  function loadPhotos() {
    var im = document.querySelector("img[data-ph]:not([src])"); if (!im) return;
    var id = im.dataset.ph;
    if (!thumbs[id]) { try { thumbs[id] = bridge.photoGet(id, 320); } catch (e) {} }
    if (thumbs[id]) im.src = thumbs[id]; else im.removeAttribute("data-ph");
    setTimeout(loadPhotos, 0);
  }
  function bigSrc(id) { try { return bridge.photoGet(id, 0); } catch (e) { return ""; } }
  function openPhoto(id, isNew) {
    var f = S.photos.filter(function (x) { return x.id === id; })[0]; if (!f) return;
    var kg = weightNear(f.date);
    openSheet(isNew ? "Foto gespeichert" : "Foto", "<img class='phbig' src='" + bigSrc(id) + "' alt='Foto " + poseDe(f.pose) + " vom " + dateDe(f.date) + f.date.slice(0, 4) + "'>"
      + seg("ph-setpose", f.pose, POSES, "Ansicht") + "<div class='field'><label for='phDate'>Datum</label><input class='inp' id='phDate' type='date' data-id='" + id + "' value='" + f.date + "' max='" + today() + "'></div>"
      + (kg ? "<p class='note'>Gewicht um diesen Tag: " + fmt(kg) + " kg (7-Tage-Mittel).</p>" : "")
      + "<div class='btns'><button type='button' class='btn' data-act='sheet-close'>Fertig</button><button type='button' class='btn danger' data-act='ph-del' data-id='" + id + "'>Foto löschen</button></div>", refreshBody);
    sheetK = id;
  }
  function refreshBody() { if (S.tab === "progress" && P.tab === "koerper") { var y = window.scrollY; renderProgress(); window.scrollTo(0, y); } }
  var cmp = { pose: "", a: "", b: "" };
  function openCompare(pose) {
    var all = myPhotos();
    if (pose == null) { pose = P.pose || ""; if (!pose) POSES.forEach(function (p) { if (!pose && all.filter(function (f) { return f.pose === p[0]; }).length > 1) pose = p[0]; }); pose = pose || "vorn"; }
    if (pose !== cmp.pose || !onDisk[cmp.a] || !onDisk[cmp.b]) cmp.a = cmp.b = "";
    cmp.pose = pose;
    var l = all.filter(function (f) { return f.pose === pose; }), h = seg("ph-cmpose", pose, POSES, "Ansicht");
    if (l.length < 2) h += "<p>Für den Vergleich braucht es zwei Fotos „" + poseDe(pose) + "“ von verschiedenen Tagen.</p>";
    else {
      if (!cmp.a) { cmp.a = l[0].id; cmp.b = l[l.length - 1].id; }
      var A = l.filter(function (f) { return f.id === cmp.a; })[0] || l[0], B = l.filter(function (f) { return f.id === cmp.b; })[0] || l[l.length - 1];
      var side = function (f, id, lab) { var kg = weightNear(f.date); return "<figure><label class='sr' for='" + id + "'>" + lab + "</label><select class='inp' id='" + id + "'>" + l.map(function (x) { return "<option value='" + x.id + "'" + (x.id === f.id ? " selected" : "") + ">" + dateDe(x.date) + x.date.slice(2, 4) + "</option>"; }).join("") + "</select><img src='" + bigSrc(f.id) + "' alt='" + lab + ": " + dateDe(f.date) + f.date.slice(0, 4) + "'><figcaption class='mono'>" + (kg ? fmt(kg) + " kg" : "–") + "</figcaption></figure>"; };
      h += "<div class='phcmp'>" + side(A, "cmpA", "Früher") + side(B, "cmpB", "Später") + "</div>";
      var dd = Math.abs(daysBetween(A.date, B.date)); h += "<p class='note'>" + (dd >= 14 ? Math.round(dd / 7) + " Wochen" : dd === 1 ? "1 Tag" : dd + " Tage") + " Abstand. Licht, Haltung und Tageszeit verändern ein Bild stärker als ein paar Wochen Training. Kraftwerte und Bauchumfang sind genauer.</p>";
    }
    openSheet("Fotos vergleichen", h);
  }
  window.onPhoto = function (id, date) {
    onDisk[id] = 1;
    S.photos = S.photos.filter(function (f) { return f.id !== id; });
    S.photos.push({ id: id, date: date && date <= today() ? date : today(), pose: P.pose || S.lastPose || "vorn" }); queueSave(); flushSave();
    if (S.tab !== "progress") go("progress");
    P.tab = "koerper"; P.photos = true; renderProgress(); openPhoto(id, true);
  };
  function photoAct(a, t) {
    if (a === "ph-take") { flushSave(); bridge.photoTake(); }
    else if (a === "ph-pick") { flushSave(); bridge.photoPick(); }
    else if (a === "ph-show") { P.photos = !P.photos; refreshBody(); }
    else if (a === "ph-all") { P.phAll = true; refreshBody(); }
    else if (a === "ph-pose") { P.pose = t.dataset.v; refreshBody(); }
    else if (a === "ph-open") openPhoto(t.dataset.id);
    else if (a === "ph-cmp") openCompare();
    else if (a === "ph-cmpose") openCompare(t.dataset.v);
    else if (a === "ph-setpose") {
      S.photos.forEach(function (f) { if (f.id === sheetK) f.pose = t.dataset.v; }); S.lastPose = t.dataset.v; queueSave();
      t.parentNode.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b === t)); });
    }
    else if (a === "ph-del") {
      var id = t.dataset.id;
      ask("Dieses Foto endgültig löschen?", "Löschen", function () {
        try { bridge.photoDelete(id); } catch (e) {}
        delete onDisk[id]; delete thumbs[id]; S.photos = S.photos.filter(function (f) { return f.id !== id; }); queueSave(); closeSheet(); toast("Foto gelöscht");
      }, true);
    }
    else if (a === "export-zip") { flushSave(); bridge.exportZip("trainingslog-" + today() + ".zip"); }
    else return false;
    return true;
  }
  function photoChange(el) {
    if (el.id === "phDate") {
      var f = S.photos.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!f) return true;
      if (!el.value || el.value > today()) { toast(el.value ? "Das Datum liegt in der Zukunft" : "Bitte ein Datum wählen"); el.value = f.date; return true; }
      f.date = el.value; queueSave(); return true;
    }
    if (el.id === "cmpA" || el.id === "cmpB") { cmp[el.id === "cmpA" ? "a" : "b"] = el.value; openCompare(cmp.pose); return true; }
    return false;
  }

  /* ---------- Health Connect ---------- */
  function healthState() { if (!bridge || !bridge.healthState) return null; try { return JSON.parse(bridge.healthState()); } catch (e) { return null; } }
  /* Soll-Zustand: alles, was diese App in Health Connect stehen haben will */
  function healthWanted() {
    var W = {};
    S.body.forEach(function (b) {
      if (b.hc || !b.kg || b.date > today()) return;
      var p = b.date.split("-"), at = b.at || new Date(+p[0], p[1] - 1, +p[2], 12).getTime();
      W["w-" + b.date] = { t: "w", at: at, kg: b.kg };
    });
    eachCycle(function (n) {
      var o = D(), T = o.times || {};
      Object.keys(T).forEach(function (k) {
        var x = T[k], p = k.split("-"), w = +p[0], d = p[1];
        /* Nur echte Zeiten: Datum passt, mindestens 5 Minuten, Einheit fertig oder seit 15 Minuten ruhig */
        if (isoOf(new Date(x[0])) !== o.dates[k] || x[1] - x[0] < 5 * 60000 || !sessionStarted(w, d)) return;
        if (!sessionDone(w, d) && Date.now() - x[1] < 15 * 60000) return;
        W["s-" + n + "-" + k] = { t: "s", a: x[0], b: x[1], title: "Krafttraining: " + PLAN[d].name, notes: "Woche " + w + ", Tag " + d + ", " + sessionCount(w, d).done + " Sätze" };
      });
    });
    return W;
  }
  function hashOf(o) { return JSON.stringify(o); }
  var hcBusy = false, hcAgain = false, hcJob = {};
  function syncHealth(force) {
    if (!S.hc.on) return;
    var st = healthState(); if (!st || !st.avail || !(st.s || st.w || st.r)) return;
    if (hcBusy) { hcAgain = true; return; }
    var W = healthWanted(), up = [], del = [], ver = Date.now(); hcJob = {};
    Object.keys(W).forEach(function (id) {
      if (!st[W[id].t]) return;
      var h = hashOf(W[id]); if (S.hc.sent[id] === h && !force) return;
      hcJob[id] = h; var o = clone(W[id]); o.id = id; o.ver = ver; up.push(o);
    });
    Object.keys(S.hc.sent).forEach(function (id) { if (!W[id] && st[id.charAt(0)]) del.push({ id: id, t: id.charAt(0) }); });
    if (!up.length && !del.length && !st.r) return;
    hcBusy = true;
    try { bridge.healthSync(JSON.stringify({ up: up, del: del, read: !!st.r })); } catch (e) { hcBusy = false; }
  }
  window.onHealth = function (raw) {
    hcBusy = false;
    var o; try { o = JSON.parse(raw); } catch (e) { return; }
    o.ok.forEach(function (id) { if (hcJob[id]) S.hc.sent[id] = hcJob[id]; });
    o.gone.forEach(function (id) { delete S.hc.sent[id]; });
    /* Fremde Gewichte: letzter Wert des Tages, eigene Einträge haben Vorrang */
    var day = {}, n = 0;
    o.weights.sort(function (a, b) { return a.at - b.at; }).forEach(function (x) { if (x.kg >= 30 && x.kg <= 300) day[isoOf(new Date(x.at))] = x.kg; });
    Object.keys(day).forEach(function (dt) {
      if (S.hc.skip[dt]) return;
      var e = S.body.filter(function (b) { return b.date === dt; })[0];
      if (!e) { S.body.push({ date: dt, kg: day[dt], hc: true }); n++; }
      else if (e.hc && e.kg !== day[dt]) { e.kg = day[dt]; n++; }
    });
    S.hc.err = o.err || ""; S.hc.last = new Date().toISOString(); queueSave();
    if (n) toast(n === 1 ? "1 Gewicht aus Health Connect übernommen" : n + " Gewichte aus Health Connect übernommen");
    if ($("sheet").hidden && $("dlg").hidden && document.activeElement.tagName !== "INPUT" && document.activeElement.tagName !== "TEXTAREA") { if (S.tab === "data") { var y = window.scrollY; renderData(); window.scrollTo(0, y); } else if (n) refreshBody(); }
    if (hcAgain) { hcAgain = false; syncHealth(); }
  };
  window.onHealthPerm = function () {
    var st = healthState() || {}, any = st.s || st.w || st.r;
    if (!any) { S.hc.on = false; S.hc.denied = true; toast("Zugriff nicht erlaubt"); } else { S.hc.on = true; S.hc.denied = false; toast("Health Connect ist verbunden"); }
    queueSave(); if (S.tab === "data") { var y = window.scrollY; renderData(); window.scrollTo(0, y); } syncHealth();
  };
  window.onHealthWipe = function (ok) {
    if (ok) { S.hc = blank().hc; queueSave(); } else S.hc.err = "Löschen fehlgeschlagen";
    toast(ok ? "Einträge in Health Connect gelöscht" : "Löschen fehlgeschlagen"); if (S.tab === "data") renderData();
  };
  function healthHtml() {
    var st = healthState(), h = "<section class='section'><h2>Health Connect</h2>";
    if (!st) return "";
    if (!st.avail) return h + "<p class='note'>" + (st.sdk < 34 ? "Braucht Android 14 oder neuer. Auf diesem Handy läuft eine ältere Version, alles andere in der App funktioniert trotzdem." : "Auf diesem Handy nicht vorhanden.") + "</p></section>";
    var any = st.s || st.w || st.r, on = S.hc.on && any;
    h += switchBar("hc", on, "Mit Health Connect abgleichen", on ? "Beim Öffnen der App und nach jeder fertigen Einheit" : "Aus. Teilt Training und Gewicht mit anderen Gesundheits-Apps auf diesem Handy");
    if (on) {
      h += "<ul class='hc'><li>" + (st.s ? "✓" : "–") + " Trainings senden</li><li>" + (st.w ? "✓" : "–") + " Körpergewicht senden</li><li>" + (st.r ? "✓" : "–") + " Körpergewicht anderer Apps übernehmen</li></ul>";
      var ns = 0, nw = 0; Object.keys(S.hc.sent).forEach(function (id) { if (id.charAt(0) === "s") ns++; else nw++; });
      h += "<p class='note'>Übertragen: " + ns + (ns === 1 ? " Training, " : " Trainings, ") + nw + (nw === 1 ? " Gewicht." : " Gewichte.") + (S.hc.last ? " Letzter Abgleich " + new Date(S.hc.last).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) + "." : "") + " Trainings zählen ab jetzt, weil frühere ohne Uhrzeit gespeichert sind.</p>";
      if (S.hc.err) h += "<p class='safety'>Beim letzten Abgleich gab es einen Fehler. Deine Daten in der App sind davon nicht betroffen. Der nächste Versuch läuft automatisch.</p>";
    } else if (S.hc.on || S.hc.denied) h += "<p class='safety'>Der Zugriff ist nicht erlaubt. Du kannst ihn in Health Connect freigeben und dann hier einschalten.</p>";
    h += "<div class='btns'>" + (on ? "<button type='button' class='btn ghost' data-act='hc-now'>Jetzt abgleichen</button>" : "") + (on || S.hc.on || S.hc.denied ? "<button type='button' class='btn ghost' data-act='hc-set'>Rechte ändern</button>" : "") + (any && Object.keys(S.hc.sent).length ? "<button type='button' class='btn danger' data-act='hc-wipe'>Dort löschen</button>" : "") + "</div>";
    return h + "</section>";
  }
  function openPrivacy() {
    openSheet("Datenschutz", "<p>Alle Einträge und Fotos liegen im privaten Speicher dieser App. Sie hat keinen Internet-Zugriff und kein Konto.</p>"
      + "<h3>Health Connect</h3><ul><li><b>Training schreiben:</b> Titel, Beginn, Ende, Zahl der Sätze</li><li><b>Gewicht schreiben:</b> deine Einträge aus „Körper“</li><li><b>Gewicht lesen:</b> Werte anderer Apps aus den letzten 30 Tagen, damit du sie nicht doppelt eintippst</li></ul><p>Nichts davon passiert, bevor du es einschaltest und Android zustimmst. Was in Health Connect steht, können andere Apps lesen, denen du das dort erlaubst.</p>"
      + "<h3>Fotos</h3><p>Nicht in der Galerie, nicht in der Google-Sicherung, ohne Aufnahmeort. Sie verlassen die App nur, wenn du „Mit Fotos sichern“ wählst.</p>"
      + "<h3>Google-Sicherung</h3><p>Ist sie auf deinem Handy an, sichert Android die Trainingsdaten (ohne Fotos) in deinem Google-Konto.</p>");
  }
  window.onPrivacy = openPrivacy;
  function healthAct(a) {
    if (a === "hc") {
      var st = healthState() || {};
      if (S.hc.on && (st.s || st.w || st.r)) { S.hc.on = false; queueSave(); renderData(); toast("Abgleich aus. Übertragene Einträge bleiben in Health Connect."); }
      else if (st.s && st.w && st.r) window.onHealthPerm(); else bridge.healthAsk();
    }
    else if (a === "hc-now") { syncHealth(true); toast("Abgleich läuft"); }
    else if (a === "hc-set") bridge.healthSettings();
    else if (a === "hc-wipe") ask("Alle Trainings und Gewichte, die diese App übertragen hat, in Health Connect löschen und den Abgleich ausschalten? In dieser App bleibt alles erhalten.", "Dort löschen", function () { bridge.healthWipe(); }, true);
    else if (a === "privacy") openPrivacy();
    else return false;
    return true;
  }


  var MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  function monthDe(ym) { return MONTHS[+ym.slice(5, 7) - 1] + " " + ym.slice(0, 4); }
  function shiftMonth(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + "-" + String(m + 1).padStart(2, "0"); }
  function sessBtn(s) {
    return "<button type='button' class='sess' data-act='sess' data-c='" + s.c + "' data-w='" + s.w + "' data-d='" + s.d + "'><b>" + s.d + "</b><span><strong>" + label(s) + " · " + PLAN[s.d].name + (s.home ? " ⌂" : "") + "</strong><small>" + (s.dt ? dateDe(s.dt) + s.dt.slice(0, 4) : "ohne Datum") + " · " + s.share.done + " Sätze" + (s.done ? "" : " (nicht komplett)") + "</small></span></button>";
  }
  function calHtml() {
    var ss = everySession(), ym = P.cal || today().slice(0, 7), by = {};
    ss.forEach(function (s) { if (s.dt) (by[s.dt] = by[s.dt] || []).push(s); });
    var days = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate(), off = (new Date(Date.parse(ym + "-01")).getUTCDay() + 6) % 7;
    var h = "<section class='section'><div class='calhead'><button type='button' class='stp' data-act='cal' data-v='-1' aria-label='Voriger Monat'>‹</button><h2>" + monthDe(ym) + "</h2><button type='button' class='stp' data-act='cal' data-v='1' aria-label='Nächster Monat'>›</button></div><div class='cal'>"
      + ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(function (x) { return "<span class='cd h'>" + x + "</span>"; }).join("");
    for (var o = 0; o < off; o++) h += "<span></span>";
    for (var n = 1; n <= days; n++) {
      var iso = ym + "-" + String(n).padStart(2, "0"), l = by[iso], cls = "cd" + (iso === today() ? " now" : "");
      if (l) h += "<button type='button' class='" + cls + " on' data-act='sess' data-c='" + l[0].c + "' data-w='" + l[0].w + "' data-d='" + l[0].d + "' aria-label='" + n + ". " + monthDe(ym) + ": Tag " + l.map(function (s) { return s.d; }).join(" und ") + "'>" + n + "<b>" + l.map(function (s) { return s.d; }).join("") + (l[0].home ? "⌂" : "") + "</b></button>";
      else h += "<span class='" + cls + "'>" + n + "</span>";
    }
    h += "</div></section>";
    var list = ss.slice().reverse(), undated = ss.filter(function (s) { return !s.dt; }).length;
    h += "<section class='section'><h2>Alle Einheiten</h2>" + (undated ? "<p class='note'>" + undated + " Einheiten stammen aus der Zeit vor der Datumserfassung. Du kannst das Datum nachtragen: Einheit antippen.</p>" : "");
    if (!list.length) h += "<p class='note'>Noch keine Einheiten.</p>";
    h += "<div class='altlist'>" + list.slice(0, P.all ? 999 : 12).map(sessBtn).join("") + "</div>" + (list.length > 12 && !P.all ? "<button type='button' class='btn ghost' data-act='cal-all'>Alle " + list.length + " anzeigen</button>" : "");
    return h + "</section>";
  }
  function openSess(c, w, d) {
    var cyc = cycleOf(c), cur = !cyc, h = within(cyc, function () {
      var dt = D().dates[w + "-" + d] || "", note = (D().notes || {})[w + "-" + d], v = sessVolume(w, d), cnt = sessionCount(w, d);
      var x = "<p class='note'>" + PLAN[d].name + " · " + (sessionIsHome(w, d) ? "zu Hause" : "Studio") + " · " + cnt.done + " Sätze" + (v ? " · " + fmt(v / 1000, 2) + " t" : "") + (isShort(w, d) ? " · kurze Einheit" : "") + "</p>"
        + "<div class='field'><label for='sDate'>Datum</label><input class='inp' id='sDate' type='date' data-c='" + c + "' data-w='" + w + "' data-d='" + d + "' value='" + esc(dt) + "'></div>";
      if (note) x += "<p class='exnote'>✎ " + esc(note) + "</p>";
      x += "<div class='tw'><table><thead><tr><th>Übung</th><th>Sätze</th></tr></thead><tbody>";
      slots(d).forEach(function (sl, i) {
        var by = {}; work(w, d, i).forEach(function (s) { (by[s.ex] = by[s.ex] || []).push(s); });
        Object.keys(by).forEach(function (id) { var f = D().feel[key(w, d, i)]; x += "<tr><td class='name'>" + esc(name(id)) + (f ? "<br><small class='note'>" + FEEL[f] + (D().pain[key(w, d, i)] ? ", Beschwerden" : "") + "</small>" : "") + "</td><td>" + by[id].map(function (s) { return fmtSet(id, s); }).join(" ") + "</td></tr>"; });
      });
      return x + "</tbody></table></div>";
    });
    if (cur) h += "<div class='btns'><button type='button' class='btn' data-act='goto' data-w='" + w + "' data-d='" + d + "'>Einheit öffnen</button></div>";
    openSheet((S.cycles.length ? "Zyklus " + c + " · " : "") + "Woche " + w + " · Tag " + d, h, function () { if (S.tab === "progress") renderProgress(); });
  }

  function sumUp(ss) {
    var r = { n: 0, sets: 0, vol: 0, home: 0 };
    ss.forEach(function (s) { if (counts(s)) r.n++; r.sets += s.share.done; if (s.home) r.home++; r.vol += within(cycleOf(s.c), function () { return sessVolume(s.w, s.d); }); });
    return r;
  }
  function reviewHtml() {
    var ss = everySession(), months = {}, opts = [];
    ss.forEach(function (s) { if (s.dt) months[s.dt.slice(0, 7)] = 1; });
    S.cycles.map(function (c) { return c.n; }).concat([S.cycle]).reverse().forEach(function (n) { opts.push(["c" + n, "Zyklus " + n]); });
    Object.keys(months).sort().reverse().forEach(function (m) { opts.push(["m" + m, monthDe(m)]); });
    var sel = opts.some(function (o) { return o[0] === P.rev; }) ? P.rev : opts[0][0], isM = sel[0] === "m", v = sel.slice(1);
    function pick(x) { return ss.filter(function (s) { return isM ? s.dt.slice(0, 7) === x : s.c === +x; }); }
    var cur = sumUp(pick(v)), prevKey = isM ? shiftMonth(v, -1) : String(+v - 1), pv = pick(prevKey), old = pv.length ? sumUp(pv) : null;
    var prs = allPrs().filter(function (p) { return isM ? (p.dt || "").slice(0, 7) === v : p.c === +v; });
    var h = "<section class='section'><h2>Rückblick</h2><select id='rev' aria-label='Zeitraum wählen'>" + opts.map(function (o) { return "<option value='" + o[0] + "'" + (o[0] === sel ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>";
    if (!cur.sets) return h + "<p class='note'>In diesem Zeitraum gibt es noch keine Einträge.</p></section>";
    function cmp(a, b, f) { return old ? " <small class='cmp'>" + (isM ? "Vormonat " : "davor ") + f(b) + "</small>" : ""; }
    h += "<div class='tiles'>" + tile(cur.n + (isM ? "" : "<small style='font-size:18px'>/30</small>"), "Einheiten" + cmp(cur.n, old && old.n, String)) + tile(fmt(cur.sets, 0), "Sätze" + cmp(cur.sets, old && old.sets, String)) + tile(fmt(cur.vol / 1000, 1) + " t", "Bewegt" + cmp(cur.vol, old && old.vol, function (x) { return fmt(x / 1000, 1) + " t"; })) + tile(prs.length, "Neue Bestwerte") + "</div>";
    /* größte Verbesserungen */
    var rows = Object.keys(usedIds()).map(function (id) {
      var hh = exHistory(id).filter(function (s) { return isM ? (s.dt || "").slice(0, 7) === v : s.c === +v; });
      if (hh.length < 2) return null;
      var a = metric(id, hh[0].ws), z = hh.map(function (s) { return metric(id, s.ws); }).filter(function (m) { return m.unit === a.unit; }).reduce(function (m, x) { return x.y > m.y ? x : m; }, a);
      return a.y && z.y > a.y ? { n: name(id), a: a.txt, z: z.txt, g: z.y / a.y } : null;
    }).filter(Boolean).sort(function (a, b) { return b.g - a.g; }).slice(0, 6);
    if (rows.length) h += "<div class='inf'><h3>Größte Fortschritte</h3></div><div class='tw'><table><thead><tr><th>Übung</th><th>Anfang</th><th>Bester Satz</th></tr></thead><tbody>" + rows.map(function (r) { return "<tr><td class='name'>" + esc(r.n) + "</td><td>" + esc(r.a) + "</td><td>" + esc(r.z) + "</td></tr>"; }).join("") + "</tbody></table></div>";
    var txt = [], cyc = !isM && cycleOf(+v), bs = smoothBody(), from = isM ? v + "-01" : (cyc ? cyc.start : Object.keys(S.dates).map(function (k) { return S.dates[k]; }).sort()[0] || ""), to = isM ? v + "-31" : (cyc ? cyc.end : today());
    var bw = from ? bs.filter(function (b) { return b.date >= from && b.date <= to; }) : [];
    if (bw.length > 1) { var df = bw[bw.length - 1].avg - bw[0].avg; txt.push("Körpergewicht " + (df > 0 ? "+" : "") + fmt(df) + " kg (7-Tage-Mittel)."); }
    if (cur.home) txt.push(cur.home + " Einheit" + (cur.home > 1 ? "en" : "") + " zu Hause.");
    if (old && isM && cur.n >= old.n) txt.push("Mindestens so oft trainiert wie im Vormonat. Stark.");
    else if (old && isM) txt.push("Weniger Einheiten als im Vormonat. Kein Drama: Such dir für nächste Woche drei feste Termine.");
    if (txt.length) h += "<p>" + txt.join(" ") + "</p>";
    return h + "</section>";
  }

  /* ---------- Rendering: Übersicht ---------- */
  function ring(n, max) {
    var r = 42, c = 2 * Math.PI * r, f = Math.min(1, n / max);
    return "<svg class='ring' viewBox='0 0 100 100' role='img' aria-label='" + n + " von " + max + " Einheiten diese Woche'><circle class='rt' cx='50' cy='50' r='" + r + "'/>" + (f ? "<circle class='rf' cx='50' cy='50' r='" + r + "' stroke-dasharray='" + c * f + " " + c + "' transform='rotate(-90 50 50)'/>" : "") + "<text x='50' y='58' text-anchor='middle'>" + n + "/" + max + "</text></svg>";
  }
  var tipShift = 0;
  function tipOfDay() {
    var w = (nextSession() || { w: 10 }).w, ph = w <= 3 ? "E" : w <= 9 ? "A" : "D", l = G.TIPS.filter(function (t) { return !t[0] || t[0] === ph; });
    /* fester Schritt durch die Liste: jeder Tipp kommt einmal, bevor sich etwas wiederholt */
    var day = Math.floor(Date.parse(today()) / 86400000) + tipShift, step = 7; while (gcd(step, l.length) > 1) step++;
    return l[(day * step) % l.length];
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function backupDue() { return allSessions().length + S.cycles.length * 30 >= 3 && (!S.lastExport || daysBetween(S.lastExport, today()) >= 30); }
  function renderHome() {
    var ns = nextSession(), wd = weekDone(), st = streak(), done = allSessions().filter(function (s) { return s.done; }).length, h = "";
    if (ns) {
      var c = sessionCount(ns.w, ns.d), started = c.done > 0;
      h += "<section class='next'><span class='eyebrow' style='color:inherit;opacity:.85'>" + (started ? "Angefangen" : "Nächste Einheit") + "</span><h2>Woche " + ns.w + " · Tag " + ns.d + (isHome(ns.w, ns.d) ? " ⌂" : "") + "</h2><p>" + PLAN[ns.d].name + " · " + phase(ns.w).name + " · ca. " + sessionMinutes(ns.w, ns.d) + " Min." + (started ? " · " + c.done + " von " + c.total + " Sätzen" : "") + "</p><button type='button' class='btn' data-act='goto' data-w='" + ns.w + "' data-d='" + ns.d + "'>" + (started ? "Weitermachen" : "Training starten") + "</button></section>";
    } else h += "<section class='next'><h2>Zyklus " + S.cycle + " geschafft</h2><p>Alle 30 Einheiten sind erledigt. Zeit für den nächsten Block.</p><button type='button' class='btn' data-act='cycle-open'>Neuen Zyklus planen</button></section>";
    h += "<section class='goal'>" + ring(wd.length, 3) + "<div><h3>" + (wd.length >= 3 ? "Wochenziel erreicht" : wd.length ? "Noch " + (3 - wd.length) + " Einheit" + (wd.length === 2 ? "" : "en") + " bis zum Wochenziel" : "Diese Woche: 3 Einheiten") + "</h3><p class='note'>" + (wd.length ? wd.map(function (s) { return "Tag " + s.d + " am " + dateDe(s.dt); }).join(", ") : "Montag bis Sonntag. Auch kurze und Home-Einheiten zählen.") + "</p></div></section>";
    h += "<div class='tiles'>" + tile(st, st === 1 ? "Trainingswoche in Folge" : "Trainingswochen in Folge") + "<div class='tile'><b>" + done + "<small style='font-size:18px'>/30</small></b><span>Einheiten im Zyklus" + (S.cycles.length ? " " + S.cycle : "") + "</span><div class='bar' style='margin-top:6px'><i style='width:" + done / 30 * 100 + "%'></i></div></div></div>"
      + "<p class='note'>Eine Woche zählt ab 2 Einheiten. Die laufende Woche unterbricht die Serie nicht.</p>";
    var prs = allPrs().slice(0, 4);
    h += "<section class='section'><h2>Neueste Bestwerte</h2>" + (prs.length ? "<div class='altlist'>" + prs.map(function (p) { return "<div class='altitem'><div><b>" + esc(name(p.id)) + "</b><small>" + label(p) + (p.dt ? ", " + dateDe(p.dt) : "") + (p.unit === "kg" ? " · 1RM " + fmt(p.prev) + " → " + fmt(p.y) + " kg" : "") + "</small></div><span class='prv'>" + esc(p.txt) + "</span></div>"; }).join("") + "</div>" : "<p class='note'>Sobald du dich bei einer Übung verbesserst, steht es hier.</p>") + "</section>";
    var t = tipOfDay();
    h += "<section class='section'><span class='eyebrow'>" + t[1] + "</span><h2>Tipp des Tages</h2><p>" + esc(t[2]) + "</p><div class='btns'><button type='button' class='link' data-act='tip-next'>Noch einer</button></div></section>";
    var imp = insights().filter(function (c) { return c.k !== "ok"; }).slice(0, 2);
    if (backupDue()) imp.push({ k: "warn", ic: "↓", t: "Sicherung fällig", p: S.lastExport ? "Letzte Sicherung am " + dateDe(S.lastExport) + S.lastExport.slice(0, 4) + "." : "Deine Daten liegen nur auf diesem Handy. Eine Datei zu sichern dauert 10 Sekunden.", act: "export", al: "Jetzt sichern" });
    if (imp.length) h += "<section class='section'><h2>Im Blick behalten</h2>" + cardsHtml(imp) + "</section>";
    h += "<section class='section'><h2>Nachschlagen</h2>" + helpBtns() + "</section>";
    $("view").innerHTML = h;
  }
  function cardsHtml(cs) { return "<div class='cards'>" + cs.map(function (c) { return "<div class='card " + c.k + "'><span class='ic' aria-hidden='true'>" + esc(c.ic) + "</span><div><strong>" + esc(c.t) + "</strong><p>" + esc(c.p) + "</p>" + (c.act ? "<button type='button' class='link' style='margin-top:8px' data-act='" + c.act + "'>" + c.al + "</button>" : "") + "</div></div>"; }).join("") + "</div>"; }
  function helpBtns() { return "<div class='btns'>" + [["calc", "Rechner"], ["gloss", "Begriffe"], ["faq", "Fragen"], ["food", "Ernährung"], ["intro", "Einführung"]].map(function (x) { return "<button type='button' class='btn ghost' data-act='" + x[0] + "'>" + x[1] + "</button>"; }).join("") + "</div>"; }

  /* ---------- Hilfen ---------- */
  function openGloss() { openSheet("Begriffe", "<dl class='gl'>" + G.GLOSSARY.map(function (g) { return "<dt>" + esc(g[0]) + "</dt><dd>" + esc(g[1]) + "</dd>"; }).join("") + "</dl>"); }
  function openFaq() { openSheet("Fragen und Antworten", G.FAQ.map(function (f) { return "<details><summary>" + esc(f[0]) + "</summary><p style='margin-top:8px'>" + esc(f[1]) + "</p></details>"; }).join("")); }
  function openFood() {
    var b = sortedBody(), kg = b.length ? b[b.length - 1].kg : null;
    openSheet("Ernährung", "<p>Ohne Verbote und ohne Zählen: genug Protein, viel Gemüse, genug trinken. Der Rest darf normal bleiben.</p>"
      + "<div class='inf'><h3>Protein pro Tag</h3></div><div class='field'><label for='pKg'>Körpergewicht in kg</label><input class='inp' id='pKg' inputmode='decimal' value='" + (kg ? esc(fmt(kg)) : "") + "'></div><p class='lead' id='pOut'></p>"
      + "<div class='inf'><h3>Einfache Quellen</h3><div class='tw'><table><tbody>" + G.PROTEIN.map(function (p) { return "<tr><td class='name'>" + p[0] + "</td><td>ca. " + p[1] + " g</td></tr>"; }).join("") + "</tbody></table></div>"
      + "<h3>Ideen</h3>" + G.MEALS.map(function (m) { return "<p><b>" + m[0] + ":</b> " + m[1] + " oder " + m[2] + ".</p>"; }).join("")
      + "<h3>Trinken</h3><p>Etwa 1,5–2 Liter am Tag, an Trainingstagen rund 0,5 Liter mehr. Heller Urin heißt: passt.</p></div><p class='note'>Allgemeine Richtwerte für gesunde Erwachsene. Bei Nierenerkrankungen, Diabetes oder Medikamenten vorher ärztlich besprechen.</p>");
    foodOut();
  }
  function foodOut() { var k = num($("pKg").value); $("pOut").textContent = k && k > 30 && k < 300 ? "Etwa " + fmt(k * 1.6, 0) + "–" + fmt(k * 2, 0) + " g, also rund " + fmt(k * 1.8 / 4, 0) + " g je Mahlzeit bei 4 Mahlzeiten" : "1,6–2,0 g pro kg Körpergewicht"; }

  var onb = -1, onbPages = [];
  function startOnb(isNew) {
    var alarm = bridge && bridge.notifyState ? "<div class='btns'><button type='button' class='btn ghost' data-act='ask-notify'>Pausen-Alarm erlauben</button></div>" : "";
    var how = ["So trägst du einen Satz ein", "<p>Graue Zahlen sind der Vorschlag. Passt er, tippe nur auf ✓. Sonst mit den Tasten −2,5 / +2,5 und −1 / +1 anpassen oder die Zahl antippen.</p><p>Mit dem Haken startet die Pause. Danach noch kurz antippen, wie es sich angefühlt hat. Daraus entsteht die Empfehlung für das nächste Mal.</p>"];
    var words = ["Zwei Begriffe reichen", "<dl class='gl'><dt>RIR</dt><dd>" + esc(G.GLOSSARY[0][1]) + "</dd><dt>1RM</dt><dd>" + esc(G.GLOSSARY[1][1]) + "</dd></dl><p class='note'>Alle Begriffe findest du unter dem Fragezeichen oben rechts.</p>"];
    onbPages = isNew ? [
      ["Willkommen", "<p>Drei Einheiten pro Woche, 45–60 Minuten, 10 Wochen: Einstieg, Aufbau und eine leichte Woche zum Schluss.</p><p>Die App sagt dir pro Übung, welches Gewicht dran ist und warum. Alle Daten bleiben auf diesem Gerät.</p>"],
      how, words,
      ["Wenn etwas nicht passt", "<ul><li>Gerät belegt oder Beschwerden: „Übung wechseln“</li><li>Kein Studio: „Zuhause ohne Geräte“</li><li>Nur 30 Minuten: „Wenig Zeit“</li><li>Unsicher bei der Technik: auf den Namen der Übung tippen</li></ul>" + alarm]
    ] : S.seen === "1.3" ? [
      ["Neu in Version 1.4", "<p>Alle deine Einträge sind da. Vor dem Update wurde automatisch gesichert.</p><ul><li><b>Fotos:</b> unter Fortschritt, Körper. Sie bleiben in der App, nicht in der Galerie.</li><li><b>Health Connect:</b> unter Daten. Überträgt Training und Gewicht an andere Gesundheits-Apps auf diesem Handy, wenn du es einschaltest.</li></ul><p class='note'>Beides ist freiwillig und erst einmal aus.</p>"]
    ] : [
      ["Neu in Version 1.4", "<p>Alle deine Einträge sind da. Vor dem Update wurde automatisch gesichert.</p><ul><li><b>Übersicht:</b> Wochenziel, Serie, Bestwerte, Tipp des Tages</li><li><b>Beschreibungen:</b> auf den Namen einer Übung tippen</li><li><b>Fortschritt:</b> Muskelgruppen, Kalender, Rückblick</li><li><b>Hilfen:</b> Rechner, Begriffe, Fragen (Fragezeichen oben rechts)</li><li><b>Wenig Zeit:</b> 30-Minuten-Variante pro Einheit</li><li><b>Freiwillig:</b> Fotos (Fortschritt, Körper) und Health Connect (Daten)</li></ul>"],
      how,
      ["Pause und Erinnerung", "<p>Der Pausen-Timer meldet sich jetzt auch bei gesperrtem Bildschirm. Dafür braucht die App die Erlaubnis für Benachrichtigungen.</p>" + alarm + "<p>Erinnerungen an deine Trainingstage kannst du unter „Daten“ einschalten. Sie sind aus, bis du sie willst.</p>"]
    ];
    onb = 0; onbShow();
  }
  function onbShow() {
    var p = onbPages[onb], n = onb;
    openSheet(p[0], p[1] + "<div class='onb'><span class='mono'>" + (n + 1) + " / " + onbPages.length + "</span><button type='button' class='btn' data-act='onb-next'>" + (n < onbPages.length - 1 ? "Weiter" : "Los geht's") + "</button></div>");
  }

  /* ---------- Rendering: Empfehlungen ---------- */
  function nextSession() {
    for (var w = 1; w <= WEEKS; w++) for (var j = 0; j < 3; j++) if (!sessionDone(w, DAYS[j])) return { w: w, d: DAYS[j] };
    return null;
  }
  function lastDate() { var ds = Object.keys(S.dates).map(function (k) { return S.dates[k]; }).sort(); return ds[ds.length - 1] || null; }
  function insights() {
    var out = [], sess = allSessions();
    var lastW = 0; sess.forEach(function (s) { if (s.w > lastW) lastW = s.w; });
    if (!sess.length) {
      out.push({ k: "ok", ic: "i", t: "Los geht's", p: "Trag in Woche 1 jeden Satz einzeln ein. Ab der zweiten Einheit pro Übung bekommst du hier Empfehlungen." });
      return out;
    }
    var ld = lastDate();
    if (ld) {
      var gap = daysBetween(ld, today());
      if (gap >= 7) out.push({ k: "bad", ic: "!", t: gap + " Tage Pause", p: "Starte mit den Gewichten der letzten Woche, nicht höher. Nach mehr als 2 Wochen Pause eine Woche zurückgehen. Keine Zeit fürs Studio? Die Home-Variante zählt genauso." });
      else if (gap >= 4) out.push({ k: "warn", ic: "!", t: "Letzte Einheit vor " + gap + " Tagen", p: "Für 3 Einheiten pro Woche reichen 1–2 Ruhetage dazwischen. Wenn das Studio nicht passt: Schalter „Zuhause ohne Geräte“." });
    }
    var wDone = DAYS.filter(function (d) { return sessionDone(lastW, d); }).length;
    out.push({ k: wDone === 3 ? "ok" : "warn", ic: wDone === 3 ? "✓" : String(wDone), t: "Woche " + lastW + ": " + wDone + " von 3 Einheiten komplett", p: wDone === 3 ? "Woche vollständig. Weiter mit Woche " + Math.min(WEEKS, lastW + 1) + "." : "Lieber einen Satz weniger als eine Einheit ausfallen lassen." });

    var painEx = [];
    Object.keys(S.pain).forEach(function (k) {
      if (!S.pain[k]) return; var p = k.split("-"); if (+p[0] < lastW - 1) return;
      var sl = PLAN[p[1]] && slot(p[1], +p[2]); if (!sl) return;
      var lg = sets(+p[0], p[1], +p[2]).filter(logged), id = lg.length ? setEx(lg[0], p[1], +p[2]) : activeEx(+p[0], p[1], +p[2]);
      var alt = sl.alts.filter(function (a) { return a[2].indexOf("B") >= 0 && a[0] !== id; })[0];
      painEx.push(name(id) + (alt ? " → " + name(alt[0]) : ""));
    });
    if (painEx.length) out.push({ k: "bad", ic: "!", t: "Beschwerden gemeldet", p: painEx.join("; ") + ". Nur schmerzfrei trainieren, bei Schmerz den Satz abbrechen. Hält es länger als 2 Tage an, ärztlich abklären lassen." });

    var drops = [], stalls = [], hard = 0, feelN = 0, used = usedIds();
    Object.keys(used).forEach(function (id) {
      var vals = exSessions(id).map(function (s) { return metric(id, s.ws).y; }), n = vals.length;
      if (n >= 3 && vals[n - 1] < vals[n - 2] && vals[n - 2] < vals[n - 3]) drops.push(name(id));
      if (!isLadder(id) && stalled(id, 99, "C")) {
        var alt = null;
        DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (sl) {
          if (alt || !(sl.id === id || sl.alts.some(function (a) { return a[0] === id; }))) return;
          var s2 = sl.alts.filter(function (a) { return a[0] !== id && a[2].indexOf("S") >= 0; })[0];
          alt = s2 ? s2[0] : (sl.id !== id ? sl.id : null);
        }); });
        stalls.push({ n: name(id), alt: alt ? name(alt) : null });
      }
    });
    DAYS.forEach(function (d) { slots(d).forEach(function (sl, i) { var f = S.feel[key(lastW, d, i)]; if (f) { feelN++; if (f === 3) hard++; } }); });
    if (drops.length >= 2) out.push({ k: "bad", ic: "↓", t: "Leistung sinkt bei " + drops.length + " Übungen", p: "Zweimal in Folge schwächer: " + drops.join(", ") + ". Sätze reduzieren oder Gewichte um 10 % senken, auf Schlaf und Essen achten." });
    else if (drops.length === 1) out.push({ k: "warn", ic: "↓", t: drops[0] + " zweimal schwächer", p: "Beobachten. Fällt es ein drittes Mal, Gewicht um 10 % senken oder eine Alternative wählen." });
    stalls.forEach(function (s) { out.push({ k: "warn", ic: "=", t: s.n + " stagniert", p: "Seit 3 Einheiten kein Fortschritt." + (s.alt ? " Für 2–3 Wochen auf „" + s.alt + "“ wechseln (⇄ in der Übung)." : " 10 % leichter mit mehr Wiederholungen neu aufbauen.") }); });
    if (feelN >= 4 && hard / feelN >= 0.5) out.push({ k: "warn", ic: "!", t: "Woche " + lastW + " war oft schwer", p: hard + " von " + feelN + " Übungen als schwer bewertet. Nächstes Mal nicht steigern, eher den letzten Satz weglassen." });

    var ns = nextSession();
    if (ns) {
      var ups = slots(ns.d).map(function (sl, i) { return visible(ns.w, ns.d, i) && recommend(ns.w, ns.d, i).kind === "up" ? name(activeEx(ns.w, ns.d, i)) : null; }).filter(Boolean);
      if (ups.length) out.push({ k: "ok", ic: "↑", t: ups.length + " Übung" + (ups.length > 1 ? "en" : "") + " bereit zum Steigern", p: ups.join(", ") + "." });
    }
    var homeN = sess.filter(function (s) { return s.home; }).length;
    if (homeN) out.push({ k: "ok", ic: "⌂", t: homeN + " Einheit" + (homeN > 1 ? "en" : "") + " zu Hause", p: "Home-Einheiten zählen voll. Die Studio-Gewichte bleiben davon unberührt, beim nächsten Studiotraining geht es dort weiter, wo du warst." });

    var cardio = sess.filter(function (s) { return S.logs[s.w + "-" + s.d + "-cardio"]; }).length;
    if (sess.length >= 3 && cardio / sess.length < 0.5) out.push({ k: "warn", ic: "♥", t: "Cardio oft ausgelassen", p: "Nur " + cardio + " von " + sess.length + " Einheiten mit Cardio. Es hilft beim Abnehmen und bei der Erholung." });
    var warm = sess.filter(function (s) { return S.logs[s.w + "-" + s.d + "-warm"]; }).length;
    if (sess.length >= 3 && warm / sess.length < 0.5) out.push({ k: "warn", ic: "!", t: "Aufwärmen nicht vergessen", p: "Gerade beim Wiedereinstieg schützt es Sehnen und Gelenke." });

    var tr = bodyTrend(), bs = S.body.slice().sort(function (a, c) { return a.date < c.date ? -1 : 1; });
    if (!bs.length) out.push({ k: "ok", ic: "kg", t: "Körpergewicht eintragen", p: "Einmal pro Woche morgens wiegen (Fortschritt → Körper). Dann gibt es hier Hinweise zu Kalorien." });
    else {
      var kg = bs[bs.length - 1].kg;
      out.push({ k: "ok", ic: "P", t: "Protein: " + fmt(kg * 1.6, 0) + "–" + fmt(kg * 2, 0) + " g pro Tag", p: "1,6–2,0 g pro kg Körpergewicht (" + fmt(kg) + " kg)." });
      if (tr) {
        var r = -tr.perWeek;
        if (r > 0.8) out.push({ k: "bad", ic: "!", t: "Du nimmst zu schnell ab (" + fmt(r, 2) + " kg/Woche)", p: "Ziel sind 0,3–0,5 kg. Etwa 200–300 kcal mehr essen, sonst leidet die Kraft." });
        else if (r > 0.55) out.push({ k: "warn", ic: "!", t: "Etwas schneller als geplant (" + fmt(r, 2) + " kg/Woche)", p: "Ziel 0,3–0,5 kg. Etwa 100–200 kcal mehr pro Tag." });
        else if (r >= 0.25) out.push({ k: "ok", ic: "✓", t: "Gewichtsverlauf im Ziel (" + fmt(r, 2) + " kg/Woche)", p: "So weitermachen." });
        else if (r >= 0) out.push({ k: "warn", ic: "!", t: "Kaum Gewichtsverlust (" + fmt(r, 2) + " kg/Woche)", p: "Etwa 150–200 kcal weniger pro Tag oder mehr Schritte im Alltag." });
        else out.push({ k: "warn", ic: "!", t: "Gewicht steigt (+" + fmt(-r, 2) + " kg/Woche)", p: "Für das Ziel 300–400 kcal unter dem Erhaltungsbedarf bleiben." });
      }
    }
    if (lastW === 3 && wDone === 3) out.push({ k: "ok", ic: "→", t: "Ab Woche 4: Aufbauphase", p: "Mehr Sätze (3–4). Steigere, wenn du in allen Sätzen das obere Ende schaffst und noch 2 Wdh. übrig sind." });
    if (lastW >= 4 && lastW < WEEKS) balance(lastW).forEach(function (b) { if (b.k === "warn" && wDone === 3) out.push({ k: "warn", ic: "⚖", t: "Gleichgewicht im Training", p: b.t }); });
    if (backupDue()) out.push({ k: "warn", ic: "↓", t: "Sicherung fällig", p: S.lastExport ? "Die letzte Sicherung ist über 30 Tage alt." : "Noch keine Sicherung als Datei. Deine Daten liegen nur auf diesem Gerät.", act: "export", al: "Jetzt sichern" });
    if (lastW === 9) out.push({ k: "ok", ic: "↓", t: "Nächste Woche Deload", p: "Sätze halbieren, Gewichte 10 % unter Woche 9. Das ist Teil des Plans, kein Rückschritt." });
    if (lastW === 10 && wDone === 3) out.push({ k: "ok", ic: "★", t: "Zyklus geschafft", p: "Zeit für den nächsten Block: Startgewichte etwa 95 % vom Stand vor dem Deload. Alle Werte bleiben erhalten.", act: "cycle-open", al: "Neuen Zyklus planen" });
    return out;
  }
  function renderRecs() {
    var ns = nextSession(), h = "";
    if (ns) {
      var home = isHome(ns.w, ns.d);
      h += "<section class='next'><span class='eyebrow' style='color:inherit;opacity:.8'>Nächste Einheit</span><h2>Woche " + ns.w + " · Tag " + ns.d + (home ? " ⌂" : "") + "</h2><p>" + esc(PLAN[ns.d].name) + " · " + phase(ns.w).name + (home ? " · zu Hause" : "") + "</p>"
        + "<button type='button' class='btn' data-act='goto' data-w='" + ns.w + "' data-d='" + ns.d + "'>Einheit öffnen</button></section>";
      h += "<section class='section'><span class='eyebrow'>Was du nächstes Mal nimmst</span><h2>" + (home ? "Stufen" : "Gewichte") + " für Tag " + ns.d + "</h2><div class='reclist'>"
        + slots(ns.d).map(function (sl, i) {
          if (!visible(ns.w, ns.d, i)) return "";
          var r = recommend(ns.w, ns.d, i), id = activeEx(ns.w, ns.d, i), sug = suggestAlt(ns.w, ns.d, i);
          return "<div><b>" + esc(name(id)) + "</b><div class='rec " + r.kind + "'><span class='badge'>" + esc(r.label) + "</span><span>" + esc(r.text) + "</span></div>"
            + (sug ? "<p class='note'>Vorschlag: " + esc(name(sug.id)) + " (" + esc(sug.reason) + ")</p>" : "") + "</div>";
        }).join("") + "</div></section>";
    } else {
      h += "<section class='next'><h2>Alle 30 Einheiten erledigt</h2><p>Stark. Jetzt kann der nächste Block beginnen.</p><button type='button' class='btn' data-act='cycle-open'>Neuen Zyklus planen</button></section>";
    }
    h += "<section class='section'><span class='eyebrow'>Aus deinen Einträgen</span><h2>Hinweise</h2>" + cardsHtml(insights()) + "</section>";
    h += "<section class='section'><h2>Nachschlagen</h2>" + helpBtns() + "</section>";
    h += "<section class='section' style='gap:0'><h2 style='margin-bottom:4px'>Regeln</h2>"
      + "<details><summary>Startgewichte und Steigerung</summary><ul>"
      + "<li>Woche 1: Gewicht so wählen, dass bei jedem Satz noch 3–4 Wiederholungen übrig wären.</li>"
      + "<li>Ab Woche 4: Schaffst du in allen Sätzen die obere Wiederholungszahl mit noch 2 in Reserve, steigerst du um 2,5 kg (Beine: 5 kg).</li>"
      + "<li>Nur der letzte Satz einer Hauptübung darf nahe ans Limit (1 in Reserve).</li>"
      + "<li>Zweimal in Folge unter der unteren Wiederholungszahl: Gewicht um 10 % senken.</li>"
      + "<li>Woche 10 ist Deload: Sätze halbieren, Gewichte 10 % unter Woche 9.</li></ul></details>"
      + "<details><summary>Abwechslung</summary><ul>"
      + "<li>Hauptübungen (Kniebeuge, Bankdrücken, Kreuzheben, Rudern, Schulterdrücken) bleiben den ganzen Aufbaublock gleich. Nur so ist Fortschritt messbar.</li>"
      + "<li>Beim Zubehör schlägt die App nach 4 Einheiten derselben Übung eine Variante vor: gleiches Muster, anderer Winkel oder anderes Gerät. Höchstens zwei Wechsel pro Einheit.</li>"
      + "<li>Du kannst jeden Vorschlag ablehnen, dann fragt die App erst nach 3 Wochen wieder.</li></ul></details>"
      + "<details><summary>Alternativen und Übungswechsel</summary><ul>"
      + "<li>Jede Alternative trainiert dasselbe Bewegungsmuster wie die Planübung.</li>"
      + "<li>Gerät belegt: gleichwertige Variante. Beschwerden: gelenkschonende Variante, nur schmerzfrei. Stagnation: 2–3 Wochen wechseln, dann zurück. Abwechslung: neuer Reiz, gleiche Struktur.</li>"
      + "<li>Das Startgewicht wird aus deiner Planübung geschätzt und um 10 % reduziert. Der erste Satz ist ein Probesatz.</li>"
      + "<li>Jede Übung hat ihren eigenen Verlauf. Werte werden nicht zwischen Übungen umgerechnet.</li></ul></details>"
      + "<details><summary>Zuhause ohne Geräte</summary><ul>"
      + "<li>Jede Übung hat eine Stufenleiter. Stufe 1 ist die leichteste.</li>"
      + "<li>Schaffst du in allen Sätzen das obere Ende mit noch 2 Wiederholungen in Reserve (Gefühl „leicht“ oder „passend“), geht es eine Stufe höher. Sonst zuerst +1 Wiederholung.</li>"
      + "<li>Intensität ohne Gewicht: Stufe, Tempo (3-1-1 = 3 s ablassen, 1 s halten, 1 s hoch), kürzere Pausen, Haltezeit.</li>"
      + "<li>Tisch-Rudern nur unter einem massiven Tisch. Stühle an die Wand stellen. Rucksack mit Büchern oder Wasserflaschen beschweren.</li></ul></details>"
      + "<details><summary>Ernährung und Erholung</summary><ul>"
      + "<li>Schlaf: 7–8 Stunden. Bei Stress lieber einen Satz weniger als die Einheit ausfallen lassen.</li>"
      + "<li>Protein: 1,6–2,0 g pro kg Körpergewicht.</li>"
      + "<li>Kalorien: 300–400 kcal unter dem Erhaltungsbedarf, Ziel 0,3–0,5 kg Verlust pro Woche.</li></ul></details>"
      + "<details><summary>Warnzeichen für zu viel</summary><ul>"
      + "<li>Scharfer Gelenkschmerz länger als 2 Tage (Knie, Ellbogen, Schulter)</li>"
      + "<li>Muskelkater über 72 Stunden</li>"
      + "<li>Leistung sinkt in 2 Einheiten hintereinander</li>"
      + "<li>Ruhepuls morgens 5–10 Schläge höher, schlechter Schlaf, Gereiztheit</li></ul>"
      + "<p class='note' style='margin-top:10px'>Dann Sätze reduzieren oder Gewichte um 10 % senken. Bei anhaltenden Schmerzen ärztlich abklären lassen.</p></details>"
      + "</section>";
    $("view").innerHTML = h;
  }

  /* ---------- Rendering: Daten ---------- */
  var WD = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  function syncRemind() {
    if (!bridge || !bridge.setReminder) return;
    try { bridge.setReminder(JSON.stringify({ on: S.remind.on, days: S.remind.days, time: S.remind.time, last: lastDate() || "" })); } catch (e) {}
  }
  function seg(act, val, opts, lab) { return "<div class='seg" + (opts.length === 2 ? " seg2" : "") + "' role='group' aria-label='" + lab + "'>" + opts.map(function (t) { return "<button type='button' data-act='" + act + "' data-v='" + t[0] + "' aria-pressed='" + (String(val) === t[0]) + "'>" + t[1] + "</button>"; }).join("") + "</div>"; }
  function renderData() {
    var h = "<section class='section'><h2>Sichern</h2><p class='note'>Deine Daten liegen nur auf diesem Gerät. " + (S.lastExport ? "Letzte Sicherung als Datei: " + dateDe(S.lastExport) + S.lastExport.slice(0, 4) + "." : "Noch keine Sicherung als Datei.") + " Einmal im Monat ist ein guter Rhythmus.</p><div class='btns'>"
      + "<button type='button' class='btn' data-act='export'>Als Datei sichern</button>"
      + (myPhotos().length && bridge && bridge.exportZip ? "<button type='button' class='btn' data-act='export-zip'>Mit Fotos sichern (ZIP)</button>" : "")
      + "<button type='button' class='btn ghost' data-act='import'>Datei laden</button>"
      + "<button type='button' class='btn ghost' data-act='csv'>CSV: Training</button>"
      + "<button type='button' class='btn ghost' data-act='csv-body'>CSV: Körper</button>"
      + "<button type='button' class='btn ghost' data-act='share'>Woche teilen</button></div></section>";
    h += "<section class='section'><h2>Plan und Zyklus</h2><p class='note'>Zyklus " + S.cycle + ", Woche " + S.week + ". Übungen tauschen, Sätze ändern oder nach Woche 10 neu starten.</p><div class='btns'><button type='button' class='btn ghost' data-act='plan-open'>Plan anpassen</button><button type='button' class='btn ghost' data-act='cycle-open'>Neuer Zyklus</button>"
      + (S.cycles.length && !Object.keys(S.logs).length ? "<button type='button' class='btn ghost' data-act='cycle-undo'>Zurück zu Zyklus " + S.cycles[S.cycles.length - 1].n + "</button>" : "") + "</div></section>";
    h += "<section class='section'><h2>Trainingsort</h2><p class='note'>Standard für alle Einheiten. Einzelne Einheiten schaltest du im Training um.</p>" + seg("homedef", S.homeDefault ? 1 : 0, [["0", "Studio"], ["1", "Zuhause"]], "Standard-Trainingsort") + "</section>";
    var ns = bridge && bridge.notifyState ? bridge.notifyState() : "";
    h += "<section class='section'><h2>Erinnerungen</h2>" + switchBar("remind", S.remind.on, "An Training erinnern", S.remind.on ? "Nur an Tagen, an denen du noch nicht trainiert hast" : "Aus");
    if (S.remind.on) h += "<div class='chips'>" + WD.map(function (x, j) { return "<button type='button' class='fchip' data-act='remind-day' data-v='" + (j + 1) + "' aria-pressed='" + (S.remind.days.indexOf(j + 1) >= 0) + "'>" + x + "</button>"; }).join("") + "</div><div class='field'><label for='remTime'>Uhrzeit</label><input class='inp' id='remTime' type='time' value='" + esc(S.remind.time) + "'></div>";
    if (ns && ns !== "granted") h += "<p class='safety'>Benachrichtigungen sind nicht erlaubt. Ohne sie bleiben Erinnerungen und der Pausen-Alarm bei gesperrtem Bildschirm stumm.</p><div class='btns'><button type='button' class='btn ghost' data-act='ask-notify'>Erlauben</button></div>";
    h += "</section>";
    h += healthHtml();
    h += "<section class='section'><h2>Darstellung</h2>" + seg("theme", S.theme, [["auto", "System"], ["light", "Hell"], ["dark", "Dunkel"]], "Farbschema") + switchBar("keepon", S.set.keepOn, "Bildschirm anlassen", "Während der Einheit, bis 20 Minuten nach dem letzten Satz") + "</section>";
    var bk = BACKUPS.map(function (b) { return { f: b[0], t: b[1], b: loadBackup(b[0]) }; }).filter(function (x) { return x.b; });
    if (bk.length) h += "<section class='section'><h2>Automatische Sicherungen</h2><p class='note'>Liegen auf diesem Gerät. Wiederherstellen ersetzt alle aktuellen Einträge, der jetzige Stand wird vorher gesichert.</p><div class='altlist'>" + bk.map(function (x) { return "<div class='altitem'><div><b>" + x.t + "</b><small>" + dateDe(x.b.date) + x.b.date.slice(0, 4) + "</small></div><button type='button' class='btn ghost' data-act='restore' data-f='" + x.f + "'>Wiederherstellen</button></div>"; }).join("") + "</div></section>";
    h += "<section class='section'><h2>Text einfügen</h2><p class='note'>JSON aus dem Artefakt oder eine Sicherung dieser App. Einträge mit gleichem Schlüssel werden ersetzt.</p>"
      + "<textarea id='importText' aria-label='JSON-Text' placeholder='{\"week\":1,\"day\":\"A\",\"logs\":{…}}'></textarea><div class='btns'><button type='button' class='btn ghost' data-act='import-text'>Übernehmen</button></div></section>";
    h += "<section class='section'><h2>Zurücksetzen</h2><p class='note'>Löscht alle Einträge, Fotos und automatischen Sicherungen auf diesem Gerät.</p><div class='btns'><button type='button' class='btn danger' data-act='reset'>Alle Daten löschen</button></div></section>";
    h += "<p class='note'>Trainingslog " + APP_VERSION + " · Datenformat " + VERSION + " · " + totalSets() + " Sätze · " + S.body.length + " Gewichtswerte. Kein Konto, keine Werbung, kein Internet-Zugriff. <button type='button' class='lnk' data-act='privacy'>Datenschutz</button></p>";
    $("view").innerHTML = h;
  }
  var MERGE = ["feel", "pain", "dates", "pref", "homeSess", "notes", "exNotes", "short", "planEdit", "planAdd", "times"];
  function importObj(text) {
    var o; try { o = JSON.parse(text); } catch (e) { toast("Kein gültiger JSON-Text"); return; }
    if (o && o.raw && o.date) { try { o = JSON.parse(o.raw); } catch (e) {} }
    var m = migrate(o);
    if (!m) { toast("Keine Trainingsdaten gefunden"); return; }
    var empty = !Object.keys(S.logs).length && !S.cycles.length;
    function finish(msg) { S.week = m.week; S.day = m.day; queueSave(); flushSave(); syncRemind(); toast(msg); go("train"); }
    function backup() { if (!empty) saveBackup("backup-restore.json", JSON.stringify(S), true); }
    /* Sicherung aus einem anderen Zyklus: nicht mischen, sondern komplett ersetzen */
    if (empty || m.cycle !== S.cycle || m.cycles.length !== S.cycles.length) {
      var repl = function () { backup(); m.theme = S.theme; m.seeded = true; m.seen = S.seen; m.hc = S.hc; S = m; adoptPhotos(); finish("Daten geladen"); syncHealth(); };
      if (empty) repl(); else ask("Die Datei enthält Zyklus " + m.cycle + ", auf dem Gerät läuft Zyklus " + S.cycle + ". Alles durch die Datei ersetzen? Der jetzige Stand wird vorher gesichert.", "Ersetzen", repl);
      return;
    }
    backup();
    Object.keys(m.logs).forEach(function (k) { S.logs[k] = m.logs[k]; });
    MERGE.forEach(function (f) { Object.keys(m[f]).forEach(function (k) { S[f][k] = m[f][k]; }); });
    ["body", "meas"].forEach(function (f) { m[f].forEach(function (b) { S[f] = S[f].filter(function (x) { return x.date !== b.date; }); S[f].push(b); }); });
    m.photos.forEach(function (f) { S.photos = S.photos.filter(function (x) { return x.id !== f.id; }); S.photos.push(f); });
    adoptPhotos(); finish("Daten übernommen"); syncHealth();
  }
  window.onImportText = importObj;
  window.onExported = function (kind) { if (kind === "json") { S.lastExport = today(); queueSave(); if (S.tab === "data") renderData(); else if (S.tab === "home") renderHome(); } };
  function save(name, mime, text, kind) {
    if (bridge && bridge.exportText) { bridge.exportText(name, mime, text, kind); return; }
    var u = URL.createObjectURL(new Blob([text], { type: mime })), l = document.createElement("a"); l.href = u; l.download = name; l.click(); window.onExported(kind);
  }
  function csvRow(a) { return a.map(function (v) { v = v == null ? "" : String(v); return /[;"\n]/.test(v) ? "\"" + v.replace(/"/g, "\"\"") + "\"" : v; }).join(";"); }
  function dec(n, d) { return n == null || n === "" ? "" : String(Math.round(n * Math.pow(10, d || 2)) / Math.pow(10, d || 2)).replace(".", ","); }
  function csvTraining() {
    var out = [csvRow(["Zyklus", "Woche", "Tag", "Datum", "Ort", "Übung", "Satz", "kg", "Wiederholungen", "Sekunden", "Stufe", "Erledigt", "Gefühl", "Beschwerden", "1RM geschätzt", "Notiz zur Einheit"])];
    eachCycle(function (c) {
      for (var w = 1; w <= WEEKS; w++) DAYS.forEach(function (d) {
        slots(d).forEach(function (sl, i) {
          sets(w, d, i).forEach(function (s, j) {
            if (!logged(s)) return;
            var id = setEx(s, d, i), k = key(w, d, i), t = isTime(id), kg = num(s.kg) || null, r = num(s.reps);
            out.push(csvRow([c, w, d, D().dates[w + "-" + d] || "", isLadder(id) ? "Zuhause" : "Studio", name(id), j + 1, dec(kg), t ? "" : r, t ? r : "", s.lvl || "", s.done ? "ja" : "nein", FEEL[D().feel[k]] || "", D().pain[k] ? "ja" : "", info(id).t === "kg" ? dec(e1rm(kg, r), 1) : "", (D().notes || {})[w + "-" + d] || ""]));
          });
        });
      });
    });
    return "\ufeff" + out.join("\r\n") + "\r\n";
  }
  function csvBody() {
    var by = {}, out = [csvRow(["Datum", "Gewicht kg", "7-Tage-Mittel kg"].concat(MEAS.map(function (m) { return m[1] + " cm"; })))];
    smoothBody().forEach(function (b) { by[b.date] = { kg: b.kg, avg: b.avg }; });
    S.meas.forEach(function (m) { var x = by[m.date] = by[m.date] || {}; MEAS.forEach(function (k) { x[k[0]] = m[k[0]]; }); });
    Object.keys(by).sort().forEach(function (d) { var x = by[d]; out.push(csvRow([d, dec(x.kg), dec(x.avg)].concat(MEAS.map(function (k) { return dec(x[k[0]]); })))); });
    return "\ufeff" + out.join("\r\n") + "\r\n";
  }
  function weekText(w) {
    var t = "Trainingslog Woche " + w + " (" + phase(w).name + ")\n";
    DAYS.forEach(function (d) {
      if (!sessionStarted(w, d)) return;
      t += "\nTag " + d + " · " + PLAN[d].name + (sessionIsHome(w, d) ? " · zu Hause" : "") + (S.dates[w + "-" + d] ? " · " + dateDe(S.dates[w + "-" + d]) : "") + "\n";
      slots(d).forEach(function (sl, i) {
        var byEx = {};
        work(w, d, i).forEach(function (s) { (byEx[s.ex] = byEx[s.ex] || []).push(s); });
        Object.keys(byEx).forEach(function (id) { t += "- " + name(id) + ": " + byEx[id].map(function (s) { return fmtSet(id, s); }).join(", ") + "\n"; });
      });
    });
    return t;
  }

  /* ---------- Navigation ---------- */
  var TITLES = { home: "Übersicht", train: "Trainingslog", progress: "Fortschritt", recs: "Coach", data: "Daten" };
  function go(tab) {
    S.tab = tab; P.photos = false; hideTip(); sheetBack = null; if (!$("sheet").hidden) closeSheet();
    document.querySelectorAll(".tabbar button").forEach(function (b) { if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    $("title").textContent = TITLES[tab];
    $("eyebrow").textContent = tab === "train" ? "10 Wochen · 3 Einheiten pro Woche" + (S.cycle > 1 ? " · Zyklus " + S.cycle : "") : "Trainingslog";
    if (tab === "home") renderHome(); else if (tab === "train") renderTrain(); else if (tab === "progress") renderProgress(); else if (tab === "recs") renderRecs(); else renderData();
    updateKeepOn();
    window.scrollTo(0, 0);
  }
  window.handleBack = function () {
    if (!$("dlg").hidden) { closeDlg(false); return true; }
    if (!$("sheet").hidden) { closeSheet(); return true; }
    if (!$("tip").hidden) { hideTip(); return true; }
    if (S.tab !== "home") { go("home"); return true; }
    return false;
  };

  /* ---------- Ereignisse ---------- */
  var lastTap = {};
  document.addEventListener("click", function (e) {
    var hit = e.target.closest(".hit");
    if (hit) { showTip(hit); return; }
    hideTip();
    if (e.target.id === "sheet") { if (onb < 0) closeSheet(); return; }
    var t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.tab) { go(t.dataset.tab); queueSave(); return; }
    var a = t.dataset.act;
    if (!a) return;
    if (a === "week") { S.week = +t.dataset.w; queueSave(); renderTrain(); return; }
    if (a === "day") { S.day = t.dataset.d; queueSave(); renderTrain(); return; }
    if (a === "goto") { S.week = +t.dataset.w; S.day = t.dataset.d; queueSave(); go("train"); return; }
    if (a === "home") {
      var hk = S.week + "-" + S.day, nv = !isHome(S.week, S.day);
      if (nv === !!S.homeDefault) delete S.homeSess[hk]; else S.homeSess[hk] = nv;
      queueSave(); renderTrain(); toast(nv ? "Diese Einheit zu Hause ohne Geräte" : "Diese Einheit im Studio"); return;
    }
    if (a === "short") {
      var sk0 = S.week + "-" + S.day; if (S.short[sk0]) delete S.short[sk0]; else S.short[sk0] = true;
      queueSave(); renderTrain(); toast(S.short[sk0] ? "Kurze Einheit, ca. " + sessionMinutes(S.week, S.day) + " Min." : "Volle Einheit"); return;
    }
    if (a === "inc") {
      var ik = t.dataset.k, is = +t.dataset.s, irow = $("set-" + ik + "-" + is), inp = irow.querySelector("[data-f='" + t.dataset.f + "'][inputmode]");
      var base = num(inp.value); if (base == null) base = num(inp.placeholder);
      var nx = base == null ? Math.max(0, +t.dataset.v) : Math.max(0, base + (+t.dataset.v));
      inp.value = nx === 0 && t.dataset.f === "kg" ? "" : String(Math.round(nx * 100) / 100).replace(".", ",");
      inp.dispatchEvent(new Event("input", { bubbles: true })); return;
    }
    if (a === "toggle") {
      var tk = S.week + "-" + S.day + "-" + t.dataset.t;
      S.logs[tk] = !S.logs[tk]; t.setAttribute("aria-pressed", String(!!S.logs[tk]));
      if (S.logs[tk]) markDate(S.week, S.day);
      queueSave(); return;
    }
    if (a === "check") {
      var k = t.dataset.k, s = +t.dataset.s, now = Date.now();
      if (lastTap.k === k && lastTap.s === s && now - lastTap.t < 500) return;
      lastTap = { k: k, s: s, t: now };
      var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], sl = slot(d, i), arr = ensure(w, d, i).sets;
      while (arr.length <= s) arr.push({ kg: "", reps: "", done: false });
      var st = arr[s], row = $("set-" + k + "-" + s);
      if (!st.done) {
        var ki = row.querySelector("[data-f='kg']"), ri = row.querySelector("[data-f='reps']");
        if (ki && !ki.value && ki.placeholder && ki.placeholder !== "kg" && ki.placeholder !== "+kg") ki.value = ki.placeholder;
        if (ri && !ri.value && ri.placeholder) ri.value = ri.placeholder;
        if (!ri || num(ri.value) == null) { toast("Erst Wiederholungen eintragen"); if (ri) ri.focus(); return; }
        claim(w, d, i, st);
        if (ki) st.kg = ki.value.replace(",", ".");
        st.reps = ri.value;
        st.done = true; markDate(w, d); markTime(w, d, now); lastLog = now; updateKeepOn();
        if (sessionDone(w, d)) syncHealth();
        startTimer(restSec(sl), name(setEx(st, d, i)));
        if (isPr(w, d, i, s)) { row.classList.add("pr"); toast("Neuer Bestwert: " + name(setEx(st, d, i)) + " " + metric(setEx(st, d, i), [{ kg: num(st.kg) || null, reps: num(st.reps), lvl: st.lvl || null, ex: setEx(st, d, i) }]).txt); }
      } else { st.done = false; row.classList.remove("pr"); }
      placeSteps(k, firstOpen(arr, Math.max(setsFor(w, d, i), arr.length)));
      t.setAttribute("aria-pressed", String(st.done)); row.classList.toggle("done", st.done);
      updateExCount(k); updateSummary(); queueSave(); return;
    }
    if (a === "addset" || a === "delset") {
      var pk = t.dataset.k.split("-"), aw = +pk[0], ad = pk[1], ai = +pk[2], ar = ensure(aw, ad, ai).sets, n = setsFor(aw, ad, ai);
      while (ar.length < n) ar.push({ kg: "", reps: "", done: false });
      if (a === "addset") ar.push({ kg: "", reps: "", done: false });
      else if (ar.length > n) { if (logged(ar[ar.length - 1])) { toast("Der letzte Satz hat Werte. Erst leeren."); return; } ar.pop(); }
      rerenderEx(t.dataset.k); queueSave(); return;
    }
    if (a === "lvl") {
      var lk = t.dataset.k.split("-"), lw = +lk[0], ldd = lk[1], li = +lk[2], le = ensure(lw, ldd, li), L = ladderOf(activeEx(lw, ldd, li));
      le.lvl = Math.max(1, Math.min(L.levels.length, curLvl(lw, ldd, li, recommend(lw, ldd, li)) + (+t.dataset.v)));
      queueSave(); rerenderEx(t.dataset.k); return;
    }
    if (a === "feel") {
      var fk = t.dataset.k, v = +t.dataset.v;
      if (S.feel[fk] === v) delete S.feel[fk]; else S.feel[fk] = v;
      t.parentNode.querySelectorAll(".fchip[data-v]").forEach(function (c) { c.setAttribute("aria-pressed", String(+c.dataset.v === S.feel[fk])); });
      queueSave(); return;
    }
    if (a === "pain") {
      var pk2 = t.dataset.k;
      if (S.pain[pk2]) delete S.pain[pk2]; else S.pain[pk2] = true;
      queueSave(); rerenderEx(pk2);
      if (S.pain[pk2]) toast("Satz abbrechen, wenn es schmerzt. Eine schonende Alternative steht bei der Übung.");
      return;
    }
    if (a === "alts") { openAlts(t.dataset.k); return; }
    if (a === "use-alt") { pickAlt(t.dataset.k, t.dataset.id, null); return; }
    if (a === "pick-alt") { var rem = $("remember") ? $("remember").checked : null, sk = sheetK; pickAlt(sk, t.dataset.id, rem); closeSheet(); return; }
    if (a === "use-rot") { pickAlt(t.dataset.k, t.dataset.id, true); return; }
    if (a === "rot-no") { var rk = t.dataset.k.split("-"); S.rot[rk[1] + "-" + rk[2]] = +rk[0]; delete rotNow[+rk[2]]; queueSave(); rerenderEx(t.dataset.k); return; }
    if (a === "info") { openInfo(t.dataset.k); return; }
    if (a === "exnote") { openInfo(t.dataset.k, true); return; }
    if (a === "dlg-no" || a === "dlg-yes") { closeDlg(a === "dlg-yes"); return; }
    /* Rechner und Hilfen */
    if (a === "help") { openSheet("Hilfe", helpBtns() + "<p class='note'>Beschreibung und Tipps zu einer Übung: im Training auf den Namen tippen.</p>"); return; }
    if (a === "calc") { openCalc(num(t.dataset.kg), t.dataset.id); return; }
    if (a === "calc-bar") { calc.bar = +t.dataset.v; if (calc.bar) S.set.bar = calc.bar; queueSave(); t.parentNode.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b === t)); }); calcOut(); return; }
    if (a === "plate") { var pv = +t.dataset.v, pi = S.set.plates.indexOf(pv); if (pi >= 0) S.set.plates.splice(pi, 1); else S.set.plates.push(pv); queueSave(); calcOut(); return; }
    if (a === "gloss") { openGloss(); return; }
    if (a === "faq") { openFaq(); return; }
    if (a === "food") { openFood(); return; }
    if (a === "intro") { startOnb(true); return; }
    if (a === "onb-next") { if (onb < onbPages.length - 1) { onb++; onbShow(); } else closeSheet(); return; }
    if (a === "ask-notify") { S.asked = true; queueSave(); if (bridge && bridge.askNotify) bridge.askNotify(); return; }
    if (a === "tip-next") { tipShift++; renderHome(); window.scrollTo(0, window.scrollY); return; }
    /* Plan und Zyklus */
    if (a === "plan-open") { openPlan(S.day); return; }
    if (a === "plan-day") { openPlan(t.dataset.d); return; }
    if (a === "plan-sets") { var pi2 = +t.dataset.i; editPlan(planDay, pi2, { ds: (cfg(planFrom(planDay), planDay, pi2).ds || 0) + (+t.dataset.v) }); openPlan(); return; }
    if (a === "plan-off") { editPlan(planDay, +t.dataset.i, { off: true }); openPlan(); toast("Entfernt. Eingetragene Sätze bleiben erhalten."); return; }
    if (a === "plan-on") { editPlan(planDay, +t.dataset.i, { off: false }); openPlan(); return; }
    if (a === "plan-swap") { openAlts(planFrom(planDay) + "-" + planDay + "-" + t.dataset.i, true, function () { openPlan(); }); return; }
    if (a === "plan-add") { openAdd(); return; }
    if (a === "plan-pick") { addToPlan(t.dataset.id); closeSheet(); return; }
    if (a === "cycle-open") { openCycle(); return; }
    if (a === "cycle-go") { startCycle(t.dataset.v === "1"); return; }
    if (a === "cycle-undo") { undoCycle(); return; }
    /* Fortschritt */
    if (a === "ptab") { P.tab = t.dataset.v; renderProgress(); window.scrollTo(0, 0); return; }
    if (a === "pmetric") { P.metric = t.dataset.v; var sy = window.scrollY; renderProgress(); window.scrollTo(0, sy); return; }
    if (a === "mw") { P.mw = Math.max(1, Math.min(WEEKS, (P.mw || lastWeek() || S.week) + (+t.dataset.v))); renderProgress(); return; }
    if (a === "cal") { P.cal = shiftMonth(P.cal || today().slice(0, 7), +t.dataset.v); renderProgress(); return; }
    if (a === "cal-all") { P.all = true; renderProgress(); return; }
    if (a === "sess") { openSess(+t.dataset.c, +t.dataset.w, t.dataset.d); return; }
    if (a === "meas-add") {
      var me = { date: today() }, any = false, wrong = false;
      MEAS.forEach(function (m) { var raw = $("m-" + m[0]).value, v2 = num(raw); if (raw && (v2 == null || v2 < 10 || v2 > 250)) wrong = true; else if (v2) { me[m[0]] = v2; any = true; } });
      if (wrong) { toast("Bitte Maße in cm eingeben"); return; }
      if (!any) { toast("Mindestens ein Maß eingeben"); return; }
      var ex0 = S.meas.filter(function (x) { return x.date === me.date; })[0]; if (ex0) Object.keys(me).forEach(function (q) { ex0[q] = me[q]; }); else S.meas.push(me);
      queueSave(); renderProgress(); toast("Umfänge eingetragen"); return;
    }
    if (a === "meas-del") { S.meas = S.meas.filter(function (x) { return x.date !== t.dataset.date; }); queueSave(); renderProgress(); return; }
    if (a === "remind") { S.remind.on = !S.remind.on; if (S.remind.on && bridge && bridge.notifyState && bridge.notifyState() !== "granted") { S.asked = true; bridge.askNotify(); } queueSave(); syncRemind(); renderData(); return; }
    if (a === "remind-day") { var rd = +t.dataset.v, ri2 = S.remind.days.indexOf(rd); if (ri2 >= 0) S.remind.days.splice(ri2, 1); else S.remind.days.push(rd); queueSave(); syncRemind(); renderData(); return; }
    if (a === "keepon") { S.set.keepOn = !S.set.keepOn; queueSave(); updateKeepOn(); renderData(); return; }
    if (a === "csv") { save("trainingslog-" + today() + ".csv", "text/csv", csvTraining(), "csv"); return; }
    if (a === "csv-body") { save("koerperwerte-" + today() + ".csv", "text/csv", csvBody(), "csv"); return; }
    if (a === "sheet-close") { closeSheet(); return; }
    if (a === "timer-stop") { stopTimer(); return; }
    if (a === "timer-plus") { shiftTimer(30); return; }
    if (a === "timer-minus") { shiftTimer(-30); return; }
    if (a === "bw-add") {
      var kv = num($("bwKg").value), dv = $("bwDate").value || today();
      if (kv == null || kv < 30 || kv > 300) { toast("Bitte ein Gewicht in kg eingeben"); return; }
      S.body = S.body.filter(function (b) { return b.date !== dv; }); S.body.push(dv === today() ? { date: dv, kg: kv, at: Date.now() } : { date: dv, kg: kv }); delete S.hc.skip[dv];
      queueSave(); syncHealth(); renderProgress(); toast("Gewicht eingetragen"); return;
    }
    if (a === "bw-del") { S.body = S.body.filter(function (b) { if (b.date === t.dataset.date && b.hc) S.hc.skip[b.date] = 1; return b.date !== t.dataset.date; }); queueSave(); syncHealth(); renderProgress(); return; }
    if (healthAct(a) || photoAct(a, t)) return;
    if (a === "theme") { S.theme = t.dataset.v; applyTheme(); queueSave(); renderData(); return; }
    if (a === "homedef") { S.homeDefault = t.dataset.v === "1"; S.homeSess = {}; queueSave(); renderData(); toast(S.homeDefault ? "Standard: zu Hause" : "Standard: Studio"); return; }
    if (a === "export") { save("trainingslog-" + today() + ".json", "application/json", JSON.stringify(S, null, 1), "json"); return; }
    if (a === "import") { if (bridge) bridge.importFile(); else toast("Nur in der App verfügbar"); return; }
    if (a === "share") { var tx = weekText(S.week); if (bridge) bridge.shareText(tx); else if (navigator.share) navigator.share({ text: tx }); return; }
    if (a === "import-text") { importObj($("importText").value); return; }
    if (a === "restore") {
      var bk = loadBackup(t.dataset.f); if (!bk) return;
      ask("Stand vom " + dateDe(bk.date) + bk.date.slice(0, 4) + " wiederherstellen? Der jetzige Stand wird vorher gesichert.", "Wiederherstellen", function () {
        var m = null; try { m = migrate(JSON.parse(bk.raw)); } catch (er) {}
        if (!m) { toast("Sicherung nicht lesbar"); return; }
        saveBackup("backup-restore.json", JSON.stringify(S), true);
        m.theme = S.theme; m.tab = "train"; m.seen = S.seen; m.seeded = true; m.asked = S.asked; m.hc = S.hc; S = m; adoptPhotos(); queueSave(); flushSave(); toast("Stand wiederhergestellt"); go("train"); syncHealth();
      });
      return;
    }
    if (a === "reset") {
      ask("Wirklich alle Trainingsdaten" + (S.photos.length ? ", Fotos" : "") + " und automatischen Sicherungen löschen? Das lässt sich nicht rückgängig machen." + (S.hc.on ? " Einträge in Health Connect bleiben, die löschst du vorher im Abschnitt Health Connect." : ""), "Alles löschen", function () {
        BACKUPS.concat([["backup-defekt.json"]]).forEach(function (b) { try { localStorage.removeItem(STORE + "-" + b[0]); if (bridge && bridge.deleteNamed) bridge.deleteNamed(b[0]); } catch (er) {} });
        if (bridge && bridge.photoClear) { try { bridge.photoClear(); } catch (er) {} }
        var th = S.theme; S = blank(); S.theme = th; S.tab = "data"; S.seen = APP_VERSION; S.seeded = true; queueSave(); flushSave(); syncRemind(); renderData(); toast("Alle Daten gelöscht");
      }, true);
      return;
    }
  });
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (el.id === "sessNote") { var nk = S.week + "-" + S.day; if (el.value.trim()) S.notes[nk] = el.value; else delete S.notes[nk]; queueSave(); return; }
    if (el.id === "exNote") { if (el.value.trim()) S.exNotes[el.dataset.id] = el.value; else delete S.exNotes[el.dataset.id]; queueSave(); return; }
    if (el.id === "cKg") { calc.kg = el.value; calcOut(); return; }
    if (el.id === "cRk" || el.id === "cRr") { calc[el.id === "cRk" ? "rk" : "rr"] = el.value; rmOut(); return; }
    if (el.id === "pKg") { foodOut(); return; }
    if (!el.dataset || !el.dataset.f) return;
    var p = el.dataset.k.split("-"), w = +p[0], d = p[1], i = +p[2], s = +el.dataset.s, arr = ensure(w, d, i).sets;
    while (arr.length <= s) arr.push({ kg: "", reps: "", done: false });
    if (el.value !== "") claim(w, d, i, arr[s]);
    arr[s][el.dataset.f] = el.value.replace(",", ".");
    if (el.dataset.f === "reps" && num(el.value) != null) markDate(w, d);
    updateExCount(el.dataset.k); updateSummary(); queueSave();
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "pick") { S.pick = e.target.value; queueSave(); var y = window.scrollY; renderProgress(); window.scrollTo(0, y); }
    else if (e.target.id === "rev") { P.rev = e.target.value; renderProgress(); }
    else if (photoChange(e.target)) return;
    else if (e.target.id === "remTime") { S.remind.time = e.target.value || "17:00"; queueSave(); syncRemind(); }
    else if (e.target.id === "sessDate" || e.target.id === "sDate") {
      var el = e.target, o = el.id === "sDate" ? cycleOf(+el.dataset.c) || S : S, dk = el.id === "sDate" ? el.dataset.w + "-" + el.dataset.d : S.week + "-" + S.day;
      if (el.value > today()) { toast("Das Datum liegt in der Zukunft"); el.value = o.dates[dk] || ""; return; }
      if (el.value) o.dates[dk] = el.value; else delete o.dates[dk];
      queueSave(); syncRemind(); if (el.id === "sessDate") { var sm = document.querySelector(".day[data-d='" + S.day + "'] small"); if (sm) sm.textContent = dateDe(el.value); }
    }
  });
  document.addEventListener("focusin", function (e) {
    var el = e.target; if (el.dataset && el.dataset.f && el.tagName === "INPUT") { placeSteps(el.dataset.k, +el.dataset.s); lastLog = Date.now(); updateKeepOn(); }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") window.handleBack(); });
  window.onNotifyResult = function () { if (S.tab === "data" && $("sheet").hidden) renderData(); };
  window.addEventListener("scroll", hideTip, { passive: true });
  var rz = null;
  window.addEventListener("resize", function () {
    clearTimeout(rz);
    rz = setTimeout(function () { if (S.tab === "progress" && document.activeElement.tagName !== "INPUT") renderProgress(); }, 250);
  });

  /* ---------- Start ---------- */
  load();
  var fresh = !Object.keys(S.logs).length && !S.cycles.length;
  applySeed(); adoptPhotos(); autoBackup();
  try { sysDark = bridge ? bridge.isDark() : window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) {}
  applyTheme();
  go(S.tab && TITLES[S.tab] ? S.tab : "train");
  resumeTimer(); syncRemind(); syncHealth();
  if (S.seen !== APP_VERSION) startOnb(fresh && !Object.keys(S.logs).length);
  if (bridge && bridge.privacyAsked && bridge.privacyAsked()) openPrivacy();
})();
