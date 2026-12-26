(function () {
  "use strict";

  var D = window.FKData;
  var E = window.FKEngine;
  var $ = function (id) { return document.getElementById(id); };

  var STORAGE_KEY = "fk_state_v4";
  var USER_KEY = "fk_user_v4";

  var S = {
    user: null,
    cases: [],
    n: 2041,
    deflected: 23,
    lang: "en"
  };

  var highlightDepts = null;
  var openRows = {};
  var caseFilter = "All";
  var chatHistory = [];
  var chatBusy = false;

  function tm(t) {
    return new Date(t).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  function tn(k) {
    return k === "triage" ? "Human triage" : (D.DEPARTMENTS[k] ? D.DEPARTMENTS[k].d : k);
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        cases: S.cases,
        n: S.n,
        deflected: S.deflected
      }));
    } catch (e) {}
  }

  function loadCases() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) {}
    if (raw && Array.isArray(raw.cases)) {
      S.cases = raw.cases;
      S.n = raw.n || 2041;
      S.deflected = typeof raw.deflected === "number" ? raw.deflected : 23;
    } else {
      S.cases = D.createSeedCases(Date.now());
      S.n = 2041;
      S.deflected = 23;
      save();
    }
  }

  function renderDeptGrid(id, showCounts) {
    var el = $(id);
    if (!el) return;
    var tasks = showCounts ? E.flattenTasks(S.cases) : [];
    el.innerHTML = Object.keys(D.DEPARTMENTS).map(function (k) {
      var c = D.DEPARTMENTS[k];
      var openCount = showCounts ? tasks.filter(function (o) { return o.x.k === k && o.x.st < 3; }).length : 0;
      var hot = !showCounts && highlightDepts && highlightDepts.indexOf(k) > -1;
      return '<div class="dp' + (hot ? " hot" : "") + '"><b>' + E.escapeHtml(c.d) + '</b><span>' +
        E.escapeHtml(c.n) + (showCounts ? " · " + openCount + " open" : "") + "</span></div>";
    }).join("");
  }

  function updateLivePreview() {
    var text = $("msg").value.trim();
    var el = $("preview");
    if (!text) {
      el.hidden = true;
      highlightDepts = null;
      renderDeptGrid("dh", false);
      return;
    }
    var r = E.classify(text);
    if (r.crisis) {
      el.innerHTML = '<span class="pill red">Urgent safety support recommended</span>';
      el.hidden = false;
      return;
    }
    var pills = [];
    if (r.needs.length) {
      r.needs.forEach(function (n) {
        pills.push('<span class="pill green">' + E.escapeHtml(D.DEPARTMENTS[n.k].d) + "</span>");
      });
      highlightDepts = r.needs.map(function (n) { return n.k; });
    } else {
      pills.push('<span class="pill amber">Human triage (needs review)</span>');
      highlightDepts = null;
    }
    if (r.dl) pills.push('<span class="pill amber">Deadline detected</span>');
    if (r.emotion !== "Neutral") {
      pills.push('<span class="pill ' + (r.emotion === "Distressed" ? "red" : "amber") + '">Tone: ' + r.emotion + "</span>");
    }
    el.innerHTML = '<span class="sm mut">Detected:</span> ' + pills.join(" ");
    el.hidden = false;
    renderDeptGrid("dh", false);
  }

  function submitHelp() {
    var t = $("msg").value.trim();
    if (!t) return;
    $("ia").hidden = true;
    $("load").hidden = false;
    setTimeout(function () {
      $("load").hidden = true;
      var r = E.classify(t);
      if (r.crisis) {
        show("crisis");
        return;
      }
      var f = r.dl ? null : E.findFaq(t);
      if (f) {
        showInstantAnswer(f, t, r);
        return;
      }
      createCase(t, r);
    }, 350);
  }

  function showInstantAnswer(f, t, r) {
    var el = $("ia");
    el.innerHTML =
      "<h2>Instant answer</h2>" +
      "<p>" + E.escapeHtml(f.a) + "</p>" +
      '<p class="sm mut">Source: ' + E.escapeHtml(f.src) + "</p>" +
      '<div class="chk"><b class="sm">Bring with you</b>' +
      f.chk.map(function (c) { return '<label><input type="checkbox"> ' + E.escapeHtml(c) + "</label>"; }).join("") +
      "</div>" +
      '<div class="row">' +
      '<button type="button" class="btn" id="yes">This solved it</button>' +
      '<button type="button" class="btn2" id="no">I still need help</button>' +
      "</div>";
    el.hidden = false;
    $("yes").onclick = function () {
      S.deflected++;
      save();
      el.innerHTML = '<h2>Glad that helped</h2><p class="mut">No case was created, so no team had to spend time on a routine question.</p>';
    };
    $("no").onclick = function () {
      el.hidden = true;
      createCase(t, r);
    };
  }

  function createCase(t, r) {
    var id = "FK-" + (S.n++);
    var now = Date.now();
    var dup = E.detectDuplicate(t, r.needs, S.cases);
    var ma = (dup && dup.type === "master") ? dup : null;
    var sim = (dup && dup.type === "similar") ? dup : null;
    var anon = $("anon").checked;

    var needs = (r.needs.length ? r.needs : [{ k: "triage", lv: 0, conf: 0.5 }]).map(function (x) {
      return {
        k: x.k,
        lv: x.lv,
        conf: x.conf,
        st: 0,
        assignedTo: null,
        hist: [{ t: now, x: D.HX[0] }]
      };
    });

    S.cases.push({
      id: id,
      owner: S.user.id,
      studentName: anon ? null : S.user.name,
      anon: anon,
      dl: r.dl,
      ma: ma,
      sim: sim,
      em: r.emotion,
      lang: S.lang,
      text: t,
      t: now,
      needs: needs
    });

    highlightDepts = needs.map(function (x) { return x.k; });
    save();
    show("case");
  }

  function renderSteps(s) {
    return '<ol class="stp" aria-label="Progress">' + D.STG.map(function (g, i) {
      var cls = i < s ? "d" : (i === s ? "c" : "");
      return '<li class="' + cls + '">' + g + "</li>";
    }).join("") + "</ol>";
  }

  function caseCard(c) {
    var h = '<div class="card hl"><h2>Case ' + E.escapeHtml(c.id) + "</h2>";
    if (c.text) {
      h += '<p class="sm mut">"' + E.escapeHtml(c.text.slice(0, 140)) + (c.text.length > 140 ? "…" : "") + '"</p>';
    }
    if (c.dl) {
      h += '<div class="banner"><b>Deadline detected.</b> Priority was raised to High automatically, and teams are asked to respond today.</div>';
    }
    if (c.em === "Distressed") {
      h += '<div class="banner"><b>Marked urgent.</b> Your message sounds like things are hard right now, so it was raised to High priority. You can also call Tele-MANAS 14416 any time.</div>';
    }
    if (c.ma) {
      h += '<div class="banner red"><b>Known issue (' + E.escapeHtml(c.ma.alertId) + ').</b> Many students are reporting “' + E.escapeHtml(c.ma.title) + '”. Staff are already investigating, and your report was linked.</div>';
    } else if (c.sim) {
      h += '<div class="banner"><b>Similar open request (' + E.escapeHtml(c.sim.caseId) + ').</b> A similar issue is already tracked; we linked your context so teams have full visibility.</div>';
    }

    h += c.needs.map(function (x) {
      var cc = D.DEPARTMENTS[x.k] || {
        n: "Human triage",
        d: "Human triage",
        hr: "Usually within one working day",
        chk: [],
        act: "Reply to the message from the triage desk",
        selfHelp: ""
      };
      var ck = 'data-c="' + E.escapeHtml(c.id) + '" data-k="' + E.escapeHtml(x.k) + '"';
      var fb = "";
      if (x.st === 3) {
        if (x.rate) {
          fb = '<p class="sm">You rated this <b>' + x.rate + ' / 5</b>.' + (x.fbComment ? ' — “' + E.escapeHtml(x.fbComment) + '”' : "") + " Thank you.</p>";
        } else {
          fb = '<div class="act">How was this? ' +
            [1, 2, 3, 4, 5].map(function (num) {
              return '<button type="button" class="star" aria-label="' + num + ' stars" data-f="' + num + '" ' + ck + ">★</button>";
            }).join("") +
            '<div class="row" style="margin-top:6px"><input class="in" style="max-width:260px" data-fc="' + E.escapeHtml(c.id + "|" + x.k) + '" placeholder="Optional feedback comment…" aria-label="Optional feedback comment"></div>' +
            "</div>";
        }
      }

      return '<div class="sub">' +
        "<h3>" + E.escapeHtml(cc.n) + "</h3>" +
        '<p class="sm mut" style="margin:2px 0 6px">' + E.escapeHtml(cc.d + " · " + cc.hr) + "</p>" +
        '<span class="pill green">Free</span>' +
        '<span class="pill ' + D.PC[x.lv] + '">' + D.LV[x.lv] + " priority</span>" +
        (x.conf < 0.75 ? '<span class="pill amber">Checked by a person</span>' : "") +
        renderSteps(x.st) +
        (E.isOverdue({ c: c, x: x }) ? '<div class="banner red"><b>Escalated.</b> This passed its target response time, so it was escalated to the department head.</div>' : "") +
        '<p class="sm" style="margin:0">Currently with: <b>' + E.escapeHtml(cc.d) + "</b> · Response time: <b>" + E.etaLabel(x.lv, c.dl) + "</b></p>" +
        (cc.selfHelp && x.st < 3 ? '<p class="sm mut" style="margin:6px 0 0"><b>Tip while you wait:</b> ' + E.escapeHtml(cc.selfHelp) + "</p>" : "") +
        (x.st === 2 ? '<div class="act"><b>Action needed from you:</b> ' + E.escapeHtml(cc.act) + ' <button type="button" class="btn2" data-r="' + E.escapeHtml(c.id) + '" data-k="' + E.escapeHtml(x.k) + '">I’ve done this</button></div>' : "") +
        fb +
        (cc.chk.length ? '<details class="chk"><summary>Checklist: what to bring</summary>' + cc.chk.map(function (k) { return '<label><input type="checkbox"> ' + E.escapeHtml(k) + "</label>"; }).join("") + "</details>" : "") +
        "<details" + (x.hist.length > 2 ? " open" : "") + "><summary>Timeline</summary>" +
        x.hist.map(function (e) { return '<div class="tl">' + tm(e.t) + " · " + E.escapeHtml(e.x) + "</div>"; }).join("") +
        "</details></div>";
    }).join("");

    return h + "</div>";
  }

  function drawCase() {
    var el = $("case");
    var mine = S.cases.filter(function (c) { return c.owner === S.user.id; }).sort(function (a, b) { return b.t - a.t; });
    var filtered = mine.filter(function (c) {
      var allDone = c.needs.every(function (x) { return x.st === 3; });
      if (caseFilter === "Open") return !allDone;
      if (caseFilter === "Resolved") return allDone;
      return true;
    });

    el.innerHTML =
      '<div class="bc">Home › <b>My requests</b></div>' +
      "<h1>My requests</h1>" +
      '<div class="row" style="margin:0 0 12px">' +
      '<label class="tg">Filter <select id="cflt">' +
      '<option value="All"' + (caseFilter === "All" ? " selected" : "") + ">All requests (" + mine.length + ")</option>" +
      '<option value="Open"' + (caseFilter === "Open" ? " selected" : "") + ">Open</option>" +
      '<option value="Resolved"' + (caseFilter === "Resolved" ? " selected" : "") + ">Resolved</option>" +
      "</select></label></div>" +
      '<div class="grid"><div>' +
      (filtered.length ? filtered.map(caseCard).join("") : '<div class="card"><p class="mut">No matching requests yet.</p><button type="button" class="btn" data-nav="home">Get help</button></div>') +
      '</div><aside><div class="card"><h2>Track a request</h2>' +
      '<label for="tid" class="visually-hidden">Case ID</label>' +
      '<input id="tid" class="in" placeholder="Case ID, e.g. FK-2041">' +
      '<div class="row"><button type="button" class="btn" id="tbtn">Track</button></div>' +
      '<div id="tres"></div></div></aside></div>';

    $("cflt").onchange = function () {
      caseFilter = this.value;
      drawCase();
    };
    $("tbtn").onclick = function () {
      var v = $("tid").value.trim().toUpperCase();
      var found = S.cases.find(function (c) { return c.id === v; });
      $("tres").innerHTML = found ? caseCard(found) : '<p class="sm mut" style="margin-top:10px">No request found with that ID.</p>';
    };
    el.onclick = function (e) {
      var b = e.target.closest("button[data-r],button[data-f]");
      if (!b) return;
      var cid = b.dataset.r || b.dataset.c;
      var c = S.cases.find(function (c) { return c.id === cid; });
      var x = c && c.needs.find(function (x) { return x.k === b.dataset.k; });
      if (!x) return;
      if (b.dataset.f) {
        x.rate = +b.dataset.f;
        var fc = el.querySelector('input[data-fc="' + cid + "|" + b.dataset.k + '"]');
        if (fc && fc.value.trim()) x.fbComment = fc.value.trim();
      } else {
        x.st = 1;
        x.hist.push({ t: Date.now(), x: "Student confirmed action completed" });
      }
      save();
      drawCase();
    };
  }

  function setTaskState(cid, k, st) {
    var c = S.cases.find(function (c) { return c.id === cid; });
    var x = c && c.needs.find(function (x) { return x.k === k; });
    if (!x) return;
    x.st = st;
    if (S.user && S.user.role === "staff" && !x.assignedTo) x.assignedTo = S.user.id;
    if (st === 3) x.resAt = Date.now();
    x.hist.push({ t: Date.now(), x: D.HX[st] + " (" + S.user.id + ")" });
    save();
    drawQueue();
  }

  function drawQueue() {
    var u = S.user;
    var f = $("flt").value;
    var qText = ($("qsearch").value || "").trim().toLowerCase();
    var all = u.dept === "all";
    var scoped = E.flattenTasks(S.cases).filter(function (o) { return all || o.x.k === u.dept; });
    var open = scoped.filter(function (o) { return o.x.st < 3; });
    var overdue = open.filter(function (o) { return E.isOverdue(o); });
    var pendingAlert = open.filter(function (o) { return o.x.st === 0 && (Date.now() - o.c.t) > 2 * 36e5; });
    var hi = open.filter(function (o) { return o.x.lv === 2; }).length;
    var rv = open.filter(function (o) { return o.x.conf < 0.75; }).length;

    var rows = scoped.filter(function (o) {
      var matchFilter = f === "Done"
        ? o.x.st === 3
        : (o.x.st < 3 && (f === "All" || (f === "Review" ? o.x.conf < 0.75 : D.LV[o.x.lv] === f)));
      if (!matchFilter) return false;
      if (!qText) return true;
      return o.c.id.toLowerCase().indexOf(qText) > -1 ||
        (o.c.text || "").toLowerCase().indexOf(qText) > -1 ||
        tn(o.x.k).toLowerCase().indexOf(qText) > -1;
    }).sort(function (a, b) {
      return (E.isOverdue(b) ? 1 : 0) - (E.isOverdue(a) ? 1 : 0) || b.x.lv - a.x.lv || b.c.t - a.c.t;
    });

    var deptOpts = Object.keys(D.DEPARTMENTS).map(function (dk) {
      return '<option value="' + dk + '">' + E.escapeHtml(D.DEPARTMENTS[dk].d) + "</option>";
    }).join("");

    $("q").innerHTML = rows.map(function (o) {
      var x = o.x;
      var c = o.c;
      var key = c.id + "|" + x.k;
      var cc = D.DEPARTMENTS[x.k];
      var a = 'data-c="' + E.escapeHtml(c.id) + '" data-k="' + E.escapeHtml(x.k) + '"';
      var studentCol = c.anon ? '<span class="mut">Anonymous</span>' : E.escapeHtml((c.studentName || "Student") + " (" + c.owner + ")");
      var btn = (x.st < 1 ? '<button type="button" class="btn2" data-a="1" ' + a + ">Pick up</button> " : "") +
        (x.st < 2 ? '<button type="button" class="btn2" data-a="2" ' + a + ">Ask student for action</button> " : "") +
        (x.st < 3 && !E.isOverdue(o) ? '<button type="button" class="btn2" data-esc="1" ' + a + ">Escalate</button> " : "") +
        (x.st < 3 ? '<button type="button" class="btn" data-a="3" ' + a + ">Mark resolved</button>" : "");
      var reassign = x.st < 3
        ? '<div class="row" style="margin:6px 0"><label class="sm">Reassign: <select data-re="' + E.escapeHtml(key) + '"><option value="">Keep current</option>' + deptOpts + '</select></label> <button type="button" class="btn2" data-ra="1" ' + a + ">Move</button></div>"
        : "";
      var rep = x.st < 3
        ? '<div class="row" style="margin:8px 0 0"><textarea class="in" style="max-width:100%;min-height:56px" data-rt="' + E.escapeHtml(key) + '" aria-label="Reply to student" placeholder="Write a reply to the student…"></textarea></div>' +
          '<div class="row" style="margin:6px 0 8px"><button type="button" class="btn2" data-sg="1" ' + a + '>Suggest reply</button><button type="button" class="btn2" data-sr="1" ' + a + ">Send reply</button></div>"
        : "";
      var fl = (c.dl ? '<span class="pill amber">Deadline</span>' : "") +
        (c.ma && x.k === c.ma.dept ? '<span class="pill">' + E.escapeHtml(c.ma.alertId) + "</span>" : "") +
        (c.em === "Distressed" ? '<span class="pill red">Distressed</span>' : (c.em === "Worried" ? '<span class="pill amber">Worried</span>' : "")) +
        (E.isOverdue(o) ? '<span class="pill red">Escalated</span>' : "");

      return '<tr class="r" tabindex="0" data-key="' + E.escapeHtml(key) + '">' +
        "<td>" + E.escapeHtml(c.id) + "</td>" +
        "<td>" + E.escapeHtml(tn(x.k)) + "</td>" +
        "<td>" + studentCol + "</td>" +
        '<td><span class="pill ' + D.PC[x.lv] + '">' + D.LV[x.lv] + "</span></td>" +
        "<td>" + Math.round(x.conf * 100) + "%</td>" +
        "<td>" + D.STG[x.st] + (x.conf < 0.75 && x.st < 3 ? ' <span class="pill amber">Needs review</span>' : "") + "</td>" +
        "<td>" + fl + "</td></tr>" +
        '<tr class="dd" data-d="' + E.escapeHtml(key) + '"' + (openRows[key] ? "" : " hidden") + '><td colspan="7">' +
        "<b>Handoff summary:</b> " + E.escapeHtml(cc ? cc.s : "The message did not clearly match a service. A person reads it and decides the route.") +
        (c.text ? '<div class="sm mut" style="margin-top:4px"><b>Student message:</b> ' + E.escapeHtml(c.text) + "</div>" : "") +
        '<div style="margin:6px 0">' + x.hist.map(function (e) { return '<div class="tl">' + tm(e.t) + " · " + E.escapeHtml(e.x) + "</div>"; }).join("") + "</div>" +
        reassign + rep + btn + "</td></tr>";
    }).join("") || '<tr><td colspan="7" class="mut">No tasks match this filter.</td></tr>';

    $("tiles").innerHTML = [
      [open.length, "Open tasks"],
      [hi, "High priority"],
      [overdue.length, "Escalated (overdue)"],
      [rv, "Need human review"]
    ].map(function (t) { return '<div class="tile"><b>' + t[0] + "</b><span>" + t[1] + "</span></div>"; }).join("");

    var ma101Total = D.MASTER_ALERTS[0].baseCount + S.cases.filter(function (c) { return c.ma && c.ma.alertId === "MA-101"; }).length;
    var alertsHtml = "";
    if (all || u.dept === "it") {
      alertsHtml += '<div class="banner red"><b>Master alert MA-101: Student portal login failures.</b> ' + ma101Total + " similar reports grouped for the IT Service Desk. Status: Investigating.</div>";
    }
    if (overdue.length) {
      alertsHtml += '<div class="banner red"><b>Escalation alert: ' + overdue.length + " overdue task(s).</b> Passed target response time (High 4h, Medium 24h, Low 48h) and escalated to department head.</div>";
    }
    if (pendingAlert.length) {
      alertsHtml += '<div class="banner"><b>Pending alert: ' + pendingAlert.length + " unassigned task(s)</b> waiting over 2 hours in queue.</div>";
    }
    $("alerts").innerHTML = alertsHtml;
    $("dsh").hidden = $("ds").hidden = !all;
    if (all) renderDeptGrid("ds", true);
    setNav();
  }

  function handleQueueInteraction(e) {
    var b = e.target.closest("button[data-a]");
    if (b) {
      setTaskState(b.dataset.c, b.dataset.k, +b.dataset.a);
      return;
    }
    b = e.target.closest("button[data-esc]");
    if (b) {
      var cEsc = S.cases.find(function (c) { return c.id === b.dataset.c; });
      var xEsc = cEsc && cEsc.needs.find(function (x) { return x.k === b.dataset.k; });
      if (xEsc) {
        xEsc.escalated = true;
        xEsc.lv = 2;
        xEsc.hist.push({ t: Date.now(), x: "Manually escalated to department head (" + S.user.id + ")" });
        save();
        drawQueue();
      }
      return;
    }
    b = e.target.closest("button[data-ra]");
    if (b) {
      var cRe = S.cases.find(function (c) { return c.id === b.dataset.c; });
      var xRe = cRe && cRe.needs.find(function (x) { return x.k === b.dataset.k; });
      var sel = document.querySelector('select[data-re="' + b.dataset.c + "|" + b.dataset.k + '"]');
      if (xRe && sel && sel.value) {
        var oldDept = tn(xRe.k);
        xRe.k = sel.value;
        xRe.conf = 1.0;
        xRe.hist.push({ t: Date.now(), x: "Reassigned from " + oldDept + " to " + tn(sel.value) + " (" + S.user.id + ")" });
        save();
        drawQueue();
      }
      return;
    }
    b = e.target.closest("button[data-sg],button[data-sr]");
    if (b) {
      var c = S.cases.find(function (c) { return c.id === b.dataset.c; });
      var x = c && c.needs.find(function (x) { return x.k === b.dataset.k; });
      if (!x) return;
      var ta = document.querySelector('textarea[data-rt="' + c.id + "|" + x.k + '"]');
      if (b.dataset.sr) {
        var v = ta.value.trim();
        if (!v) return;
        x.hist.push({ t: Date.now(), x: "Reply from " + tn(x.k) + ": " + v });
        if (x.st < 1) x.st = 1;
        save();
        drawQueue();
        return;
      }
      ta.value = E.suggestReply(x.k, c.em, c.dl);
      return;
    }
    var r = e.target.closest("tr.r");
    if (r) {
      var k = r.dataset.key;
      var d = document.querySelector('tr[data-d="' + k + '"]');
      openRows[k] = d.hidden;
      d.hidden = !d.hidden;
    }
  }

  function drawAdmin() {
    var an = E.computeAnalytics(S.cases, S.deflected, Date.now());
    var rep = E.generateMonthlyReport(an);
    var mx = Math.max.apply(null, an.byDept.map(function (s) { return s.open + s.done; })) || 1;
    var tl = [
      [an.total, "Total requests"],
      [an.openCount, "Open"],
      [an.doneCount, "Resolved"],
      [an.overdueCount, "Escalated"],
      [an.avgHours.toFixed(1), "Avg hours to resolve"],
      [an.avgRating.toFixed(1) + " / 5", "Avg satisfaction"],
      [an.deflected, "Answered instantly"],
      [an.ma101Count, "Duplicates in MA-101"]
    ];

    $("admin").innerHTML =
      '<div class="bc">Home › Admin › <b>Analytics</b></div>' +
      "<h1>Analytics</h1>" +
      '<p class="mut">Live metrics updated as requests are created, escalated, and resolved.</p>' +
      '<div class="tiles">' + tl.map(function (t) { return '<div class="tile"><b>' + t[0] + "</b><span>" + t[1] + "</span></div>"; }).join("") + "</div>" +
      '<div class="grid"><div>' +
      '<div class="card"><h2>Requests by department</h2>' +
      an.byDept.map(function (s) {
        return '<div class="bar"><span style="width:175px">' + E.escapeHtml(D.DEPARTMENTS[s.k].d) + '</span><i style="width:' + Math.round(s.done / mx * 150) + 'px"></i><i class="o" style="width:' + Math.round(s.open / mx * 150) + 'px"></i><span class="mut">' + s.done + " resolved · " + s.open + " open</span></div>";
      }).join("") +
      '<p class="sm mut" style="margin:8px 0 0">Green is resolved, orange is open.</p></div>' +
      '<div class="card"><h2>Department performance & SLA</h2><div class="sc"><table style="min-width:520px">' +
      '<caption class="visually-hidden">Department performance metrics</caption>' +
      '<thead><tr><th scope="col">Department</th><th scope="col">Resolved</th><th scope="col">Avg hours</th><th scope="col">SLA met</th><th scope="col">Rating</th><th scope="col">Overdue</th></tr></thead><tbody>' +
      an.byDept.map(function (s) {
        return "<tr><td>" + E.escapeHtml(D.DEPARTMENTS[s.k].d) + "</td><td>" + s.done + "</td><td>" + s.hrs.toFixed(1) + "</td><td>" + s.slaPct + "%</td><td>" + (s.rate ? s.rate.toFixed(1) : "–") + "</td><td>" + (s.ov ? '<span class="pill red">' + s.ov + "</span>" : "0") + "</td></tr>";
      }).join("") + "</tbody></table></div></div>" +
      '<div class="card"><h2>Staff performance</h2><div class="sc"><table style="min-width:520px">' +
      '<caption class="visually-hidden">Staff performance metrics</caption>' +
      '<thead><tr><th scope="col">Staff</th><th scope="col">Department</th><th scope="col">Active</th><th scope="col">Resolved</th><th scope="col">Avg hours</th><th scope="col">Rating</th></tr></thead><tbody>' +
      an.staffPerf.map(function (st) {
        return "<tr><td>" + E.escapeHtml(st.name + " (" + st.id + ")") + "</td><td>" + E.escapeHtml(st.dept) + "</td><td>" + st.active + "</td><td>" + st.resolved + "</td><td>" + (st.resolved ? st.avgHrs.toFixed(1) : "–") + "</td><td>" + (st.rating ? st.rating.toFixed(1) : "–") + "</td></tr>";
      }).join("") + "</tbody></table></div></div>" +
      "</div><aside>" +
      '<div class="card"><h2>Predictive issue trends</h2><p class="sm mut">This week vs last week with next-week volume forecast.</p>' +
      an.byDept.slice().sort(function (a, b) { return b.wk - a.wk; }).slice(0, 6).map(function (s) {
        var d = s.wk - D.LAST_WEEK_COUNTS[s.k];
        var isRising = an.rising.indexOf(s) > -1;
        return '<div class="bar"><span style="width:150px">' + E.escapeHtml(D.DEPARTMENTS[s.k].n) + "</span><b>" + s.wk + '</b><span class="' + (d > 0 ? "up" : "dn") + '">' + (d > 0 ? "▲ +" : (d < 0 ? "▼ " : "= ")) + (d || "") + "</span>" + (isRising ? '<span class="pill red">Rising</span>' : "") + "</div>";
      }).join("") +
      '<div class="sub"><h3>Next-week forecast</h3>' +
      an.forecast.map(function (f) {
        return '<div class="sm mut">' + E.escapeHtml(D.DEPARTMENTS[f.k].n) + ": ~" + f.projected + " expected" + (f.rising ? " (allocate extra staff)" : "") + "</div>";
      }).join("") + "</div></div>" +
      '<div class="card"><h2>Unresolved, oldest first</h2>' +
      (an.oldestOpen.map(function (o) {
        return '<div class="bar"><span style="width:65px">' + E.escapeHtml(o.c.id) + "</span><span>" + E.escapeHtml(tn(o.x.k)) + '</span><span class="mut">' + Math.round((Date.now() - o.c.t) / 36e5) + "h</span>" + (E.isOverdue(o) ? '<span class="pill red">Escalated</span>' : "") + "</div>";
      }).join("") || '<p class="sm mut">Nothing open.</p>') + "</div>" +
      '<div class="card"><h2>Monthly report</h2><pre class="rep" id="rep"></pre><div class="row" style="margin:0"><button type="button" class="btn2" id="cp">Copy report</button><button type="button" class="btn2" id="dlrep">Download .txt</button></div><p class="sm mut" style="margin:8px 0 0">Generated automatically for department heads on the 1st of each month.</p></div>' +
      "</aside></div>";

    $("rep").textContent = rep;
    $("cp").onclick = function () {
      var txt = $("rep").textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { $("cp").textContent = "Copied"; });
      } else {
        $("cp").textContent = "Copy unsupported";
      }
    };
    $("dlrep").onclick = function () {
      var blob = new Blob([rep], { type: "text/plain;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "first-knock-monthly-report.txt";
      a.click();
      URL.revokeObjectURL(a.href);
    };
  }

  function setNav() {
    var u = S.user;
    var st = u && u.role === "staff";
    var ad = st && u.dept === "all";
    var studentActions = 0;
    var staffUrgent = 0;

    document.querySelectorAll("nav button").forEach(function (b) {
      var v = b.dataset.v;
      b.hidden = !u || (v === "admin" ? !ad : (st ? v !== "staff" : v === "staff"));
    });

    if (u && !st) {
      E.flattenTasks(S.cases).forEach(function (o) {
        if (o.c.owner === u.id && o.x.st === 2) studentActions++;
      });
    }
    if (st) {
      E.flattenTasks(S.cases).forEach(function (o) {
        if ((ad || o.x.k === u.dept) && E.isOverdue(o)) staffUrgent++;
      });
    }

    $("nc").textContent = (D.I18N[S.lang].navCase || "My requests") + (studentActions ? " (" + studentActions + ")" : "");
    $("ns").textContent = (D.I18N[S.lang].navStaff || "Department queue") + (staffUrgent ? " (" + staffUrgent + " escalated)" : "");
    $("who").hidden = $("out").hidden = !u;
    if (u) {
      $("who").textContent = st ? (ad ? "Admin" : tn(u.dept)) + " · staff" : u.name + " · " + u.id;
    }
  }

  function show(v, keepScroll) {
    var u = S.user;
    if (!u && v !== "crisis") v = "login";
    else if (u && u.role === "staff" && (v === "home" || v === "case" || (v === "admin" && u.dept !== "all"))) v = "staff";
    else if (u && u.role === "student" && (v === "staff" || v === "admin")) v = "home";

    document.querySelectorAll(".view").forEach(function (e) { e.classList.toggle("on", e.id === v); });
    document.querySelectorAll("nav button").forEach(function (b) { b.setAttribute("aria-current", b.dataset.v === v); });

    if (v === "case") drawCase();
    if (v === "staff") drawQueue();
    if (v === "admin") drawAdmin();
    if (v === "home") {
      renderDeptGrid("dh", false);
      updateLivePreview();
    }
    setNav();
    if (!keepScroll) window.scrollTo(0, 0);
  }

  function signIn(u) {
    S.user = u;
    try { sessionStorage.setItem(USER_KEY, JSON.stringify(u)); } catch (e) {}
    show(u.role === "staff" ? "staff" : "home");
  }

  function applyLang() {
    S.lang = $("lang").value;
    var t = D.I18N[S.lang] || D.I18N.en;
    document.documentElement.lang = S.lang;
    $("t1").textContent = t.homeTitle;
    $("t2").textContent = t.homeSub;
    $("msg").placeholder = t.placeholder;
    $("send").textContent = t.getHelp;
    $("mic").textContent = t.speak;
    $("t3").textContent = t.anon;
    $("t4").textContent = t.anonNote;
    $("load").textContent = t.loading;
    $("t5").textContent = t.deptsTitle;
    $("t6").textContent = t.deptsSub;
    $("t7").textContent = t.examplesTitle;
    $("t8").textContent = t.howTitle;
    $("h1").textContent = t.how1;
    $("h2").textContent = t.how2;
    $("h3").textContent = t.how3;
    $("cl").textContent = t.urgent;
    $("out").textContent = t.signOut;
    $("fab").textContent = t.askBtn;
    $("ctitle").textContent = t.chatTitle;
    $("cgreet").textContent = t.chatGreeting;
    $("ci").placeholder = t.chatPlaceholder;
    $("cs").textContent = t.chatSend;
    $("tocase").textContent = t.chatToCase;
    $("cnote").textContent = t.chatNote;
    setNav();
  }

  // Voice input via Web Speech API
  function initVoice() {
    var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    var micBtn = $("mic");
    var vs = $("voice-status");
    if (!SpeechRec) {
      micBtn.onclick = function () {
        vs.textContent = "Voice dictation is not supported in this browser. Please type your message.";
        vs.hidden = false;
      };
      return;
    }
    var rec = new SpeechRec();
    var listening = false;
    rec.interimResults = false;
    rec.continuous = false;

    rec.onresult = function (event) {
      var transcript = event.results[0][0].transcript;
      var m = $("msg");
      m.value = (m.value && !/\s$/.test(m.value) ? m.value + " " : m.value) + transcript;
      updateLivePreview();
    };
    rec.onend = function () {
      listening = false;
      micBtn.classList.remove("listening");
      micBtn.textContent = (D.I18N[S.lang] || D.I18N.en).speak;
      vs.hidden = true;
    };
    rec.onerror = function (ev) {
      listening = false;
      micBtn.classList.remove("listening");
      micBtn.textContent = (D.I18N[S.lang] || D.I18N.en).speak;
      vs.textContent = "Voice input error: " + ev.error;
      vs.hidden = false;
    };

    micBtn.onclick = function () {
      if (listening) {
        rec.stop();
      } else {
        rec.lang = D.SPEECH_LOCALES[S.lang] || "en-IN";
        listening = true;
        micBtn.classList.add("listening");
        micBtn.textContent = (D.I18N[S.lang] || D.I18N.en).stopSpeak;
        vs.textContent = "Listening (" + rec.lang + ")… speak now.";
        vs.hidden = false;
        try { rec.start(); } catch (e) { rec.stop(); }
      }
    };
  }

  // Chatbot
  function addChatMsg(role, text) {
    var d = document.createElement("div");
    d.className = "m " + role;
    d.textContent = text;
    $("log").appendChild(d);
    $("log").scrollTop = 1e9;
    return d;
  }

  function sendChat() {
    var v = $("ci").value.trim();
    if (chatBusy || !v) return;
    chatBusy = true;
    $("ci").value = "";
    addChatMsg("u", v);
    chatHistory.push({ role: "user", text: v });
    var reply = E.buildChatReply(v);
    setTimeout(function () {
      addChatMsg("a", reply);
      chatHistory.push({ role: "bot", text: reply });
      chatBusy = false;
    }, 200);
  }

  // Initialize
  Object.keys(D.DEPARTMENTS).concat(["triage", "all"]).forEach(function (k) {
    var o = document.createElement("option");
    o.value = k;
    o.textContent = k === "all" ? "All departments (admin)" : (k === "triage" ? "Human triage desk" : D.DEPARTMENTS[k].d);
    $("ld").appendChild(o);
  });

  $("ls1").onclick = function () {
    var nm = $("ln").value.trim();
    var id = $("lid").value.trim();
    if (!nm || !id) {
      $("lerr1").textContent = "Please enter both your name and student ID.";
      $("lerr1").hidden = false;
      return;
    }
    $("lerr1").hidden = true;
    signIn({ role: "student", name: nm, id: id });
  };

  $("ls2").onclick = function () {
    signIn({ role: "staff", dept: $("ld").value, id: $("lsid").value.trim() || "STF-014" });
  };

  $("out").onclick = function () {
    S.user = null;
    try { sessionStorage.removeItem(USER_KEY); } catch (e) {}
    show("login");
  };

  document.addEventListener("click", function (e) {
    var navBtn = e.target.closest("[data-nav]");
    if (navBtn) show(navBtn.dataset.nav);
  });

  document.querySelectorAll("nav button").forEach(function (b) {
    b.onclick = function () { show(b.dataset.v); };
  });

  document.querySelectorAll(".chip[data-s]").forEach(function (b) {
    b.onclick = function () {
      $("msg").value = b.dataset.s;
      updateLivePreview();
      $("msg").focus();
    };
  });

  $("msg").addEventListener("input", updateLivePreview);
  $("send").onclick = submitHelp;
  $("cl").onclick = function () { show("crisis"); };
  $("alert-counselor").onclick = function () {
    var now = Date.now();
    var id = "FK-" + (S.n++);
    S.cases.push({
      id: id,
      owner: S.user ? S.user.id : "anonymous",
      studentName: null,
      anon: true,
      dl: true,
      ma: null,
      em: "Distressed",
      lang: S.lang,
      text: "Urgent counselor callback requested via Crisis page.",
      t: now,
      needs: [{ k: "wellbeing", lv: 2, conf: 1.0, st: 0, escalated: true, hist: [{ t: now, x: "Urgent crisis alert sent to Student Counseling Centre" }] }]
    });
    save();
    $("crisis-status").textContent = "Urgent alert " + id + " sent to the Student Counseling Centre.";
    $("crisis-status").hidden = false;
  };

  $("flt").onchange = drawQueue;
  $("qsearch").oninput = drawQueue;
  $("q").onclick = handleQueueInteraction;
  $("q").onkeydown = function (e) { if (e.key === "Enter") handleQueueInteraction(e); };
  $("lang").onchange = applyLang;

  $("cs").onclick = sendChat;
  $("ci").onkeydown = function (e) { if (e.key === "Enter") sendChat(); };
  $("fab").onclick = function () {
    var o = $("chat").hidden;
    $("chat").hidden = !o;
    this.setAttribute("aria-expanded", o);
    if (o) $("ci").focus();
  };
  $("cx").onclick = function () {
    $("chat").hidden = true;
    $("fab").setAttribute("aria-expanded", false);
  };
  $("tocase").onclick = function () {
    var u = chatHistory.filter(function (h) { return h.role === "user"; }).map(function (h) { return h.text; }).join(" ");
    if (u) {
      $("msg").value = u;
      $("chat").hidden = true;
      show("home");
    }
  };

  window.addEventListener("storage", function (e) {
    if (e.key === STORAGE_KEY) {
      loadCases();
      var v = document.querySelector(".view.on");
      if (v) show(v.id, true);
    }
  });

  loadCases();
  initVoice();
  try { S.user = JSON.parse(sessionStorage.getItem(USER_KEY)); } catch (e) {}
  show(S.user ? (S.user.role === "staff" ? "staff" : "home") : "login");
}());
