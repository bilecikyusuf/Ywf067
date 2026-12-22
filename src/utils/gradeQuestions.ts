import type {
  Difficulty,
  LegacyGradeLevel,
  MathQuestion,
  MathTopic,
  QuestionOption,
  TrueFalseQuestion,
} from '../types/game';

let qSeq = 0;

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  return Math.abs(a * b) / gcd(a, b);
}

function fmtInt(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : String(n);
}

function intOpts(answer: number, spread: number, allowNegative = false): QuestionOption[] {
  const set = new Set<number>([answer]);
  let attempts = 0;
  while (set.size < 4 && attempts < 100) {
    attempts += 1;
    const offset = randInt(1, Math.max(2, spread)) * (Math.random() < 0.5 ? 1 : -1);
    const cand = answer + offset;
    if (!allowNegative && cand < 0) continue;
    set.add(cand);
  }
  let fb = answer + 1;
  while (set.size < 4) {
    if (allowNegative || fb >= 0) set.add(fb);
    fb += 1;
  }
  return shuffle(Array.from(set)).map((v) => ({ value: v, label: fmtInt(v) }));
}

function labelOpts(correctLabel: string, distractors: string[]): QuestionOption[] {
  const unique = new Set<string>([correctLabel]);
  for (const d of distractors) {
    if (unique.size >= 4) break;
    if (d !== correctLabel) unique.add(d);
  }
  let k = 1;
  while (unique.size < 4) {
    unique.add(String(k));
    k += 1;
  }
  return shuffle(Array.from(unique)).map((label, idx) => ({
    value: label === correctLabel ? 1 : -(idx + 1),
    label,
  }));
}

function genPositiveMulDiv(
  difficulty: Difficulty,
  topic: Exclude<MathTopic, 'mixed'>,
  maxFactor: number
): MathQuestion {
  const id = `gq_${++qSeq}`;
  const isDiv = Math.random() < 0.52;
  if (isDiv) {
    const d = randInt(2, maxFactor);
    const q = randInt(difficulty === 'easy' ? 2 : 4, maxFactor + 2);
    return {
      id,
      topic,
      prompt: `${d * q} ÷ ${d} = ?`,
      answer: q,
      answerLabel: String(q),
      options: intOpts(q, 5, false),
      keypadCompatible: true,
    };
  }
  const a = randInt(difficulty === 'easy' ? 2 : 4, maxFactor);
  const b = randInt(difficulty === 'easy' ? 2 : 4, maxFactor);
  const ans = a * b;
  return {
    id,
    topic,
    prompt: `${a} × ${b} = ?`,
    answer: ans,
    answerLabel: String(ans),
    options: intOpts(ans, 12, false),
    keypadCompatible: true,
  };
}

// ============================================================
// 5. SINIF SORU ÜRETİCİ
// ============================================================
function genGrade5(topic: MathTopic, difficulty: Difficulty, requireKeypad: boolean): MathQuestion {
  const id = `g5_${++qSeq}`;
  const chosen: Exclude<MathTopic, 'mixed'> =
    topic === 'mixed'
      ? pick(['muldiv', 'muldiv', 'arithmetic', 'integers', 'rational', 'equations'])
      : topic;

  if (chosen === 'muldiv') {
    const maxF = difficulty === 'easy' ? 9 : difficulty === 'medium' ? 12 : 16;
    return genPositiveMulDiv(difficulty, 'muldiv', maxF);
  }

  if (chosen === 'arithmetic') {
    if (Math.random() < 0.6) return genPositiveMulDiv(difficulty, 'arithmetic', difficulty === 'easy' ? 9 : 12);
    const a = randInt(15, difficulty === 'easy' ? 60 : 180);
    const b = randInt(8, difficulty === 'easy' ? 40 : 95);
    const isAdd = Math.random() < 0.5;
    const ans = isAdd ? a + b : Math.max(a, b) - Math.min(a, b);
    const prompt = isAdd ? `${a} + ${b} = ?` : `${Math.max(a, b)} − ${Math.min(a, b)} = ?`;
    return {
      id,
      topic: 'arithmetic',
      prompt,
      answer: ans,
      answerLabel: String(ans),
      options: intOpts(ans, 10, false),
      keypadCompatible: true,
    };
  }

  if (chosen === 'integers') {
    // 5. Sınıf: Doğal sayılar ve karesi / küpü
    const base = randInt(2, difficulty === 'easy' ? 7 : 11);
    const isCube = Math.random() < 0.35;
    const safeBase = isCube ? Math.min(base, 5) : base;
    const ans = isCube ? safeBase ** 3 : safeBase ** 2;
    return {
      id,
      topic: 'integers',
      prompt: `${safeBase}${isCube ? '³' : '²'} = ?`,
      answer: ans,
      answerLabel: String(ans),
      options: intOpts(ans, 10, false),
      keypadCompatible: true,
    };
  }

  if (chosen === 'rational') {
    // Kesirler ve yüzdeler
    if (Math.random() < 0.5 || requireKeypad) {
      const pct = pick(difficulty === 'easy' ? [10, 25, 50] : [10, 20, 25, 50, 75]);
      const step = pct === 25 || pct === 75 ? 4 : pct === 50 ? 2 : 10;
      const whole = step * randInt(2, difficulty === 'easy' ? 10 : 18);
      const ans = (whole * pct) / 100;
      return {
        id,
        topic: 'rational',
        prompt: `${whole} sayısının %${pct}’i kaçtır?`,
        answer: ans,
        answerLabel: String(ans),
        options: intOpts(ans, 6, false),
        keypadCompatible: true,
      };
    }
    const den = pick([2, 4, 5, 10]);
    const map: Record<string, [string, string[]]> = {
      '1/2': ['%50', ['%20', '%25', '%40']],
      '1/4': ['%25', ['%14', '%40', '%50']],
      '3/4': ['%75', ['%34', '%65', '%25']],
      '1/5': ['%20', ['%15', '%50', '%25']],
      '2/5': ['%40', ['%25', '%20', '%60']],
      '3/5': ['%60', ['%35', '%40', '%75']],
      '3/10': ['%30', ['%3', '%70', '%13']],
      '7/10': ['%70', ['%7', '%30', '%50']],
    };
    const keys = Object.keys(map).filter((k) => k.endsWith(`/${den}`) || true);
    const chosenFrac = pick(keys);
    const [ansLabel, wrongs] = map[chosenFrac];
    return {
      id,
      topic: 'rational',
      prompt: `${chosenFrac} kesrinin yüzde gösterimi nedir?`,
      answer: 1,
      answerLabel: ansLabel,
      options: labelOpts(ansLabel, wrongs),
      keypadCompatible: false,
    };
  }

  // 5. Sınıf Geometri: Çevre ve Alan
  const w = randInt(3, difficulty === 'easy' ? 10 : 15);
  const h = randInt(2, difficulty === 'easy' ? 9 : 14);
  if (Math.random() < 0.5) {
    const ans = 2 * (w + h);
    return {
      id,
      topic: 'equations',
      prompt: `Kenarları ${w} cm ve ${h} cm olan dikdörtgenin çevresi?`,
      answer: ans,
      answerLabel: String(ans),
      options: intOpts(ans, 6, false),
      keypadCompatible: true,
    };
  }
  const ans = w * h;
  return {
    id,
    topic: 'equations',
    prompt: `Kenarları ${w} cm ve ${h} cm olan dikdörtgenin alanı?`,
    answer: ans,
    answerLabel: String(ans),
    options: intOpts(ans, 10, false),
    keypadCompatible: true,
  };
}

// ============================================================
// 6. SINIF SORU ÜRETİCİ
// ============================================================
function genGrade6(topic: MathTopic, difficulty: Difficulty, requireKeypad: boolean): MathQuestion {
  const id = `g6_${++qSeq}`;
  const chosen: Exclude<MathTopic, 'mixed'> =
    topic === 'mixed'
      ? pick(['muldiv', 'muldiv', 'arithmetic', 'integers', 'rational', 'equations'])
      : topic;

  if (chosen === 'muldiv') {
    return genPositiveMulDiv(difficulty, 'muldiv', difficulty === 'easy' ? 11 : difficulty === 'medium' ? 14 : 18);
  }

  if (chosen === 'arithmetic') {
    // İşlem önceliği (order of operations)
    const a = randInt(3, 12);
    const b = randInt(2, 9);
    const c = randInt(4, 24);
    const ans = a * b + c;
    return {
      id,
      topic: 'arithmetic',
      prompt: `${a} × ${b} + ${c} = ?`,
      answer: ans,
      answerLabel: String(ans),
      options: intOpts(ans, 12, false),
      keypadCompatible: true,
    };
  }

  if (chosen === 'integers') {
    // 6. Sınıf: Çarpanlar ve Katlar, Asal sayılar, EBOB/EKOK temeli
    if (Math.random() < 0.5) {
      const a = randInt(2, difficulty === 'easy' ? 6 : 12);
      const b = randInt(2, difficulty === 'easy' ? 8 : 12);
      const ans = lcm(a, b);
      return {
        id,
        topic: 'integers',
        prompt: `${a} ve ${b} sayılarının en küçük ortak katı?`,
        answer: ans,
        answerLabel: String(ans),
        options: intOpts(ans, 8, false),
        keypadCompatible: true,
      };
    }
    const base = randInt(2, 6);
    const exp = base <= 3 ? randInt(2, 4) : 2;
    const ans = base ** exp;
    return {
      id,
      topic: 'integers',
      prompt: `${base}${exp === 2 ? '²' : exp === 3 ? '³' : '⁴'} = ?`,
      answer: ans,
      answerLabel: String(ans),
      options: intOpts(ans, 9, false),
      keypadCompatible: true,
    };
  }

  if (chosen === 'rational') {
    const den = pick([2, 3, 4, 5, 6, 8]);
    const num = randInt(1, den - 1);
    const mult = randInt(2, 12);
    const whole = den * mult;
    const ans = num * mult;
    return {
      id,
      topic: 'rational',
      prompt: `${whole} × (${num}/${den}) = ?`,
      answer: ans,
      answerLabel: String(ans),
      options: intOpts(ans, 7, false),
      keypadCompatible: true,
    };
  }

  // Oran & Cebir
  if (!requireKeypad && Math.random() < 0.45) {
    const k = randInt(2, 6);
    const a = randInt(1, 5);
    const b = randInt(2, 7);
    const label = `${a * k} / ${b * k}`;
    return {
      id,
      topic: 'equations',
      prompt: `${a}/${b} oranına denk olan hangisidir?`,
      answer: 1,
      answerLabel: label,
      options: labelOpts(label, [
        `${a * k + 1} / ${b * k}`,
        `${a * k} / ${b * k + 2}`,
        `${b * k} / ${a * k}`,
      ]),
      keypadCompatible: false,
    };
  }
  const a = randInt(2, 6);
  const b = randInt(1, 10);
  const x = randInt(2, 9);
  const ans = a * x + b;
  return {
    id,
    topic: 'equations',
    prompt: `x = ${x} için ${a}x + ${b} = ?`,
    answer: ans,
    answerLabel: String(ans),
    options: intOpts(ans, 8, false),
    keypadCompatible: true,
  };
}

// ============================================================
// 8. SINIF SORU ÜRETİCİ (LGS Hazırlık Temeli)
// ============================================================
function genGrade8(topic: MathTopic, difficulty: Difficulty, requireKeypad: boolean): MathQuestion {
  const id = `g8_${++qSeq}`;
  const chosen: Exclude<MathTopic, 'mixed'> =
    topic === 'mixed'
      ? pick(['muldiv', 'integers', 'rational', 'rational', 'equations', 'integers'])
      : topic;

  if (chosen === 'muldiv' || chosen === 'arithmetic') {
    const isDiv = Math.random() < 0.55;
    const maxF = difficulty === 'easy' ? 12 : difficulty === 'medium' ? 16 : 20;
    const a = randInt(4, maxF) * (Math.random() < 0.55 ? -1 : 1);
    const b = randInt(3, maxF) * (Math.random() < 0.5 ? -1 : 1);
    if (isDiv) {
      return {
        id,
        topic: chosen,
        prompt: `(${fmtInt(a * b)}) ÷ (${fmtInt(a)}) = ?`,
        answer: b,
        answerLabel: fmtInt(b),
        options: intOpts(b, 6, true),
        keypadCompatible: true,
      };
    }
    const ans = a * b;
    return {
      id,
      topic: chosen,
      prompt: `(${fmtInt(a)}) × (${fmtInt(b)}) = ?`,
      answer: ans,
      answerLabel: fmtInt(ans),
      options: intOpts(ans, 16, true),
      keypadCompatible: true,
    };
  }

  if (chosen === 'integers') {
    // 8. Sınıf: EBOB / EKOK ve Üslü İfadeler
    const roll = Math.random();
    if (roll < 0.45) {
      const g = randInt(2, difficulty === 'easy' ? 6 : 10);
      const x = randInt(2, 5);
      const y = randInt(2, 6);
      const a = g * x;
      const b = g * y;
      const isEbob = Math.random() < 0.55;
      const ans = isEbob ? gcd(a, b) : lcm(a, b);
      return {
        id,
        topic: 'integers',
        prompt: `${isEbob ? 'EBOB' : 'EKOK'}(${a}, ${b}) = ?`,
        answer: ans,
        answerLabel: String(ans),
        options: intOpts(ans, isEbob ? 5 : 16, false),
        keypadCompatible: true,
      };
    }
    // Üslü ifade çarpımı / bölümü (aynı taban)
    const base = pick([2, 3, 5]);
    const e1 = randInt(3, 8);
    const e2 = randInt(2, 6);
    const isMul = Math.random() < 0.55;
    if (!requireKeypad) {
      const resExp = isMul ? e1 + e2 : e1 - e2;
      const ansLabel = `${base}^${resExp}`;
      return {
        id,
        topic: 'integers',
        prompt: `${base}^${e1} ${isMul ? '×' : '÷'} ${base}^${e2} = ?`,
        answer: 1,
        answerLabel: ansLabel,
        options: labelOpts(ansLabel, [
          `${base}^${isMul ? e1 * e2 : e1 + e2}`,
          `${base}^${resExp + 1}`,
          `${base}^${resExp - 1}`,
        ]),
        keypadCompatible: false,
      };
    }
    const val = Math.pow(base, Math.min(e1, 4)) * (isMul ? base : 1);
    return {
      id,
      topic: 'integers',
      prompt: `${base}${Math.min(e1, 4) === 2 ? '²' : Math.min(e1, 4) === 3 ? '³' : '⁴'}${isMul ? ` × ${base}` : ''} = ?`,
      answer: val,
      answerLabel: String(val),
      options: intOpts(val, 10, false),
      keypadCompatible: true,
    };
  }

  if (chosen === 'rational') {
    // 8. Sınıf: Kareköklü İfadeler
    const squares = [4, 9, 16, 25, 36, 49, 64, 81, 100, 121, 144, 169, 196, 225];
    const pool = difficulty === 'easy' ? squares.slice(0, 8) : squares;
    if (Math.random() < 0.55) {
      const sq1 = pick(pool);
      const sq2 = pick(pool);
      const isAdd = Math.random() < 0.55;
      const ans = isAdd ? Math.sqrt(sq1) + Math.sqrt(sq2) : Math.sqrt(sq1) - Math.sqrt(sq2);
      return {
        id,
        topic: 'rational',
        prompt: `√${sq1} ${isAdd ? '+' : '−'} √${sq2} = ?`,
        answer: ans,
        answerLabel: fmtInt(ans),
        options: intOpts(ans, 5, true),
        keypadCompatible: true,
      };
    }
    const sq = pick(pool);
    const ans = Math.sqrt(sq);
    return {
      id,
      topic: 'rational',
      prompt: `√${sq} = ?`,
      answer: ans,
      answerLabel: String(ans),
      options: intOpts(ans, 4, false),
      keypadCompatible: true,
    };
  }

  // 8. Sınıf: Özdeşlikler ve Doğrusal Denklemler
  if (!requireKeypad && Math.random() < 0.45) {
    const a = randInt(2, 9);
    const isPlus = Math.random() < 0.5;
    const label = isPlus ? `x² + ${2 * a}x + ${a * a}` : `x² − ${2 * a}x + ${a * a}`;
    return {
      id,
      topic: 'equations',
      prompt: `(x ${isPlus ? '+' : '−'} ${a})² özdeşliği?`,
      answer: 1,
      answerLabel: label,
      options: labelOpts(label, [
        `x² ${isPlus ? '+' : '−'} ${a * a}`,
        `x² ${isPlus ? '−' : '+'} ${2 * a}x + ${a * a}`,
        `x² + ${a}x + ${a * a}`,
      ]),
      keypadCompatible: false,
    };
  }

  const x = randInt(2, 12) * (Math.random() < 0.4 ? -1 : 1);
  const c = randInt(1, 4);
  const d = randInt(2, 5);
  const a = c + d;
  const b = randInt(2, 15);
  const rhsConst = d * x + b;
  return {
    id,
    topic: 'equations',
    prompt: `${a}x + ${b} = ${c === 1 ? '' : c}x ${rhsConst >= 0 ? '+' : '−'} ${Math.abs(rhsConst)}`,
    promptSub: 'x kaçtır?',
    answer: x,
    answerLabel: fmtInt(x),
    options: intOpts(x, 5, true),
    keypadCompatible: true,
  };
}

export function generateQuestionForOtherGrade(
  grade: Exclude<LegacyGradeLevel, 7>,
  topic: MathTopic,
  difficulty: Difficulty,
  requireKeypad = false
): MathQuestion {
  if (grade === 5) return genGrade5(topic, difficulty, requireKeypad);
  if (grade === 6) return genGrade6(topic, difficulty, requireKeypad);
  return genGrade8(topic, difficulty, requireKeypad);
}

export function generateTrueFalseForOtherGrade(
  grade: Exclude<LegacyGradeLevel, 7>,
  topic: MathTopic,
  difficulty: Difficulty
): TrueFalseQuestion {
  const id = `gtf_${++qSeq}`;
  const makeTrue = Math.random() < 0.5;

  if (grade === 8 && (topic === 'rational' || (topic === 'mixed' && Math.random() < 0.35))) {
    const samples = [
      { stmt: '√144 = 12', ok: true, exp: 'Doğru! 12 × 12 = 144.' },
      { stmt: '√64 + √36 = √100', ok: false, exp: 'Yanlış! 8 + 6 = 14, fakat √100 = 10 olur.' },
      { stmt: '2³ × 2⁴ = 2⁷', ok: true, exp: 'Doğru! Tabanlar aynıyken üsler toplanır.' },
      { stmt: '3⁵ ÷ 3² = 3³', ok: true, exp: 'Doğru! Tabanlar aynıyken üsler çıkarılır.' },
      { stmt: '(x + 3)² = x² + 9', ok: false, exp: 'Yanlış! Ortadaki 6x terimi unutulmuş: x² + 6x + 9.' },
    ];
    const s = pick(samples);
    return { id, topic: 'rational', statement: s.stmt, isTrue: s.ok, explanation: s.exp };
  }

  let q = generateQuestionForOtherGrade(grade, topic, difficulty, true);
  let tries = 0;
  while (
    (q.prompt.includes('Kenarları') || q.prompt.includes('sayısının') || q.prompt.includes('küçük ortak')) &&
    tries < 6
  ) {
    q = generateQuestionForOtherGrade(grade, topic, difficulty, true);
    tries += 1;
  }

  if (
    q.prompt.includes('Kenarları') ||
    q.prompt.includes('sayısının') ||
    q.prompt.includes('küçük ortak')
  ) {
    const a = randInt(3, 12);
    const b = randInt(3, 12);
    const prod = a * b;
    const shown = makeTrue ? prod : prod + pick([-6, -4, 4, 6]);
    return {
      id,
      topic: 'muldiv',
      statement: `${a} × ${b} = ${shown}`,
      isTrue: makeTrue,
      explanation: makeTrue
        ? `Doğru! Sonuç ${prod}.`
        : `Yanlış! Doğru cevap ${prod} olmalıydı.`,
    };
  }

  const expr = q.prompt.replace(' = ?', '').replace(' kaçtır?', '');
  if (q.topic === 'equations' && !q.prompt.includes('için ')) {
    const shown = makeTrue ? q.answer : q.answer + pick([-2, -1, 1, 2]);
    return {
      id,
      topic: 'equations',
      statement: `${q.prompt}  →  x = ${fmtInt(shown)}`,
      isTrue: makeTrue,
      explanation: makeTrue
        ? `Doğru! x = ${fmtInt(q.answer)}.`
        : `Yanlış! Doğru değer x = ${fmtInt(q.answer)} olmalıydı.`,
    };
  }

  const shown = makeTrue ? q.answer : q.answer + pick([-8, -5, -3, 3, 5, 8]);
  return {
    id,
    topic: q.topic,
    statement: `${expr} = ${fmtInt(shown)}`,
    isTrue: makeTrue,
    explanation: makeTrue
      ? `Doğru! Sonuç gerçekten ${q.answerLabel}.`
      : `Yanlış! Doğru cevap ${q.answerLabel} olmalıydı.`,
  };
}
