(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./data.js"));
  } else {
    root.FKEngine = factory(root.FKData);
  }
}(typeof self !== "undefined" ? self : this, function (D) {
  "use strict";

  function norm(t) {
    return String(t || "").toLowerCase().replace(/[’‘]/g, "'");
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function detectEmotion(t) {
    var l = norm(t);
    var hits = [
      "pointless", "hopeless", "overwhelmed", "panic", "scared",
      "anxious", "stress", "crying", "alone", "worthless",
      "can't sleep", "failing", "exhausted", "helpless", "desperate",
      "तनाव", "नींद", "மன அழுத்தம்", "ఒత్తిడి"
    ].filter(function (w) { return l.indexOf(w) > -1; }).length;

    if (hits >= 3 || /pointless|hopeless|worthless|desperate/.test(l)) return "Distressed";
    if (hits >= 1 || /urgent|please help|asap|!!/.test(l)) return "Worried";
    return "Neutral";
  }

  function classify(t) {
    var l = norm(t);
    for (var i = 0; i < D.CRISIS_KEYWORDS.length; i++) {
      if (l.indexOf(D.CRISIS_KEYWORDS[i]) > -1) {
        return { crisis: true, needs: [], dl: false, emotion: "Distressed" };
      }
    }

    var dl = /(today|tonight|tomorrow|24 hours|few hours|closes|closing|last date|last day|deadline)/.test(l) &&
      /(exam|registration|register|fee|form|submit|application|hall ticket)/.test(l);
    var em = detectEmotion(t);
    var needs = [];

    Object.keys(D.DEPARTMENTS).forEach(function (k) {
      var dept = D.DEPARTMENTS[k];
      var matches = dept.kw.filter(function (w) { return l.indexOf(w) > -1; }).length;
      if (matches > 0) {
        var conf = Math.min(0.96, 0.7 + 0.09 * matches);
        var lv = (dl || em === "Distressed") ? 2 : dept.b;
        needs.push({ k: k, conf: conf, lv: lv });
      }
    });

    needs.sort(function (a, b) {
      return D.DEPARTMENTS[a.k].p - D.DEPARTMENTS[b.k].p;
    });

    return { crisis: false, needs: needs, dl: dl, emotion: em };
  }

  function findFaq(t) {
    var l = norm(t);
    for (var i = 0; i < D.FAQ.length; i++) {
      if (D.FAQ[i].kw.some(function (w) { return l.indexOf(w) > -1; })) {
        return D.FAQ[i];
      }
    }
    return null;
  }

  function detectDuplicate(text, needs, existingCases) {
    var l = norm(text);
    // 1. Check active Master Alerts
    for (var i = 0; i < D.MASTER_ALERTS.length; i++) {
      var ma = D.MASTER_ALERTS[i];
      var hasDept = needs.some(function (n) { return n.k === ma.dept; });
      if (hasDept && ma.keywords.some(function (w) { return l.indexOf(w) > -1; })) {
        return { type: "master", alertId: ma.id, title: ma.title, dept: ma.dept };
      }
    }

    // 2. Check similar open cases via keyword overlap
    var words = l.split(/[^a-z0-9\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F]+/).filter(function (w) {
      return w.length >= 4;
    });
    if (words.length < 2 || !existingCases) return null;

    var needKeys = needs.map(function (n) { return n.k; });
    for (var j = 0; j < existingCases.length; j++) {
      var c = existingCases[j];
      var isOpen = c.needs.some(function (x) { return x.st < 3; });
      if (!isOpen || !c.text) continue;
      var sameDept = c.needs.some(function (x) { return needKeys.indexOf(x.k) > -1; });
      if (!sameDept) continue;
      var cl = norm(c.text);
      var overlap = words.filter(function (w) { return cl.indexOf(w) > -1; }).length;
      if (overlap >= 3) {
        return { type: "similar", caseId: c.id, overlap: overlap };
      }
    }
    return null;
  }

  function isOverdue(item, now) {
    var ref = now || Date.now();
    if (item.x.st >= 3) return false;
    var ageHours = (ref - item.c.t) / 36e5;
    return ageHours > D.SLA_HOURS[item.x.lv] || !!item.x.escalated;
  }

  function etaLabel(lv, dl) {
    if (dl) return "Today, before your deadline";
    if (lv === 2) return "Within 4 hours";
    if (lv === 1) return "1 working day";
    return "2 working days";
  }

  function suggestReply(deptKey, emotion, hasDeadline) {
    var cc = D.DEPARTMENTS[deptKey];
    if (!cc) {
      return "Hello, thank you for reaching out. Our triage team is reviewing your request and will route it to the right department within one working day.";
    }
    var opener = emotion === "Distressed"
      ? "Thank you for sharing this with us—we want to make sure you feel supported right away."
      : "Hello, thank you for reaching out to the " + cc.d + ".";
    var urgency = hasDeadline
      ? " Because your deadline is approaching, we have prioritized your request for today."
      : " We have reviewed your details and are ready to help.";
    var action = cc.chk.length
      ? " Please keep these ready: " + cc.chk.join(", ") + "."
      : " " + cc.act + " during " + cc.hr + ".";
    return opener + urgency + action;
  }

  function buildChatReply(text) {
    var r = classify(text);
    if (r.crisis) {
      return "I’m really glad you reached out. Please call Tele-MANAS at 14416 (free, 24 hours) or 112 if you are in immediate danger. You can also click Urgent help above.";
    }
    var f = r.dl ? null : findFaq(text);
    if (f) {
      return f.a + " (Source: " + f.src + "). Would you like me to turn this into a tracked request anyway?";
    }
    if (!r.needs.length) {
      return "I’m not completely sure which department fits yet. Could you share a little more detail—for example, whether it’s about fees, exams, hostel, IT, or wellbeing?";
    }
    var names = r.needs.map(function (x) { return D.DEPARTMENTS[x.k].n.toLowerCase(); }).join(" and ");
    var first = D.DEPARTMENTS[r.needs[0].k];
    return "That sounds like " + names + ". Your best first stop is the " + first.d + " (" + first.hr + ", free). Click “Turn this chat into a case” below if you want us to route it for you.";
  }

  function flattenTasks(cases) {
    var arr = [];
    cases.forEach(function (c) {
      c.needs.forEach(function (x) {
        arr.push({ c: c, x: x });
      });
    });
    return arr;
  }

  function computeAnalytics(cases, deflectedCount, now) {
    var ref = now || Date.now();
    var tasks = flattenTasks(cases);
    var done = tasks.filter(function (o) { return o.x.st === 3; });
    var open = tasks.filter(function (o) { return o.x.st < 3; });
    var overdue = open.filter(function (o) { return isOverdue(o, ref); });

    function avg(arr) {
      return arr.length ? arr.reduce(function (s, v) { return s + v; }, 0) / arr.length : 0;
    }
    function hoursTaken(o) {
      return Math.max(0.1, ((o.x.resAt || ref) - o.c.t) / 36e5);
    }

    var ks = Object.keys(D.DEPARTMENTS);
    var byDept = ks.map(function (k) {
      var allD = tasks.filter(function (o) { return o.x.k === k; });
      var doneD = allD.filter(function (o) { return o.x.st === 3; });
      var ratedD = doneD.filter(function (o) { return o.x.rate; });
      var ovD = allD.filter(function (o) { return isOverdue(o, ref); });
      var wkD = allD.filter(function (o) { return o.c.t > ref - 6048e5; });
      var slaMet = doneD.filter(function (o) { return hoursTaken(o) <= D.SLA_HOURS[o.x.lv]; }).length;
      return {
        k: k,
        open: allD.length - doneD.length,
        done: doneD.length,
        hrs: avg(doneD.map(hoursTaken)),
        rate: avg(ratedD.map(function (o) { return o.x.rate; })),
        ov: ovD.length,
        wk: wkD.length,
        slaPct: doneD.length ? Math.round((slaMet / doneD.length) * 100) : 100
      };
    });

    var staffPerf = D.STAFF_DIRECTORY.filter(function (s) { return s.dept !== "all"; }).map(function (s) {
      var stTasks = tasks.filter(function (o) { return o.x.assignedTo === s.id; });
      var stDone = stTasks.filter(function (o) { return o.x.st === 3; });
      var stRated = stDone.filter(function (o) { return o.x.rate; });
      return {
        id: s.id,
        name: s.name,
        dept: D.DEPARTMENTS[s.dept] ? D.DEPARTMENTS[s.dept].d : s.dept,
        active: stTasks.length - stDone.length,
        resolved: stDone.length,
        avgHrs: avg(stDone.map(hoursTaken)),
        rating: avg(stRated.map(function (o) { return o.x.rate; }))
      };
    });

    var top = byDept.slice().sort(function (a, b) { return b.wk - a.wk; }).slice(0, 3);
    var rising = byDept.filter(function (s) {
      return s.wk >= 1.5 * D.LAST_WEEK_COUNTS[s.k] && (s.wk - D.LAST_WEEK_COUNTS[s.k]) >= 2;
    });

    var forecast = top.map(function (s) {
      var delta = s.wk - D.LAST_WEEK_COUNTS[s.k];
      var projected = Math.max(1, Math.round(s.wk + Math.max(0, delta * 0.5)));
      return { k: s.k, current: s.wk, projected: projected, rising: rising.indexOf(s) > -1 };
    });

    var ma101Count = D.MASTER_ALERTS[0].baseCount + cases.filter(function (c) {
      return c.ma && c.ma.alertId === "MA-101";
    }).length;

    return {
      total: tasks.length,
      openCount: open.length,
      doneCount: done.length,
      overdueCount: overdue.length,
      avgHours: avg(done.map(hoursTaken)),
      avgRating: avg(done.filter(function (o) { return o.x.rate; }).map(function (o) { return o.x.rate; })),
      deflected: deflectedCount,
      ma101Count: ma101Count,
      byDept: byDept,
      staffPerf: staffPerf,
      top: top,
      rising: rising,
      forecast: forecast,
      oldestOpen: open.slice().sort(function (a, b) { return a.c.t - b.c.t; }).slice(0, 5)
    };
  }

  function generateMonthlyReport(an) {
    var topStr = an.top.map(function (s) {
      return D.DEPARTMENTS[s.k].n + " (" + s.wk + ")";
    }).join(", ");
    var risingStr = an.rising.length
      ? an.rising.map(function (s) { return D.DEPARTMENTS[s.k].n; }).join(", ")
      : "None";
    var topDept = an.top[0] ? D.DEPARTMENTS[an.top[0].k] : D.DEPARTMENTS.academic;

    return [
      "First Knock Monthly Support Report",
      "Generated: " + new Date().toISOString().slice(0, 10),
      "----------------------------------------",
      "Total requests: " + an.total + " (" + an.doneCount + " resolved, " + an.openCount + " open, " + an.overdueCount + " escalated)",
      "Average resolution time: " + an.avgHours.toFixed(1) + " hours",
      "Average student satisfaction: " + an.avgRating.toFixed(1) + " / 5.0",
      "Answered instantly (no ticket needed): " + an.deflected,
      "Duplicates grouped in MA-101: " + an.ma101Count,
      "Most reported this week: " + topStr,
      "Rising issue categories: " + risingStr,
      "",
      "Recommended action: Add temporary capacity at " + topDept.d + " and publish a self-service FAQ for " + topDept.n.toLowerCase() + "."
    ].join("\n");
  }

  return {
    norm: norm,
    escapeHtml: escapeHtml,
    detectEmotion: detectEmotion,
    classify: classify,
    findFaq: findFaq,
    detectDuplicate: detectDuplicate,
    isOverdue: isOverdue,
    etaLabel: etaLabel,
    suggestReply: suggestReply,
    buildChatReply: buildChatReply,
    flattenTasks: flattenTasks,
    computeAnalytics: computeAnalytics,
    generateMonthlyReport: generateMonthlyReport
  };
}));
