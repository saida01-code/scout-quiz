// أسئلة فقرة «هيكلية جمعية الكشاف اللبناني»
// type: "mc" = اختيار من متعدد (correct = رقم الجواب الصحيح، من 0)
// type: "order" = ترتيب (correct = الترتيب الصحيح، والعناصر بتطلع مخلوطة على التلفون)

export const DURATION_MS = 20000;

export const QUESTIONS = [
  {
    type: "mc",
    text: "ما هي السلطة العليا في الجمعية؟",
    options: ["الهيئة الإدارية", "الهيئة العامة", "المفوضية العامة", "الرئيس الفخري"],
    correct: 1,
  },
  {
    type: "order",
    text: "رتّب من الأعلى إلى الأسفل",
    correct: ["الهيئة العامة", "الهيئة الإدارية", "المفوضية العامة", "مفوضية المنطقة"],
  },
  {
    type: "mc",
    text: "كم عدد مفوضيات المناطق حالياً؟",
    options: ["3", "4", "5", "6"],
    correct: 1,
  },
  {
    type: "mc",
    text: "مين بينتخب الهيئة الإدارية؟",
    options: ["الهيئة العامة", "المفوضية العامة", "مفوض المنطقة", "قائد الفوج"],
    correct: 0,
  },
  {
    type: "mc",
    text: "مين إلو الحق يغيّر بنظام الجمعية؟",
    options: ["الهيئة الإدارية", "الهيئة العامة", "المفوض العام", "رئيس الجمعية"],
    correct: 1,
  },
  {
    type: "mc",
    text: "مين بيحضّر البرنامج الكشفي السنوي للجمعية؟",
    options: ["الهيئة العامة", "المفوضية العامة", "قائد الوحدة", "الرئيس الفخري"],
    correct: 1,
  },
  {
    type: "mc",
    text: "إذا قائد بدو يتعيّن، مين بيوافق على تعيينو؟",
    options: ["قائد الفوج", "مفوض المنطقة", "الهيئة الإدارية", "الهيئة العامة"],
    correct: 2,
  },
  {
    type: "mc",
    text: "مين بيضع برنامج الفوج؟",
    options: ["قائد الفوج ومجلسه", "مفوض المنطقة وحده", "الكشافة", "أمين الصندوق"],
    correct: 0,
  },
  {
    type: "order",
    text: "رتّب من الأكبر إلى الأصغر",
    correct: ["مفوضية", "فوج", "وحدة", "طليعة", "فرد"],
  },
  {
    type: "mc",
    text: "شو اسم المجموعة الصغيرة بقطيع الجراميز؟",
    options: ["طليعة", "رهط", "سادوس", "فرقة"],
    correct: 2,
  },
  {
    type: "order",
    text: "رتّب الفروع من الأصغر عمراً إلى الأكبر",
    correct: ["القنادس", "الجراميز والزهرات", "الكشافة والمرشدات", "الجوالة والرائدات"],
  },
];

// خلط ثابت (نفس الترتيب المخلوط عند الكل) لأسئلة الترتيب
function seededShuffle(arr, seed) {
  const a = arr.slice();
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  // ما بدنا يطلع مرتّب صح بالصدفة
  if (a.every((x, i) => x === arr[i])) a.push(a.shift());
  return a;
}

export function publicQuestion(i) {
  const q = QUESTIONS[i];
  if (!q) return null;
  if (q.type === "order") {
    return { type: "order", text: q.text, items: seededShuffle(q.correct, i + 7) };
  }
  return { type: "mc", text: q.text, options: q.options };
}

export function isCorrect(i, answer) {
  const q = QUESTIONS[i];
  if (!q) return false;
  if (q.type === "order") {
    return Array.isArray(answer) && answer.length === q.correct.length && answer.every((x, k) => x === q.correct[k]);
  }
  return answer === q.correct;
}

export function correctAnswer(i) {
  const q = QUESTIONS[i];
  return q.type === "order" ? q.correct : q.correct;
}

// نقاط على طريقة كاهوت: لحد 1000، وكل ما جاوبت أسرع بتاخد أكتر
export function pointsFor(ms) {
  const t = Math.min(Math.max(ms, 0), DURATION_MS);
  return Math.round(1000 * (1 - t / DURATION_MS / 2));
}
