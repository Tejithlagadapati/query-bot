(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FKData = factory();
  }
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var LV = ["Low", "Medium", "High"];
  var PC = ["", "amber", "red"];
  var STG = ["Received", "With desk", "Action needed", "Resolved"];
  var SLA_HOURS = [48, 24, 4];
  var HX = [
    "Case received",
    "Picked up by the team",
    "Team needs something from you",
    "Marked resolved"
  ];

  var LANG_NAMES = { en: "English", hi: "हिन्दी", ta: "தமிழ்", te: "తెలుగు" };
  var SPEECH_LOCALES = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" };

  var I18N = {
    en: {
      navHome: "Get help",
      navCase: "My requests",
      navStaff: "Department queue",
      navAdmin: "Analytics",
      urgent: "Urgent help",
      signOut: "Sign out",
      homeTitle: "How can we help?",
      homeSub: "Describe it in your own words. We’ll find the right team, so you don’t need to know who to ask.",
      placeholder: "Describe your problem in English, Hindi, Tamil, or Telugu…",
      getHelp: "Get help",
      speak: "Speak",
      stopSpeak: "Stop listening",
      anon: "Stay anonymous",
      anonNote: "Anonymous is on by default. Staff only see your name if you turn this off.",
      loading: "Reading your message and finding the right teams…",
      deptsTitle: "12 departments, one front door",
      deptsSub: "Today a student has to know which of these to approach. Here they don’t. Teams light up when your message matches.",
      examplesTitle: "Try an example",
      howTitle: "How it works",
      how1: "You tell us once.",
      how2: "You get an instant answer if one exists.",
      how3: "Otherwise each team gets only its part, with a clear checklist and a live tracker.",
      chatTitle: "First Knock assistant",
      chatGreeting: "Hi, I can help you find the right support. What’s going on?",
      chatPlaceholder: "Type here…",
      chatSend: "Send",
      chatToCase: "Turn this chat into a case",
      chatNote: "AI guide, not a counselor.",
      askBtn: "Ask First Knock"
    },
    hi: {
      navHome: "मदद पाएँ",
      navCase: "मेरे अनुरोध",
      navStaff: "विभाग कतार",
      navAdmin: "एनालिटिक्स",
      urgent: "आपातकालीन सहायता",
      signOut: "साइन आउट",
      homeTitle: "हम आपकी कैसे मदद कर सकते हैं?",
      homeSub: "अपनी समस्या अपने शब्दों में लिखें। हम सही टीम ढूँढ देंगे, आपको पता होने की ज़रूरत नहीं।",
      placeholder: "अपनी समस्या हिन्दी, अंग्रेज़ी, तमिल या तेलुगु में लिखें…",
      getHelp: "मदद पाएँ",
      speak: "बोलकर लिखें",
      stopSpeak: "सुनना बंद करें",
      anon: "गुमनाम रहें",
      anonNote: "गुमनाम विकल्प डिफ़ॉल्ट रूप से चालू है। इसे बंद करने पर ही स्टाफ आपका नाम देख पाएगा।",
      loading: "आपका संदेश पढ़ा जा रहा है और सही टीम ढूँढी जा रही है…",
      deptsTitle: "12 विभाग, एक ही द्वार",
      deptsSub: "अब छात्र को यह जानने की ज़रूरत नहीं कि किस विभाग में जाएँ। सही टीम अपने आप चुनी जाती है।",
      examplesTitle: "उदाहरण आज़माएँ",
      howTitle: "यह कैसे काम करता है",
      how1: "आप एक बार अपनी बात बताते हैं।",
      how2: "यदि उत्तर उपलब्ध है तो तुरंत समाधान मिलता है।",
      how3: "वरना हर विभाग को केवल उसका हिस्सा, चेकलिस्ट और लाइव ट्रैकर मिलता है।",
      chatTitle: "फर्स्ट नॉक सहायक",
      chatGreeting: "नमस्ते, मैं आपको सही सहायता ढूँढने में मदद कर सकता हूँ। क्या समस्या है?",
      chatPlaceholder: "यहाँ लिखें…",
      chatSend: "भेजें",
      chatToCase: "इस चैट को केस में बदलें",
      chatNote: "एआई गाइड, काउंसलर नहीं।",
      askBtn: "सहायक से पूछें"
    },
    ta: {
      navHome: "உதவி பெறுக",
      navCase: "என் கோரிக்கைகள்",
      navStaff: "துறை வரிசை",
      navAdmin: "பகுப்பாய்வு",
      urgent: "அவசர உதவி",
      signOut: "வெளியேறு",
      homeTitle: "நாங்கள் எப்படி உதவலாம்?",
      homeSub: "உங்கள் பிரச்சினையை உங்கள் வார்த்தைகளில் எழுதுங்கள். சரியான குழுவை நாங்கள் கண்டுபிடிப்போம்.",
      placeholder: "உங்கள் பிரச்சினையை தமிழ், ஆங்கிலம், இந்தி அல்லது தெலுங்கில் எழுதுங்கள்…",
      getHelp: "உதவி பெறுங்கள்",
      speak: "பேசி உள்ளிடவும்",
      stopSpeak: "கேட்பதை நிறுத்து",
      anon: "பெயரை மறைக்கவும்",
      anonNote: "இயல்பாகவே பெயர் மறைக்கப்பட்டுள்ளது. நீங்கள் விரும்பினால் மட்டுமே பெயர் பகிரப்படும்.",
      loading: "உங்கள் செய்தியைப் படித்து சரியான குழுவைக் கண்டறிகிறோம்…",
      deptsTitle: "12 துறைகள், ஒரே நுழைவாயில்",
      deptsSub: "எந்தத் துறையை அணுக வேண்டும் என்று மாணவர் யோசிக்கத் தேவையில்லை.",
      examplesTitle: "எடுத்துக்காட்டை முயற்சிக்கவும்",
      howTitle: "எப்படி செயல்படுகிறது",
      how1: "நீங்கள் ஒருமுறை சொன்னால் போதும்.",
      how2: "உடனடி பதில் இருந்தால் உடனே கிடைக்கும்.",
      how3: "இல்லையெனில் ஒவ்வொரு குழுவும் அதற்கான பகுதியையும் நேரடி டிராக்கரையும் பெறும்.",
      chatTitle: "ஃபர்ஸ்ட் நாக் உதவியாளர்",
      chatGreeting: "வணக்கம், சரியான உதவியைக் கண்டறிய நான் உதவ முடியும். என்ன பிரச்சினை?",
      chatPlaceholder: "இங்கே தட்டச்சு செய்க…",
      chatSend: "அனுப்பு",
      chatToCase: "இதை வழக்காக மாற்று",
      chatNote: "AI வழிகாட்டி, ஆலோசகர் அல்ல.",
      askBtn: "உதவியாளரிடம் கேளுங்கள்"
    },
    te: {
      navHome: "సహాయం పొందండి",
      navCase: "నా అభ్యర్థనలు",
      navStaff: "విభాగ క్యూ",
      navAdmin: "విశ్లేషణలు",
      urgent: "అత్యవసర సహాయం",
      signOut: "సైన్ అవుట్",
      homeTitle: "మేము మీకు ఎలా సహాయం చేయగలము?",
      homeSub: "మీ సమస్యను మీ మాటల్లో రాయండి. సరైన బృందాన్ని మేము కనుగొంటాము.",
      placeholder: "మీ సమస్యను తెలుగు, ఇంగ్లీష్, హిందీ లేదా తమిళంలో రాయండి…",
      getHelp: "సహాయం పొందండి",
      speak: "మాట్లాడండి",
      stopSpeak: "వినడం ఆపండి",
      anon: "పేరు దాచండి",
      anonNote: "పేరు దాచడం డిఫాల్ట్‌గా ఆన్‌లో ఉంటుంది. మీరు ఆఫ్ చేస్తేనే సిబ్బందికి పేరు కనిపిస్తుంది.",
      loading: "మీ సందేశాన్ని చదివి సరైన బృందాలను కనుగొంటున్నాము…",
      deptsTitle: "12 విభాగాలు, ఒకే ద్వారం",
      deptsSub: "ఏ విభాగాన్ని సంప్రదించాలో విద్యార్థికి ముందే తెలియాల్సిన అవసరం లేదు.",
      examplesTitle: "ఉదాహరణ ప్రయత్నించండి",
      howTitle: "ఇది ఎలా పనిచేస్తుంది",
      how1: "మీరు ఒక్కసారి చెబితే చాలు.",
      how2: "తక్షణ సమాధానం ఉంటే వెంటనే వస్తుంది.",
      how3: "లేకపోతే ప్రతి బృందానికి దాని భాగం, చెక్‌లిస్ట్ మరియు లైవ్ ట్రాకర్ అందుతాయి.",
      chatTitle: "ఫస్ట్ నాక్ సహాయకుడు",
      chatGreeting: "నమస్కారం, సరైన సహాయం కనుగొనడంలో నేను సహాయం చేయగలను. ఏమి జరిగింది?",
      chatPlaceholder: "ఇక్కడ టైప్ చేయండి…",
      chatSend: "పంపండి",
      chatToCase: "ఈ చాట్‌ను కేసుగా మార్చండి",
      chatNote: "AI గైడ్, కౌన్సెలర్ కాదు.",
      askBtn: "సహాయకుడిని అడగండి"
    }
  };

  var DEPARTMENTS = {
    wellbeing: {
      n: "Counseling and wellbeing",
      d: "Student Counseling Centre",
      hr: "Mon–Sat, 9:00–17:00",
      b: 2,
      p: 0,
      kw: ["sleep", "stress", "anxious", "anxiety", "lonely", "overwhelmed", "panic", "sad", "exhausted", "depressed", "mental", "नींद", "तनाव", "தூக்கம்", "மன அழுத்தம்", "నిద్ర", "ఒత్తిడి"],
      s: "Student reports sleep problems or emotional stress affecting daily life. Offer a first conversation.",
      chk: ["Nothing to prepare. Walk in or pick a time that suits you"],
      act: "Choose a time for a first conversation",
      selfHelp: "Try 4-7-8 breathing for 2 minutes, and know you can walk into the Counseling Centre any time during working hours—no appointment needed."
    },
    finance: {
      n: "Fees and financial aid",
      d: "Accounts and Scholarship Cell",
      hr: "Mon–Fri, 10:00–16:00",
      b: 1,
      p: 1,
      kw: ["fee", "fees", "pay", "rent", "money", "scholarship", "afford", "loan", "tuition", "फीस", "शुल्क", "पैसे", "கட்டணம்", "பணம்", "ఫీజు", "డబ్బు"],
      s: "Student reports difficulty paying fees. Check for extensions, installments or scholarships.",
      chk: ["College ID card", "Last fee receipt", "Fee-due letter", "Income certificate (if applying for aid)"],
      act: "Bring the documents in the checklist",
      selfHelp: "Students facing financial hardship can request a 2-part installment plan or emergency fee extension before the due date."
    },
    academic: {
      n: "Academic support",
      d: "Academic Advising Office",
      hr: "Mon–Fri, 11:00–17:00",
      b: 0,
      p: 2,
      kw: ["fail", "failing", "marks", "maths", "exam", "grades", "backlog", "attendance", "registration", "subject", "study", "परीक्षा", "फेल", "தேர்வு", "பரீட்சை", "పరీక్ష", "ఫెయిల్"],
      s: "Student reports an academic problem. Offer advising and a study or registration plan.",
      chk: ["Latest marks card", "Attendance record", "List of subjects you’re struggling in"],
      act: "Book a meeting with your advisor",
      selfHelp: "Peer tutoring slots are open every Tuesday and Thursday afternoon at the Advising Office."
    },
    it: {
      n: "IT help",
      d: "IT Service Desk",
      hr: "Mon–Sat, 9:00–18:00",
      b: 0,
      p: 3,
      kw: ["wifi", "wi-fi", "login", "log in", "portal", "password", "won't load", "wont load", "email", "otp", "network", "पोर्टल", "पासवर्ड", "போர்டல்", "పోర్టల్"],
      s: "Student cannot use a campus system. Check the status of known incidents first.",
      chk: ["Your student ID number", "A screenshot of the error"],
      act: "Share a screenshot of the error",
      selfHelp: "If the portal fails to load, try clearing browser cache or using campus Wi-Fi; password resets can be triggered from the login screen."
    },
    housing: {
      n: "Hostel and housing",
      d: "Hostel Warden’s Office",
      hr: "Daily, 8:00–20:00",
      b: 1,
      p: 3,
      kw: ["hostel", "roommate", "accommodation", "warden", "room", "mess", "water", "electricity", "हॉस्टल", "விடுதி", "హాస్టల్"],
      s: "Student reports a hostel or housing issue.",
      chk: ["Hostel room number", "Short description of the issue"],
      act: "Share your room number",
      selfHelp: "Urgent maintenance (water/power) is logged directly at the hostel caretaker desk for same-day repair."
    },
    library: {
      n: "Library and learning resources",
      d: "Central Library",
      hr: "Mon–Sat, 8:00–20:00",
      b: 0,
      p: 3,
      kw: ["library", "journal", "reading room", "borrow", "book", "ebook"],
      s: "Student needs library access or learning resources.",
      chk: ["College ID card", "Book or journal title"],
      act: "Bring your ID card to the help desk",
      selfHelp: "Remote journal access is available using your college email via the library portal."
    },
    placement: {
      n: "Careers and placements",
      d: "Training and Placement Cell",
      hr: "Mon–Fri, 10:00–17:00",
      b: 1,
      p: 2,
      kw: ["placement", "internship", "resume", "interview", "career", "job", "noc"],
      s: "Student needs help with placements or an internship application.",
      chk: ["Updated resume", "Latest marks card"],
      act: "Upload your updated resume",
      selfHelp: "Resume review clinics run every Friday 14:00–16:00 at the Placement Cell."
    },
    health: {
      n: "Health and medical",
      d: "Campus Health Centre",
      hr: "Daily, 9:00–21:00",
      b: 1,
      p: 1,
      kw: ["fever", "doctor", "medical", "sick", "injury", "medicine", "unwell", "clinic", "बुखार", "காய்ச்சல்", "జ్వరం"],
      s: "Student reports a health issue and needs a consultation.",
      chk: ["College ID card", "Previous prescriptions (if any)"],
      act: "Visit the health centre or request a call",
      selfHelp: "Basic consultations and first-aid at the Campus Health Centre are free with your student ID."
    },
    transport: {
      n: "Transport",
      d: "Transport Office",
      hr: "Mon–Sat, 8:00–17:00",
      b: 0,
      p: 3,
      kw: ["bus pass", "bus route", "shuttle", "transport", "bus"],
      s: "Student has a transport pass or route query.",
      chk: ["College ID card", "Pickup point"],
      act: "Share your pickup point",
      selfHelp: "Campus shuttle schedules are updated weekly on the student noticeboard."
    },
    exams: {
      n: "Examinations",
      d: "Examination Cell",
      hr: "Mon–Fri, 10:00–16:00",
      b: 1,
      p: 2,
      kw: ["hall ticket", "revaluation", "supplementary", "exam form", "exam result", "admit card"],
      s: "Student has an exam form, hall ticket or result query.",
      chk: ["College ID card", "Hall ticket details"],
      act: "Bring your hall ticket details",
      selfHelp: "Hall tickets are released 5 days before exams; missing tickets due to fee holds can be cleared with Accounts."
    },
    grievance: {
      n: "Grievance and safety",
      d: "Student Grievance Cell",
      hr: "Mon–Fri, 10:00–17:00",
      b: 2,
      p: 0,
      kw: ["harass", "ragging", "bully", "unsafe", "complaint", "discrimination", "threat"],
      s: "Student reports a safety or grievance concern. Handle privately and urgently.",
      chk: ["Nothing is required. Share details only when you feel ready"],
      act: "Choose how you want to be contacted",
      selfHelp: "All grievance reports are handled confidentially by the Grievance Cell without disclosure to peers."
    },
    registrar: {
      n: "ID card and certificates",
      d: "Registrar’s Office",
      hr: "Mon–Fri, 10:00–16:00",
      b: 0,
      p: 3,
      kw: ["id card", "bonafide", "certificate", "transcript", "marksheet"],
      s: "Student needs a certificate, transcript or ID card.",
      chk: ["College ID card", "Reason for the request"],
      act: "Apply on the student portal",
      selfHelp: "Standard bonafide certificates are processed within 2 working days after portal submission."
    }
  };

  var FAQ = [
    {
      kw: ["bonafide", "certificate"],
      a: "Bonafide certificates are issued by the Registrar’s Office in 2 working days. Apply on the student portal under Certificates, then collect it from the Admin block.",
      src: "Student Handbook, section 4.2",
      chk: ["College ID card", "Reason for the certificate"]
    },
    {
      kw: ["installment", "extension", "late fee"],
      a: "Fees can be paid in two installments if you apply before the due date. A late fee applies after 7 days.",
      src: "Fee Schedule 2026–27",
      chk: ["College ID card", "Fee-due letter"]
    },
    {
      kw: ["attendance"],
      a: "75% attendance is required. A shortage can be condoned with a medical certificate, applied through your department.",
      src: "Examination Rules, section 6",
      chk: ["Attendance record", "Medical certificate (if any)"]
    },
    {
      kw: ["password", "reset"],
      a: "Use “Forgot password” on the portal login page. A reset link is sent to your college email within 5 minutes.",
      src: "IT Help Guide",
      chk: ["Your student ID number"]
    }
  ];

  var CRISIS_KEYWORDS = [
    "kill myself", "suicide", "don't want to live", "end it all",
    "hurt myself", "want to die", "आत्महत्या", "मरना चाहता", "தற்கொலை", "ఆత్మహత్య"
  ];

  var MASTER_ALERTS = [
    {
      id: "MA-101",
      dept: "it",
      title: "Student portal login failures",
      keywords: ["portal", "log in", "login", "won't load", "wont load", "पोर्टल", "போர்டல்", "పోర్టల్"],
      baseCount: 13,
      status: "Investigating"
    },
    {
      id: "MA-102",
      dept: "housing",
      title: "Block B hostel water supply disruption",
      keywords: ["water", "water supply", "no water", "tap"],
      baseCount: 6,
      status: "Maintenance dispatched"
    }
  ];

  var LAST_WEEK_COUNTS = {
    wellbeing: 2, finance: 2, academic: 2, it: 1, housing: 2, library: 2,
    placement: 1, health: 1, transport: 2, exams: 1, grievance: 2, registrar: 2
  };

  var STAFF_DIRECTORY = [
    { id: "STF-014", name: "Dr. Meera Nair", dept: "wellbeing" },
    { id: "STF-021", name: "R. Karthik", dept: "finance" },
    { id: "STF-033", name: "Prof. S. Iyer", dept: "academic" },
    { id: "STF-042", name: "Vikram Rao", dept: "it" },
    { id: "STF-055", name: "Ananya Das", dept: "housing" },
    { id: "STF-001", name: "Dean Office (Admin)", dept: "all" }
  ];

  function createSeedCases(now) {
    var H = 36e5;
    var ks = Object.keys(DEPARTMENTS);
    var openSeeds = [
      { id: "FK-2037", k: "triage", lv: 0, conf: 0.52, st: 0, ageH: 3, sum: "Unclear student message awaiting human routing.", anon: true },
      { id: "FK-2038", k: "housing", lv: 1, conf: 0.91, st: 1, ageH: 30, sum: "Student reports a roommate conflict affecting study time.", anon: false, studentName: "Rohan", owner: "S2026-018", assignedTo: "STF-055" },
      { id: "FK-2039", k: "wellbeing", lv: 2, conf: 0.88, st: 2, ageH: 2, sum: "Student reports exam stress. Offer a first conversation.", anon: true, em: "Worried", assignedTo: "STF-014" },
      { id: "FK-2040", k: "finance", lv: 2, conf: 0.90, st: 1, ageH: 6, dl: true, sum: "Student’s fee deadline closes today. Check for an installment option.", anon: false, studentName: "Priya", owner: "S2026-022", assignedTo: "STF-021" },
      { id: "FK-2034", k: "placement", lv: 1, conf: 0.93, st: 1, ageH: 5, sum: "Student asks about an internship NOC application.", anon: false, studentName: "Kabir", owner: "S2026-031" },
      { id: "FK-2035", k: "exams", lv: 1, conf: 0.89, st: 1, ageH: 10, sum: "Student has not received a hall ticket.", anon: true },
      { id: "FK-2036", k: "registrar", lv: 0, conf: 0.94, st: 1, ageH: 8, sum: "Student needs an official transcript.", anon: false, studentName: "Divya", owner: "S2026-044" },
      { id: "FK-2033", k: "health", lv: 1, conf: 0.87, st: 2, ageH: 1, sum: "Student reports fever and needs a consultation.", anon: true }
    ];

    var cases = openSeeds.map(function (q) {
      var t = now - q.ageH * H;
      return {
        id: q.id,
        owner: q.owner || "seed",
        studentName: q.studentName || null,
        anon: q.anon !== false,
        dl: !!q.dl,
        ma: null,
        em: q.em || "Neutral",
        lang: "en",
        text: q.sum,
        t: t,
        needs: [{
          k: q.k,
          lv: q.lv,
          conf: q.conf,
          st: q.st,
          assignedTo: q.assignedTo || null,
          hist: [{ t: t, x: HX[0] }]
        }]
      };
    });

    for (var i = 0; i < 24; i++) {
      var k = ks[i % ks.length];
      var t = now - (30 + i * 6) * H;
      var resHours = 2 + (i * 7) % 27;
      var rating = [5, 4, 5, 3, 4, 5, 4, 2, 5, 4][i % 10];
      var stf = STAFF_DIRECTORY[i % 5].id;
      cases.push({
        id: "FK-" + (1900 + i),
        owner: "seed",
        studentName: null,
        anon: true,
        dl: false,
        ma: null,
        em: "Neutral",
        lang: "en",
        text: "Resolved sample request for " + DEPARTMENTS[k].n,
        t: t,
        needs: [{
          k: k,
          lv: i % 3,
          conf: 0.9,
          st: 3,
          rate: rating,
          assignedTo: stf,
          resAt: t + resHours * H,
          hist: [{ t: t, x: HX[0] }, { t: t + resHours * H, x: HX[3] }]
        }]
      });
    }
    return cases;
  }

  return {
    LV: LV,
    PC: PC,
    STG: STG,
    SLA_HOURS: SLA_HOURS,
    HX: HX,
    LANG_NAMES: LANG_NAMES,
    SPEECH_LOCALES: SPEECH_LOCALES,
    I18N: I18N,
    DEPARTMENTS: DEPARTMENTS,
    FAQ: FAQ,
    CRISIS_KEYWORDS: CRISIS_KEYWORDS,
    MASTER_ALERTS: MASTER_ALERTS,
    LAST_WEEK_COUNTS: LAST_WEEK_COUNTS,
    STAFF_DIRECTORY: STAFF_DIRECTORY,
    createSeedCases: createSeedCases
  };
}));
