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
  var SVGNS_ICON = "http://www.w3.org/2000/svg";
  var SP = { dog: "Kutya", cat: "Macska" };
  function icon(name) {
    var svg = document.createElementNS(SVGNS_ICON, "svg");
    svg.setAttribute("class", "ic"); svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS(SVGNS_ICON, "use");
    use.setAttribute("href", "#i-" + name); svg.appendChild(use);
    return svg;
  }
  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)");
  // a szövegben lévő számok 0-ról a végértékig "futnak" (csökkentett mozgásnál azonnal a végérték látszik)
  function countUp(node, final) {
    node.textContent = final;
    if (REDUCED.matches) return;
    var nums = final.match(/\d+/g);
    if (!nums) return;
    var parts = final.split(/\d+/), targets = nums.map(Number), t0 = null, dur = 850;
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 3), out = parts[0];
      targets.forEach(function (n, i) { out += Math.round(n * e) + parts[i + 1]; });
      node.textContent = out;
      if (k < 1) requestAnimationFrame(frame);
    }
    node.textContent = final.replace(/\d+/g, "0");
    requestAnimationFrame(frame);
  }
  // a gomb rövid időre pipát mutat mentés után
  function flashOk(btn, text) {
    if (!btn || btn.dataset.busy) return;
    btn.dataset.busy = "1";
    var old = btn.innerHTML;
    btn.disabled = true; btn.classList.add("ok-flash");
    btn.textContent = ""; btn.appendChild(icon("check")); btn.appendChild(document.createTextNode(text || "Mentve"));
    setTimeout(function () {
      btn.innerHTML = old; btn.disabled = false; btn.classList.remove("ok-flash"); delete btn.dataset.busy;
    }, 1100);
  }
  // törléskor a sor összecsukódik, utána hajtódik végre a törlés
  function collapseRow(row, done) {
    if (!row || REDUCED.matches) { done(); return; }
    row.style.maxHeight = row.offsetHeight + "px";
    void row.offsetHeight;
    row.classList.add("removing");
    setTimeout(done, 280);
  }
  var toastTimer;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2800);
  }

  /* =====================================================
     MIT EHET? ÉS MÉRGEZŐ NÖVÉNYEK (közös böngésző)
     ===================================================== */
  var STATUS_ORDER = { tilos: 0, kis: 1, ok: 2 };

  function makeBrowser(data, cfg, sel) {
    var rows = data.map(function (r) {
      return { name: r[0], emoji: r[1], group: r[2],
        dog: { s: r[3], n: r[4] }, cat: { s: r[5], n: r[6] }, key: norm(r[0] + " " + r[2]) };
    });
    var st = { animal: "dog", status: "all", q: "", group: "", all: false };
    var groups = [];
    rows.forEach(function (r) { if (groups.indexOf(r.group) === -1) groups.push(r.group); });
    groups.sort(function (a, b) { return a.localeCompare(b, "hu"); });
    var gsel = $(sel.group);
    var o0 = document.createElement("option"); o0.value = ""; o0.textContent = "Minden kategória"; gsel.appendChild(o0);
    groups.forEach(function (g) { var o = document.createElement("option"); o.value = g; o.textContent = g; gsel.appendChild(o); });

    function render() {
      var list = $(sel.list); list.textContent = "";
      var q = norm(st.q.trim()), a = st.animal;
      var filtered = st.status !== "all" || !!st.group || !!q;
      var popularMode = !filtered && !st.all && !!cfg.popular;
      var items;
      if (popularMode) {
        items = cfg.popular.map(function (n) { return rows.filter(function (r) { return r.name === n; })[0]; }).filter(Boolean);
      } else {
        items = rows.filter(function (f) {
          if (st.status !== "all" && f[a].s !== st.status) return false;
          if (st.group && f.group !== st.group) return false;
          return !q || f.key.indexOf(q) !== -1;
        });
        items.sort(function (x, y) {
          return STATUS_ORDER[x[a].s] - STATUS_ORDER[y[a].s] || x.name.localeCompare(y.name, "hu");
        });
      }
      $(sel.count).textContent = popularMode ? "Gyakori kérdések" : items.length + " találat";
      var more = $(sel.more);
      more.hidden = filtered || !cfg.popular;
      more.textContent = popularMode ? "Mind a " + rows.length + " megjelenítése" : "Vissza a gyakori kérdésekhez";
      if (!items.length) { list.appendChild(el("li", "empty", cfg.empty)); return; }
      items.forEach(function (f) {
        var d = f[a];
        var li = el("li", "frow " + d.s);
        li.appendChild(el("span", "emoji", f.emoji));
        var body = el("div", "fbody");
        var head = el("div", "fhead");
        head.appendChild(el("strong", "fname", f.name));
        var bd = el("span", "badge " + d.s);
        bd.appendChild(el("i", "sdot " + d.s));
        bd.appendChild(document.createTextNode(cfg.labels[d.s]));
        var right = el("span", "fright"); right.appendChild(bd);
        var sh = el("button", "shbtn"); sh.type = "button"; sh.appendChild(icon("share"));
        sh.title = "Megosztás"; sh.setAttribute("aria-label", "Megosztás: " + f.name);
        sh.addEventListener("click", function () { shareItem(cfg.slug, a, f, d, cfg.labels); });
        right.appendChild(sh); head.appendChild(right);
        body.appendChild(head);
        body.appendChild(el("p", null, d.n));
        li.appendChild(body);
        list.appendChild(li);
      });
    }
    function setAnimal(a) {
      st.animal = a;
      $$(sel.seg + " button").forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.animal === a)); });
      render();
    }
    $(sel.q).addEventListener("input", function (e) { st.q = e.target.value; render(); });
    gsel.addEventListener("change", function () { st.group = gsel.value; render(); });
    $(sel.more).addEventListener("click", function () { st.all = !st.all; render(); });
    $$(sel.seg + " button").forEach(function (b) { b.addEventListener("click", function () { setAnimal(b.dataset.animal); }); });
    $$(sel.chips + " button").forEach(function (b) {
      b.addEventListener("click", function () {
        st.status = b.dataset.status;
        $$(sel.chips + " button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        render();
      });
    });
    function setQuery(q) {
      st.q = q; st.status = "all"; st.group = ""; st.all = false;
      $(sel.q).value = q; gsel.value = "";
      $$(sel.chips + " button").forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.status === "all")); });
      render();
    }
    render();
    return { setAnimal: setAnimal, setQuery: setQuery, rows: rows, labels: cfg.labels, focus: function () { $(sel.q).focus(); } };
  }

  var foodBrowser = makeBrowser(window.FOODS, {
    labels: { ok: "Adható", kis: "Módjával", tilos: "Veszélyes" },
    slug: "food",
    popular: ["Csokoládé", "Szőlő és mazsola", "Vöröshagyma", "Fokhagyma", "Xilit (nyírfacukor)", "Avokádó", "Főtt csont (csirke, sertés)",
      "Sárgarépa", "Alma (mag nélkül)", "Főtt csirkehús", "Főtt tojás", "Tej", "Sajt", "Banán", "Natúr joghurt"],
    empty: "Nincs találat. Ha nem vagy biztos benne, inkább ne add, és kérdezd meg az állatorvosodat."
  }, { q: "#q", seg: "#animalSeg", chips: "#statusChips", list: "#foodList", count: "#count", group: "#groupSel", more: "#foodMore" });

  var plantBrowser = makeBrowser(window.PLANTS, {
    labels: { ok: "Nem mérgező", kis: "Enyhén mérgező", tilos: "Mérgező" },
    slug: "plants",
    popular: ["Liliom (Lilium, nap-liliom)", "Leander (oleander)", "Aloé vera", "Filodendron, monstera", "Aranyliána (Pothos)",
      "Mikulásvirág (Poinsettia)", "Tulipán", "Nárcisz", "Azálea, rododendron", "Szágópálma (Cycas)", "Karácsonyfa (fenyő)",
      "Rózsa", "Orchidea (Phalaenopsis)", "Zöldike (Chlorophytum)", "Macskafű, macskamenta"],
    empty: "Nincs találat. Ha nem vagy biztos a növényben, kezeld mérgezőnek, és kérdezd meg az állatorvosodat."
  }, { q: "#pq", seg: "#pAnimalSeg", chips: "#pStatusChips", list: "#plantList", count: "#pCount", group: "#pGroupSel", more: "#plantMore" });

  $("#searchBtn").addEventListener("click", function () { openQs(); });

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

  /* --- állatprofilok --- */
  var PKEY = "gazdiSegedPets.v1";
  var COLORS = ["#e8743b", "#3b8fe8", "#2fa56a", "#a05fd0", "#d6a21e", "#d6477a", "#2fa7b8", "#7a8a3b"];
  var pets = loadPets();
  var petFilter = null;    // állat neve, ha szűrünk
  var editingPet = null;   // szerkesztett állat id-je
  function uid() { return String(Date.now()) + Math.random().toString(36).slice(2, 6); }
  function loadPets() {
    try { var a = JSON.parse(localStorage.getItem(PKEY) || "[]"); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function savePets() { try { localStorage.setItem(PKEY, JSON.stringify(pets)); } catch (e) {} }
  function petByName(n) {
    n = String(n).trim().toLowerCase();
    return pets.filter(function (p) { return p.name.toLowerCase() === n; })[0];
  }
  function ensurePet(name, species) {
    var p = petByName(name);
    if (!p) {
      p = { id: uid(), name: name.trim(), species: species === "cat" ? "cat" : "dog", breed: "", chip: "", birth: "", color: COLORS[pets.length % COLORS.length] };
      pets.push(p); savePets();
    }
    return p;
  }
  function petColor(ev) { var p = petByName(ev.pet); return p ? p.color : "#e8743b"; }
  function visible(ev) { return !petFilter || ev.pet === petFilter; }
  function ageText(birth) {
    if (!birth) return "";
    var b = parse(birth), t = today();
    var months = (t.getFullYear() - b.getFullYear()) * 12 + t.getMonth() - b.getMonth() - (t.getDate() < b.getDate() ? 1 : 0);
    if (months < 0) return "";
    return months < 12 ? months + " hónapos" : Math.floor(months / 12) + " éves";
  }
  // a korábban csak névvel felvett eseményekhez létrehozzuk az állatprofilt
  events.forEach(function (ev) { if (ev && ev.pet) ensurePet(ev.pet, ev.species); });

  /* --- testsúly-adatok --- */
  var WKEY = "gondozoWeights.v1";
  var weights = loadWeights();
  function loadWeights() {
    try {
      var a = JSON.parse(localStorage.getItem(WKEY) || "[]");
      return Array.isArray(a) ? a.filter(function (x) {
        return x && typeof x.pet === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && isFinite(x.kg);
      }) : [];
    } catch (e) { return []; }
  }
  function saveWeights() {
    try { localStorage.setItem(WKEY, JSON.stringify(weights)); }
    catch (e) { toast("Nem sikerült menteni a böngészőbe. Használd a fájlba mentést!"); }
  }
  function weightsOf(name) {
    return weights.filter(function (w) { return w.pet === name; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function setWeight(name, date, kg) {
    weights = weights.filter(function (w) { return !(w.pet === name && w.date === date); });
    weights.push({ pet: name, date: date, kg: kg });
    saveWeights();
  }

  /* --- oltási könyv bejegyzések --- */
  var RKEY = "gazdikuckoRecords.v1";
  var records = loadRecords();
  function loadRecords() {
    try {
      var a = JSON.parse(localStorage.getItem(RKEY) || "[]");
      return Array.isArray(a) ? a.filter(function (x) {
        return x && typeof x.pet === "string" && typeof x.type === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.date);
      }) : [];
    } catch (e) { return []; }
  }
  function saveRecords() {
    try { localStorage.setItem(RKEY, JSON.stringify(records)); }
    catch (e) { toast("Nem sikerült menteni a böngészőbe. Használd a fájlba mentést!"); }
  }
  function recordsOf(name) {
    return records.filter(function (r) { return r.pet === name; })
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }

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
  function monthMap(y, m, all) {
    var first = new Date(y, m, 1), last = new Date(y, m + 1, 0), map = {};
    events.forEach(function (ev) {
      if (!all && !visible(ev)) return;
      occurrences(ev, first, last).forEach(function (d) { var k = ymd(d); (map[k] = map[k] || []).push(ev); });
    });
    return map;
  }
  function upcomingRows(all) {
    var t = today(), rows = [];
    events.forEach(function (ev) { if (!all && !visible(ev)) return; var n = nextOccurrence(ev, t); if (n) rows.push({ ev: ev, d: n }); });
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
    if ($("#saveBtn").disabled) return;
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
    var pp = ensurePet(ev.pet, ev.species); ev.pet = pp.name; ev.species = pp.species;
    if (editingId) events = events.map(function (x) { return x.id === editingId ? ev : x; });
    else events.push(ev);
    save();
    toast(editingId ? "Módosítva ✔" : "Elmentve ✔");
    view = firstOfMonth(parse(ev.date));
    selected = ev.date;
    flashOk($("#saveBtn"));
    setTimeout(closeDrawer, 480);
    refreshAll();
  });
  $("#cancelEdit").addEventListener("click", function () { closeDrawer(); });

  function startEdit(id) {
    var ev = events.filter(function (x) { return x.id === id; })[0];
    if (!ev) return;
    editingId = id;
    form.pet.value = ev.pet; form.species.value = ev.species; form.type.value = ev.type;
    form.date.value = ev.date; form.time.value = ev.time; form.repeat.value = ev.repeat; form.note.value = ev.note;
    $("#formTitle").textContent = "Esemény szerkesztése";
    $("#saveBtn").textContent = "Módosítás";
    openDrawer();
  }
  function remove(id, row) {
    var ev = events.filter(function (x) { return x.id === id; })[0];
    if (!ev) return;
    var msg = "Törlöd ezt: " + ev.type + " (" + ev.pet + ")?" + (ev.repeat !== "none" ? " Az összes ismétlődése is törlődik." : "");
    if (!confirm(msg)) return;
    collapseRow(row, function () {
      events = events.filter(function (x) { return x.id !== id; });
      save(); if (editingId === id) resetForm(); refreshAll();
    });
  }

  function eventItem(ev, date, showDate) {
    var li = el("li");
    var tt = el("div", "t");
    var dot = el("i", "dot"); dot.style.setProperty("--pc", petColor(ev));
    tt.appendChild(dot);
    tt.appendChild(document.createTextNode(ev.pet + ": " + ev.type));
    li.appendChild(tt);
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
    var bdn = el("button", null, "Elvégezve"); bdn.type = "button";
    bdn.title = "Bejegyzés az oltási könyvbe";
    bdn.addEventListener("click", function () { openRecForm({ pet: ev.pet, type: ev.type, date: date ? ymd(date) : ev.date }); });
    var be = el("button", null, "Szerkesztés"); be.type = "button"; be.addEventListener("click", function () { startEdit(ev.id); });
    var bd = el("button", null, "Törlés"); bd.type = "button"; bd.addEventListener("click", function (e) { remove(ev.id, e.currentTarget.closest("li")); });
    acts.appendChild(bdn); acts.appendChild(be); acts.appendChild(bd); li.appendChild(acts);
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
      list.slice(0, 2).forEach(function (ev) {
        var s = el("span", "ev", ev.pet + ": " + ev.type); s.style.setProperty("--pc", petColor(ev)); b.appendChild(s);
      });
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
    events.forEach(function (ev) { if (visible(ev) && occurrences(ev, d, d).length) items.push(ev); });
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
    var map = monthMap(y, m, true), tkey = ymd(today());
    for (var day = 1; day <= last.getDate(); day++) {
      var k = ymd(new Date(y, m, day));
      var b = el("button", (k === tkey ? "today " : "") + (map[k] ? "has" : ""), String(day));
      b.type = "button";
      b.setAttribute("aria-label", fmt(new Date(y, m, day)) + (map[k] ? ", van esemény" : ""));
      (function (key) { b.addEventListener("click", function () { selected = key; view = firstOfMonth(parse(key)); location.hash = "#cal"; }); })(k);
      grid.appendChild(b);
    }
    var ul = $("#miniUpcoming"); ul.textContent = "";
    var rows = upcomingRows(true).slice(0, 3);
    if (!rows.length) ul.appendChild(el("li", null, "Még nincs emlékeztető. Add hozzá az első oltást!"));
    rows.forEach(function (r) {
      var li = el("li");
      var pd = el("i", "dot"); pd.style.setProperty("--pc", petColor(r.ev)); li.appendChild(pd);
      var t = el("div", "rt");
      t.appendChild(el("b", null, r.ev.type + " – " + r.ev.pet));
      t.appendChild(el("span", null, fmt(r.d)));
      li.appendChild(t);
      var bl = el("span", "bell"); bl.appendChild(icon("bell")); li.appendChild(bl);
      ul.appendChild(li);
    });
  }
  $("#miniPrev").addEventListener("click", function () { miniView = new Date(miniView.getFullYear(), miniView.getMonth() - 1, 1); renderMini(); });
  $("#miniNext").addEventListener("click", function () { miniView = new Date(miniView.getFullYear(), miniView.getMonth() + 1, 1); renderMini(); });

  function refreshAll() { refreshPetNames(); renderPets(); refreshPlanPets(); refreshToolPets(); renderWeights(); renderGrid(); renderDay(); renderUpcoming(); renderMini(); renderAgenda(); renderDash(); refreshRecPets(); renderRecord(); }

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
    if (!events.length && !pets.length && !weights.length) return toast("Nincs mit menteni.");
    download("gazdikucko-mentes.json", "application/json", JSON.stringify({ version: 4, pets: pets, events: events, weights: weights, records: records }, null, 2));
  });
  $("#importJsonBtn").addEventListener("click", function () { $("#importJson").click(); });
  $("#importJson").addEventListener("change", function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var data = JSON.parse(r.result), added = 0;
        // régi formátum: csak események tömbje; új: { pets, events }
        var arr = Array.isArray(data) ? data : data && data.events;
        if (!Array.isArray(arr)) throw new Error("bad");
        if (data && Array.isArray(data.pets)) {
          data.pets.forEach(function (x) {
            if (!x || typeof x.name !== "string" || !x.name.trim() || petByName(x.name)) return;
            pets.push({ id: uid(), name: x.name.trim().slice(0, 40), species: x.species === "cat" ? "cat" : "dog",
              breed: String(x.breed || "").slice(0, 40), chip: cleanChip(x.chip), birth: /^\d{4}-\d{2}-\d{2}$/.test(x.birth || "") ? x.birth : "",
              color: COLORS[pets.length % COLORS.length] });
          });
          savePets();
        }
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
          if (!dup) { ensurePet(ev.pet, ev.species); events.push(ev); added++; }
        });
        if (data && Array.isArray(data.weights)) {
          data.weights.forEach(function (x) {
            if (!x || typeof x.pet !== "string" || !petByName(x.pet) || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return;
            var kg = parseFloat(x.kg);
            if (kg >= 0.05 && kg <= 150) setWeight(petByName(x.pet).name, x.date, Math.round(kg * 100) / 100);
          });
        }
        if (data && Array.isArray(data.records)) {
          data.records.forEach(function (x) {
            if (!x || typeof x.pet !== "string" || !petByName(x.pet) || typeof x.type !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return;
            var r = { id: uid(), pet: petByName(x.pet).name, type: x.type.slice(0, 60), date: x.date,
              product: String(x.product || "").slice(0, 80), batch: String(x.batch || "").slice(0, 40), vet: String(x.vet || "").slice(0, 60),
              next: /^\d{4}-\d{2}-\d{2}$/.test(x.next || "") ? x.next : "", note: String(x.note || "").slice(0, 200) };
            var dup = records.some(function (o) { return o.pet === r.pet && o.type === r.type && o.date === r.date && o.product === r.product; });
            if (!dup) records.push(r);
          });
          saveRecords();
        }
        save(); refreshAll(); toast(added + " esemény betöltve ✔");
      } catch (err) { toast("Ez a fájl nem olvasható be."); }
      e.target.value = "";
    };
    r.readAsText(f);
  });

  function icsEsc(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
  function fold(line) {
    // az iCalendar szabvány szerint egy sor legfeljebb 75 BÁJT (nem karakter); a folytatósor szóközzel kezdődik
    var out = [], cur = "", bytes = 0, limit = 75;
    for (var i = 0; i < line.length; i++) {
      var c = line.charCodeAt(i), ch = line.charAt(i), n;
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < line.length) { ch += line.charAt(++i); n = 4; }
      else n = c < 0x80 ? 1 : c < 0x800 ? 2 : 3;
      if (bytes + n > limit) { out.push(cur); cur = " "; bytes = 1; limit = 75; }
      cur += ch; bytes += n;
    }
    out.push(cur); return out.join("\r\n");
  }
  // Hónap végi (29–31.) és szökőnapi ismétlődést az iCalendar RRULE másképp kezeli, mint az oldal naptára
  // (ott a rövidebb hónap utolsó napjára esik), ezért ezeket konkrét előfordulásokra bontjuk.
  function needsExpand(ev) {
    var step = REPEAT_MONTHS[ev.repeat], s = parse(ev.date);
    if (!step) return false;
    return step < 12 ? s.getDate() >= 29 : (s.getMonth() === 1 && s.getDate() === 29);
  }
  function stamp() {
    var n = new Date();
    return n.getUTCFullYear() + pad(n.getUTCMonth() + 1) + pad(n.getUTCDate()) + "T" +
      pad(n.getUTCHours()) + pad(n.getUTCMinutes()) + pad(n.getUTCSeconds()) + "Z";
  }
  $("#exportIcs").addEventListener("click", function () {
    if (!events.length) return toast("Előbb vegyél fel egy eseményt.");
    var L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GazdiKucko//HU", "CALSCALE:GREGORIAN", "X-WR-CALNAME:GazdiKuckó"];
    var t0 = today(), horizon = new Date(t0.getFullYear() + 2, t0.getMonth(), t0.getDate());
    function pushEvent(ev, dateStr, uid, rrule) {
      var d = dateStr.replace(/-/g, "");
      var summary = ev.pet + ": " + ev.type;
      L.push("BEGIN:VEVENT", "UID:" + uid + "@gazdikucko.hu", "DTSTAMP:" + stamp());
      if (ev.time) {
        var end = new Date(parse(dateStr)); end.setHours(+ev.time.slice(0, 2) + 1, +ev.time.slice(3, 5));
        L.push("DTSTART:" + d + "T" + ev.time.replace(":", "") + "00");
        L.push("DTEND:" + end.getFullYear() + pad(end.getMonth() + 1) + pad(end.getDate()) + "T" + pad(end.getHours()) + pad(end.getMinutes()) + "00");
      } else {
        var nx = new Date(parse(dateStr)); nx.setDate(nx.getDate() + 1);
        L.push("DTSTART;VALUE=DATE:" + d, "DTEND;VALUE=DATE:" + nx.getFullYear() + pad(nx.getMonth() + 1) + pad(nx.getDate()));
      }
      L.push("SUMMARY:" + icsEsc(summary));
      if (ev.note) L.push("DESCRIPTION:" + icsEsc(ev.note));
      if (rrule) L.push(rrule);
      L.push("BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + icsEsc(summary), "TRIGGER:-P1D", "END:VALARM", "END:VEVENT");
    }
    var expanded = 0;
    events.forEach(function (ev) {
      if (needsExpand(ev)) {
        expanded++;
        occurrences(ev, t0, horizon).forEach(function (d) { var k = ymd(d); pushEvent(ev, k, ev.id + "-" + k.replace(/-/g, ""), ""); });
      } else if (ev.repeat === "yearly") pushEvent(ev, ev.date, ev.id, "RRULE:FREQ=YEARLY");
      else if (REPEAT_MONTHS[ev.repeat]) pushEvent(ev, ev.date, ev.id, "RRULE:FREQ=MONTHLY;INTERVAL=" + REPEAT_MONTHS[ev.repeat]);
      else pushEvent(ev, ev.date, ev.id, "");
    });
    L.push("END:VCALENDAR");
    download("gazdikucko-naptar.ics", "text/calendar", L.map(fold).join("\r\n") + "\r\n");
    toast(expanded ? "Nyisd meg a letöltött fájlt. A hónap végi ismétlődések a következő 2 évre kerültek be." : "Nyisd meg a letöltött fájlt, és add hozzá a naptáradhoz.");
  });

  /* =====================================================
     NAPTÁR: új esemény lap, lista nézet, lapozás húzással
     ===================================================== */
  var prefillPet = null;
  var drawer = $("#evDrawer");
  var lastFocus = null;
  function trapFocus(container, e) {
    if (e.key !== "Tab") return;
    var f = $$("a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex='-1'])", container)
      .filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function openDrawer() {
    lastFocus = document.activeElement;
    drawer.hidden = false;
    document.documentElement.classList.add("lock");
    setTimeout(function () { (form.pet.value ? form.date : form.pet).focus(); }, 30);
  }
  function closeDrawer() {
    drawer.hidden = true;
    document.documentElement.classList.remove("lock");
    resetForm();
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  drawer.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeDrawer(); });
  drawer.addEventListener("keydown", function (e) { trapFocus($(".drawer-panel", drawer), e); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !drawer.hidden) closeDrawer(); });
  $("#newEvBtn").addEventListener("click", function () {
    resetForm();
    form.date.value = selected || ymd(today());
    openDrawer();
  });
  $("#dayAdd").addEventListener("click", function () {
    resetForm();
    if (selected) form.date.value = selected;
    openDrawer();
  });

  var calMode = window.innerWidth <= 800 ? "list" : "month";
  function setCalMode(m) {
    calMode = m;
    $("#monthView").hidden = m !== "month";
    $("#agendaView").hidden = m !== "list";
    $$("#calMode button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.mode === m)); });
    if (m === "list") renderAgenda();
  }
  $$("#calMode button").forEach(function (b) { b.addEventListener("click", function () { setCalMode(b.dataset.mode); }); });

  var WD_SHORT = ["V", "H", "K", "Sze", "Cs", "P", "Szo"];
  function renderAgenda() {
    var box = $("#agendaList");
    box.textContent = "";
    var t = today(), end = new Date(t.getFullYear() + 1, t.getMonth(), t.getDate()), rows = [];
    events.forEach(function (ev) {
      if (!visible(ev)) return;
      occurrences(ev, t, end).forEach(function (d) { rows.push({ ev: ev, d: d }); });
    });
    rows.sort(function (a, b) { return (a.d - b.d) || String(a.ev.time).localeCompare(String(b.ev.time)); });
    if (!rows.length) {
      box.appendChild(el("p", "muted", "Nincs közelgő esemény. Az „Új esemény” gombbal veheted fel az első oltást vagy féregtelenítést."));
      return;
    }
    var cur = "", ul = null;
    rows.slice(0, 150).forEach(function (r) {
      var mk = r.d.getFullYear() + ". " + MONTHS[r.d.getMonth()];
      if (mk !== cur) { cur = mk; box.appendChild(el("h2", "ag-month", mk)); ul = el("ul", "agenda"); box.appendChild(ul); }
      var li = el("li", "ag-row");
      var diff = Math.round((r.d - t) / 86400000);
      if (diff <= 7) li.className += " soon";
      var chip = el("div", "ag-date");
      chip.appendChild(el("b", null, String(r.d.getDate())));
      chip.appendChild(el("span", null, diff === 0 ? "ma" : diff === 1 ? "holnap" : WD_SHORT[r.d.getDay()]));
      var body = el("div", "ag-body");
      var tmp = eventItem(r.ev, r.d, false);
      while (tmp.firstChild) body.appendChild(tmp.firstChild);
      li.appendChild(chip); li.appendChild(body); ul.appendChild(li);
    });
  }

  // hónapváltás ujjal húzva
  (function () {
    var sx = null, sy = null, g = $("#grid");
    g.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    g.addEventListener("touchend", function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        view = new Date(view.getFullYear(), view.getMonth() + (dx < 0 ? 1 : -1), 1);
        renderGrid();
      }
    }, { passive: true });
  })();

  /* =====================================================
     ÁLLATOK (profilok, szűrés)
     ===================================================== */
  var petForm = $("#petForm");
  function cleanChip(v) { return String(v || "").replace(/[^0-9 ]/g, "").trim().slice(0, 20); }
  function renderPets() {
    var ul = $("#petList"); ul.textContent = "";
    $("#petEmpty").hidden = pets.length > 0;
    $("#petHint").hidden = pets.length < 2;
    pets.forEach(function (p) {
      var li = el("li", "pet");
      var chip = el("button", "pchip");
      chip.type = "button";
      chip.style.setProperty("--pc", p.color);
      chip.setAttribute("aria-pressed", String(petFilter === p.name));
      chip.appendChild(el("i", "dot"));
      var age = ageText(p.birth);
      chip.appendChild(el("span", null, p.name + " · " + SP[p.species] + (age ? ", " + age : "")));
      chip.addEventListener("click", function () {
        petFilter = petFilter === p.name ? null : p.name;
        renderPets(); renderGrid(); renderDay(); renderUpcoming();
      });
      var plan = el("button", "mini-act"); plan.appendChild(icon("clipboard")); plan.type = "button";
      plan.title = "Oltási terv"; plan.setAttribute("aria-label", p.name + " oltási terve");
      plan.addEventListener("click", function () { openPlanFor(p); });
      var edit = el("button", "mini-act"); edit.appendChild(icon("edit")); edit.type = "button";
      edit.title = "Szerkesztés"; edit.setAttribute("aria-label", p.name + " szerkesztése");
      edit.addEventListener("click", function () { openPetForm(p); });
      var wb = el("button", "mini-act"); wb.appendChild(icon("scale")); wb.type = "button";
      wb.title = "Testsúly"; wb.setAttribute("aria-label", p.name + " testsúlya");
      wb.addEventListener("click", function () { openWeightFor(p); });
      var rb = el("button", "mini-act"); rb.appendChild(icon("book")); rb.type = "button";
      rb.title = "Oltási könyv"; rb.setAttribute("aria-label", p.name + " oltási könyve");
      rb.addEventListener("click", function () { openRecordFor(p); });
      li.appendChild(chip); li.appendChild(plan); li.appendChild(rb); li.appendChild(wb); li.appendChild(edit);
      ul.appendChild(li);
    });
  }
  function openPetForm(p) {
    editingPet = p ? p.id : null;
    petForm.reset();
    if (p) { petForm.name.value = p.name; petForm.species.value = p.species; petForm.birth.value = p.birth || ""; petForm.breed.value = p.breed || ""; petForm.chip.value = p.chip || ""; }
    $("#petFormTitle").textContent = p ? "Állat szerkesztése" : "Új állat";
    $("#petDelete").hidden = !p;
    petForm.birth.max = ymd(today());
    petForm.hidden = false; $("#petAddBtn").hidden = true;
    petForm.name.focus();
  }
  function closePetForm() { petForm.hidden = true; $("#petAddBtn").hidden = false; editingPet = null; }
  $("#petAddBtn").addEventListener("click", function () { openPetForm(null); });
  $("#petCancel").addEventListener("click", closePetForm);
  petForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = petForm.name.value.trim().slice(0, 40);
    if (!name) return;
    var clash = petByName(name);
    if (clash && clash.id !== editingPet) { toast("Már van ilyen nevű állatod."); return; }
    var sp = petForm.species.value === "cat" ? "cat" : "dog";
    if (editingPet) {
      var p = pets.filter(function (x) { return x.id === editingPet; })[0];
      var old = p.name;
      p.name = name; p.species = sp; p.birth = petForm.birth.value; p.breed = petForm.breed.value.trim().slice(0, 40); p.chip = cleanChip(petForm.chip.value);
      events.forEach(function (ev) { if (ev.pet === old) { ev.pet = name; ev.species = sp; } });
      weights.forEach(function (w) { if (w.pet === old) w.pet = name; });
      records.forEach(function (r) { if (r.pet === old) r.pet = name; });
      saveWeights(); saveRecords();
      if (petFilter === old) petFilter = name;
      save();
    } else {
      pets.push({ id: uid(), name: name, species: sp, birth: petForm.birth.value, breed: petForm.breed.value.trim().slice(0, 40), chip: cleanChip(petForm.chip.value), color: COLORS[pets.length % COLORS.length] });
    }
    savePets(); refreshAll(); toast("Elmentve ✔");
    flashOk(petForm.querySelector("button[type=submit]"));
    setTimeout(closePetForm, 480);
  });
  $("#petDelete").addEventListener("click", function () {
    var p = pets.filter(function (x) { return x.id === editingPet; })[0];
    if (!p) return;
    if (!confirm("Törlöd ezt az állatot: " + p.name + "? Az összes eseménye is törlődik.")) return;
    events = events.filter(function (ev) { return ev.pet !== p.name; });
    weights = weights.filter(function (w) { return w.pet !== p.name; });
    records = records.filter(function (r) { return r.pet !== p.name; });
    saveWeights(); saveRecords();
    pets = pets.filter(function (x) { return x.id !== p.id; });
    if (petFilter === p.name) petFilter = null;
    save(); savePets(); closePetForm(); refreshAll();
  });
  // az eseményűrlapon egy meglévő név beírásakor átvesszük a faját
  form.pet.addEventListener("change", function () {
    var p = petByName(form.pet.value);
    if (p) form.species.value = p.species;
  });

  /* =====================================================
     OLTÁSI ÉS FÉREGTELENÍTÉSI TERV
     ===================================================== */
  var planCurrent = [];
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function buildPlan(sp, b) {
    var cat = sp === "cat";
    var young = cat ? "kiscica" : "kölyök";
    var W = function (w) { return addDays(b, w * 7); };
    var Mo = function (n) { return addMonths(b, n); };
    var r = [];
    [2, 4, 6, 8, 10, 12].forEach(function (w) {
      r.push({ type: "Féregtelenítés", d: W(w), rep: "none", note: young.charAt(0).toUpperCase() + young.slice(1) + "-féregtelenítés (" + w + " hetes kor)" });
    });
    [4, 5, 6].forEach(function (n) {
      r.push({ type: "Féregtelenítés", d: Mo(n), rep: "none", note: "Havonta 6 hónapos korig (" + n + " hónapos kor)" });
    });
    r.push({ type: "Féregtelenítés", d: Mo(9), rep: "3m", note: "Felnőttként kb. 3 havonta" });
    r.push({ type: "Kombinált oltás", d: W(cat ? 9 : 8), rep: "none",
      note: "1. kombinált oltás" + (cat ? " (macska-parvovírus, calici-, herpeszvírus)" : " (szopornyica, parvovírus, májgyulladás, légúti betegségek)") });
    r.push({ type: "Kombinált oltás", d: W(12), rep: "none",
      note: "2. (ismétlő) kombinált oltás" + (cat ? "" : ". Az állatorvos 16 hetesen harmadikat is javasolhat") });
    r.push({ type: "Veszettség elleni oltás", d: W(12), rep: "yearly",
      note: "Első veszettség elleni oltás, utána évente" + (cat ? " (macskáknál nem mindig kötelező, de ajánlott)" : " (Magyarországon kutyáknak kötelező)") });
    r.push({ type: "Kombinált oltás", d: Mo(12), rep: "yearly", note: "Éves emlékeztető oltás" });
    r.push({ type: "Kullancs / bolha elleni szer", d: W(8), rep: "monthly", note: "Nézd meg a szer minimális korát és testsúly-határát!" });
    r.push({ type: "Állatorvosi kontroll", d: Mo(6), rep: "none", note: "Kontroll, ivartalanítás megbeszélése" });
    r.sort(function (x, y) { return x.d - y.d; });
    return r;
  }
  function renderPlan() {
    var bs = $("#planBirth").value;
    if (!bs) return;
    var rows = buildPlan($("#planSpecies").value, parse(bs)), t = today();
    rows.forEach(function (r) {
      r.next = r.rep !== "none" ? nextOccurrence({ date: ymd(r.d), repeat: r.rep }, t) : r.d;
    });
    // a megjelenített (következő) dátum szerint rendezünk
    rows.sort(function (x, y) { return (x.next || x.d) - (y.next || y.d); });
    var tb = $("#planBody"); tb.textContent = "";
    rows.forEach(function (r, i) {
      var recurring = r.rep !== "none";
      var next = r.next;
      var past = !recurring && r.d < t;
      var tr = el("tr", past ? "past" : "");
      var c0 = el("td"), cb = document.createElement("input");
      cb.type = "checkbox"; cb.checked = !past; cb.dataset.i = String(i);
      cb.setAttribute("aria-label", r.type + " felvétele, " + fmt(next || r.d));
      c0.appendChild(cb); tr.appendChild(c0);
      tr.appendChild(el("td", null, fmt(next || r.d) + (past ? " (elmúlt)" : "")));
      tr.appendChild(el("td", null, r.type));
      tr.appendChild(el("td", null, r.note + (recurring ? " · ismétlődik " + REPEAT_LABEL[r.rep] : "")));
      tb.appendChild(tr);
    });
    planCurrent = rows;
    $("#planOut").hidden = false;
  }
  function refreshPlanPets() {
    var sel = $("#planPet"), prev = sel.value;
    sel.textContent = "";
    var o0 = document.createElement("option"); o0.value = ""; o0.textContent = "Másik (kézi megadás)"; sel.appendChild(o0);
    pets.forEach(function (p) {
      var o = document.createElement("option"); o.value = p.id;
      o.textContent = p.name + " · " + SP[p.species]; sel.appendChild(o);
    });
    sel.value = pets.some(function (p) { return p.id === prev; }) ? prev : "";
  }
  function fillPlanFrom(p) {
    $("#planPet").value = p ? p.id : "";
    if (p) { $("#planName").value = p.name; $("#planSpecies").value = p.species; $("#planBirth").value = p.birth || ""; }
    if ($("#planBirth").value) renderPlan(); else $("#planOut").hidden = true;
  }
  function openPlanFor(p) {
    fillPlanFrom(p);
    if (location.hash === "#plan") route(); else location.hash = "#plan";
  }
  $("#planBirth").max = ymd(today());
  $("#planPet").addEventListener("change", function () {
    var p = pets.filter(function (x) { return x.id === $("#planPet").value; })[0];
    fillPlanFrom(p);
  });
  $("#planSpecies").addEventListener("change", renderPlan);
  $("#planBirth").addEventListener("change", renderPlan);
  $("#planForm").addEventListener("submit", function (e) { e.preventDefault(); renderPlan(); });
  $("#planAdd").addEventListener("click", function () {
    var name = $("#planName").value.trim().slice(0, 40);
    if (!name) { toast("Add meg az állat nevét."); $("#planName").focus(); return; }
    var p = ensurePet(name, $("#planSpecies").value);
    if (!p.birth && $("#planBirth").value) { p.birth = $("#planBirth").value; savePets(); }
    var added = 0;
    $$("#planBody input:checked").forEach(function (cb) {
      var r = planCurrent[+cb.dataset.i]; if (!r) return;
      var ev = { id: uid(), pet: p.name, species: p.species, type: r.type, date: ymd(r.d), time: "", repeat: r.rep, note: r.note };
      var dup = events.some(function (o) { return o.pet === ev.pet && o.type === ev.type && o.date === ev.date && o.note === ev.note; });
      if (!dup) { events.push(ev); added++; }
    });
    if (!added) { toast("Nincs új kijelölt tétel, vagy már mind a naptárban van."); return; }
    save(); refreshAll();
    toast(added + " esemény felvéve a naptárba ✔");
    location.hash = "#cal";
  });

  /* =====================================================
     TELEPÍTHETŐ ALKALMAZÁS (PWA)
     ===================================================== */
  var deferredInstall = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferredInstall = e; $("#installBtn").hidden = false;
  });
  $("#installBtn").addEventListener("click", function () {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    deferredInstall.userChoice.then(function () { deferredInstall = null; $("#installBtn").hidden = true; });
  });
  window.addEventListener("appinstalled", function () { $("#installBtn").hidden = true; });
  var standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone) $("#iosHint").hidden = false;
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }

  /* =====================================================
     ESZKÖZÖK: ETETÉSI ADAG ÉS TESTSÚLYKÖVETÉS
     ===================================================== */
  function num(v) { return parseFloat(String(v).replace(",", ".")); }
  function kgFmt(n) { return String(Math.round(n * 100) / 100).replace(".", ","); }
  function fillPetSelect(sel, withManual) {
    var prev = sel.value;
    sel.textContent = "";
    if (withManual) {
      var o0 = document.createElement("option"); o0.value = ""; o0.textContent = "Másik (kézi megadás)"; sel.appendChild(o0);
    }
    pets.forEach(function (p) {
      var o = document.createElement("option"); o.value = p.name;
      o.textContent = p.name + " · " + SP[p.species]; sel.appendChild(o);
    });
    var keep = pets.some(function (p) { return p.name === prev; });
    sel.value = keep ? prev : (withManual ? "" : (pets[0] ? pets[0].name : ""));
  }
  function refreshToolPets() { fillPetSelect($("#feedPet"), true); fillPetSelect($("#wPet"), false); }

  /* --- etetési adag --- */
  function ageGroupOf(p) {
    var b = parse(p.birth), t = today();
    var months = (t.getFullYear() - b.getFullYear()) * 12 + t.getMonth() - b.getMonth() - (t.getDate() < b.getDate() ? 1 : 0);
    if (months < 4) return "baby";
    if (months < 12) return "grow";
    return months >= 12 * (p.species === "cat" ? 11 : 7) ? "senior" : "adult";
  }
  function feedFoodDefault() {
    var type = $("#feedFoodType").value, cat = $("#feedSpecies").value === "cat";
    if (type === "dry") $("#feedKcal").value = 360;
    else if (type === "wet") $("#feedKcal").value = cat ? 90 : 100;
  }
  $("#feedFoodType").addEventListener("change", feedFoodDefault);
  $("#feedSpecies").addEventListener("change", feedFoodDefault);
  $("#feedGoal").addEventListener("change", function () { $("#feedIdealWrap").hidden = $("#feedGoal").value !== "lose"; });
  $("#feedPet").addEventListener("change", function () {
    var p = petByName($("#feedPet").value);
    if (!p) return;
    $("#feedSpecies").value = p.species;
    var ws = weightsOf(p.name);
    if (ws.length) $("#feedWeight").value = ws[ws.length - 1].kg;
    if (p.birth) $("#feedAge").value = ageGroupOf(p);
    feedFoodDefault();
  });

  // RER = 70 × testsúly^0,75; napi energiaigény = RER × szorzó
  function calcFeed(o) {
    var cat = o.species === "cat", young = o.age === "baby" || o.age === "grow";
    var goal = young ? "keep" : o.goal;
    var base = goal === "lose" ? o.ideal : o.w;
    var rer = 70 * Math.pow(base, 0.75);
    var f, why;
    if (o.age === "baby") { f = cat ? 2.5 : 3.0; why = "kölyök (4 hónapos korig)"; }
    else if (o.age === "grow") { f = 2.0; why = "növésben lévő állat (4 hónap – 1 év)"; }
    else if (goal === "lose") { f = cat ? 0.8 : 1.0; why = "fogyókúra (az ideális testsúly alapján)"; }
    else {
      f = cat ? (o.neutered ? 1.2 : 1.4) : (o.neutered ? 1.6 : 1.8);
      why = (o.neutered ? "ivartalanított" : "ivarérett") + " felnőtt " + (cat ? "macska" : "kutya");
      if (o.age === "senior" && !cat) { f *= 0.9; why = "idős, " + why; }
      var am = o.activity === "low" ? 0.9 : o.activity === "high" ? (cat ? 1.1 : 1.2) : 1;
      if (am !== 1) { f *= am; why += ", " + (o.activity === "low" ? "alacsony" : "magas") + " aktivitás"; }
      if (goal === "gain") { f *= 1.2; why += ", hízás cél (+20%)"; }
    }
    var der = rer * f;
    return { goal: goal, base: base, rer: rer, f: f, why: why, der: der };
  }
  function resBox(label, value, sub) {
    var d = el("div", "res");
    d.appendChild(el("div", "rl", label)); var rv = el("div", "rv"); countUp(rv, value); d.appendChild(rv);
    if (sub) d.appendChild(el("div", "rs", sub));
    return d;
  }
  function renderFeed() {
    var o = {
      species: $("#feedSpecies").value, w: num($("#feedWeight").value), age: $("#feedAge").value,
      neutered: $("#feedNeutered").value === "yes", activity: $("#feedActivity").value,
      goal: $("#feedGoal").value, ideal: num($("#feedIdeal").value)
    };
    var kc = num($("#feedKcal").value), out = $("#feedOut");
    if (!(o.w >= 0.3 && o.w <= 100)) { toast("Add meg a testsúlyt (0,3–100 kg)."); return; }
    if (!(kc >= 30 && kc <= 600)) { toast("Az energiatartalom 30 és 600 kcal / 100 g között legyen."); return; }
    var young = o.age === "baby" || o.age === "grow";
    if (o.goal === "lose" && !young && !(o.ideal >= 0.3 && o.ideal < o.w)) {
      toast("Fogyáshoz add meg az ideális testsúlyt (kisebb, mint a mostani), állatorvossal egyeztetve."); return;
    }
    var r = calcFeed(o), cat = o.species === "cat";
    var kcal = Math.round(r.der), lo = Math.round(r.der * 0.9), hi = Math.round(r.der * 1.1);
    var g = function (k) { return Math.round(k / kc * 100); };
    var meals = o.age === "baby" ? 4 : o.age === "grow" ? 3 : cat ? 3 : 2;
    var treat = Math.round(r.der * 0.1);
    out.textContent = "";
    var grid = el("div", "resgrid");
    grid.appendChild(resBox("Napi energiaigény", kcal + " kcal", "kb. " + lo + "–" + hi + " kcal"));
    grid.appendChild(resBox("Napi táp", g(r.der) + " g", "kb. " + g(lo) + "–" + g(hi) + " g"));
    grid.appendChild(resBox("Étkezések", meals + "× kb. " + Math.round(g(r.der) / meals) + " g", "napi " + meals + " részre elosztva"));
    grid.appendChild(resBox("Jutalomfalat", "max. ~" + treat + " kcal", "a napi adag 10%-a, ezt vond le a tápból"));
    out.appendChild(grid);
    var base = Math.round(r.base * 10) / 10;
    out.appendChild(el("p", "feedcalc", "Számítás: alapszükséglet (RER) = 70 × " + kgFmt(base) + "^0,75 = " + Math.round(r.rer) +
      " kcal. Szorzó: " + String(Math.round(r.f * 100) / 100).replace(".", ",") + " (" + r.why + "). Napi igény = " + kcal + " kcal."));
    var notes = el("ul", "feednotes");
    [
      "Ez kiindulási érték. 2–4 hét alatt figyeld a testsúlyt és az alkatot (a bordák könnyen kitapinthatók, de nem látszanak), és 10%-os lépésekben igazíts.",
      "A csomagoláson szereplő etetési táblázat eltérhet. Tápváltásnál fokozatosan, 7–10 nap alatt térj át."
    ].forEach(function (t) { notes.appendChild(el("li", null, t)); });
    if (young) notes.appendChild(el("li", null, "Növésben lévő állatnál nem alkalmazunk fogyókúrát. Nagytestű kutyafajták kölykeinél a túl gyors növekedés ártalmas, ezért az adagot állatorvossal egyeztesd."));
    if (r.goal === "lose") notes.appendChild(el("li", null, "Fogyókúrát állatorvos felügyeletével végezz. Macskánál a túl gyors fogyás veszélyes (májelzsírosodás), a cél kb. heti 0,5–2% testsúlycsökkenés."));
    if (o.age === "senior" && cat) notes.appendChild(el("li", null, "Idős macskáknál az energiaigény egyénenként nagyon eltérő, a testsúly-változást érdemes követni."));
    notes.appendChild(el("li", null, "Vemhes, szoptató vagy beteg állat energiaigénye más: ilyenkor az állatorvos adja meg az adagot."));
    out.appendChild(notes);
    out.hidden = false;
  }
  $("#feedForm").addEventListener("submit", function (e) { e.preventDefault(); renderFeed(); });

  /* --- testsúlykövetés --- */
  var SVGNS = "http://www.w3.org/2000/svg";
  function svgEl(name, attrs, text) {
    var n = document.createElementNS(SVGNS, name);
    Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function shortDate(s) { return s.replace(/-/g, ".") + "."; }
  function drawChart(svg, pts, color) {
    var W = 640, H = 260, m = { l: 48, r: 18, t: 16, b: 34 };
    svg.textContent = "";
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.style.setProperty("--pc", color);
    if (!pts.length) return;
    var kgs = pts.map(function (p) { return p.kg; });
    var min = Math.min.apply(null, kgs), max = Math.max.apply(null, kgs);
    var pad = Math.max((max - min) * 0.15, 0.5);
    // "kerek" tengelylépés (1, 2, 5 × 10^n), hogy a tengelyfeliratok szép számok legyenek
    var rawStep = (max - min + 2 * pad) / 4, mag = Math.pow(10, Math.floor(Math.log(rawStep) / Math.LN10)), nrm = rawStep / mag;
    var step = (nrm <= 1 ? 1 : nrm <= 2 ? 2 : nrm <= 5 ? 5 : 10) * mag;
    var lo = Math.max(0, Math.floor((min - pad) / step + 1e-9) * step), hi = Math.ceil((max + pad) / step - 1e-9) * step;
    var nTicks = Math.round((hi - lo) / step);
    var t0 = pts[0].t, t1 = pts[pts.length - 1].t;
    var X = function (t) { return t1 === t0 ? m.l + (W - m.l - m.r) / 2 : m.l + (t - t0) / (t1 - t0) * (W - m.l - m.r); };
    var Y = function (v) { return m.t + (hi - v) / (hi - lo) * (H - m.t - m.b); };
    for (var i = 0; i <= nTicks; i++) {
      var v = lo + step * i, y = Y(v);
      svg.appendChild(svgEl("line", { x1: m.l, x2: W - m.r, y1: y, y2: y, "class": "ch-grid" }));
      svg.appendChild(svgEl("text", { x: m.l - 6, y: y + 4, "text-anchor": "end", "class": "ch-text" }, kgFmt(v)));
    }
    if (pts.length === 1) {
      svg.appendChild(svgEl("text", { x: X(t0), y: H - 10, "text-anchor": "middle", "class": "ch-text" }, shortDate(pts[0].date)));
    } else {
      svg.appendChild(svgEl("text", { x: m.l, y: H - 10, "text-anchor": "start", "class": "ch-text" }, shortDate(pts[0].date)));
      svg.appendChild(svgEl("text", { x: W - m.r, y: H - 10, "text-anchor": "end", "class": "ch-text" }, shortDate(pts[pts.length - 1].date)));
      var d = pts.map(function (p, i) { return (i ? "L" : "M") + X(p.t).toFixed(1) + " " + Y(p.kg).toFixed(1); }).join(" ");
      var path = svgEl("path", { d: d, "class": "ch-line draw" });
      svg.appendChild(path);
      try { path.style.setProperty("--len", String(Math.ceil(path.getTotalLength()))); } catch (e) {}
    }
    pts.forEach(function (p, i) {
      var c = svgEl("circle", { cx: X(p.t).toFixed(1), cy: Y(p.kg).toFixed(1), r: 4.5, "class": "ch-dot" });
      c.style.animationDelay = (0.5 + i * 0.07).toFixed(2) + "s";
      c.appendChild(svgEl("title", {}, shortDate(p.date) + ": " + kgFmt(p.kg) + " kg"));
      svg.appendChild(c);
    });
  }
  function signed(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + kgFmt(Math.abs(n)) + " kg"; }
  function renderWeights() {
    var has = pets.length > 0;
    $("#wEmpty").hidden = has; $("#wBody").hidden = !has;
    if (!has) return;
    var p = petByName($("#wPet").value);
    if (!p) return;
    var list = weightsOf(p.name);
    drawChart($("#wChart"), list.map(function (w) { return { t: parse(w.date).getTime(), kg: w.kg, date: w.date }; }), p.color);
    var sum = $("#wSummary"); sum.textContent = "";
    if (!list.length) { sum.textContent = "Még nincs mérés. Add hozzá az első testsúlyt!"; }
    else {
      var last = list[list.length - 1];
      var parts = ["Legutóbbi mérés: " + kgFmt(last.kg) + " kg (" + shortDate(last.date) + ")."];
      if (list.length > 1) {
        var prev = list[list.length - 2], first = list[0];
        parts.push("Az előzőhöz képest: " + signed(last.kg - prev.kg) + ".");
        parts.push("Az első méréshez képest: " + signed(last.kg - first.kg) + ".");
      }
      sum.appendChild(document.createTextNode(parts.join(" ")));
      // az utolsó mérés előtti 30 napban volt-e nagy változás
      var lastD = parse(last.date), ref = null;
      list.forEach(function (w) {
        var d = parse(w.date);
        if (d < lastD && (lastD - d) / 86400000 <= 30 && !ref) ref = w;
      });
      if (ref && ref.kg > 0) {
        var pct = (last.kg - ref.kg) / ref.kg * 100;
        if (Math.abs(pct) >= 10) {
          var n = el("div", "notice", "Az elmúlt 30 napban " + Math.abs(Math.round(pct)) + "%-kal " + (pct > 0 ? "nőtt" : "csökkent") + " a testsúly. Ha ez nem szándékos (nem fogyókúra), érdemes megmutatni az állatorvosnak.");
          sum.appendChild(n);
        }
      }
    }
    var ul = $("#wList"); ul.textContent = "";
    list.slice().reverse().forEach(function (w) {
      var li = el("li");
      li.appendChild(el("div", "t", kgFmt(w.kg) + " kg"));
      li.appendChild(el("div", "meta", fmt(parse(w.date))));
      var acts = el("div", "acts");
      var del = el("button", null, "Törlés"); del.type = "button";
      del.addEventListener("click", function () {
        if (!confirm("Törlöd ezt a mérést (" + kgFmt(w.kg) + " kg, " + shortDate(w.date) + ")?")) return;
        collapseRow(li, function () {
          weights = weights.filter(function (x) { return !(x.pet === w.pet && x.date === w.date); });
          saveWeights(); renderWeights();
        });
      });
      acts.appendChild(del); li.appendChild(acts); ul.appendChild(li);
    });
  }
  $("#wPet").addEventListener("change", renderWeights);
  $("#wDate").max = ymd(today());
  $("#wDate").value = ymd(today());
  $("#wForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var p = petByName($("#wPet").value);
    if (!p) return;
    var kg = num($("#wKg").value), date = $("#wDate").value;
    if (!(kg >= 0.05 && kg <= 150) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast("Adj meg érvényes dátumot és testsúlyt."); return; }
    setWeight(p.name, date, Math.round(kg * 100) / 100);
    $("#wKg").value = "";
    toast("Mérés hozzáadva ✔");
    flashOk($("#wForm button[type=submit]"), "Hozzáadva");
    renderWeights();
  });
  function openWeightFor(p) {
    $("#wPet").value = p.name;
    renderWeights();
    if (location.hash === "#weight") route(); else location.hash = "#weight";
  }

  /* =====================================================
     MÉRGEZÉS – SAJÁT TELEFONSZÁMOK
     ===================================================== */
  var CKEY = "gondozoContacts.v1";
  var cform = $("#contactForm");
  function cleanPhone(s) { return String(s || "").replace(/[^0-9+() -]/g, "").trim().slice(0, 25); }
  function loadContacts() {
    try { var c = JSON.parse(localStorage.getItem(CKEY) || "{}"); return c && typeof c === "object" ? c : {}; }
    catch (e) { return {}; }
  }
  function renderContacts() {
    var c = loadContacts(), row = $("#callRow"); row.textContent = "";
    [["vet", "Állatorvosom"], ["er", "Ügyelet"]].forEach(function (k) {
      var phone = cleanPhone(c[k[0] + "Phone"]);
      if (!phone) return;
      var name = String(c[k[0] + "Name"] || k[1]).slice(0, 40);
      var a = el("a", "callbtn"); a.appendChild(icon("phone")); a.appendChild(document.createTextNode(name + ": " + phone));
      a.href = "tel:" + phone.replace(/[^0-9+]/g, "");
      row.appendChild(a);
    });
    if (!row.children.length) row.appendChild(el("p", "muted small", "Ments el előre az állatorvosod és az ügyelet számát az alábbi „Saját telefonszámaim” résznél, hogy vészhelyzetben egy kattintással hívhasd."));
    cform.vetName.value = c.vetName || ""; cform.vetPhone.value = c.vetPhone || "";
    cform.erName.value = c.erName || ""; cform.erPhone.value = c.erPhone || "";
  }
  cform.addEventListener("submit", function (e) {
    e.preventDefault();
    var c = {
      vetName: cform.vetName.value.trim().slice(0, 40), vetPhone: cleanPhone(cform.vetPhone.value),
      erName: cform.erName.value.trim().slice(0, 40), erPhone: cleanPhone(cform.erPhone.value)
    };
    try { localStorage.setItem(CKEY, JSON.stringify(c)); toast("Elmentve ✔"); }
    catch (err) { toast("Nem sikerült menteni a böngészőbe."); }
    flashOk(cform.querySelector("button[type=submit]"));
    renderContacts();
  });
  renderContacts();

  /* =====================================================
     TÁJÉKOZTATÁS, ADATOK TÖRLÉSE, ÜZEMELTETŐ ADATAI
     ===================================================== */
  var NKEY = "gazdikuckoNoticeSeen";
  var ALL_KEYS = [KEY, PKEY, WKEY, "gondozoContacts.v1", NKEY, "gazdikuckoTheme", RKEY];
  var notice = $("#notice");
  function noticeSeen() { try { return localStorage.getItem(NKEY) === "1"; } catch (e) { return false; } }
  if (!noticeSeen()) notice.hidden = false;
  $("#noticeOk").addEventListener("click", function () {
    notice.hidden = true;
    try { localStorage.setItem(NKEY, "1"); } catch (e) {}
  });
  function wipeData() {
    if (!confirm("Biztosan törlöd az oldal által a böngésződben tárolt összes adatot (állatok, események, testsúlyok, oltási könyv bejegyzések, telefonszámok)? Ezt nem lehet visszavonni. Törlés előtt érdemes a Naptár oldalon „Mentés fájlba” biztonsági mentést készíteni.")) return;
    ALL_KEYS.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
    events = []; pets = []; weights = []; records = []; petFilter = null; selected = null;
    toast("Az összes tárolt adat törölve.");
    location.hash = "#home";
    setTimeout(function () { location.reload(); }, 600);
  }
  $("#wipeBtn").addEventListener("click", wipeData);
  $("#wipeBtn2").addEventListener("click", wipeData);

  (function renderOperator() {
    var site = window.SITE || {}, pv = site.provider || {};
    function safeUrl(u) { return /^https:\/\//.test(String(u || "")) ? String(u) : ""; }
    function safeMail(m) { return String(m || "").replace(/[^A-Za-z0-9@._+-]/g, ""); }
    $("#year").textContent = String(new Date().getFullYear());
    var brand = site.brand || pv.tradeName || pv.name || "";
    if (brand) { $("#opName").textContent = brand; $("#copyName").textContent = brand; }
    var credit = safeUrl(site.studioUrl);
    if (credit) $("#creditCard").href = credit; else $("#creditCard").hidden = true;

    // Impresszum: csak a kitöltött mezők jelennek meg
    var list = $("#impList");
    function row(label, value, href) {
      if (!value) return;
      list.appendChild(el("dt", null, label));
      var dd = el("dd");
      if (href) { var a = el("a", null, value); a.href = href; if (/^https:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; } dd.appendChild(a); }
      else dd.textContent = value;
      list.appendChild(dd);
    }
    var web = safeUrl(pv.website);
    row("Megnevezés", pv.name);
    row("Kereskedelmi név", pv.tradeName);
    row("Jogi forma", pv.form);
    row("Székhely", pv.address);
    row("Adószám", pv.taxNumber);
    row("EVNY nyilvántartási szám", pv.evny);
    row("Nyilvántartásba vevő hatóság", pv.authority);
    row("Képviselő", pv.representative);
    row("E-mail", pv.email, pv.email ? "mailto:" + safeMail(pv.email) : "");
    row("Weboldal", web ? web.replace(/^https:\/\//, "") : "", web);
    row("Tárhelyszolgáltató", pv.hosting);
    if (!list.children.length) $("#sec-impressum").hidden = true;

    // jogi oldal: kapcsolat sor
    var line = $("#contactLine");
    if (pv.name) {
      var who = pv.name + (pv.form ? " " + pv.form : "") + (pv.tradeName ? " (" + pv.tradeName + ")" : "");
      line.textContent = "Az oldal üzemeltetője és adatkezelési kapcsolattartója: " + who +
        (pv.address ? ", " + String(pv.address).replace(/[.\s]+$/, "") : "") + ". ";
      if (pv.email) {
        line.appendChild(document.createTextNode("E-mail: "));
        var ma = el("a", null, pv.email); ma.href = "mailto:" + safeMail(pv.email); line.appendChild(ma);
        line.appendChild(document.createTextNode(". "));
      }
      var ia = el("a", null, "Impresszum"); ia.href = "#impressum";
      line.appendChild(document.createTextNode("A teljes szolgáltatói adatok az "));
      line.appendChild(ia);
      line.appendChild(document.createTextNode("ban találhatók."));
    }
  })();

  /* =====================================================
     MEGJELENÉS: világos / sötét / automatikus
     ===================================================== */
  var THEME_KEY = "gazdikuckoTheme";
  var THEMES = ["auto", "light", "dark"];
  var THEME_LABEL = { auto: "automatikus", light: "világos", dark: "sötét" };
  var THEME_ICON = { auto: "contrast", light: "sun", dark: "moon" };
  function currentTheme() {
    var t = document.documentElement.getAttribute("data-theme");
    return t === "light" || t === "dark" ? t : "auto";
  }
  function paintThemeBtn() {
    var t = currentTheme(), b = $("#themeBtn");
    b.setAttribute("aria-label", "Megjelenés: " + THEME_LABEL[t] + " (váltás)");
    b.title = "Megjelenés: " + THEME_LABEL[t];
    b.querySelector("use").setAttribute("href", "#i-" + THEME_ICON[t]);
  }
  $("#themeBtn").addEventListener("click", function () {
    if (!REDUCED.matches) {
      document.documentElement.classList.add("theme-anim");
      setTimeout(function () { document.documentElement.classList.remove("theme-anim"); }, 500);
    }
    var next = THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length];
    if (next === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", next);
    try { if (next === "auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, next); } catch (e) {}
    paintThemeBtn();
    toast("Megjelenés: " + THEME_LABEL[next]);
  });
  paintThemeBtn();
  $("#skipLink").addEventListener("click", function (e) { e.preventDefault(); $("#main").focus(); });

  /* =====================================================
     GYORS KERESŐ (kezdőlap + Ctrl/Cmd+K) ÉS SZEMÉLYES KEZDŐLAP
     ===================================================== */
  var QS_PAGES = [
    { t: "Naptár", d: "Oltások, féregtelenítés, időpontok", h: "#cal", k: "naptar esemeny oltas emlekezteto idopont feregtelenites" },
    { t: "Oltási terv", d: "Születési dátumból kiszámolt terv", h: "#plan", k: "oltasi terv vakcina oltas feregtelenites" },
    { t: "Oltási könyv", d: "Elvégezett oltások, PDF-be menthető", h: "#record", k: "oltasi konyv oltas pdf nyomtat nyilvantartas vakcina" },
    { t: "Mérgezés gyanúja", d: "Mit tegyél azonnal", h: "#poison", k: "mergezes mereg sos vesz azonnal" },
    { t: "Etetési adag kalkulátor", d: "Napi kcal és gramm", h: "#feed", k: "etetes adag kaloria tap kalkulator" },
    { t: "Testsúlykövetés", d: "Mérések és diagram", h: "#weight", k: "testsuly suly merleg diagram" },
    { t: "Mérgező növények", d: "Növények kutyának és macskának", h: "#plants", k: "novenyek viragok szobanoveny" },
    { t: "Egészség & Oltások", d: "Oltási rend, vészjelek", h: "#health", k: "egeszseg betegseg veszjel" },
    { t: "Tippek", d: "Praktikus tanácsok", h: "#tips", k: "tippek tanacs gondozas" }
  ];
  var SUGGEST = ["Csokoládé", "Szőlő", "Hagyma", "Xilit", "Liliom", "Aloé", "Alma", "Sajt"];
  var searchAnimal = "dog";

  function searchAll(q) {
    var n = norm(q.trim());
    if (!n) return { items: [], total: 0, pages: [] };
    var items = [];
    [[foodBrowser, "Étel"], [plantBrowser, "Növény"]].forEach(function (pair) {
      pair[0].rows.forEach(function (r) {
        if (r.key.indexOf(n) === -1) return;
        var nm = norm(r.name);
        items.push({ r: r, br: pair[0], kind: pair[1], score: nm.indexOf(n) === 0 ? 0 : nm.indexOf(n) !== -1 ? 1 : 2 });
      });
    });
    items.sort(function (a, b) { return a.score - b.score || a.r.name.localeCompare(b.r.name, "hu"); });
    var pages = QS_PAGES.filter(function (pg) { return norm(pg.t + " " + pg.k).indexOf(n) !== -1; }).slice(0, 3);
    return { items: items.slice(0, 6), total: items.length, pages: pages };
  }
  function openInList(x, q) {
    var br = x.br;
    br.setAnimal(searchAnimal);
    br.setQuery(q);
    var target = br === foodBrowser ? "#food" : "#plants";
    if (location.hash === target) route(); else location.hash = target;
  }
  function renderResults(box, q, setInput) {
    box.textContent = "";
    var n = q.trim();
    if (!n) {
      box.appendChild(el("p", "sr-hint", "Gyakori kérdések"));
      var wrap = el("div", "sr-chips");
      SUGGEST.forEach(function (w) {
        var b = el("button", "sr-chip", w); b.type = "button";
        b.addEventListener("click", function () { setInput(w); });
        wrap.appendChild(b);
      });
      box.appendChild(wrap);
      return;
    }
    var res = searchAll(n);
    res.items.forEach(function (x) {
      var d = x.r[searchAnimal];
      var b = el("button", "sr"); b.type = "button";
      b.appendChild(el("span", "sr-emoji", x.r.emoji));
      var body = el("span", "sr-body"), head = el("span", "sr-head");
      head.appendChild(el("b", null, x.r.name)); head.appendChild(el("small", null, x.kind));
      body.appendChild(head); body.appendChild(el("span", "sr-note", d.n));
      b.appendChild(body);
      var bd = el("span", "badge " + d.s);
      bd.appendChild(el("i", "sdot " + d.s)); bd.appendChild(document.createTextNode(x.br.labels[d.s]));
      b.appendChild(bd);
      b.addEventListener("click", function () { openInList(x, x.r.name); });
      box.appendChild(b);
    });
    if (res.total > res.items.length) {
      var all = el("button", "sr sr-all", "Mind a " + res.total + " találat megnyitása a listában →"); all.type = "button";
      all.addEventListener("click", function () { openInList(res.items[0], n); });
      box.appendChild(all);
    }
    res.pages.forEach(function (pg) {
      var a = el("a", "sr sr-page"); a.href = pg.h;
      var body = el("span", "sr-body"); body.appendChild(el("b", null, pg.t)); body.appendChild(el("span", "sr-note", pg.d));
      a.appendChild(icon("arrow")); a.appendChild(body);
      box.appendChild(a);
    });
    if (!res.items.length && !res.pages.length) {
      box.appendChild(el("p", "sr-hint", "Nincs találat. Ha nem vagy biztos benne, inkább ne add, és kérdezd meg az állatorvosodat."));
      var sos = el("a", "sr sr-page"); sos.href = "#poison";
      var sb = el("span", "sr-body"); sb.appendChild(el("b", null, "Mérgezés gyanúja? Mit tegyek?"));
      sos.appendChild(icon("alert")); sos.appendChild(sb);
      box.appendChild(sos);
    }
  }
  function moveFocus(box, input, e) {
    var items = $$(".sr", box);
    if (!items.length) return;
    var i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (i <= 0) input.focus(); else items[i - 1].focus(); }
  }

  // --- kezdőlapi kereső ---
  var heroQ = $("#heroQ"), heroBox = $("#heroResults");
  function heroRender() { renderResults(heroBox, heroQ.value, function (w) { heroQ.value = w; heroRender(); heroQ.focus(); }); }
  function heroShow() { heroBox.hidden = false; heroRender(); }
  heroQ.addEventListener("focus", heroShow);
  heroQ.addEventListener("input", heroShow);
  heroQ.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { heroBox.hidden = true; return; }
    moveFocus(heroBox, heroQ, e);
  });
  heroBox.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { heroBox.hidden = true; heroQ.focus(); return; }
    moveFocus(heroBox, heroQ, e);
  });
  $("#heroSearch").addEventListener("submit", function (e) {
    e.preventDefault();
    var res = searchAll(heroQ.value);
    if (res.items.length) openInList(res.items[0], res.items.length === 1 ? res.items[0].r.name : heroQ.value.trim());
  });
  document.addEventListener("click", function (e) { if (!e.target.closest(".hero-search-wrap")) heroBox.hidden = true; });

  // --- teljes képernyős kereső ---
  var qs = $("#qs"), qsQ = $("#qsQ"), qsBox = $("#qsResults");
  function qsRender() { renderResults(qsBox, qsQ.value, function (w) { qsQ.value = w; qsRender(); qsQ.focus(); }); }
  function openQs() {
    lastFocus = document.activeElement;
    qs.hidden = false;
    document.documentElement.classList.add("lock");
    qsQ.value = ""; qsRender();
    setTimeout(function () { qsQ.focus(); }, 30);
  }
  function closeQs() {
    qs.hidden = true;
    document.documentElement.classList.remove("lock");
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  qsQ.addEventListener("input", qsRender);
  qs.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeQs(); });
  qs.addEventListener("keydown", function (e) {
    trapFocus($(".qs-panel", qs), e);
    if (e.target === qsQ || e.target.closest(".sresults")) moveFocus(qsBox, qsQ, e);
    if (e.key === "Enter" && e.target === qsQ) {
      var res = searchAll(qsQ.value);
      if (res.items.length) openInList(res.items[0], res.items.length === 1 ? res.items[0].r.name : qsQ.value.trim());
      else if (res.pages.length) location.hash = res.pages[0].h;
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !qs.hidden) { closeQs(); return; }
    var typing = /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "");
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (qs.hidden) openQs(); else closeQs(); }
    else if (e.key === "/" && !typing && qs.hidden && drawer.hidden) { e.preventDefault(); openQs(); }
  });

  // az állatválasztó mindkét keresőben közös
  function setSearchAnimal(a) {
    searchAnimal = a;
    $$("#heroAnimal button, #qsAnimal button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.animal === a)); });
    if (!heroBox.hidden) heroRender();
    if (!qs.hidden) qsRender();
  }
  $$("#heroAnimal button, #qsAnimal button").forEach(function (b) { b.addEventListener("click", function () { setSearchAnimal(b.dataset.animal); }); });

  // --- személyes kezdőlap ---
  function relDays(d) {
    var diff = Math.round((d - today()) / 86400000);
    return diff === 0 ? "ma" : diff === 1 ? "holnap" : diff + " nap múlva";
  }
  function dashAction(label, ic, fn) {
    var b = el("button", "ghost"); b.type = "button";
    b.appendChild(icon(ic)); b.appendChild(document.createTextNode(label));
    b.addEventListener("click", fn);
    return b;
  }
  function renderDash() {
    var dash = $("#dash"), empty = $("#dashEmpty"), box = $("#dashCards");
    box.textContent = "";
    if (!pets.length) { dash.hidden = true; empty.hidden = false; return; }
    empty.hidden = true; dash.hidden = false;
    $("#dashTitle").textContent = pets.length === 1 ? pets[0].name + " áttekintése" : "Az állataid";
    var t = today();
    pets.forEach(function (p) {
      var card = el("article", "dcard"); card.style.setProperty("--pc", p.color);
      var head = el("div", "dhead"); head.appendChild(el("i", "dot"));
      var nm = el("div"); nm.appendChild(el("strong", null, p.name));
      var sub = [SP[p.species]], age = ageText(p.birth);
      if (age) sub.push(age);
      if (p.breed) sub.push(p.breed);
      nm.appendChild(el("span", "dsub", sub.join(" · ")));
      head.appendChild(nm); card.appendChild(head);

      var next = null;
      events.forEach(function (ev) {
        if (ev.pet !== p.name) return;
        var d = nextOccurrence(ev, t);
        if (d && (!next || d < next.d)) next = { ev: ev, d: d };
      });
      var r1 = el("div", "drow"); r1.appendChild(el("span", "dl", "Következő"));
      var v1 = el("span", "dv");
      if (next) {
        v1.appendChild(document.createTextNode(next.ev.type));
        v1.appendChild(el("small", (next.d - t) / 86400000 <= 7 ? "soon" : null, " · " + relDays(next.d) + " (" + fmt(next.d) + ")"));
      } else v1.textContent = "Nincs közelgő esemény";
      r1.appendChild(v1); card.appendChild(r1);

      var ws = weightsOf(p.name);
      var r2 = el("div", "drow"); r2.appendChild(el("span", "dl", "Testsúly"));
      var v2 = el("span", "dv");
      if (ws.length) {
        var last = ws[ws.length - 1];
        v2.appendChild(document.createTextNode(kgFmt(last.kg) + " kg"));
        if (ws.length > 1) v2.appendChild(el("small", null, " · " + signed(last.kg - ws[ws.length - 2].kg) + " az előzőhöz képest"));
      } else v2.textContent = "Még nincs mérés";
      r2.appendChild(v2); card.appendChild(r2);

      var acts = el("div", "dacts");
      acts.appendChild(dashAction("Esemény", "plus", function () {
        prefillPet = p.name;
        if (location.hash === "#cal-new") route(); else location.hash = "#cal-new";
      }));
      acts.appendChild(dashAction("Súly", "scale", function () { openWeightFor(p); }));
      acts.appendChild(dashAction("Oltási terv", "clipboard", function () { openPlanFor(p); }));
      acts.appendChild(dashAction("Oltási könyv", "book", function () { openRecordFor(p); }));
      card.appendChild(acts);
      box.appendChild(card);
    });
  }

  /* =====================================================
     GÖRGETÉSRE MEGJELENŐ SZAKASZOK
     ===================================================== */
  (function () {
    if (!("IntersectionObserver" in window) || REDUCED.matches) return;
    var io = new IntersectionObserver(function (entries) {
      var d = 0;
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.style.transitionDelay = Math.min(d, 4) * 70 + "ms";
        d++;
        en.target.classList.add("in");
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    $$(".home-bottom .panel, .tips .tip, #view-health .panel, #view-poison .panel, #view-tools .panel, #view-legal .panel, .cal-layout .card, .foot .credit")
      .forEach(function (n) { n.classList.add("reveal"); io.observe(n); });
  })();

  /* =====================================================
     OLTÁSI KÖNYV (PDF mentés / nyomtatás)
     ===================================================== */
  var recSel = $("#recPet"), recForm = $("#recForm"), recDrawer = $("#recDrawer"), recEditing = null;
  TYPES.forEach(function (t) { var o = document.createElement("option"); o.value = t[0]; o.textContent = t[0]; $("#recType").appendChild(o); });
  function refreshRecPets() { fillPetSelect(recSel, false); fillPetSelect(recForm.pet, false); }
  function recPet() { return petByName(recSel.value); }

  function renderRecord() {
    var has = pets.length > 0, p = recPet();
    $("#recEmpty").hidden = has; $(".rec-tools").hidden = !has; $("#recSheet").hidden = !has;
    if (!has || !p) return;
    $("#recDate").textContent = fmt(today());
    var info = $("#recPetInfo"); info.textContent = "";
    function row(label, value) {
      if (!value) return;
      var g = el("div"); g.appendChild(el("dt", null, label)); g.appendChild(el("dd", null, value)); info.appendChild(g);
    }
    var age = ageText(p.birth);
    row("Név", p.name); row("Faj", SP[p.species]); row("Fajta", p.breed);
    row("Születési dátum", p.birth ? shortDate(p.birth) + (age ? " (" + age + ")" : "") : "");
    row("Chip száma", p.chip);
    row("Gazdi", $("#recOwner").value.trim());
    var body = $("#recBody"); body.textContent = "";
    var list = recordsOf(p.name);
    $("#recNone").hidden = list.length > 0;
    list.forEach(function (r) {
      var tr = el("tr");
      tr.appendChild(el("td", null, shortDate(r.date)));
      var tt = el("td"); tt.appendChild(el("strong", null, r.type));
      if (r.note) tt.appendChild(el("span", "rn", r.note));
      tr.appendChild(tt);
      tr.appendChild(el("td", null, r.product || ""));
      tr.appendChild(el("td", null, r.batch || ""));
      tr.appendChild(el("td", null, r.vet || ""));
      tr.appendChild(el("td", null, r.next ? shortDate(r.next) : ""));
      var act = el("td", "noprint"), box = el("div", "acts");
      var be = el("button", null, "Szerkesztés"); be.type = "button"; be.addEventListener("click", function () { openRecForm(r); });
      var bd = el("button", null, "Törlés"); bd.type = "button";
      bd.addEventListener("click", function () {
        if (!confirm("Törlöd ezt a bejegyzést (" + r.type + ", " + shortDate(r.date) + ")?")) return;
        collapseRow(tr, function () { records = records.filter(function (x) { return x.id !== r.id; }); saveRecords(); renderRecord(); });
      });
      box.appendChild(be); box.appendChild(bd); act.appendChild(box); tr.appendChild(act);
      body.appendChild(tr);
    });
  }

  function openRecForm(r) {
    refreshRecPets();
    recForm.reset();
    recEditing = r && r.id ? r.id : null;
    var p = petByName((r && r.pet) || recSel.value) || pets[0];
    if (!p) { toast("Előbb vegyél fel egy állatot."); return; }
    recForm.pet.value = p.name;
    recForm.type.value = (r && r.type) || TYPES[0][0];
    recForm.date.value = (r && r.date) || ymd(today());
    recForm.next.value = (r && r.next) || "";
    recForm.product.value = (r && r.product) || ""; recForm.batch.value = (r && r.batch) || "";
    recForm.vet.value = (r && r.vet) || ""; recForm.note.value = (r && r.note) || "";
    recForm.remind.checked = !recEditing;
    $("#recFormTitle").textContent = recEditing ? "Bejegyzés szerkesztése" : "Új bejegyzés";
    lastFocus = document.activeElement;
    recDrawer.hidden = false;
    document.documentElement.classList.add("lock");
    setTimeout(function () { recForm.product.focus(); }, 30);
  }
  function closeRecForm() {
    recDrawer.hidden = true;
    document.documentElement.classList.remove("lock");
    recEditing = null;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
  }
  recDrawer.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeRecForm(); });
  recDrawer.addEventListener("keydown", function (e) { trapFocus($(".drawer-panel", recDrawer), e); });
  $("#recCancel").addEventListener("click", closeRecForm);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !recDrawer.hidden) closeRecForm(); });
  $("#recAdd").addEventListener("click", function () { openRecForm(null); });
  $("#recOwner").addEventListener("input", renderRecord);
  recSel.addEventListener("change", renderRecord);

  recForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if ($("#recSave").disabled) return;
    var pet = petByName(recForm.pet.value);
    if (!pet || !/^\d{4}-\d{2}-\d{2}$/.test(recForm.date.value)) return;
    var r = {
      id: recEditing || uid(), pet: pet.name, type: recForm.type.value, date: recForm.date.value,
      product: recForm.product.value.trim().slice(0, 80), batch: recForm.batch.value.trim().slice(0, 40),
      vet: recForm.vet.value.trim().slice(0, 60), next: /^\d{4}-\d{2}-\d{2}$/.test(recForm.next.value) ? recForm.next.value : "",
      note: recForm.note.value.trim().slice(0, 200)
    };
    if (recEditing) records = records.map(function (x) { return x.id === recEditing ? r : x; });
    else records.push(r);
    saveRecords();
    // emlékeztető a következő esedékességhez
    if (r.next && recForm.remind.checked) {
      var dup = events.some(function (o) { return o.pet === r.pet && o.type === r.type && o.date === r.next; });
      if (!dup) {
        events.push({ id: uid(), pet: r.pet, species: pet.species, type: r.type, date: r.next, time: "", repeat: "none", note: "Esedékes (oltási könyv)" });
        save();
      }
    }
    recSel.value = pet.name;
    toast("Elmentve ✔");
    flashOk($("#recSave"));
    setTimeout(closeRecForm, 480);
    refreshAll();
  });

  function openRecordFor(p) {
    refreshRecPets();
    recSel.value = p.name;
    if (location.hash === "#record") route(); else location.hash = "#record";
  }

  // PDF mentés / nyomtatás: a böngésző nyomtatási ablakából "Mentés PDF-ként"
  $("#recPrint").addEventListener("click", function () { window.print(); });
  var prevTitle = "";
  window.addEventListener("beforeprint", function () {
    if ($("#view-record").hidden) return;
    document.documentElement.classList.add("print-record");
    if (!prevTitle) prevTitle = document.title;
    var p = recPet();
    document.title = "Oltási könyv" + (p ? " – " + p.name : "") + " – GazdiKuckó";
  });
  window.addEventListener("afterprint", function () {
    document.documentElement.classList.remove("print-record");
    if (prevTitle) { document.title = prevTitle; prevTitle = ""; }
  });

  /* =====================================================
     MEGOSZTÁS (Web Share, vágólap tartalékkal)
     ===================================================== */
  function pageUrl(hash) { return location.origin + location.pathname + (hash || ""); }
  function copyText(text) {
    var done = function () { toast("Másolva a vágólapra ✔"); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { window.prompt("Másold ki a szöveget:", text); });
    } else window.prompt("Másold ki a szöveget:", text);
  }
  function shareData(data) {
    var fallback = (data.text ? data.text + "\n" : "") + data.url;
    if (navigator.share) {
      navigator.share(data).catch(function (err) { if (!err || err.name !== "AbortError") copyText(fallback); });
    } else copyText(fallback);
  }
  function shareItem(slug, animal, f, d, labels) {
    var who = animal === "cat" ? "macska" : "kutya";
    shareData({
      title: f.name + " (" + who + ") – GazdiKuckó",
      text: f.name + " (" + who + "): " + labels[d.s] + ". " + d.n,
      url: pageUrl("#" + slug + "/" + animal + "/" + encodeURIComponent(f.name))
    });
  }
  $("#shareSite").addEventListener("click", function () {
    shareData({
      title: "GazdiKuckó",
      text: "Minden, ami a boldog tappancsokhoz kell: mit ehet a kutya és a macska, oltási terv, naptár. Ingyenes, regisztráció nélkül.",
      url: pageUrl("")
    });
  });
  $("#sharePoison").addEventListener("click", function () {
    shareData({
      title: "Mérgezés gyanúja? – GazdiKuckó",
      text: "Mérgezés gyanúja esetén azonnal hívd az állatorvost vagy az ügyeletet. Lépésről lépésre útmutató:",
      url: pageUrl("#poison")
    });
  });

  /* =====================================================
     MOBIL MENÜ: "Több" lap
     ===================================================== */
  function closeSheet() { $("#moreSheet").hidden = true; $("#moreBtn").setAttribute("aria-expanded", "false"); }
  $("#moreBtn").addEventListener("click", function () {
    var open = $("#moreSheet").hidden;
    $("#moreSheet").hidden = !open;
    $("#moreBtn").setAttribute("aria-expanded", String(open));
  });
  $("#moreSheet").addEventListener("click", function (e) {
    if (e.target.closest("[data-close]") || e.target.closest("a")) closeSheet();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });

  /* =====================================================
     OLDALVÁLTÁS (hash alapú)
     ===================================================== */
  var firstRoute = true;
  function closeOverlays() {
    drawer.hidden = true;
    $("#recDrawer").hidden = true;
    $("#qs").hidden = true;
    document.documentElement.classList.remove("lock");
  }
  var VIEWS = ["home", "food", "plants", "health", "cal", "tips", "poison", "tools", "legal", "record"];
  function route() {
    var h = (location.hash || "#home").slice(1);
    var focusForm = false, scrollPlan = false, scrollTool = null, openPetNew = false;
    closeOverlays();
    if (h === "plan") { h = "health"; scrollPlan = true; }
    if (h === "privacy" || h === "terms" || h === "impressum") { scrollTool = "#sec-" + h; h = "legal"; }
    if (h === "feed" || h === "weight") { scrollTool = h === "feed" ? "#feedPanel" : "#weightPanel"; h = "tools"; }
    var dl = h.split("/");
    if ((dl[0] === "food" || dl[0] === "plants") && dl.length >= 3) {
      var dbr = dl[0] === "food" ? foodBrowser : plantBrowser, dname = dl.slice(2).join("/");
      try { dname = decodeURIComponent(dname); } catch (e) {}
      dbr.setAnimal(dl[1] === "cat" ? "cat" : "dog");
      dbr.setQuery(dname);
      h = dl[0];
    }
    if (h === "food-dog" || h === "food-cat") { foodBrowser.setAnimal(h === "food-cat" ? "cat" : "dog"); h = "food"; }
    if (h === "cal-new") { h = "cal"; focusForm = true; }
    if (h === "cal-pet") { h = "cal"; openPetNew = true; }
    if (VIEWS.indexOf(h) === -1) h = "home";
    VIEWS.forEach(function (v) { $("#view-" + v).hidden = v !== h; });
    var moreViews = ["plants", "health", "tips", "poison", "record"];
    $("#moreBtn").setAttribute("aria-current", moreViews.indexOf(h) !== -1 ? "true" : "false");
    closeSheet();
    $$("#nav a, .tabbar a, .sheet-panel a").forEach(function (a) {
      if (a.dataset.view === h || (h === "record" && a.dataset.view === "health")) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    if (h === "cal") { setCalMode(calMode); renderGrid(); renderDay(); }
    if (h === "home") { renderMini(); renderDash(); }
    if (h === "record") renderRecord();
    if (focusForm) {
      resetForm();
      if (prefillPet) { form.pet.value = prefillPet; var pf = petByName(prefillPet); if (pf) form.species.value = pf.species; prefillPet = null; }
      openDrawer();
      try { history.replaceState(null, "", "#cal"); } catch (e) {}
    } else if (openPetNew) {
      openPetForm(null);
      $("#petsCard").scrollIntoView({ block: "start" });
      try { history.replaceState(null, "", "#cal"); } catch (e) {}
    }
    else if (scrollPlan) $("#planPanel").scrollIntoView({ block: "start" });
    else if (scrollTool) $(scrollTool).scrollIntoView({ block: "start" });
    else window.scrollTo(0, 0);
    if (!firstRoute) {
      var hd = document.querySelector("#view-" + h + " h1, #view-" + h + " .vtitle");
      if (hd) { hd.setAttribute("tabindex", "-1"); hd.focus({ preventScroll: true }); }
    }
    firstRoute = false;
    var T = { food: "Mit ehet? – ", plants: "Mérgező növények – ", poison: "Mérgezés gyanúja – ", tools: "Eszközök – ", legal: "Jogi tudnivalók – ", record: "Oltási könyv – ", health: "Egészség & Oltások – ", cal: "Naptár – ", tips: "Tippek – " };
    document.title = h === "home" ? "GazdiKuckó – mit ehet a kutya és a macska, oltások, naptár" : (T[h] || "") + "GazdiKuckó";
  }
  window.addEventListener("hashchange", route);

  /* ---------- indulás ---------- */
  resetForm();
  refreshAll();
  route();
})();
