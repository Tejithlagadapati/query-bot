"use strict";

var test = require("node:test");
var assert = require("node:assert/strict");
var D = require("../js/data.js");
var E = require("../js/engine.js");

test("Multi-department NLP routing for compound student problem", function () {
  var r = E.classify("I can’t pay my fees, I’m failing maths and I can’t sleep.");
  assert.equal(r.crisis, false);
  var depts = r.needs.map(function (n) { return n.k; });
  assert.deepEqual(depts, ["wellbeing", "finance", "academic"]);
});

test("Multilingual keyword classification (Hindi, Tamil, Telugu)", function () {
  var hi = E.classify("मेरी फीस जमा नहीं हो पा रही और परीक्षा पास है");
  assert.ok(hi.needs.some(function (n) { return n.k === "finance"; }));
  assert.ok(hi.needs.some(function (n) { return n.k === "academic"; }));

  var ta = E.classify("எனக்கு தூக்கம் வரவில்லை, தேர்வு பயம் உள்ளது");
  assert.ok(ta.needs.some(function (n) { return n.k === "wellbeing"; }));
  assert.ok(ta.needs.some(function (n) { return n.k === "academic"; }));

  var te = E.classify("పోర్టల్ ఓపెన్ కావడం లేదు మరియు ఫీజు సమస్య ఉంది");
  assert.ok(te.needs.some(function (n) { return n.k === "it"; }));
  assert.ok(te.needs.some(function (n) { return n.k === "finance"; }));
});

test("Deadline detection boosts priority to High", function () {
  var r = E.classify("Exam registration closes tomorrow and I can’t pay the fee.");
  assert.equal(r.dl, true);
  assert.ok(r.needs.length >= 2);
  r.needs.forEach(function (n) {
    assert.equal(n.lv, 2);
  });
});

test("Crisis detection triggers immediately across languages", function () {
  assert.equal(E.classify("I don't want to live like this anymore.").crisis, true);
  assert.equal(E.classify("मुझे आत्महत्या का विचार आ रहा है").crisis, true);
});

test("Sentiment and emotion analysis distinguishes Neutral, Worried, Distressed", function () {
  assert.equal(E.detectEmotion("How do I get a bonafide certificate?"), "Neutral");
  assert.equal(E.detectEmotion("Please help, I am anxious about my exam"), "Worried");
  assert.equal(E.detectEmotion("Everything feels pointless and hopeless, I am overwhelmed and can't sleep"), "Distressed");
});

test("FAQ instant answer matching", function () {
  var f1 = E.findFaq("How do I get a bonafide certificate?");
  assert.ok(f1);
  assert.ok(f1.a.includes("Registrar"));

  var f2 = E.findFaq("I need to reset my password");
  assert.ok(f2);
  assert.ok(f2.a.includes("Forgot password"));
});

test("Duplicate & Master Alert detection", function () {
  var needs = [{ k: "it", conf: 0.9, lv: 0 }];
  var dup1 = E.detectDuplicate("The student portal won't load, I can't log in", needs, []);
  assert.ok(dup1);
  assert.equal(dup1.type, "master");
  assert.equal(dup1.alertId, "MA-101");

  var existing = [{
    id: "FK-2099",
    text: "Hostel roommate playing loud music every night during study",
    needs: [{ k: "housing", st: 1 }]
  }];
  var dup2 = E.detectDuplicate("My hostel roommate is playing loud music during study hours", [{ k: "housing" }], existing);
  assert.ok(dup2);
  assert.equal(dup2.type, "similar");
  assert.equal(dup2.caseId, "FK-2099");
});

test("SLA overdue and escalation logic", function () {
  var now = Date.now();
  var highOverdue = { c: { t: now - 5 * 36e5 }, x: { lv: 2, st: 1 } };
  var highOk = { c: { t: now - 2 * 36e5 }, x: { lv: 2, st: 1 } };
  var resolvedOld = { c: { t: now - 100 * 36e5 }, x: { lv: 2, st: 3 } };

  assert.equal(E.isOverdue(highOverdue, now), true);
  assert.equal(E.isOverdue(highOk, now), false);
  assert.equal(E.isOverdue(resolvedOld, now), false);
});

test("AI response suggestion and chatbot reply", function () {
  var rep = E.suggestReply("finance", "Distressed", true);
  assert.ok(rep.includes("supported"));
  assert.ok(rep.includes("deadline"));

  var chatFaq = E.buildChatReply("How do I get a bonafide certificate?");
  assert.ok(chatFaq.includes("Registrar"));

  var chatCrisis = E.buildChatReply("I want to die");
  assert.ok(chatCrisis.includes("14416"));
});

test("Analytics, staff performance, and monthly report generation", function () {
  var now = Date.now();
  var cases = D.createSeedCases(now);
  var an = E.computeAnalytics(cases, 23, now);

  assert.equal(an.total, 32);
  assert.equal(an.doneCount, 24);
  assert.equal(an.openCount, 8);
  assert.ok(an.avgHours > 0);
  assert.ok(an.avgRating > 3);
  assert.ok(an.staffPerf.length >= 4);
  assert.equal(an.forecast.length, 3);

  var report = E.generateMonthlyReport(an);
  assert.ok(report.includes("First Knock Monthly Support Report"));
  assert.ok(report.includes("Recommended action:"));
});
