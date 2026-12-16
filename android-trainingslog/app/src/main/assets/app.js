(function () {
  "use strict";

  var C = window.CATALOG, EX = C.EX, LADDERS = C.LADDERS, PLAN = C.PLAN, WHY = C.WHY;
  /* Zielwerte Woche 3: [kg, Wdh. bzw. Sek., Hinweis] */
  var TARGETS3 = {
    A: [["45", "8–10"], ["80", "8"], ["110", "10–12"], ["80", "10–12"], ["15", "12"], ["40", "10–12"]],
    B: [["25", "8"], ["105", "10"], ["150", "10–12"], ["20", "12"], ["50", "14–15"], ["17,5", "8–10"], ["100", "12–15"]],
    C: [["80", "6–8"], ["30", "8–10"], [null, "6–10", "Latzug eng statt Klimmzüge, mit Gewicht"], ["45", "8"], ["17,5–20", "12"], ["15", "12"], [null, "60"]]
  };
  var DAYS = ["A", "B", "C"], WEEKS = 10, VERSION = 3;
  var STORE = "trainingslog-app-v2", BACKUP = "backup-v2.json";
  var FEEL = { 1: "leicht", 2: "passend", 3: "schwer" };
  var APP_VERSION = "1.2";

  var bridge = window.AndroidBridge || null;
  var S = blank();
  var sysDark = false;

  function blank() {
    return { v: VERSION, week: 1, day: "A", tab: "train", logs: {}, feel: {}, pain: {}, dates: {}, body: [],
      pref: {}, homeSess: {}, homeDefault: false, theme: "auto", pick: "", seeded: false, t: 0 };
  }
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
  function slot(d, i) { return PLAN[d].ex[i]; }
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
  function setsFor(sl, w) { return w <= 3 ? 2 : (w <= 9 ? sl.b : Math.max(1, Math.ceil(sl.b / 2))); }
  function cardioMin(w) { return w <= 2 ? 20 : 30; }
  function targetFor(w, d, i) { return (w === 3 && TARGETS3[d] && TARGETS3[d][i]) || null; }
  function pos(w, d) { return w * 3 + DAYS.indexOf(d); }
  function phase(w) {
    if (w === 1) return { name: "Einstieg", rir: "3–4", text: "2 Sätze, Technik und Sehnen. Noch 3–4 Wiederholungen in Reserve." };
    if (w === 2) return { name: "Einstieg", rir: "3", text: "2 Sätze, noch 3 Wiederholungen in Reserve." };
    if (w === 3) return { name: "Einstieg", rir: "2", text: "2 Sätze, noch 2 Wiederholungen in Reserve. Zielwerte stehen bei jeder Übung." };
    if (w <= 9) return { name: "Aufbau", rir: "2", text: "3–4 Sätze, noch 2 in Reserve, letzter Satz 1. Die Empfehlung pro Übung sagt dir, ob du steigern sollst." };
    return { name: "Deload", rir: "3–4", text: "Sätze halbiert, Gewichte 10 % unter Woche 9." };
  }

  /* ---------- Ort und aktive Übung ---------- */
  function isHome(w, d) { var k = w + "-" + d; return (k in S.homeSess) ? !!S.homeSess[k] : !!S.homeDefault; }
  function entry(w, d, i) { var e = S.logs[key(w, d, i)]; return e && typeof e === "object" ? e : null; }
  function activeEx(w, d, i) {
    if (isHome(w, d)) return "home:" + slot(d, i).home;
    var e = entry(w, d, i);
    return (e && e.ex) || S.pref[d + "-" + i] || planId(d, i);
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
      PLAN[d].ex.forEach(function (sl, i) {
        var ws = work(w, d, i, id);
        if (ws.length) out.push({ w: w, d: d, i: i, p: pos(w, d), ws: ws });
      });
    });
    return out;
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
    PLAN[d].ex.forEach(function (sl, i) {
      var n = setsFor(sl, w), c = sets(w, d, i).filter(logged).length;
      total += n; done += Math.min(c, n);
    });
    return { done: done, total: total };
  }
  function sessionDone(w, d) { var c = sessionCount(w, d); return c.done >= c.total; }
  function sessionStarted(w, d) { return sessionCount(w, d).done > 0; }
  function sessionMinutes(w, d) {
    var sec = 0;
    PLAN[d].ex.forEach(function (sl) { sec += setsFor(sl, w) * (40 + restSec(sl)); });
    return Math.round(sec / 60 / 5) * 5 + 10;
  }

  /* ---------- Empfehlungen ---------- */
  function startEstimate(d, i, altId) {
    var sl = slot(d, i), alt = null;
    sl.alts.forEach(function (a) { if (a[0] === altId) alt = a; });
    var t = info(altId).t, r = range(sl);
    if (t === "bw") return { kind: "start", label: "Start", text: "Ohne Zusatzgewicht beginnen, Ziel " + r.lo + "–" + r.hi + " Wdh. Schaffst du mehr als " + r.hi + ", kommt Zusatzgewicht dazu." };
    if (t === "time") return { kind: "start", label: "Start", reps: Math.max(20, r.lo), text: "Mit " + Math.max(20, r.lo) + " Sek. beginnen, sauber halten." };
    var base = prevOf(planId(d, i), 99, "C").last, bk = base && topKg(base.ws);
    if (!alt || !alt[1] || !bk) {
      return { kind: "start", label: "Start", text: "Noch keine Werte. Mit einem leichten Gewicht beginnen, bei dem 3 Wdh. übrig bleiben, und im nächsten Satz anpassen." };
    }
    var raw = bk * alt[1], kg = roundKg(raw * 0.9), note = info(altId).note || "", per = note.match(/pro (Hand|Bein)/);
    return { kind: "start", label: "Start ~" + fmt(kg, 2) + " kg", kg: kg, reps: r.lo,
      text: "Geschätzt aus " + name(planId(d, i)) + " " + fmt(bk, 2) + " kg × " + fmt(alt[1], 2) + " = " + fmt(raw, 1) + " kg, davon 90 % zur Sicherheit"
        + (per ? " (" + per[0] + ")" : "") + ". Erster Satz ist ein Probesatz: Es sollten 3 Wdh. übrig bleiben." };
  }

  function recommendLadder(w, d, i, id) {
    var sl = slot(d, i), L = ladderOf(id), r = rangeFor(sl, id), unit = isTime(id) ? " Sek." : " Wdh.", n = setsFor(sl, w);
    var pv = prevOf(id, w, d), prev = pv.last, max = L.levels.length;
    function lvName(l) { return "Stufe " + l + ": " + L.levels[l - 1][0]; }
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
    var sl = slot(d, i), r = range(sl), t = info(id).t, inc = info(id).leg ? 5 : 2.5, n = setsFor(sl, w), p = phase(w);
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
    if (!prev) {
      if (!isPlan) return startEstimate(d, i, id);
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
  document.addEventListener("visibilitychange", function () { if (document.hidden) flushSave(); });

  function saveBackup(raw) {
    var b = JSON.stringify({ date: today(), raw: raw });
    try { if (!localStorage.getItem(STORE + "-" + BACKUP)) localStorage.setItem(STORE + "-" + BACKUP, b); } catch (e) {}
    if (bridge && bridge.saveNamed) { try { if (!bridge.loadNamed(BACKUP)) bridge.saveNamed(BACKUP, b); } catch (e) {} }
  }
  function loadBackup() {
    var b = null;
    if (bridge && bridge.loadNamed) { try { b = bridge.loadNamed(BACKUP); } catch (e) {} }
    if (!b) { try { b = localStorage.getItem(STORE + "-" + BACKUP); } catch (e) {} }
    try { return b ? JSON.parse(b) : null; } catch (e) { return null; }
  }

  /* Bringt jedes bekannte Format verlustfrei auf Version 3. Mehrfaches Ausführen ändert nichts. */
  function migrate(o) {
    if (!o || typeof o !== "object") return null;
    if (o.state && o.state.logs) o = o.state;
    if (!o.logs) return null;
    var n = blank();
    n.week = Math.min(WEEKS, Math.max(1, +o.week || 1)); n.day = DAYS.indexOf(o.day) >= 0 ? o.day : "A";
    ["feel", "pain", "dates", "pref", "homeSess"].forEach(function (f) { if (o[f] && typeof o[f] === "object") n[f] = JSON.parse(JSON.stringify(o[f])); });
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
    var raw = null;
    if (bridge) { try { raw = bridge.load(); } catch (e) {} }
    if (!raw) { try { raw = localStorage.getItem(STORE); } catch (e) {} }
    if (!raw) return;
    try {
      var o = JSON.parse(raw), old = (o.v || 0) < VERSION;
      if (old && o.logs && Object.keys(o.logs).length) saveBackup(raw);
      var m = migrate(o);
      if (m) { S = m; if (old) { queueSave(); flushSave(); } }
    } catch (e) {}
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
  function startTimer(sec, label) {
    timer.end = Date.now() + sec * 1000; timer.total = sec; timer.label = label; timer.buzzed = false;
    $("timer").hidden = false; document.body.classList.add("timing");
    clearInterval(timer.iv); timer.iv = setInterval(tick, 250); tick();
  }
  function stopTimer() { clearInterval(timer.iv); $("timer").hidden = true; $("timer").classList.remove("over"); document.body.classList.remove("timing"); }
  function tick() {
    var left = Math.round((timer.end - Date.now()) / 1000), over = left <= 0, a = Math.abs(left);
    $("timerTime").textContent = (over && left < 0 ? "+" : "") + Math.floor(a / 60) + ":" + String(a % 60).padStart(2, "0");
    $("timerLabel").textContent = (over ? "Pause vorbei · " : "Pause · ") + timer.label;
    $("timer").classList.toggle("over", over);
    $("timerBar").style.width = Math.max(0, Math.min(100, 100 - left / timer.total * 100)) + "%";
    if (over && !timer.buzzed) {
      timer.buzzed = true;
      if (bridge) { try { bridge.vibrate(350); } catch (e) {} } else if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    }
    if (left < -300) stopTimer();
  }

  /* ---------- Rendering: Training ---------- */
  function renderTrain() {
    var w = S.week, d = S.day, p = phase(w), home = isHome(w, d), h = "";
    h += "<nav class='weeks' aria-label='Woche wählen'>";
    for (var x = 1; x <= WEEKS; x++) {
      h += "<button type='button' class='wk" + (x === 10 ? " deload" : "") + "' data-act='week' data-w='" + x + "' aria-pressed='" + (x === w) + "'><b>W" + x + "</b><span class='pips'>"
        + DAYS.map(function (dd) { return "<i class='pip" + (sessionDone(x, dd) ? " on" : sessionStarted(x, dd) ? " half" : "") + "'></i>"; }).join("") + "</span></button>";
    }
    h += "</nav>";
    h += "<section class='phase'><h2>Woche " + w + " · " + p.name + "</h2><p>" + p.text + "</p><p class='mono'>RIR " + p.rir + " · ca. " + sessionMinutes(w, d) + " Min. inkl. Aufwärmen · Cardio " + cardioMin(w) + " Min.</p>"
      + "<p class='note' style='color:inherit;opacity:.8'>RIR = Wiederholungen in Reserve: so viele hättest du noch geschafft.</p></section>";
    h += "<nav class='days' aria-label='Trainingstag wählen'>" + DAYS.map(function (dd) {
      var dt = S.dates[w + "-" + dd];
      return "<button type='button' class='day" + (sessionDone(w, dd) ? " done" : "") + "' data-act='day' data-d='" + dd + "' aria-pressed='" + (dd === d) + "'><b>" + dd + (isHome(w, dd) ? " <i class='homeic' aria-label='zu Hause'>⌂</i>" : "") + "</b><span>" + PLAN[dd].name + "</span>" + (dt ? "<small>" + dateDe(dt) + "</small>" : "") + "</button>";
    }).join("") + "</nav>";
    h += "<button type='button' class='homebar' data-act='home' aria-pressed='" + home + "'><span class='sw' aria-hidden='true'><i></i></span><span><strong>Zuhause ohne Geräte</strong><small>"
      + (home ? "Diese Einheit mit Stuhl, Tisch, Rucksack und Handtuch" + (S.homeDefault ? " (dauerhaft, änderbar unter Daten)" : "") : "Für diese Einheit umschalten. Dauerhaft unter Daten.") + "</small></span></button>";

    h += "<section class='session'>";
    h += toggleHtml("warm", "Aufwärmen", home ? "10 Min.: Marschieren oder Hampelmann, Arm- und Hüftkreisen, 1 leichter Satz der ersten Übung" : "10 Min.: Rudergerät, Mobility, 2 leichte Sätze der ersten Übung");
    PLAN[d].ex.forEach(function (sl, i) { h += exHtml(w, d, i); });
    h += toggleHtml("cardio", "Cardio", home ? cardioMin(w) + " Min. zügig gehen oder Treppen steigen, du kannst noch sprechen" : cardioMin(w) + " Min. locker laufen, du kannst noch sprechen");
    h += "<div class='summary'><span id='sumText'></span><span id='sumPct'></span></div><div class='bar'><i id='sumBar'></i></div>";
    h += "</section>";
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
  function exHtml(w, d, i) {
    var sl = slot(d, i), id = activeEx(w, d, i), k = key(w, d, i), n = setsFor(sl, w), arr = sets(w, d, i), rows = Math.max(n, arr.length);
    var rec = recommend(w, d, i), prev = prevOf(id, w, d).last, p = phase(w), it = info(id), ladder = isLadder(id);
    var done = arr.filter(logged).length;
    var h = "<article class='ex' id='ex-" + k + "'>";
    h += "<div class='ex-head'><div><h3>" + esc(it.n) + "</h3>"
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
    h += "<div class='rec " + rec.kind + "'><span class='badge'>" + esc(rec.label) + "</span><span>" + esc(rec.text) + "</span></div>";
    var sug = suggestAlt(w, d, i);
    if (sug) h += "<div class='sug'><span>Vorschlag: <b>" + esc(name(sug.id)) + "</b> · " + esc(sug.reason) + "</span><button type='button' class='link' data-act='use-alt' data-k='" + k + "' data-id='" + sug.id + "'>Wechseln</button></div>";
    if (prev) h += "<p class='last'>Zuletzt W" + prev.w + prev.d + ": <b>" + prev.ws.map(function (s) { return fmtSet(id, s); }).join(" · ") + "</b></p>";
    h += "<div class='sets'>";
    for (var s = 0; s < rows; s++) h += setHtml(w, d, i, s, arr[s], rec, prev, id);
    h += "</div>";
    h += "<div class='set-actions'><button type='button' class='link' data-act='addset' data-k='" + k + "'>+ Satz</button>"
      + (arr.length > n ? "<button type='button' class='link' data-act='delset' data-k='" + k + "'>− Satz</button>" : "")
      + (isHome(w, d) ? "" : "<button type='button' class='link swap' data-act='alts' data-k='" + k + "'>⇄ Übung wechseln</button>") + "</div>";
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
  function setHtml(w, d, i, s, st, rec, prev, id) {
    var k = key(w, d, i), ph = placeholders(rec, prev, s, id), on = !!(st && st.done), t = info(id).t;
    var own = logged(st) ? setEx(st, d, i) : id, foreign = own !== id;
    var et = info(own).t, hasKg = et === "kg" || et === "bw", timeU = et === "time" || et === "lvlt";
    var h = "<div class='set" + (hasKg ? "" : " time") + (on ? " done" : "") + (foreign ? " foreign" : "") + "' id='set-" + k + "-" + s + "'><span class='no'>" + (s + 1) + "</span>";
    if (hasKg) {
      var kph = foreign ? "" : (ph.kg != null ? fmt(ph.kg, 2) : (et === "bw" ? "+kg" : "kg"));
      h += "<span class='unit' data-u='kg'><input inputmode='decimal' autocomplete='off' aria-label='Satz " + (s + 1) + (et === "bw" ? " Zusatzgewicht" : " Gewicht") + " in kg' data-k='" + k + "' data-s='" + s + "' data-f='kg' placeholder='" + esc(kph) + "' value='" + esc(st ? st.kg : "") + "'></span>";
    }
    h += "<span class='unit' data-u='" + (timeU ? "Sek" : "Wdh") + "'><input inputmode='numeric' autocomplete='off' aria-label='Satz " + (s + 1) + (timeU ? " Sekunden" : " Wiederholungen") + "' data-k='" + k + "' data-s='" + s + "' data-f='reps' placeholder='" + (!foreign && ph.reps != null ? esc(ph.reps) : "") + "' value='" + esc(st ? st.reps : "") + "'></span>";
    h += "<button type='button' class='check' data-act='check' data-k='" + k + "' data-s='" + s + "' aria-label='Satz " + (s + 1) + " erledigt' aria-pressed='" + on + "'>✓</button>";
    if (foreign) h += "<span class='cap'>↳ " + esc(name(own)) + (st.lvl ? " · Stufe " + st.lvl : "") + "</span>";
    else if ((t === "lvl" || t === "lvlt") && logged(st) && st.lvl && st.lvl !== curLvl(w, d, i, rec)) h += "<span class='cap'>↳ Stufe " + st.lvl + "</span>";
    return h + "</div>";
  }
  function updateSummary() {
    var c = sessionCount(S.week, S.day), el = $("sumText");
    if (!el) return;
    el.textContent = c.done + " von " + c.total + " Sätzen";
    $("sumPct").textContent = Math.round(c.done / c.total * 100) + " %";
    $("sumBar").style.width = (c.done / c.total * 100) + "%";
    document.querySelectorAll(".wk").forEach(function (b) {
      var x = +b.dataset.w;
      b.querySelectorAll(".pip").forEach(function (pip, j) { pip.className = "pip" + (sessionDone(x, DAYS[j]) ? " on" : sessionStarted(x, DAYS[j]) ? " half" : ""); });
    });
    document.querySelectorAll(".day").forEach(function (b) { b.classList.toggle("done", sessionDone(S.week, b.dataset.d)); });
  }
  function updateExCount(k) {
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], n = setsFor(slot(d, i), w), done = sets(w, d, i).filter(logged).length;
    var el = $("cnt-" + k); if (el) { el.textContent = done + "/" + n; el.classList.toggle("full", done >= n); }
  }
  function rerenderEx(k) {
    var p = k.split("-"), el = $("ex-" + k); if (!el) return;
    var tmp = document.createElement("div"); tmp.innerHTML = exHtml(+p[0], p[1], +p[2]); el.replaceWith(tmp.firstChild);
    updateSummary();
  }
  function markDate(w, d) { if (!S.dates[w + "-" + d]) S.dates[w + "-" + d] = today(); }
  /* Satz bekommt beim ersten Eintrag die aktive Übung (und Stufe) */
  function claim(w, d, i, st) {
    if (logged(st)) return;
    var id = activeEx(w, d, i), e = ensure(w, d, i);
    st.ex = id;
    if (isLadder(id)) st.lvl = curLvl(w, d, i, recommend(w, d, i)); else delete st.lvl;
    if (!isHome(w, d) && !e.ex) e.ex = id;
  }

  /* ---------- Übung wechseln (Auswahlblatt) ---------- */
  var sheetK = null;
  function openAlts(k) {
    sheetK = k;
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], sl = slot(d, i), cur = activeEx(w, d, i), pid = sl.id;
    var h = "<div class='sheet-in' role='dialog' aria-modal='true' aria-label='Übung wechseln'><div class='sheet-head'><h2>Übung wechseln</h2><button type='button' class='del' data-act='sheet-close' aria-label='Schließen'>✕</button></div>"
      + "<p class='note'>Bewegungsmuster: " + esc(info(pid).m || "") + ". Bereits eingetragene Sätze bleiben bei ihrer Übung.</p><div class='altlist'>";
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
      var pv = prevOf(a[0], w, d).last, est;
      if (pv) est = "Zuletzt W" + pv.w + pv.d + ": " + pv.ws.map(function (s) { return fmtSet(a[0], s); }).join(" · ");
      else est = startEstimate(d, i, a[0]).text;
      h += item(a[0], a[2], est);
    });
    h += "</div><label class='remember'><input type='checkbox' id='remember'" + (S.pref[d + "-" + i] && S.pref[d + "-" + i] !== pid ? " checked" : "") + "> Auch für die kommenden Einheiten an Tag " + d + " verwenden</label>"
      + "<p class='note'>Bei Schmerzen nur schmerzfreie Varianten wählen. Hält eine Beschwerde länger als 2 Tage an, ärztlich abklären lassen.</p></div>";
    $("sheet").innerHTML = h; $("sheet").hidden = false;
  }
  function closeSheet() { $("sheet").hidden = true; $("sheet").innerHTML = ""; sheetK = null; }
  function pickAlt(k, id, remember) {
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], e = ensure(w, d, i), pid = planId(d, i), pk = d + "-" + i;
    if (remember === true) { if (id === pid) delete S.pref[pk]; else S.pref[pk] = id; }
    else if (remember === false) delete S.pref[pk];
    /* Für diese Einheit explizit festhalten, damit der Merker für Folgeeinheiten sie nicht überschreibt */
    e.ex = id;
    if (id === pid && !S.pref[pk]) delete e.ex;
    queueSave(); rerenderEx(k); toast(name(id) + " gewählt");
  }

  /* ---------- Diagramme (SVG, eine Datenreihe, Tipp für Werte) ---------- */
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  function chartWidth() { return Math.max(260, Math.min(680, ($("view").clientWidth || 340) - 26)); }
  function chart(pts, opt) {
    var W = chartWidth(), H = 170, L = 40, R = 10, T = 14, B = 24, iw = W - L - R, ih = H - T - B;
    var vals = pts.map(function (p) { return p.y; }).filter(function (v) { return v != null; });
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
    var every = Math.ceil(n / Math.max(1, Math.floor(iw / 38)));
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
      s += "<path class='ln' d='" + path + "'/>";
      pts.forEach(function (p, j) { if (p.y != null) s += "<circle class='dot' cx='" + X(j) + "' cy='" + Y(p.y) + "' r='4.5'/>"; });
    }
    if (maxJ >= 0) s += "<text class='lbl' x='" + Math.min(W - R - 30, Math.max(L + 30, X(maxJ))) + "' y='" + (Y(maxV) - 8) + "' text-anchor='middle'>" + esc(opt.fmtVal ? opt.fmtVal(maxV, pts[maxJ]) : fmt(maxV)) + "</text>";
    pts.forEach(function (p, j) {
      if (p.y == null) return;
      s += "<rect class='hit' x='" + (X(j) - step / 2) + "' y='" + T + "' width='" + step + "' height='" + ih + "' data-tip='" + esc(p.tip) + "'/>";
    });
    return s + "</svg>";
  }

  /* ---------- Rendering: Fortschritt ---------- */
  function sessionIsHome(w, d) { return PLAN[d].ex.some(function (sl, i) { return sets(w, d, i).some(function (s) { return logged(s) && isLadder(s.ex || ""); }); }); }
  function allSessions() {
    var out = [];
    for (var w = 1; w <= WEEKS; w++) DAYS.forEach(function (d) { if (sessionStarted(w, d)) out.push({ w: w, d: d, done: sessionDone(w, d), home: sessionIsHome(w, d) }); });
    return out;
  }
  function usedIds() {
    var seen = {};
    Object.keys(S.logs).forEach(function (k) {
      var e = S.logs[k]; if (!e || !e.sets) return;
      var p = k.split("-"), d = p[1], i = +p[2]; if (!PLAN[d] || !PLAN[d].ex[i]) return;
      e.sets.forEach(function (s) { if (logged(s) && num(s.reps) != null) seen[setEx(s, d, i)] = 1; });
    });
    return seen;
  }
  function weekVolume(w) { var v = 0; DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (sl, i) { v += volume(work(w, d, i)); }); }); return v; }
  function totalSets() { var n = 0; Object.keys(S.logs).forEach(function (k) { var e = S.logs[k]; if (e && e.sets) n += e.sets.filter(logged).length; }); return n; }
  function records() {
    var used = usedIds(), out = [];
    Object.keys(used).forEach(function (id) {
      var ss = exSessions(id); if (!ss.length) return;
      var ms = ss.map(function (s) { return { s: s, m: metric(id, s.ws) }; });
      var b = ms.reduce(function (a, x) { return x.m.y > a.m.y ? x : a; });
      out.push({ id: id, n: name(id), txt: b.m.txt, w: "W" + b.s.w + b.s.d, first: ms[0].m.y, last: ms[ms.length - 1].m.y, unit: b.m.unit });
    });
    var order = [];
    DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (sl) { order.push(sl.id); }); });
    function rank(x) { var o = order.indexOf(x.id); return o >= 0 ? o : (isLadder(x.id) ? 200 : 100); }
    out.sort(function (a, b) { return rank(a) - rank(b); });
    return out;
  }
  function bodyTrend() {
    var b = S.body.slice().sort(function (a, c) { return a.date < c.date ? -1 : 1; });
    if (b.length < 2) return null;
    var last = b[b.length - 1], from = null;
    for (var j = b.length - 2; j >= 0; j--) { if (daysBetween(b[j].date, last.date) >= 10) { from = b[j]; break; } }
    if (!from) from = b[0];
    var days = daysBetween(from.date, last.date);
    if (days < 6) return null;
    return { perWeek: (last.kg - from.kg) / days * 7, days: days };
  }

  function renderProgress() {
    var sess = allSessions(), done = sess.filter(function (s) { return s.done; }).length;
    var totalVol = 0; for (var w = 1; w <= WEEKS; w++) totalVol += weekVolume(w);
    var recs = records(), improved = recs.filter(function (r) { return r.last > r.first; }).length;
    var h = "<div class='tiles'>"
      + tile(done + "<small style='font-size:18px'>/30</small>", "Einheiten komplett")
      + tile(fmt(totalSets(), 0), "Sätze eingetragen")
      + tile(fmt(totalVol / 1000, 1) + " t", "Bewegtes Gewicht")
      + tile(improved + "/" + recs.length, "Übungen verbessert")
      + "</div>";

    var wp = [];
    for (var x = 1; x <= WEEKS; x++) { var v = weekVolume(x); wp.push({ x: "W" + x, y: v || null, tip: "W" + x + ": " + fmt(v / 1000, 2) + " t" }); }
    h += "<section class='section'><span class='eyebrow'>Gewicht × Wiederholungen, Übungen mit Gewicht</span><h2>Volumen pro Woche</h2><div class='chart-box'>"
      + chart(wp, { type: "bar", label: "Trainingsvolumen pro Woche in Tonnen", fmtAxis: function (v) { return fmt(v / 1000, 1) + "t"; }, fmtVal: function (v) { return fmt(v / 1000, 1) + " t"; } }) + "</div></section>";

    var used = usedIds(), pick = S.pick && (EX[S.pick] || (isLadder(S.pick) && ladderOf(S.pick))) ? S.pick : "bankdruecken";
    var groups = [["Plan (Studio)", []], ["Alternativen (Studio)", []], ["Zuhause", []]], planIds = {};
    DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (sl) { if (!planIds[sl.id]) { planIds[sl.id] = 1; groups[0][1].push(sl.id); } }); });
    Object.keys(used).forEach(function (id) { if (isLadder(id)) groups[2][1].push(id); else if (!planIds[id]) groups[1][1].push(id); });
    var it = info(pick), ss = exSessions(pick), lad = it.t === "lvl" || it.t === "lvlt";
    var kind = it.t === "kg" ? "Geschätztes 1RM (Epley) aus dem besten Satz" : lad ? "Stufe + Fortschritt innerhalb der Stufe" : it.t === "time" ? "Längster Satz" : "Meiste Wiederholungen";
    h += "<section class='section'><span class='eyebrow'>" + kind + "</span><h2>Übung im Verlauf</h2>";
    h += "<select id='pick' aria-label='Übung wählen'>" + groups.filter(function (g) { return g[1].length; }).map(function (g) {
      return "<optgroup label='" + g[0] + "'>" + g[1].map(function (id) { return "<option value='" + id + "'" + (id === pick ? " selected" : "") + ">" + esc(name(id)) + (used[id] ? "" : " (keine Einträge)") + "</option>"; }).join("") + "</optgroup>";
    }).join("") + "</select>";
    if (it.t === "kg") h += "<p class='note'>1RM = geschätztes Gewicht für genau eine Wiederholung, berechnet aus deinem besten Satz.</p>";
    if (!ss.length) h += "<p class='note'>Für diese Übung gibt es noch keine Einträge.</p>";
    else {
      var pts = ss.map(function (s) { var m = metric(pick, s.ws); return { x: "W" + s.w + s.d, y: m.y, tip: "W" + s.w + s.d + ": " + m.txt + (it.t === "kg" ? " → " + fmt(m.y) + " kg" : ""), m: m }; });
      h += "<div class='chart-box'>" + chart(pts, { type: "line", label: "Verlauf " + it.n, minPad: lad ? 0.3 : 1,
        fmtAxis: lad ? function (v) { return "S" + fmt(v, 1); } : null,
        fmtVal: function (v, p) { return it.t === "kg" ? fmt(v) + " kg" : p.m.txt; } }) + "</div>";
      if (lad) h += "<p class='note'>Ganze Zahl = Stufe, Nachkommastelle = wie nah du am oberen Ende der Stufe bist.</p>";
      h += "<div class='tw'><table><thead><tr><th>Einheit</th><th>Sätze</th>" + (it.t === "kg" ? "<th>1RM</th><th>Volumen</th>" : "") + "</tr></thead><tbody>"
        + ss.map(function (s) {
          return "<tr><td>W" + s.w + s.d + "</td><td>" + s.ws.map(function (x) { return fmtSet(pick, x); }).join(" ") + "</td>"
            + (it.t === "kg" ? "<td>" + (best(s.ws) ? fmt(best(s.ws).e) : "–") + "</td><td>" + fmt(volume(s.ws), 0) + "</td>" : "") + "</tr>";
        }).join("") + "</tbody></table></div>";
    }
    h += "</section>";

    var bs = S.body.slice().sort(function (a, c) { return a.date < c.date ? -1 : 1; }), tr = bodyTrend();
    h += "<section class='section'><span class='eyebrow'>Ziel: 0,3–0,5 kg weniger pro Woche</span><h2>Körpergewicht</h2>";
    h += "<div class='row2'><div class='field'><label for='bwKg'>kg</label><input class='inp' id='bwKg' inputmode='decimal' placeholder='" + (bs.length ? esc(fmt(bs[bs.length - 1].kg)) : "100") + "'></div>"
      + "<div class='field'><label for='bwDate'>Datum</label><input class='inp' id='bwDate' type='date' value='" + today() + "'></div>"
      + "<button type='button' class='btn' data-act='bw-add'>Eintragen</button></div>";
    if (bs.length) {
      h += "<div class='chart-box'>" + chart(bs.slice(-20).map(function (b) { return { x: dateDe(b.date), y: b.kg, tip: dateDe(b.date) + ": " + fmt(b.kg) + " kg" }; }), { type: "line", label: "Körpergewicht", fmtVal: function (v) { return fmt(v) + " kg"; } }) + "</div>";
      if (tr) h += "<p class='note'>Trend: <b>" + (tr.perWeek > 0 ? "+" : "") + fmt(tr.perWeek, 2) + " kg pro Woche</b> (über " + tr.days + " Tage).</p>";
      h += "<div class='tw'><table><thead><tr><th>Datum</th><th>kg</th><th></th></tr></thead><tbody>" + bs.slice().reverse().slice(0, 12).map(function (b) {
        return "<tr><td>" + dateDe(b.date) + b.date.slice(0, 4) + "</td><td>" + fmt(b.kg) + "</td><td><button type='button' class='del' data-act='bw-del' data-date='" + b.date + "' aria-label='Eintrag löschen'>×</button></td></tr>";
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
    h += "</section>";
    $("view").innerHTML = h;
  }
  function tile(v, l) { return "<div class='tile'><b>" + v + "</b><span>" + l + "</span></div>"; }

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
      var sl = PLAN[p[1]] && PLAN[p[1]].ex[+p[2]]; if (!sl) return;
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
    DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (sl, i) { var f = S.feel[key(lastW, d, i)]; if (f) { feelN++; if (f === 3) hard++; } }); });
    if (drops.length >= 2) out.push({ k: "bad", ic: "↓", t: "Leistung sinkt bei " + drops.length + " Übungen", p: "Zweimal in Folge schwächer: " + drops.join(", ") + ". Sätze reduzieren oder Gewichte um 10 % senken, auf Schlaf und Essen achten." });
    else if (drops.length === 1) out.push({ k: "warn", ic: "↓", t: drops[0] + " zweimal schwächer", p: "Beobachten. Fällt es ein drittes Mal, Gewicht um 10 % senken oder eine Alternative wählen." });
    stalls.forEach(function (s) { out.push({ k: "warn", ic: "=", t: s.n + " stagniert", p: "Seit 3 Einheiten kein Fortschritt." + (s.alt ? " Für 2–3 Wochen auf „" + s.alt + "“ wechseln (⇄ in der Übung)." : " 10 % leichter mit mehr Wiederholungen neu aufbauen.") }); });
    if (feelN >= 4 && hard / feelN >= 0.5) out.push({ k: "warn", ic: "!", t: "Woche " + lastW + " war oft schwer", p: hard + " von " + feelN + " Übungen als schwer bewertet. Nächstes Mal nicht steigern, eher den letzten Satz weglassen." });

    var ns = nextSession();
    if (ns) {
      var ups = PLAN[ns.d].ex.map(function (sl, i) { return recommend(ns.w, ns.d, i).kind === "up" ? name(activeEx(ns.w, ns.d, i)) : null; }).filter(Boolean);
      if (ups.length) out.push({ k: "ok", ic: "↑", t: ups.length + " Übung" + (ups.length > 1 ? "en" : "") + " bereit zum Steigern", p: ups.join(", ") + "." });
    }
    var homeN = sess.filter(function (s) { return s.home; }).length;
    if (homeN) out.push({ k: "ok", ic: "⌂", t: homeN + " Einheit" + (homeN > 1 ? "en" : "") + " zu Hause", p: "Home-Einheiten zählen voll. Die Studio-Gewichte bleiben davon unberührt, beim nächsten Studiotraining geht es dort weiter, wo du warst." });

    var cardio = sess.filter(function (s) { return S.logs[s.w + "-" + s.d + "-cardio"]; }).length;
    if (sess.length >= 3 && cardio / sess.length < 0.5) out.push({ k: "warn", ic: "♥", t: "Cardio oft ausgelassen", p: "Nur " + cardio + " von " + sess.length + " Einheiten mit Cardio. Es hilft beim Abnehmen und bei der Erholung." });
    var warm = sess.filter(function (s) { return S.logs[s.w + "-" + s.d + "-warm"]; }).length;
    if (sess.length >= 3 && warm / sess.length < 0.5) out.push({ k: "warn", ic: "!", t: "Aufwärmen nicht vergessen", p: "Gerade beim Wiedereinstieg schützt es Sehnen und Gelenke." });

    var tr = bodyTrend(), bs = S.body.slice().sort(function (a, c) { return a.date < c.date ? -1 : 1; });
    if (!bs.length) out.push({ k: "ok", ic: "kg", t: "Körpergewicht eintragen", p: "Einmal pro Woche morgens wiegen (Fortschritt → Körpergewicht). Dann gibt es hier Hinweise zu Kalorien." });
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
    if (lastW === 9) out.push({ k: "ok", ic: "↓", t: "Nächste Woche Deload", p: "Sätze halbieren, Gewichte 10 % unter Woche 9. Das ist Teil des Plans, kein Rückschritt." });
    if (lastW === 10 && wDone === 3) out.push({ k: "ok", ic: "★", t: "Zyklus geschafft", p: "Für einen neuen Zyklus mit etwa 95 % der Gewichte aus Woche 9 starten. Alle Werte vorher unter Daten sichern." });
    return out;
  }
  function renderRecs() {
    var ns = nextSession(), h = "";
    if (ns) {
      var home = isHome(ns.w, ns.d);
      h += "<section class='next'><span class='eyebrow' style='color:inherit;opacity:.8'>Nächste Einheit</span><h2>Woche " + ns.w + " · Tag " + ns.d + (home ? " ⌂" : "") + "</h2><p>" + esc(PLAN[ns.d].name) + " · " + phase(ns.w).name + (home ? " · zu Hause" : "") + "</p>"
        + "<button type='button' class='btn' data-act='goto' data-w='" + ns.w + "' data-d='" + ns.d + "'>Einheit öffnen</button></section>";
      h += "<section class='section'><span class='eyebrow'>Was du nächstes Mal nimmst</span><h2>" + (home ? "Stufen" : "Gewichte") + " für Tag " + ns.d + "</h2><div class='reclist'>"
        + PLAN[ns.d].ex.map(function (sl, i) {
          var r = recommend(ns.w, ns.d, i), id = activeEx(ns.w, ns.d, i), sug = suggestAlt(ns.w, ns.d, i);
          return "<div><b>" + esc(name(id)) + "</b><div class='rec " + r.kind + "'><span class='badge'>" + esc(r.label) + "</span><span>" + esc(r.text) + "</span></div>"
            + (sug ? "<p class='note'>Vorschlag: " + esc(name(sug.id)) + " (" + esc(sug.reason) + ")</p>" : "") + "</div>";
        }).join("") + "</div></section>";
    } else {
      h += "<section class='next'><h2>Alle 30 Einheiten erledigt</h2><p>Stark. Sichere deine Daten unter „Daten“.</p></section>";
    }
    h += "<section class='section'><span class='eyebrow'>Aus deinen Einträgen</span><h2>Hinweise</h2><div class='cards'>"
      + insights().map(function (c) { return "<div class='card " + c.k + "'><span class='ic' aria-hidden='true'>" + esc(c.ic) + "</span><div><strong>" + esc(c.t) + "</strong><p>" + esc(c.p) + "</p></div></div>"; }).join("")
      + "</div></section>";
    h += "<section class='section' style='gap:0'><h2 style='margin-bottom:4px'>Regeln</h2>"
      + "<details><summary>Startgewichte und Steigerung</summary><ul>"
      + "<li>Woche 1: Gewicht so wählen, dass bei jedem Satz noch 3–4 Wiederholungen übrig wären.</li>"
      + "<li>Ab Woche 4: Schaffst du in allen Sätzen die obere Wiederholungszahl mit noch 2 in Reserve, steigerst du um 2,5 kg (Beine: 5 kg).</li>"
      + "<li>Nur der letzte Satz einer Hauptübung darf nahe ans Limit (1 in Reserve).</li>"
      + "<li>Zweimal in Folge unter der unteren Wiederholungszahl: Gewicht um 10 % senken.</li>"
      + "<li>Woche 10 ist Deload: Sätze halbieren, Gewichte 10 % unter Woche 9.</li></ul></details>"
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
  function renderData() {
    var bk = loadBackup();
    var h = "<section class='section'><h2>Darstellung</h2><div class='seg' role='group' aria-label='Farbschema'>"
      + [["auto", "System"], ["light", "Hell"], ["dark", "Dunkel"]].map(function (t) { return "<button type='button' data-act='theme' data-v='" + t[0] + "' aria-pressed='" + (S.theme === t[0]) + "'>" + t[1] + "</button>"; }).join("")
      + "</div></section>";
    h += "<section class='section'><h2>Trainingsort</h2><p class='note'>Standard für alle Einheiten. Einzelne Einheiten schaltest du im Training um.</p><div class='seg seg2' role='group' aria-label='Standard-Trainingsort'>"
      + "<button type='button' data-act='homedef' data-v='0' aria-pressed='" + !S.homeDefault + "'>Studio</button><button type='button' data-act='homedef' data-v='1' aria-pressed='" + !!S.homeDefault + "'>Zuhause</button></div></section>";
    h += "<section class='section'><h2>Sichern</h2><p class='note'>Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei, z. B. vor einem Handywechsel.</p><div class='btns'>"
      + "<button type='button' class='btn' data-act='export'>Als Datei sichern</button>"
      + "<button type='button' class='btn ghost' data-act='import'>Datei laden</button>"
      + "<button type='button' class='btn ghost' data-act='share'>Woche teilen</button></div></section>";
    if (bk) h += "<section class='section'><h2>Stand vor dem Update</h2><p class='note'>Vor der Umstellung auf Datenformat " + VERSION + " am " + esc(dateDe(bk.date) + bk.date.slice(0, 4)) + " automatisch gesichert. Wiederherstellen ersetzt alle aktuellen Einträge durch diesen Stand.</p><div class='btns'><button type='button' class='btn ghost' data-act='restore'>Wiederherstellen</button></div></section>";
    h += "<section class='section'><h2>Text einfügen</h2><p class='note'>JSON aus dem Artefakt oder eine Sicherung dieser App. Einträge mit gleichem Schlüssel werden ersetzt.</p>"
      + "<textarea id='importText' placeholder='{\"week\":1,\"day\":\"A\",\"logs\":{…}}'></textarea><div class='btns'><button type='button' class='btn ghost' data-act='import-text'>Übernehmen</button></div></section>";
    h += "<section class='section'><h2>Zurücksetzen</h2><p class='note'>Löscht alle Einträge auf diesem Gerät.</p><div class='btns'><button type='button' class='btn danger' data-act='reset'>Alle Daten löschen</button></div></section>";
    h += "<p class='note'>Trainingslog " + APP_VERSION + " · Datenformat " + VERSION + " · " + Object.keys(S.logs).length + " Einträge · " + S.body.length + " Gewichtswerte</p>";
    $("view").innerHTML = h;
  }
  function importObj(text) {
    var o; try { o = JSON.parse(text); } catch (e) { toast("Kein gültiger JSON-Text"); return; }
    var m = migrate(o);
    if (!m) { toast("Keine Trainingsdaten gefunden"); return; }
    Object.keys(m.logs).forEach(function (k) { S.logs[k] = m.logs[k]; });
    ["feel", "pain", "dates", "pref", "homeSess"].forEach(function (f) { Object.keys(m[f]).forEach(function (k) { S[f][k] = m[f][k]; }); });
    m.body.forEach(function (b) { S.body = S.body.filter(function (x) { return x.date !== b.date; }); S.body.push(b); });
    S.week = m.week; S.day = m.day;
    queueSave(); flushSave(); toast("Daten übernommen"); go("train");
  }
  window.onImportText = importObj;
  function weekText(w) {
    var t = "Trainingslog Woche " + w + " (" + phase(w).name + ")\n";
    DAYS.forEach(function (d) {
      if (!sessionStarted(w, d)) return;
      t += "\nTag " + d + " · " + PLAN[d].name + (sessionIsHome(w, d) ? " · zu Hause" : "") + (S.dates[w + "-" + d] ? " · " + dateDe(S.dates[w + "-" + d]) : "") + "\n";
      PLAN[d].ex.forEach(function (sl, i) {
        var byEx = {};
        work(w, d, i).forEach(function (s) { (byEx[s.ex] = byEx[s.ex] || []).push(s); });
        Object.keys(byEx).forEach(function (id) { t += "- " + name(id) + ": " + byEx[id].map(function (s) { return fmtSet(id, s); }).join(", ") + "\n"; });
      });
    });
    return t;
  }

  /* ---------- Navigation ---------- */
  var TITLES = { train: "Trainingslog", progress: "Fortschritt", recs: "Empfehlungen", data: "Daten" };
  function go(tab) {
    S.tab = tab; hideTip(); closeSheet();
    document.querySelectorAll(".tabbar button").forEach(function (b) { if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    $("title").textContent = TITLES[tab];
    $("eyebrow").textContent = tab === "train" ? "10 Wochen · 3 Einheiten pro Woche" : "Trainingslog";
    if (tab === "train") renderTrain(); else if (tab === "progress") renderProgress(); else if (tab === "recs") renderRecs(); else renderData();
    window.scrollTo(0, 0);
  }
  window.handleBack = function () {
    if (!$("sheet").hidden) { closeSheet(); return true; }
    if (!$("tip").hidden) { hideTip(); return true; }
    if (S.tab !== "train") { go("train"); return true; }
    return false;
  };

  /* ---------- Ereignisse ---------- */
  var lastTap = {};
  document.addEventListener("click", function (e) {
    var hit = e.target.closest(".hit");
    if (hit) { showTip(hit); return; }
    hideTip();
    if (e.target.id === "sheet") { closeSheet(); return; }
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
        st.done = true; markDate(w, d);
        startTimer(restSec(sl), name(setEx(st, d, i)));
      } else st.done = false;
      t.setAttribute("aria-pressed", String(st.done)); row.classList.toggle("done", st.done);
      updateExCount(k); updateSummary(); queueSave(); return;
    }
    if (a === "addset" || a === "delset") {
      var pk = t.dataset.k.split("-"), aw = +pk[0], ad = pk[1], ai = +pk[2], ar = ensure(aw, ad, ai).sets, n = setsFor(slot(ad, ai), aw);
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
    if (a === "pick-alt") { var rem = $("remember") ? $("remember").checked : null, sk = sheetK; closeSheet(); pickAlt(sk, t.dataset.id, rem); return; }
    if (a === "sheet-close") { closeSheet(); return; }
    if (a === "timer-stop") { stopTimer(); return; }
    if (a === "timer-plus") { timer.end += 30000; timer.total += 30; timer.buzzed = false; tick(); return; }
    if (a === "timer-minus") { timer.end -= 30000; tick(); return; }
    if (a === "bw-add") {
      var kv = num($("bwKg").value), dv = $("bwDate").value || today();
      if (kv == null || kv < 30 || kv > 300) { toast("Bitte ein Gewicht in kg eingeben"); return; }
      S.body = S.body.filter(function (b) { return b.date !== dv; }); S.body.push({ date: dv, kg: kv });
      queueSave(); renderProgress(); toast("Gewicht eingetragen"); return;
    }
    if (a === "bw-del") { S.body = S.body.filter(function (b) { return b.date !== t.dataset.date; }); queueSave(); renderProgress(); return; }
    if (a === "theme") { S.theme = t.dataset.v; applyTheme(); queueSave(); renderData(); return; }
    if (a === "homedef") { S.homeDefault = t.dataset.v === "1"; S.homeSess = {}; queueSave(); renderData(); toast(S.homeDefault ? "Standard: zu Hause" : "Standard: Studio"); return; }
    if (a === "export") {
      var json = JSON.stringify(S, null, 1);
      if (bridge) bridge.exportFile(json);
      else { var bl = new Blob([json], { type: "application/json" }), u = URL.createObjectURL(bl), l = document.createElement("a"); l.href = u; l.download = "trainingslog-" + today() + ".json"; l.click(); }
      return;
    }
    if (a === "import") { if (bridge) bridge.importFile(); else toast("Nur in der App verfügbar"); return; }
    if (a === "share") { var tx = weekText(S.week); if (bridge) bridge.shareText(tx); else if (navigator.share) navigator.share({ text: tx }); return; }
    if (a === "import-text") { importObj($("importText").value); return; }
    if (a === "restore") {
      var bk = loadBackup(); if (!bk) return;
      if (!confirm("Stand vom " + dateDe(bk.date) + " wiederherstellen? Alle Einträge seit dem Update gehen verloren. Tipp: vorher „Als Datei sichern“.")) return;
      var m = null; try { m = migrate(JSON.parse(bk.raw)); } catch (er) {}
      if (!m) { toast("Sicherung nicht lesbar"); return; }
      m.theme = S.theme; m.tab = "train"; S = m; queueSave(); flushSave(); toast("Stand wiederhergestellt"); go("train"); return;
    }
    if (a === "reset") {
      if (!confirm("Wirklich alle Trainingsdaten löschen? Das lässt sich nicht rückgängig machen.")) return;
      var th = S.theme; S = blank(); S.theme = th; S.tab = "data"; queueSave(); flushSave(); renderData(); toast("Alle Daten gelöscht"); return;
    }
  });
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!el.dataset || !el.dataset.f) return;
    var p = el.dataset.k.split("-"), w = +p[0], d = p[1], i = +p[2], s = +el.dataset.s, arr = ensure(w, d, i).sets;
    while (arr.length <= s) arr.push({ kg: "", reps: "", done: false });
    if (el.value !== "") claim(w, d, i, arr[s]);
    arr[s][el.dataset.f] = el.value.replace(",", ".");
    if (el.dataset.f === "reps" && num(el.value) != null) markDate(w, d);
    updateExCount(el.dataset.k); updateSummary(); queueSave();
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "pick") { S.pick = e.target.value; queueSave(); renderProgress(); }
  });
  window.addEventListener("scroll", hideTip, { passive: true });
  var rz = null;
  window.addEventListener("resize", function () {
    clearTimeout(rz);
    rz = setTimeout(function () { if (S.tab === "progress" && document.activeElement.tagName !== "INPUT") renderProgress(); }, 250);
  });

  /* ---------- Start ---------- */
  load();
  applySeed();
  try { sysDark = bridge ? bridge.isDark() : window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) {}
  applyTheme();
  go(S.tab && TITLES[S.tab] ? S.tab : "train");
})();
