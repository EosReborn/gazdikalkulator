(function () {
  "use strict";

  /* ---------- kis segédek ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function norm(s) {
    return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/ő/g, "o").replace(/ű/g, "u");
  }
  var toastTimer;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2800);
  }

  /* =====================================================
     MIT EHET?
     ===================================================== */
  var STATUS_LABEL = { ok: "Adható", kis: "Módjával", tilos: "Veszélyes" };
  var STATUS_ORDER = { tilos: 0, kis: 1, ok: 2 };
  var foodState = { animal: "dog", status: "all", q: "" };

  var foods = window.FOODS.map(function (r) {
    return { name: r[0], emoji: r[1], group: r[2],
      dog: { s: r[3], n: r[4] }, cat: { s: r[5], n: r[6] }, key: norm(r[0] + " " + r[2]) };
  });

  function renderFoods() {
    var list = $("#foodList");
    list.textContent = "";
    var q = norm(foodState.q.trim());
    var a = foodState.animal;
    var items = foods.filter(function (f) {
      if (foodState.status !== "all" && f[a].s !== foodState.status) return false;
      return !q || f.key.indexOf(q) !== -1;
    });
    items.sort(function (x, y) {
      return STATUS_ORDER[x[a].s] - STATUS_ORDER[y[a].s] || x.name.localeCompare(y.name, "hu");
    });
    $("#count").textContent = items.length + " találat";
    if (!items.length) {
      list.appendChild(el("li", "empty", "Nincs találat. Ha nem vagy biztos benne, inkább ne add, és kérdezd meg az állatorvosodat."));
      return;
    }
    items.forEach(function (f) {
      var d = f[a];
      var li = el("li", "food " + d.s);
      var h = el("h3");
      h.appendChild(el("span", "emoji", f.emoji));
      h.appendChild(el("span", null, f.name));
      li.appendChild(h);
      li.appendChild(el("span", "badge " + d.s, ({ ok: "🟢 ", kis: "🟡 ", tilos: "🔴 " })[d.s] + STATUS_LABEL[d.s]));
      li.appendChild(el("p", null, d.n));
      list.appendChild(li);
    });
  }
  function setAnimal(a) {
    foodState.animal = a;
    $$("#animalSeg button").forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.animal === a)); });
    renderFoods();
  }
  $("#q").addEventListener("input", function (e) { foodState.q = e.target.value; renderFoods(); });
  $$("#animalSeg button").forEach(function (b) {
    b.addEventListener("click", function () { setAnimal(b.dataset.animal); });
  });
  $$("#statusChips button").forEach(function (b) {
    b.addEventListener("click", function () {
      foodState.status = b.dataset.status;
      $$("#statusChips button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      renderFoods();
    });
  });
  $("#searchBtn").addEventListener("click", function () {
    location.hash = "#food";
    setTimeout(function () { $("#q").focus(); }, 50);
  });

  /* =====================================================
     NAPTÁR – adatok
     ===================================================== */
  var KEY = "gazdiSegedEvents.v1";
  var TYPES = [
    ["Veszettség elleni oltás", "yearly"],
    ["Kombinált oltás", "yearly"],
    ["Féregtelenítés", "3m"],
    ["Kullancs / bolha elleni szer", "monthly"],
    ["Állatorvosi kontroll", "yearly"],
    ["Szőrápolás / nyírás", "none"],
    ["Egyéb", "none"]
  ];
  var REPEAT_LABEL = { none: "", monthly: "havonta", "3m": "3 havonta", "6m": "6 havonta", yearly: "évente" };
  var REPEAT_MONTHS = { monthly: 1, "3m": 3, "6m": 6, yearly: 12 };
  var MONTHS = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];

  var events = load();
  var view = firstOfMonth(new Date());
  var miniView = firstOfMonth(new Date());
  var selected = null;     // "YYYY-MM-DD"
  var editingId = null;

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(events)); }
    catch (e) { toast("Nem sikerült menteni a böngészőbe. Használd a fájlba mentést!"); }
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function parse(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function firstOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
  function addMonths(base, n) {
    var y = base.getFullYear(), m = base.getMonth() + n;
    var last = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(base.getDate(), last));
  }
  function fmt(d) { return d.getFullYear() + ". " + MONTHS[d.getMonth()] + " " + d.getDate() + "."; }
  function today() { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }

  function occurrences(ev, from, to) {
    var start = parse(ev.date), out = [];
    var step = REPEAT_MONTHS[ev.repeat];
    if (!step) { if (start >= from && start <= to) out.push(start); return out; }
    for (var i = 0; i < 2400; i++) {
      var d = addMonths(start, i * step);
      if (d > to) break;
      if (d >= from) out.push(d);
    }
    return out;
  }
  function nextOccurrence(ev, from) {
    var start = parse(ev.date), step = REPEAT_MONTHS[ev.repeat];
    if (!step) return start >= from ? start : null;
    for (var i = 0; i < 2400; i++) {
      var d = addMonths(start, i * step);
      if (d >= from) return d;
    }
    return null;
  }
  // { "YYYY-MM-DD": [esemény, ...] } egy adott hónapra
  function monthMap(y, m) {
    var first = new Date(y, m, 1), last = new Date(y, m + 1, 0), map = {};
    events.forEach(function (ev) {
      occurrences(ev, first, last).forEach(function (d) { var k = ymd(d); (map[k] = map[k] || []).push(ev); });
    });
    return map;
  }
  function upcomingRows() {
    var t = today(), rows = [];
    events.forEach(function (ev) { var n = nextOccurrence(ev, t); if (n) rows.push({ ev: ev, d: n }); });
    rows.sort(function (a, b) { return a.d - b.d; });
    return rows;
  }

  /* =====================================================
     NAPTÁR – űrlap
     ===================================================== */
  var form = $("#evForm");
  TYPES.forEach(function (t) {
    var o = document.createElement("option"); o.value = t[0]; o.textContent = t[0];
    $("#evType").appendChild(o);
  });
  $("#evType").addEventListener("change", function () {
    var t = TYPES.filter(function (x) { return x[0] === $("#evType").value; })[0];
    if (t) $("#evRepeat").value = t[1];
  });
  function resetForm() {
    editingId = null;
    form.reset();
    $("#evRepeat").value = TYPES[0][1];
    form.date.value = selected || ymd(today());
    $("#formTitle").textContent = "Új emlékeztető";
    $("#saveBtn").textContent = "Mentés";
    $("#cancelEdit").hidden = true;
  }
  function refreshPetNames() {
    var dl = $("#petNames"); dl.textContent = "";
    var seen = {};
    events.forEach(function (e) {
      if (seen[e.pet]) return; seen[e.pet] = 1;
      var o = document.createElement("option"); o.value = e.pet; dl.appendChild(o);
    });
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var ev = {
      id: editingId || String(Date.now()) + Math.random().toString(36).slice(2, 6),
      pet: form.pet.value.trim().slice(0, 40),
      species: form.species.value === "cat" ? "cat" : "dog",
      type: form.type.value,
      date: form.date.value,
      time: form.time.value || "",
      repeat: form.repeat.value,
      note: form.note.value.trim().slice(0, 300)
    };
    if (!ev.pet || !/^\d{4}-\d{2}-\d{2}$/.test(ev.date)) return;
    if (editingId) events = events.map(function (x) { return x.id === editingId ? ev : x; });
    else events.push(ev);
    save();
    toast(editingId ? "Módosítva ✔" : "Elmentve ✔");
    view = firstOfMonth(parse(ev.date));
    selected = ev.date;
    resetForm();
    refreshAll();
  });
  $("#cancelEdit").addEventListener("click", resetForm);

  function startEdit(id) {
    var ev = events.filter(function (x) { return x.id === id; })[0];
    if (!ev) return;
    editingId = id;
    form.pet.value = ev.pet; form.species.value = ev.species; form.type.value = ev.type;
    form.date.value = ev.date; form.time.value = ev.time; form.repeat.value = ev.repeat; form.note.value = ev.note;
    $("#formTitle").textContent = "Esemény szerkesztése";
    $("#saveBtn").textContent = "Módosítás";
    $("#cancelEdit").hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function remove(id) {
    var ev = events.filter(function (x) { return x.id === id; })[0];
    if (!ev) return;
    var msg = "Törlöd ezt: " + ev.type + " (" + ev.pet + ")?" + (ev.repeat !== "none" ? " Az összes ismétlődése is törlődik." : "");
    if (!confirm(msg)) return;
    events = events.filter(function (x) { return x.id !== id; });
    save(); if (editingId === id) resetForm(); refreshAll();
  }

  function eventItem(ev, date, showDate) {
    var li = el("li");
    li.appendChild(el("div", "t", (ev.species === "cat" ? "🐱 " : "🐶 ") + ev.pet + ": " + ev.type));
    var meta = [];
    if (showDate && date) meta.push(fmt(date) + (ev.time ? " " + ev.time : ""));
    else if (ev.time) meta.push(ev.time);
    if (REPEAT_LABEL[ev.repeat]) meta.push("ismétlődik " + REPEAT_LABEL[ev.repeat]);
    var m = el("div", "meta", meta.join(" · "));
    if (showDate && date) {
      var diff = Math.round((date - today()) / 86400000);
      var tag = diff === 0 ? "ma" : diff === 1 ? "holnap" : diff + " nap múlva";
      m.appendChild(el("span", diff <= 7 ? "soon" : null, " (" + tag + ")"));
    }
    li.appendChild(m);
    if (ev.note) li.appendChild(el("div", "meta", ev.note));
    var acts = el("div", "acts");
    var be = el("button", null, "Szerkeszt"); be.type = "button"; be.addEventListener("click", function () { startEdit(ev.id); });
    var bd = el("button", null, "Töröl"); bd.type = "button"; bd.addEventListener("click", function () { remove(ev.id); });
    acts.appendChild(be); acts.appendChild(bd); li.appendChild(acts);
    return li;
  }

  /* --- nagy hónaprács --- */
  function renderGrid() {
    var y = view.getFullYear(), m = view.getMonth();
    $("#monthLabel").textContent = y + ". " + MONTHS[m];
    var grid = $("#grid"); grid.textContent = "";
    var last = new Date(y, m + 1, 0);
    var offset = (new Date(y, m, 1).getDay() + 6) % 7;
    for (var i = 0; i < offset; i++) grid.appendChild(el("div", "day blank"));
    var map = monthMap(y, m), tkey = ymd(today());
    for (var day = 1; day <= last.getDate(); day++) {
      var d = new Date(y, m, day), k = ymd(d), list = map[k] || [];
      var b = el("button", "day" + (k === tkey ? " today" : "") + (k === selected ? " sel" : "") + (list.length ? " has" : ""));
      b.type = "button";
      b.setAttribute("aria-label", fmt(d) + (list.length ? ", " + list.length + " esemény" : ""));
      b.appendChild(el("span", "n", String(day)));
      list.slice(0, 2).forEach(function (ev) { b.appendChild(el("span", "ev", ev.pet + ": " + ev.type)); });
      if (list.length > 2) b.appendChild(el("span", "more", "+" + (list.length - 2)));
      (function (key) { b.addEventListener("click", function () { selectDay(key); }); })(k);
      grid.appendChild(b);
    }
  }
  function selectDay(key) {
    selected = key;
    if (!editingId) form.date.value = key;
    renderGrid(); renderDay();
  }
  function renderDay() {
    var wrap = $("#dayDialogWrap");
    if (!selected) { wrap.hidden = true; return; }
    var d = parse(selected), items = [];
    events.forEach(function (ev) { if (occurrences(ev, d, d).length) items.push(ev); });
    $("#dayTitle").textContent = fmt(d);
    var ul = $("#dayList"); ul.textContent = "";
    if (!items.length) ul.appendChild(el("li", "meta", "Erre a napra nincs esemény. Az űrlapon felvehetsz egyet."));
    items.forEach(function (ev) { ul.appendChild(eventItem(ev, d, false)); });
    wrap.hidden = false;
  }
  function renderUpcoming() {
    var ul = $("#upcoming"); ul.textContent = "";
    var rows = upcomingRows();
    if (!rows.length) { ul.appendChild(el("li", "meta", "Még nincs esemény. Vedd fel az első oltást vagy féregtelenítést!")); return; }
    rows.slice(0, 8).forEach(function (r) { ul.appendChild(eventItem(r.ev, r.d, true)); });
  }

  /* --- kis naptár a kezdőlapon --- */
  function renderMini() {
    var y = miniView.getFullYear(), m = miniView.getMonth();
    $("#miniLabel").textContent = y + ". " + MONTHS[m];
    var grid = $("#miniGrid"); grid.textContent = "";
    var last = new Date(y, m + 1, 0);
    var offset = (new Date(y, m, 1).getDay() + 6) % 7;
    for (var i = 0; i < offset; i++) grid.appendChild(el("span"));
    var map = monthMap(y, m), tkey = ymd(today());
    for (var day = 1; day <= last.getDate(); day++) {
      var k = ymd(new Date(y, m, day));
      var b = el("button", (k === tkey ? "today " : "") + (map[k] ? "has" : ""), String(day));
      b.type = "button";
      b.setAttribute("aria-label", fmt(new Date(y, m, day)) + (map[k] ? ", van esemény" : ""));
      (function (key) { b.addEventListener("click", function () { selected = key; view = firstOfMonth(parse(key)); location.hash = "#cal"; }); })(k);
      grid.appendChild(b);
    }
    var ul = $("#miniUpcoming"); ul.textContent = "";
    var rows = upcomingRows().slice(0, 3);
    if (!rows.length) ul.appendChild(el("li", null, "Még nincs emlékeztető. Add hozzá az első oltást!"));
    rows.forEach(function (r) {
      var li = el("li");
      li.appendChild(el("span", "paw", r.ev.species === "cat" ? "🐱" : "🐶"));
      var t = el("div", "rt");
      t.appendChild(el("b", null, r.ev.type + " – " + r.ev.pet));
      t.appendChild(el("span", null, fmt(r.d)));
      li.appendChild(t);
      li.appendChild(el("span", "bell", "🔔"));
      ul.appendChild(li);
    });
  }
  $("#miniPrev").addEventListener("click", function () { miniView = new Date(miniView.getFullYear(), miniView.getMonth() - 1, 1); renderMini(); });
  $("#miniNext").addEventListener("click", function () { miniView = new Date(miniView.getFullYear(), miniView.getMonth() + 1, 1); renderMini(); });

  function refreshAll() { refreshPetNames(); renderGrid(); renderDay(); renderUpcoming(); renderMini(); }

  $("#prev").addEventListener("click", function () { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); renderGrid(); });
  $("#next").addEventListener("click", function () { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); renderGrid(); });
  $("#today").addEventListener("click", function () { var t = today(); view = firstOfMonth(t); selectDay(ymd(t)); });

  /* --- export / import --- */
  function download(name, mime, text) {
    var blob = new Blob([text], { type: mime });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  $("#exportJson").addEventListener("click", function () {
    if (!events.length) return toast("Nincs mit menteni.");
    download("gondozo-mentes.json", "application/json", JSON.stringify(events, null, 2));
  });
  $("#importJsonBtn").addEventListener("click", function () { $("#importJson").click(); });
  $("#importJson").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var arr = JSON.parse(r.result), added = 0;
        if (!Array.isArray(arr)) throw new Error("bad");
        arr.forEach(function (x) {
          if (!x || typeof x.pet !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return;
          var ev = {
            id: String(Date.now()) + Math.random().toString(36).slice(2, 6),
            pet: x.pet.slice(0, 40), species: x.species === "cat" ? "cat" : "dog",
            type: String(x.type || "Egyéb").slice(0, 60),
            date: x.date, time: /^\d{2}:\d{2}$/.test(x.time || "") ? x.time : "",
            repeat: REPEAT_MONTHS[x.repeat] ? x.repeat : "none",
            note: String(x.note || "").slice(0, 300)
          };
          var dup = events.some(function (o) { return o.pet === ev.pet && o.type === ev.type && o.date === ev.date && o.time === ev.time; });
          if (!dup) { events.push(ev); added++; }
        });
        save(); refreshAll(); toast(added + " esemény betöltve ✔");
      } catch (err) { toast("Ez a fájl nem olvasható be."); }
      e.target.value = "";
    };
    r.readAsText(f);
  });

  function icsEsc(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
  function fold(line) {
    var out = [], s = line;
    while (s.length > 70) { out.push(s.slice(0, 70)); s = " " + s.slice(70); }
    out.push(s); return out.join("\r\n");
  }
  function stamp() {
    var n = new Date();
    return n.getUTCFullYear() + pad(n.getUTCMonth() + 1) + pad(n.getUTCDate()) + "T" +
      pad(n.getUTCHours()) + pad(n.getUTCMinutes()) + pad(n.getUTCSeconds()) + "Z";
  }
  $("#exportIcs").addEventListener("click", function () {
    if (!events.length) return toast("Előbb vegyél fel egy eseményt.");
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kutya es Macska Gondozo//HU", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Kutya & Macska Gondozó"];
    events.forEach(function (ev) {
      var d = ev.date.replace(/-/g, "");
      var summary = (ev.species === "cat" ? "🐱 " : "🐶 ") + ev.pet + ": " + ev.type;
      L.push("BEGIN:VEVENT", "UID:" + ev.id + "@gondozo.local", "DTSTAMP:" + stamp());
      if (ev.time) {
        var end = new Date(parse(ev.date)); end.setHours(+ev.time.slice(0, 2) + 1, +ev.time.slice(3, 5));
        L.push("DTSTART:" + d + "T" + ev.time.replace(":", "") + "00");
        L.push("DTEND:" + end.getFullYear() + pad(end.getMonth() + 1) + pad(end.getDate()) + "T" + pad(end.getHours()) + pad(end.getMinutes()) + "00");
      } else {
        var nx = new Date(parse(ev.date)); nx.setDate(nx.getDate() + 1);
        L.push("DTSTART;VALUE=DATE:" + d, "DTEND;VALUE=DATE:" + nx.getFullYear() + pad(nx.getMonth() + 1) + pad(nx.getDate()));
      }
      L.push("SUMMARY:" + icsEsc(summary));
      if (ev.note) L.push("DESCRIPTION:" + icsEsc(ev.note));
      if (ev.repeat === "yearly") L.push("RRULE:FREQ=YEARLY");
      else if (REPEAT_MONTHS[ev.repeat]) L.push("RRULE:FREQ=MONTHLY;INTERVAL=" + REPEAT_MONTHS[ev.repeat]);
      L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(summary), "TRIGGER:-P1D", "END:VALARM", "END:VEVENT");
    });
    L.push("END:VCALENDAR");
    download("gondozo-naptar.ics", "text/calendar", L.map(fold).join("\r\n") + "\r\n");
    toast("Nyisd meg a letöltött fájlt, és add hozzá a naptáradhoz.");
  });

  /* =====================================================
     OLDALVÁLTÁS (hash alapú)
     ===================================================== */
  var VIEWS = ["home", "food", "health", "cal", "tips"];
  function route() {
    var h = (location.hash || "#home").slice(1);
    var focusForm = false;
    if (h === "food-dog" || h === "food-cat") { setAnimal(h === "food-cat" ? "cat" : "dog"); h = "food"; }
    if (h === "cal-new") { h = "cal"; focusForm = true; }
    if (VIEWS.indexOf(h) === -1) h = "home";
    VIEWS.forEach(function (v) { $("#view-" + v).hidden = v !== h; });
    $$("#nav a").forEach(function (a) {
      if (a.dataset.view === h) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (h === "cal") { renderGrid(); renderDay(); }
    if (h === "home") renderMini();
    if (focusForm) { form.pet.focus({ preventScroll: true }); form.scrollIntoView({ block: "center" }); }
    else window.scrollTo(0, 0);
    document.title = (h === "home" ? "" : ({ food: "Mit ehet? – ", health: "Egészség & Oltások – ", cal: "Naptár – ", tips: "Tippek – " })[h]) + "Kutya & Macska Gondozó";
  }
  window.addEventListener("hashchange", route);

  /* ---------- indulás ---------- */
  renderFoods();
  resetForm();
  refreshAll();
  route();
})();
