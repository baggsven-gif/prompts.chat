(function () {
  "use strict";

  /* ---------- Trainingsplan (aus dem Artefakt übernommen) ---------- */
  var PLAN = {
    A: { name: "Beine + Druck", ex: [
      { n: "Kniebeuge (Langhantel/Multipresse)", b: 4, reps: "6–10", rest: "2–3 Min.", alt: "Beinpresse", leg: true },
      { n: "Bankdrücken", b: 4, reps: "6–10", rest: "2–3 Min.", alt: "Kurzhantel-Bankdrücken" },
      { n: "Latzug breit", b: 3, reps: "8–12", rest: "2 Min.", alt: "Assistierte Klimmzüge" },
      { n: "Rumän. Kreuzheben (Kurzhanteln)", b: 3, reps: "8–12", rest: "2 Min.", alt: "Beinbeuger Maschine", leg: true },
      { n: "Seitheben am Kabel", b: 3, reps: "12–15", rest: "60–90 Sek.", alt: "Seitheben Kurzhantel" },
      { n: "Trizepsdrücken Kabel", b: 3, reps: "10–15", rest: "60–90 Sek.", alt: "Dips-Maschine" }
    ]},
    B: { name: "Schulter + Zug", ex: [
      { n: "Schulterdrücken (Kurzhanteln)", b: 4, reps: "6–10", rest: "2 Min.", alt: "Schulterpresse" },
      { n: "Rudern vorgebeugt / Kabel sitzend", b: 4, reps: "8–12", rest: "2 Min.", alt: "Rudermaschine" },
      { n: "Beinpresse", b: 3, reps: "8–12", rest: "2 Min.", alt: "Hackenschmidt / Kniebeuge", leg: true },
      { n: "Beinbeuger liegend", b: 3, reps: "10–12", rest: "90 Sek.", alt: "Nordic Curl assistiert", leg: true },
      { n: "Face Pulls", b: 3, reps: "12–15", rest: "60 Sek.", alt: "Reverse Butterfly" },
      { n: "Bizepscurls (Kurzhanteln)", b: 3, reps: "8–12", rest: "60–90 Sek.", alt: "Kabelcurl" },
      { n: "Wadenheben", b: 3, reps: "10–15", rest: "60 Sek.", alt: "Wadenheben an der Beinpresse", leg: true }
    ]},
    C: { name: "Ganzkörper Kraft", ex: [
      { n: "Kreuzheben (Trap-Bar/Langhantel)", b: 3, reps: "5–8", rest: "3 Min.", alt: "Rack Pull / Hip Thrust", leg: true },
      { n: "Schrägbankdrücken (Kurzhanteln)", b: 3, reps: "8–12", rest: "2 Min.", alt: "Multipresse Schrägbank" },
      { n: "Klimmzüge / Latzug eng", b: 3, reps: "6–12", rest: "2 Min.", alt: "Rudermaschine" },
      { n: "Ausfallschritte / Split Squat", b: 3, reps: "8–10 pro Seite", rest: "90 Sek.", alt: "Beinstrecker", leg: true },
      { n: "Kabelziehen (Fly)", b: 3, reps: "12–15", rest: "60 Sek.", alt: "Butterfly-Maschine" },
      { n: "Hammercurls", b: 3, reps: "10–12", rest: "60 Sek.", alt: "Kabelcurl mit Seil" },
      { n: "Plank", b: 3, reps: "30–45 Sek.", rest: "60 Sek.", alt: "Bauchmaschine", time: true }
    ]}
  };
  /* Zielwerte Woche 3: [kg, Wdh. bzw. Sek., Hinweis] */
  var TARGETS3 = {
    A: [["45", "8–10"], ["80", "8"], ["110", "10–12"], ["80", "10–12"], ["15", "12"], ["40", "10–12"]],
    B: [["25", "8"], ["105", "10"], ["150", "10–12"], ["20", "12"], ["50", "14–15"], ["17,5", "8–10"], ["100", "12–15"]],
    C: [["80", "6–8"], ["30", "8–10"], [null, "6–10", "Latzug eng statt Klimmzüge, mit Gewicht"], ["45", "8"], ["17,5–20", "12"], ["15", "12"], [null, "60"]]
  };
  var DAYS = ["A", "B", "C"], WEEKS = 10;
  var STORE = "trainingslog-app-v2";
  var FEEL = { 1: "leicht", 2: "passend", 3: "schwer" };

  var bridge = window.AndroidBridge || null;
  var S = blank();
  var sysDark = false;

  function blank() { return { v: 2, week: 1, day: "A", tab: "train", logs: {}, feel: {}, dates: {}, body: [], theme: "auto", pick: "A-1", seeded: false, t: 0 }; }
  function $(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function num(v) { if (v == null || v === "") return null; var n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : null; }
  function fmt(n, d) { if (n == null) return "–"; return n.toLocaleString("de-DE", { maximumFractionDigits: d == null ? 1 : d }); }
  function round(x, step) { return Math.round(x / step) * step; }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function dateDe(iso) { if (!iso) return ""; var p = iso.split("-"); return p[2] + "." + p[1] + "."; }
  function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }

  /* ---------- Plan-Hilfen ---------- */
  function key(w, d, i) { return w + "-" + d + "-" + i; }
  function range(ex) { var m = String(ex.reps).match(/\d+/g) || []; var lo = +m[0] || 0; return { lo: lo, hi: +m[m.length - 1] || lo }; }
  function restSec(ex) { var n = parseInt(ex.rest, 10) || 60; return /Min/.test(ex.rest) ? n * 60 : n; }
  function setsFor(ex, w) { return w <= 3 ? 2 : (w <= 9 ? ex.b : Math.max(1, Math.ceil(ex.b / 2))); }
  function cardioMin(w) { return w <= 2 ? 20 : 30; }
  function targetFor(w, d, i) { return (w === 3 && TARGETS3[d] && TARGETS3[d][i]) || null; }
  function phase(w) {
    if (w === 1) return { name: "Einstieg", rir: "3–4", text: "2 Sätze, Technik und Sehnen. Noch 3–4 Wiederholungen in Reserve." };
    if (w === 2) return { name: "Einstieg", rir: "3", text: "2 Sätze, noch 3 Wiederholungen in Reserve." };
    if (w === 3) return { name: "Einstieg", rir: "2", text: "2 Sätze, noch 2 Wiederholungen in Reserve. Zielwerte stehen bei jeder Übung." };
    if (w <= 9) return { name: "Aufbau", rir: "2", text: "3–4 Sätze, noch 2 in Reserve, letzter Satz 1. Die Empfehlung pro Übung sagt dir, ob du steigern sollst." };
    return { name: "Deload", rir: "3–4", text: "Sätze halbiert, Gewichte 10 % unter Woche 9." };
  }

  /* ---------- Daten pro Satz ---------- */
  function sets(w, d, i) { var e = S.logs[key(w, d, i)]; return (e && e.sets) || []; }
  function ensure(w, d, i) {
    var k = key(w, d, i), e = S.logs[k] || (S.logs[k] = { sets: [] });
    if (!e.sets) e.sets = [];
    return e.sets;
  }
  function logged(s) { return !!s && (s.done || num(s.reps) != null); }
  function work(w, d, i) {
    return sets(w, d, i).filter(function (s) { return logged(s) && num(s.reps) != null; })
      .map(function (s) { return { kg: num(s.kg) || null, reps: num(s.reps) }; });
  }
  function e1rm(kg, reps) { return kg && reps ? kg * (1 + Math.min(reps, 15) / 30) : null; }
  function best(ws) {
    var b = null;
    ws.forEach(function (s) { var e = e1rm(s.kg, s.reps); if (e && (!b || e > b.e)) b = { e: e, kg: s.kg, reps: s.reps }; });
    return b;
  }
  function volume(ws) { return ws.reduce(function (a, s) { return a + (s.kg && s.reps ? s.kg * s.reps : 0); }, 0); }
  function topKg(ws) { var t = null; ws.forEach(function (s) { if (s.kg != null && (t == null || s.kg > t)) t = s.kg; }); return t; }
  function prevSession(w, d, i) {
    for (var x = w - 1; x >= 1; x--) { var ws = work(x, d, i); if (ws.length) return { w: x, sets: ws }; }
    return null;
  }
  function sessionCount(w, d) {
    var total = 0, done = 0;
    PLAN[d].ex.forEach(function (ex, i) {
      var n = setsFor(ex, w), c = sets(w, d, i).filter(logged).length;
      total += n; done += Math.min(c, n);
    });
    return { done: done, total: total };
  }
  function sessionDone(w, d) { var c = sessionCount(w, d); return c.done >= c.total; }
  function sessionStarted(w, d) { return sessionCount(w, d).done > 0; }

  /* ---------- Empfehlung pro Übung ---------- */
  function recommend(w, d, i) {
    var ex = PLAN[d].ex[i], r = range(ex), inc = ex.leg ? 5 : 2.5, n = setsFor(ex, w), p = phase(w);
    var prev = prevSession(w, d, i), tg = targetFor(w, d, i);
    if (w === 10) {
      var t9 = prev && topKg(prev.sets);
      if (t9) { var dk = round(t9 * 0.9, 2.5); return { kind: "deload", label: "Deload", kg: dk, reps: r.lo, text: n + " Sätze mit " + fmt(dk) + " kg × " + r.lo + "–" + r.hi + ", locker bleiben." }; }
      return { kind: "deload", label: "Deload", text: n + " Sätze, Gewicht 10 % unter Woche 9." };
    }
    if (tg) {
      var tk = num(tg[0]), tr = num(tg[1]);
      var tt = ex.time ? tg[1] + " Sek." : (tg[0] ? tg[0] + " kg × " + tg[1] : tg[1] + " Wdh.");
      return { kind: "start", label: "Ziel W3", kg: tk, reps: tr, text: tt + (tg[2] ? " · " + tg[2] : "") + ". Erhöhe nur, wenn noch ~2 Wdh. übrig sind." };
    }
    if (!prev) {
      return { kind: "start", label: "Start", text: "Noch keine Werte. Gewicht so wählen, dass noch " + p.rir + " Wdh. in Reserve bleiben." };
    }
    var feel = S.feel[key(prev.w, d, i)], early = w <= 3, base = " (Basis W" + prev.w + ")";
    if (ex.time) {
      var bs = Math.max.apply(null, prev.sets.map(function (s) { return s.reps; }));
      if (bs >= r.hi) return { kind: "up", label: "↑ Steigern", reps: bs + 5, text: "Ziel " + (bs + 5) + " Sek. oder schwerere Variante" + base + "." };
      return { kind: "hold", label: "= Halten", reps: Math.min(r.hi, bs + 5), text: "Ziel " + Math.min(r.hi, bs + 5) + " Sek. pro Satz" + base + "." };
    }
    var top = topKg(prev.sets);
    var atTop = top == null ? prev.sets : prev.sets.filter(function (s) { return s.kg === top; });
    var reps = atTop.map(function (s) { return s.reps; });
    var minR = Math.min.apply(null, reps), allUpper = minR >= r.hi, below = minR < r.lo;
    if (top == null) {
      if (allUpper) return { kind: "up", label: "↑ Steigern", reps: r.lo, text: "Oberes Ende erreicht: Zusatzgewicht oder schwerere Variante" + base + "." };
      return { kind: "hold", label: "= Halten", reps: Math.min(r.hi, minR + 1), text: "Ziel " + Math.min(r.hi, minR + 1) + " Wdh. pro Satz" + base + "." };
    }
    if (allUpper && feel !== 3 && (!early || feel === 1 || w === 3)) {
      var nk = top + inc;
      return { kind: "up", label: "↑ +" + fmt(inc) + " kg", kg: nk, reps: r.lo, text: fmt(nk) + " kg × " + r.lo + "–" + r.hi + ". Oberes Ende in allen Sätzen geschafft" + (feel === 1 ? " und es war leicht" : "") + base + "." };
    }
    if (allUpper && feel === 3) {
      return { kind: "hold", label: "= Halten", kg: top, reps: r.hi, text: fmt(top) + " kg × " + r.hi + " wiederholen. Oberes Ende erreicht, aber es war schwer" + base + "." };
    }
    if (allUpper && early) {
      return { kind: "hold", label: "= Halten", kg: top, reps: r.hi, text: fmt(top) + " kg halten. In der Einstiegsphase erst steigern, wenn es sich leicht anfühlt" + base + "." };
    }
    if (below) {
      var pp = prevSession(prev.w, d, i), twice = false;
      if (pp && topKg(pp.sets) === top) {
        var pr = pp.sets.filter(function (s) { return s.kg === top; }).map(function (s) { return s.reps; });
        twice = Math.min.apply(null, pr) < r.lo;
      }
      if (feel === 3 || twice || minR <= r.lo - 3) {
        var dk2 = Math.min(top - 2.5, round(top * 0.9, 2.5));
        return { kind: "down", label: "↓ −10 %", kg: dk2, reps: r.lo, text: fmt(dk2) + " kg × " + r.lo + "–" + r.hi + ". " + (twice ? "Zweimal in Folge unter " + r.lo + " Wdh." : "Deutlich unter " + r.lo + " Wdh.") + base + "." };
      }
      return { kind: "hold", label: "= Halten", kg: top, reps: r.lo, text: fmt(top) + " kg halten, Ziel mindestens " + r.lo + " Wdh. in jedem Satz" + base + "." };
    }
    var tr2 = Math.min(r.hi, minR + 1);
    return { kind: "hold", label: "= +1 Wdh.", kg: top, reps: tr2, text: fmt(top) + " kg × " + tr2 + ". Gewicht halten, eine Wiederholung mehr pro Satz" + base + "." };
  }

  /* ---------- Speichern ---------- */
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

  function migrate(o) {
    if (!o || typeof o !== "object") return null;
    if (o.state && o.state.logs) o = o.state;
    if (!o.logs) return null;
    var n = blank();
    n.week = +o.week || 1; n.day = DAYS.indexOf(o.day) >= 0 ? o.day : "A";
    n.feel = o.feel || {}; n.dates = o.dates || {}; n.body = Array.isArray(o.body) ? o.body : [];
    n.theme = o.theme || "auto"; n.pick = o.pick || "A-1"; n.t = o.t || 0; n.seeded = !!o.seeded;
    Object.keys(o.logs).forEach(function (k) {
      var e = o.logs[k];
      if (typeof e === "boolean") { n.logs[k] = e; return; }
      if (!e || typeof e !== "object") return;
      if (Array.isArray(e.sets)) { n.logs[k] = { sets: e.sets }; return; }
      /* Altes Format aus dem Artefakt: ein kg/Wdh.-Wert plus Anzahl erledigter Sätze */
      var c = +e.sets || 0, arr = [];
      if (!c && (e.kg || e.reps)) c = 1;
      for (var s = 0; s < c; s++) arr.push({ kg: e.kg || "", reps: e.reps || "", done: true });
      n.logs[k] = { sets: arr };
    });
    return n;
  }
  function load() {
    var raw = null;
    if (bridge) { try { raw = bridge.load(); } catch (e) {} }
    if (!raw) { try { raw = localStorage.getItem(STORE); } catch (e) {} }
    if (raw) { try { var m = migrate(JSON.parse(raw)); if (m) S = m; } catch (e) {} }
    applySeed();
  }
  /* Einmalige Übernahme mitgelieferter Daten (assets/seed.js, nicht im Repo) */
  function applySeed() {
    if (!window.SEED || S.seeded) return;
    var m = migrate(window.SEED);
    S.seeded = true;
    if (!m) return;
    var fresh = !Object.keys(S.logs).length;
    Object.keys(m.logs).forEach(function (k) { if (!(k in S.logs)) S.logs[k] = m.logs[k]; });
    Object.keys(m.feel).forEach(function (k) { if (!(k in S.feel)) S.feel[k] = m.feel[k]; });
    Object.keys(m.dates).forEach(function (k) { if (!(k in S.dates)) S.dates[k] = m.dates[k]; });
    if (fresh) { S.week = m.week; S.day = m.day; }
    queueSave(); flushSave();
    setTimeout(function () { toast("Daten aus dem Artefakt übernommen"); }, 400);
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
  function toast(msg) { var t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 2600); }
  function showTip(el) {
    var tip = $("tip"), r = el.getBoundingClientRect();
    tip.textContent = el.getAttribute("data-tip");
    tip.hidden = false;
    var x = Math.max(70, Math.min(window.innerWidth - 70, r.left + r.width / 2));
    tip.style.left = x + "px"; tip.style.top = Math.max(40, r.top - 6) + "px";
    document.querySelectorAll(".chart .vis.sel").forEach(function (v) { v.classList.remove("sel"); });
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
    $("timerLabel").textContent = over ? "Pause vorbei · " + timer.label : "Pause · " + timer.label;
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
    var w = S.week, d = S.day, p = phase(w), h = "";
    h += "<nav class='weeks' aria-label='Woche wählen'>";
    for (var x = 1; x <= WEEKS; x++) {
      h += "<button type='button' class='wk" + (x === 10 ? " deload" : "") + "' data-act='week' data-w='" + x + "' aria-pressed='" + (x === w) + "'><b>W" + x + "</b><span class='pips'>"
        + DAYS.map(function (dd) { return "<i class='pip" + (sessionDone(x, dd) ? " on" : sessionStarted(x, dd) ? " half" : "") + "'></i>"; }).join("") + "</span></button>";
    }
    h += "</nav>";
    h += "<section class='phase'><h2>Woche " + w + " · " + p.name + "</h2><p>" + p.text + "</p><p class='mono'>RIR " + p.rir + " · Cardio " + cardioMin(w) + " Min.</p></section>";
    h += "<nav class='days' aria-label='Trainingstag wählen'>" + DAYS.map(function (dd) {
      var dt = S.dates[w + "-" + dd];
      return "<button type='button' class='day" + (sessionDone(w, dd) ? " done" : "") + "' data-act='day' data-d='" + dd + "' aria-pressed='" + (dd === d) + "'><b>" + dd + "</b><span>" + PLAN[dd].name + "</span>" + (dt ? "<small>" + dateDe(dt) + "</small>" : "") + "</button>";
    }).join("") + "</nav>";

    h += "<section class='session'>";
    h += toggleHtml("warm", "Aufwärmen", "10 Min.: Rudergerät, Mobility, 2 leichte Sätze der ersten Übung");
    PLAN[d].ex.forEach(function (ex, i) { h += exHtml(w, d, i); });
    h += toggleHtml("cardio", "Cardio", cardioMin(w) + " Min. locker laufen, du kannst noch sprechen");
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
  function exHtml(w, d, i) {
    var ex = PLAN[d].ex[i], k = key(w, d, i), n = setsFor(ex, w), arr = sets(w, d, i), rows = Math.max(n, arr.length);
    var rec = recommend(w, d, i), prev = prevSession(w, d, i), p = phase(w);
    var done = arr.filter(logged).length;
    var h = "<article class='ex' id='ex-" + k + "'>";
    h += "<div class='ex-head'><div><h3>" + esc(ex.n) + "</h3><p class='meta'>" + n + " × " + esc(ex.reps) + " · Pause " + esc(ex.rest) + " · RIR " + p.rir + "</p></div>"
      + "<span class='cnt" + (done >= n ? " full" : "") + "' id='cnt-" + k + "'>" + done + "/" + n + "</span></div>";
    h += "<div class='rec " + rec.kind + "'><span class='badge'>" + esc(rec.label) + "</span><span>" + esc(rec.text) + "</span></div>";
    if (prev) {
      h += "<p class='last'>Zuletzt W" + prev.w + ": <b>" + prev.sets.map(function (s) { return ex.time ? s.reps + "s" : (s.kg != null ? fmt(s.kg, 2) + "×" : "") + s.reps; }).join(" · ") + "</b></p>";
    }
    h += "<div class='sets'>";
    for (var s = 0; s < rows; s++) h += setHtml(w, d, i, s, arr[s], rec, prev);
    h += "</div>";
    h += "<div class='set-actions'><button type='button' class='link' data-act='addset' data-k='" + k + "'>+ Satz</button>"
      + (arr.length > n ? "<button type='button' class='link' data-act='delset' data-k='" + k + "'>− Satz</button>" : "") + "</div>";
    var f = S.feel[k];
    h += "<div class='feel' role='group' aria-label='Wie hat es sich angefühlt?'><span>Gefühl</span>" + [1, 2, 3].map(function (v) {
      return "<button type='button' class='fchip' data-act='feel' data-k='" + k + "' data-v='" + v + "' aria-pressed='" + (f === v) + "'>" + FEEL[v] + "</button>";
    }).join("") + "</div>";
    h += "<p class='alt'>Alternative: " + esc(ex.alt) + "</p></article>";
    return h;
  }
  function placeholders(ex, rec, prev, s) {
    var ps = prev && prev.sets[Math.min(s, prev.sets.length - 1)];
    var kg = rec.kg != null ? rec.kg : (ps && ps.kg != null ? ps.kg : null);
    var reps = rec.reps != null ? rec.reps : (ps ? ps.reps : null);
    return { kg: kg, reps: reps };
  }
  function setHtml(w, d, i, s, st, rec, prev) {
    var ex = PLAN[d].ex[i], k = key(w, d, i), ph = placeholders(ex, rec, prev, s), on = !!(st && st.done);
    var h = "<div class='set" + (ex.time ? " time" : "") + (on ? " done" : "") + "' id='set-" + k + "-" + s + "'><span class='no'>" + (s + 1) + "</span>";
    if (!ex.time) {
      h += "<span class='unit' data-u='kg'><input inputmode='decimal' autocomplete='off' aria-label='Satz " + (s + 1) + " Gewicht in kg' data-k='" + k + "' data-s='" + s + "' data-f='kg' placeholder='" + (ph.kg != null ? esc(fmt(ph.kg, 2)) : "kg") + "' value='" + esc(st ? st.kg : "") + "'></span>";
    }
    h += "<span class='unit' data-u='" + (ex.time ? "Sek" : "Wdh") + "'><input inputmode='numeric' autocomplete='off' aria-label='Satz " + (s + 1) + (ex.time ? " Sekunden" : " Wiederholungen") + "' data-k='" + k + "' data-s='" + s + "' data-f='reps' placeholder='" + (ph.reps != null ? esc(ph.reps) : "") + "' value='" + esc(st ? st.reps : "") + "'></span>";
    h += "<button type='button' class='check' data-act='check' data-k='" + k + "' data-s='" + s + "' aria-label='Satz " + (s + 1) + " erledigt' aria-pressed='" + on + "'>✓</button></div>";
    return h;
  }
  function updateSummary() {
    var c = sessionCount(S.week, S.day), el = $("sumText");
    if (!el) return;
    el.textContent = c.done + " von " + c.total + " Sätzen";
    $("sumPct").textContent = Math.round(c.done / c.total * 100) + " %";
    $("sumBar").style.width = (c.done / c.total * 100) + "%";
    document.querySelectorAll(".wk").forEach(function (b) {
      var x = +b.dataset.w;
      b.querySelectorAll(".pip").forEach(function (pip, j) {
        pip.className = "pip" + (sessionDone(x, DAYS[j]) ? " on" : sessionStarted(x, DAYS[j]) ? " half" : "");
      });
    });
    document.querySelectorAll(".day").forEach(function (b) { b.classList.toggle("done", sessionDone(S.week, b.dataset.d)); });
  }
  function updateExCount(k) {
    var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], n = setsFor(PLAN[d].ex[i], w), done = sets(w, d, i).filter(logged).length;
    var el = $("cnt-" + k); if (el) { el.textContent = done + "/" + n; el.classList.toggle("full", done >= n); }
  }
  function markDate(w, d) { if (!S.dates[w + "-" + d]) S.dates[w + "-" + d] = today(); }

  /* ---------- Diagramme (SVG, eine Datenreihe, Tipp für Werte) ---------- */
  function niceMax(v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
  function chartWidth() { return Math.max(260, Math.min(680, ($("view").clientWidth || 340) - 26)); }
  function chart(pts, opt) {
    /* pts: [{x: Beschriftung, y: Wert|null, tip: Text}] */
    var W = chartWidth(), H = 170, L = 40, R = 10, T = 14, B = 24, iw = W - L - R, ih = H - T - B;
    var vals = pts.map(function (p) { return p.y; }).filter(function (v) { return v != null; });
    if (!vals.length) return "<p class='note'>Noch keine Werte.</p>";
    var lo = opt.type === "bar" ? 0 : Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    if (opt.type !== "bar") { var pad = Math.max((hi - lo) * 0.15, hi * 0.03, 1); lo = Math.max(0, lo - pad); hi = hi + pad; }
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
    var every = Math.ceil(n / Math.floor(iw / 34));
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
    if (maxJ >= 0) s += "<text class='lbl' x='" + Math.min(W - R - 4, Math.max(L + 14, X(maxJ))) + "' y='" + (Y(maxV) - 8) + "' text-anchor='middle'>" + esc(opt.fmtVal ? opt.fmtVal(maxV) : fmt(maxV)) + "</text>";
    pts.forEach(function (p, j) {
      if (p.y == null) return;
      s += "<rect class='hit' x='" + (X(j) - step / 2) + "' y='" + T + "' width='" + step + "' height='" + ih + "' data-tip='" + esc(p.tip) + "'/>";
    });
    return s + "</svg>";
  }

  /* ---------- Rendering: Fortschritt ---------- */
  function allSessions() {
    var out = [];
    for (var w = 1; w <= WEEKS; w++) DAYS.forEach(function (d) { if (sessionStarted(w, d)) out.push({ w: w, d: d, done: sessionDone(w, d) }); });
    return out;
  }
  function weekVolume(w) {
    var v = 0; DAYS.forEach(function (d) { PLAN[d].ex.forEach(function (ex, i) { v += volume(work(w, d, i)); }); }); return v;
  }
  function totalSets() {
    var n = 0; Object.keys(S.logs).forEach(function (k) { var e = S.logs[k]; if (e && e.sets) n += e.sets.filter(logged).length; }); return n;
  }
  function exHistory(d, i) {
    var ex = PLAN[d].ex[i], out = [];
    for (var w = 1; w <= WEEKS; w++) {
      var ws = work(w, d, i);
      if (!ws.length) { out.push({ w: w, ws: ws }); continue; }
      out.push({ w: w, ws: ws, best: best(ws), vol: volume(ws), top: topKg(ws), maxReps: Math.max.apply(null, ws.map(function (s) { return s.reps; })), time: ex.time });
    }
    return out;
  }
  function records() {
    var out = [];
    DAYS.forEach(function (d) {
      PLAN[d].ex.forEach(function (ex, i) {
        var h = exHistory(d, i).filter(function (x) { return x.ws.length; });
        if (!h.length) return;
        if (ex.time || !h.some(function (x) { return x.best; })) {
          var m = h.reduce(function (a, x) { return x.maxReps > a.maxReps ? x : a; });
          out.push({ n: ex.n, txt: m.maxReps + (ex.time ? " Sek." : " Wdh."), w: m.w, first: h[0].maxReps, last: h[h.length - 1].maxReps, unit: ex.time ? " s" : " Wdh." });
          return;
        }
        var hb = h.filter(function (x) { return x.best; });
        var b = hb.reduce(function (a, x) { return x.best.e > a.best.e ? x : a; });
        out.push({ n: ex.n, txt: fmt(b.best.kg, 2) + " × " + b.best.reps, e: b.best.e, w: b.w, first: hb[0].best.e, last: hb[hb.length - 1].best.e, unit: " kg" });
      });
    });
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
    return { perWeek: (last.kg - from.kg) / days * 7, days: days, from: from, last: last };
  }

  function renderProgress() {
    var sess = allSessions(), done = sess.filter(function (s) { return s.done; }).length;
    var totalVol = 0; for (var w = 1; w <= WEEKS; w++) totalVol += weekVolume(w);
    var recs = records();
    var improved = recs.filter(function (r) { return r.last > r.first; }).length;
    var h = "<div class='tiles'>"
      + tile(done + "<small style='font-size:18px'>/30</small>", "Einheiten komplett")
      + tile(fmt(totalSets(), 0), "Sätze eingetragen")
      + tile(fmt(totalVol / 1000, 1) + " t", "Bewegtes Gewicht")
      + tile(improved + "/" + recs.length, "Übungen verbessert")
      + "</div>";

    var wp = [];
    for (var x = 1; x <= WEEKS; x++) { var v = weekVolume(x); wp.push({ x: "W" + x, y: v || null, tip: "W" + x + ": " + fmt(v / 1000, 2) + " t" }); }
    h += "<section class='section'><span class='eyebrow'>Gewicht × Wiederholungen, alle Einheiten</span><h2>Volumen pro Woche</h2><div class='chart-box'>"
      + chart(wp, { type: "bar", label: "Trainingsvolumen pro Woche in Tonnen", fmtAxis: function (v) { return fmt(v / 1000, 1) + "t"; }, fmtVal: function (v) { return fmt(v / 1000, 1) + " t"; } }) + "</div></section>";

    /* Übung */
    var pk = S.pick.split("-"), pd = PLAN[pk[0]] ? pk[0] : "A", pi = PLAN[pd].ex[+pk[1]] ? +pk[1] : 0, pex = PLAN[pd].ex[pi];
    var hist = exHistory(pd, pi), shown = hist.filter(function (x) { return x.ws.length; });
    h += "<section class='section'><span class='eyebrow'>" + (pex.time ? "Längster Satz" : "Geschätztes 1RM (Epley) aus dem besten Satz") + "</span><h2>Übung im Verlauf</h2>";
    h += "<select id='pick' aria-label='Übung wählen'>" + DAYS.map(function (d) {
      return "<optgroup label='Tag " + d + " · " + esc(PLAN[d].name) + "'>" + PLAN[d].ex.map(function (ex, i) {
        return "<option value='" + d + "-" + i + "'" + (d === pd && i === pi ? " selected" : "") + ">" + esc(ex.n) + "</option>";
      }).join("") + "</optgroup>";
    }).join("") + "</select>";
    if (!shown.length) h += "<p class='note'>Für diese Übung gibt es noch keine Einträge.</p>";
    else {
      var useE = !pex.time && shown.some(function (x) { return x.best; });
      var pts = hist.map(function (x) {
        var y = !x.ws.length ? null : useE ? (x.best ? x.best.e : null) : x.maxReps;
        return { x: "W" + x.w, y: y, tip: y == null ? "" : "W" + x.w + ": " + (useE ? fmt(y) + " kg (" + fmt(x.best.kg, 2) + "×" + x.best.reps + ")" : y + (pex.time ? " Sek." : " Wdh.")) };
      });
      h += "<div class='chart-box'>" + chart(pts, { type: "line", label: "Verlauf " + pex.n, fmtVal: function (v) { return fmt(v) + (useE ? " kg" : ""); } }) + "</div>";
      h += "<div class='tw'><table><thead><tr><th>Woche</th><th>Sätze</th>" + (pex.time ? "" : "<th>Bester Satz</th><th>1RM</th><th>Volumen</th>") + "</tr></thead><tbody>"
        + shown.map(function (x) {
          return "<tr><td>W" + x.w + "</td><td>" + x.ws.map(function (s) { return pex.time ? s.reps + "s" : (s.kg != null ? fmt(s.kg, 2) + "×" : "") + s.reps; }).join(" ") + "</td>"
            + (pex.time ? "" : "<td>" + (x.best ? fmt(x.best.kg, 2) + "×" + x.best.reps : "–") + "</td><td>" + (x.best ? fmt(x.best.e) : "–") + "</td><td>" + fmt(x.vol, 0) + "</td>") + "</tr>";
        }).join("") + "</tbody></table></div>";
    }
    h += "</section>";

    /* Körpergewicht */
    var bs = S.body.slice().sort(function (a, c) { return a.date < c.date ? -1 : 1; });
    var tr = bodyTrend();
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

    /* Rekorde */
    h += "<section class='section'><span class='eyebrow'>Bester Satz je Übung</span><h2>Bestwerte</h2>";
    if (!recs.length) h += "<p class='note'>Noch keine Einträge.</p>";
    else h += "<div class='tw'><table class='pr'><thead><tr><th>Übung</th><th>Bestwert</th><th>Woche</th><th>Seit Start</th></tr></thead><tbody>" + recs.map(function (r) {
      var diff = r.last - r.first, pct = r.first ? diff / r.first * 100 : 0;
      return "<tr><td class='name'>" + esc(r.n) + "</td><td>" + esc(r.txt) + "</td><td>W" + r.w + "</td><td>" + (diff > 0 ? "+" + fmt(pct, 0) + " %" : diff < 0 ? fmt(pct, 0) + " %" : "±0") + "</td></tr>";
    }).join("") + "</tbody></table></div><p class='note'>„Seit Start“ vergleicht die erste mit der letzten Woche (1RM bzw. Wdh./Sek.).</p>";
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
      out.push({ k: "ok", ic: "i", t: "Los geht's", p: "Trag in Woche 1 jeden Satz einzeln ein. Ab der zweiten Einheit pro Tag bekommst du hier Empfehlungen zu Gewichten und Hinweise zur Belastung." });
      return out;
    }
    /* Regelmäßigkeit */
    var ld = lastDate();
    if (ld) {
      var gap = daysBetween(ld, today());
      if (gap >= 7) out.push({ k: "bad", ic: "!", t: gap + " Tage Pause", p: "Starte mit den Gewichten der letzten Woche, nicht höher. Nach mehr als 2 Wochen Pause eine Woche zurückgehen." });
      else if (gap >= 4) out.push({ k: "warn", ic: "!", t: "Letzte Einheit vor " + gap + " Tagen", p: "Für 3 Einheiten pro Woche reichen 1–2 Ruhetage dazwischen." });
    }
    var wDone = DAYS.filter(function (d) { return sessionDone(lastW, d); }).length;
    out.push({ k: wDone === 3 ? "ok" : "warn", ic: wDone === 3 ? "✓" : String(wDone), t: "Woche " + lastW + ": " + wDone + " von 3 Einheiten komplett", p: wDone === 3 ? "Woche vollständig. Weiter mit Woche " + Math.min(WEEKS, lastW + 1) + "." : "Lieber einen Satz weniger als eine Einheit ausfallen lassen." });

    /* Leistungsabfall und Stagnation */
    var drops = [], stalls = [], hard = 0, feelN = 0;
    DAYS.forEach(function (d) {
      PLAN[d].ex.forEach(function (ex, i) {
        var hs = exHistory(d, i).filter(function (x) { return x.ws.length; });
        var vals = hs.map(function (x) { return ex.time || !x.best ? x.maxReps : x.best.e; });
        var n = vals.length;
        if (n >= 3 && vals[n - 1] < vals[n - 2] && vals[n - 2] < vals[n - 3]) drops.push(ex.n);
        if (n >= 4 && hs[n - 1].w >= 5 && Math.max(vals[n - 1], vals[n - 2], vals[n - 3]) <= vals[n - 4] * 1.005) stalls.push(ex);
      });
      PLAN[d].ex.forEach(function (ex, i) { var f = S.feel[key(lastW, d, i)]; if (f) { feelN++; if (f === 3) hard++; } });
    });
    if (drops.length >= 2) out.push({ k: "bad", ic: "↓", t: "Leistung sinkt bei " + drops.length + " Übungen", p: "Zwei Einheiten in Folge schwächer: " + drops.join(", ") + ". Sätze reduzieren oder Gewichte um 10 % senken, auf Schlaf und Essen achten." });
    else if (drops.length === 1) out.push({ k: "warn", ic: "↓", t: drops[0] + " zweimal schwächer", p: "Beobachten. Fällt es ein drittes Mal, Gewicht um 10 % senken." });
    stalls.forEach(function (ex) { out.push({ k: "warn", ic: "=", t: ex.n + " stagniert", p: "Seit 3 Einheiten kein Fortschritt. Für 2–3 Wochen auf „" + ex.alt + "“ wechseln oder 10 % leichter mit mehr Wiederholungen neu aufbauen." }); });
    if (feelN >= 4 && hard / feelN >= 0.5) out.push({ k: "warn", ic: "!", t: "Woche " + lastW + " war oft schwer", p: hard + " von " + feelN + " Übungen als schwer bewertet. Nächstes Mal nicht steigern, eher den letzten Satz weglassen." });

    /* Steigerungen */
    var ns = nextSession();
    if (ns) {
      var ups = PLAN[ns.d].ex.filter(function (ex, i) { return recommend(ns.w, ns.d, i).kind === "up"; }).map(function (ex) { return ex.n; });
      if (ups.length) out.push({ k: "ok", ic: "↑", t: ups.length + " Übung" + (ups.length > 1 ? "en" : "") + " bereit zum Steigern", p: ups.join(", ") + "." });
    }

    /* Cardio & Aufwärmen */
    var cardio = sess.filter(function (s) { return S.logs[s.w + "-" + s.d + "-cardio"]; }).length;
    if (sess.length >= 3 && cardio / sess.length < 0.5) out.push({ k: "warn", ic: "♥", t: "Cardio oft ausgelassen", p: "Nur " + cardio + " von " + sess.length + " Einheiten mit Cardio. Es hilft beim Abnehmen und bei der Erholung zwischen den Sätzen." });
    var warm = sess.filter(function (s) { return S.logs[s.w + "-" + s.d + "-warm"]; }).length;
    if (sess.length >= 3 && warm / sess.length < 0.5) out.push({ k: "warn", ic: "!", t: "Aufwärmen nicht vergessen", p: "Gerade beim Wiedereinstieg schützt es Sehnen und Gelenke." });

    /* Körpergewicht */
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

    /* Phase */
    if (lastW === 3 && wDone === 3) out.push({ k: "ok", ic: "→", t: "Ab Woche 4: Aufbauphase", p: "Mehr Sätze (3–4). Steigere, wenn du in allen Sätzen das obere Ende schaffst und noch 2 Wdh. übrig sind." });
    if (lastW === 9) out.push({ k: "ok", ic: "↓", t: "Nächste Woche Deload", p: "Sätze halbieren, Gewichte 10 % unter Woche 9. Das ist Teil des Plans, kein Rückschritt." });
    if (lastW === 10 && wDone === 3) out.push({ k: "ok", ic: "★", t: "Zyklus geschafft", p: "Für einen neuen Zyklus mit etwa 95 % der Gewichte aus Woche 9 starten. Alle Werte vorher unter Daten sichern." });
    return out;
  }
  function renderRecs() {
    var ns = nextSession(), h = "";
    if (ns) {
      h += "<section class='next'><span class='eyebrow' style='color:inherit;opacity:.8'>Nächste Einheit</span><h2>Woche " + ns.w + " · Tag " + ns.d + "</h2><p>" + esc(PLAN[ns.d].name) + " · " + phase(ns.w).name + "</p>"
        + "<button type='button' class='btn' data-act='goto' data-w='" + ns.w + "' data-d='" + ns.d + "'>Einheit öffnen</button></section>";
      h += "<section class='section'><span class='eyebrow'>Was du nächstes Mal nimmst</span><h2>Gewichte für Tag " + ns.d + "</h2><div class='reclist'>"
        + PLAN[ns.d].ex.map(function (ex, i) {
          var r = recommend(ns.w, ns.d, i);
          return "<div><b>" + esc(ex.n) + "</b><div class='rec " + r.kind + "'><span class='badge'>" + esc(r.label) + "</span><span>" + esc(r.text) + "</span></div></div>";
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
    var h = "<section class='section'><h2>Darstellung</h2><div class='seg' role='group' aria-label='Farbschema'>"
      + [["auto", "System"], ["light", "Hell"], ["dark", "Dunkel"]].map(function (t) { return "<button type='button' data-act='theme' data-v='" + t[0] + "' aria-pressed='" + (S.theme === t[0]) + "'>" + t[1] + "</button>"; }).join("")
      + "</div></section>";
    h += "<section class='section'><h2>Sichern</h2><p class='note'>Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig als Datei, z. B. vor einem Handywechsel.</p><div class='btns'>"
      + "<button type='button' class='btn' data-act='export'>Als Datei sichern</button>"
      + "<button type='button' class='btn ghost' data-act='import'>Datei laden</button>"
      + "<button type='button' class='btn ghost' data-act='share'>Woche teilen</button></div></section>";
    h += "<section class='section'><h2>Aus dem Artefakt übernehmen</h2><p class='note'>Füge hier den gespeicherten JSON-Text ein (altes Format mit einem Wert pro Übung oder eine Sicherung dieser App). Vorhandene Einträge mit gleichem Schlüssel werden ersetzt.</p>"
      + "<textarea id='importText' placeholder='{\"week\":1,\"day\":\"A\",\"logs\":{…}}'></textarea><div class='btns'><button type='button' class='btn ghost' data-act='import-text'>Übernehmen</button></div></section>";
    h += "<section class='section'><h2>Zurücksetzen</h2><p class='note'>Löscht alle Einträge auf diesem Gerät.</p><div class='btns'><button type='button' class='btn danger' data-act='reset'>Alle Daten löschen</button></div></section>";
    h += "<p class='note'>Trainingslog 1.1 · " + Object.keys(S.logs).length + " Einträge · " + S.body.length + " Gewichtswerte</p>";
    $("view").innerHTML = h;
  }
  function importObj(text) {
    var o; try { o = JSON.parse(text); } catch (e) { toast("Kein gültiger JSON-Text"); return; }
    var m = migrate(o);
    if (!m) { toast("Keine Trainingsdaten gefunden"); return; }
    Object.keys(m.logs).forEach(function (k) { S.logs[k] = m.logs[k]; });
    Object.keys(m.feel).forEach(function (k) { S.feel[k] = m.feel[k]; });
    Object.keys(m.dates).forEach(function (k) { S.dates[k] = m.dates[k]; });
    m.body.forEach(function (b) { S.body = S.body.filter(function (x) { return x.date !== b.date; }); S.body.push(b); });
    S.week = m.week; S.day = m.day;
    queueSave(); flushSave(); toast("Daten übernommen"); go("train");
  }
  window.onImportText = importObj;
  function weekText(w) {
    var t = "Trainingslog Woche " + w + " (" + phase(w).name + ")\n";
    DAYS.forEach(function (d) {
      if (!sessionStarted(w, d)) return;
      t += "\nTag " + d + " · " + PLAN[d].name + (S.dates[w + "-" + d] ? " · " + dateDe(S.dates[w + "-" + d]) : "") + "\n";
      PLAN[d].ex.forEach(function (ex, i) {
        var ws = work(w, d, i); if (!ws.length) return;
        t += "- " + ex.n + ": " + ws.map(function (s) { return ex.time ? s.reps + "s" : (s.kg != null ? fmt(s.kg, 2) + "×" : "") + s.reps; }).join(", ") + "\n";
      });
    });
    return t;
  }

  /* ---------- Navigation ---------- */
  var TITLES = { train: "Trainingslog", progress: "Fortschritt", recs: "Empfehlungen", data: "Daten" };
  function go(tab) {
    S.tab = tab; hideTip();
    document.querySelectorAll(".tabbar button").forEach(function (b) { if (b.dataset.tab === tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    $("title").textContent = TITLES[tab];
    $("eyebrow").textContent = tab === "train" ? "10 Wochen · 3 Einheiten pro Woche" : "Trainingslog";
    if (tab === "train") renderTrain(); else if (tab === "progress") renderProgress(); else if (tab === "recs") renderRecs(); else renderData();
    window.scrollTo(0, 0);
  }
  window.handleBack = function () {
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
    var t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.tab) { go(t.dataset.tab); queueSave(); return; }
    var a = t.dataset.act;
    if (!a) return;
    if (a === "week") { S.week = +t.dataset.w; queueSave(); renderTrain(); return; }
    if (a === "day") { S.day = t.dataset.d; queueSave(); renderTrain(); return; }
    if (a === "goto") { S.week = +t.dataset.w; S.day = t.dataset.d; queueSave(); go("train"); return; }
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
      var p = k.split("-"), w = +p[0], d = p[1], i = +p[2], ex = PLAN[d].ex[i], arr = ensure(w, d, i);
      while (arr.length <= s) arr.push({ kg: "", reps: "", done: false });
      var st = arr[s], row = $("set-" + k + "-" + s);
      if (!st.done) {
        /* Leere Felder mit dem Vorschlag füllen */
        var ki = row.querySelector("[data-f='kg']"), ri = row.querySelector("[data-f='reps']");
        if (ki && !ki.value && ki.placeholder && ki.placeholder !== "kg") { ki.value = ki.placeholder; st.kg = ki.value.replace(",", "."); }
        if (ri && !ri.value && ri.placeholder) { ri.value = ri.placeholder; st.reps = ri.value; }
        if (num(st.reps) == null) { toast("Erst Wiederholungen eintragen"); if (ri) ri.focus(); return; }
        st.done = true; markDate(w, d);
        startTimer(restSec(ex), ex.n);
      } else st.done = false;
      t.setAttribute("aria-pressed", String(st.done)); row.classList.toggle("done", st.done);
      updateExCount(k); updateSummary(); queueSave(); return;
    }
    if (a === "addset" || a === "delset") {
      var pk = t.dataset.k.split("-"), aw = +pk[0], ad = pk[1], ai = +pk[2], aex = PLAN[ad].ex[ai], ar = ensure(aw, ad, ai), n = setsFor(aex, aw);
      while (ar.length < n) ar.push({ kg: "", reps: "", done: false });
      if (a === "addset") ar.push({ kg: "", reps: "", done: false }); else if (ar.length > n) ar.pop();
      var el = $("ex-" + t.dataset.k), tmp = document.createElement("div");
      tmp.innerHTML = exHtml(aw, ad, ai); el.replaceWith(tmp.firstChild);
      updateSummary(); queueSave(); return;
    }
    if (a === "feel") {
      var fk = t.dataset.k, v = +t.dataset.v;
      S.feel[fk] = S.feel[fk] === v ? undefined : v;
      if (!S.feel[fk]) delete S.feel[fk];
      t.parentNode.querySelectorAll(".fchip").forEach(function (c) { c.setAttribute("aria-pressed", String(+c.dataset.v === S.feel[fk])); });
      queueSave(); return;
    }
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
    if (a === "export") {
      var json = JSON.stringify(S, null, 1);
      if (bridge) bridge.exportFile(json);
      else { var bl = new Blob([json], { type: "application/json" }), u = URL.createObjectURL(bl), l = document.createElement("a"); l.href = u; l.download = "trainingslog-" + today() + ".json"; l.click(); }
      return;
    }
    if (a === "import") { if (bridge) bridge.importFile(); else toast("Nur in der App verfügbar"); return; }
    if (a === "share") { var tx = weekText(S.week); if (bridge) bridge.shareText(tx); else if (navigator.share) navigator.share({ text: tx }); return; }
    if (a === "import-text") { importObj($("importText").value); return; }
    if (a === "reset") {
      if (!confirm("Wirklich alle Trainingsdaten löschen? Das lässt sich nicht rückgängig machen.")) return;
      var th = S.theme; S = blank(); S.theme = th; S.tab = "data"; queueSave(); flushSave(); renderData(); toast("Alle Daten gelöscht"); return;
    }
  });
  document.addEventListener("input", function (e) {
    var el = e.target;
    if (!el.dataset || !el.dataset.f) return;
    var p = el.dataset.k.split("-"), w = +p[0], d = p[1], i = +p[2], s = +el.dataset.s, arr = ensure(w, d, i);
    while (arr.length <= s) arr.push({ kg: "", reps: "", done: false });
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
  try { sysDark = bridge ? bridge.isDark() : window.matchMedia("(prefers-color-scheme: dark)").matches; } catch (e) {}
  applyTheme();
  go(S.tab && TITLES[S.tab] ? S.tab : "train");
})();
