import type {
  Difficulty,
  LegacyGradeLevel,
  MatchCard,
  MathQuestion,
  MathTopic,
  QuestionOption,
  TrueFalseQuestion,
} from '../types/game';
import {
  generateQuestionForOtherGrade,
  generateTrueFalseForOtherGrade,
} from './gradeQuestions';

let questionCounter = 0;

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

function formatSigned(n: number): string {
  if (n < 0) return `(−${Math.abs(n)})`;
  return String(n);
}

function formatAnswerInt(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : String(n);
}

function formatFraction(num: number, den: number): string {
  const g = gcd(num, den);
  const s = den < 0 ? -1 : 1;
  const n = (num / g) * s;
  const d = (den / g) * s;
  if (d === 1) return formatAnswerInt(n);
  if (n < 0) return `−${Math.abs(n)}/${d}`;
  return `${n}/${d}`;
}

function formatDecimalTR(value: number): string {
  const fixed = Number(value.toFixed(2));
  const str = String(Math.abs(fixed)).replace('.', ',');
  return fixed < 0 ? `−${str}` : str;
}

function buildIntOptions(answer: number, spread: number, allowNegative = true): QuestionOption[] {
  const set = new Set<number>([answer]);
  // Add sign-flip distractor for negative/integer questions — great classroom learning!
  if (allowNegative && answer !== 0 && Math.abs(answer) <= 200) {
    set.add(-answer);
  }
  let attempts = 0;
  while (set.size < 4 && attempts < 100) {
    attempts += 1;
    const offset = randInt(1, Math.max(2, spread)) * (Math.random() < 0.5 ? 1 : -1);
    const candidate = answer + offset;
    if (!allowNegative && candidate < 0) continue;
    set.add(candidate);
  }
  let fallback = answer + 1;
  while (set.size < 4) {
    if (allowNegative || fallback >= 0) set.add(fallback);
    fallback += 1;
  }
  return shuffle(Array.from(set)).map((value) => ({
    value,
    label: formatAnswerInt(value),
  }));
}

function buildLabelOptions(correctLabel: string, distractors: string[]): QuestionOption[] {
  const unique = new Set<string>([correctLabel]);
  for (const d of distractors) {
    if (unique.size >= 4) break;
    if (d !== correctLabel) unique.add(d);
  }
  let extra = 1;
  while (unique.size < 4) {
    unique.add(`${extra}/10`);
    extra += 1;
  }
  return shuffle(Array.from(unique)).map((label, idx) => ({
    value: label === correctLabel ? 1 : -(idx + 1),
    label,
  }));
}

// ============================================================
// ÇARPMA VE BÖLME (Yüksek yoğunluklu — 7. Sınıf uyumlu)
// ============================================================
function genMulDiv(difficulty: Difficulty): MathQuestion {
  const id = `q_${++questionCounter}`;
  const isDivision = Math.random() < 0.52; // slightly more division as requested!

  if (difficulty === 'easy') {
    if (isDivision) {
      const divisor = randInt(2, 12);
      const quotient = randInt(2, 12);
      const dividend = divisor * quotient;
      return {
        id,
        topic: 'muldiv',
        prompt: `${dividend} ÷ ${divisor} = ?`,
        answer: quotient,
        answerLabel: formatAnswerInt(quotient),
        options: buildIntOptions(quotient, 5, false),
        keypadCompatible: true,
      };
    }
    const a = randInt(3, 12);
    const b = randInt(3, 12);
    const answer = a * b;
    return {
      id,
      topic: 'muldiv',
      prompt: `${a} × ${b} = ?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 12, false),
      keypadCompatible: true,
    };
  }

  if (difficulty === 'medium') {
    const useSigned = Math.random() < 0.45;
    if (isDivision) {
      const divisorMag = randInt(3, 14);
      const qMag = randInt(4, 18);
      const divisor = useSigned && Math.random() < 0.6 ? -divisorMag : divisorMag;
      const quotient = useSigned && Math.random() < 0.55 ? -qMag : qMag;
      const dividend = divisor * quotient;
      return {
        id,
        topic: 'muldiv',
        prompt: `${formatSigned(dividend)} ÷ ${formatSigned(divisor)} = ?`,
        answer: quotient,
        answerLabel: formatAnswerInt(quotient),
        options: buildIntOptions(quotient, 6, useSigned),
        keypadCompatible: true,
      };
    }
    const aMag = randInt(6, 16);
    const bMag = randInt(4, 14);
    const a = useSigned && Math.random() < 0.6 ? -aMag : aMag;
    const b = useSigned && Math.random() < 0.55 ? -bMag : bMag;
    const answer = a * b;
    return {
      id,
      topic: 'muldiv',
      prompt: `${formatSigned(a)} × ${formatSigned(b)} = ?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 16, useSigned),
      keypadCompatible: true,
    };
  }

  // Hard: Signed 2-step multiplication & division or missing factors
  const style = randInt(1, 4);
  if (style === 1) {
    const divisor = randInt(4, 15) * (Math.random() < 0.5 ? -1 : 1);
    const q = randInt(5, 19) * (Math.random() < 0.5 ? -1 : 1);
    const dividend = divisor * q;
    return {
      id,
      topic: 'muldiv',
      prompt: `${formatSigned(dividend)} ÷ ${formatSigned(divisor)} = ?`,
      answer: q,
      answerLabel: formatAnswerInt(q),
      options: buildIntOptions(q, 8, true),
      keypadCompatible: true,
    };
  }
  if (style === 2) {
    const a = randInt(7, 19) * (Math.random() < 0.55 ? -1 : 1);
    const b = randInt(6, 15) * (Math.random() < 0.5 ? -1 : 1);
    const answer = a * b;
    return {
      id,
      topic: 'muldiv',
      prompt: `${formatSigned(a)} × ${formatSigned(b)} = ?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 18, true),
      keypadCompatible: true,
    };
  }
  if (style === 3) {
    // Missing divisor
    const q = randInt(4, 14) * (Math.random() < 0.45 ? -1 : 1);
    const divisor = randInt(3, 12) * (Math.random() < 0.5 ? -1 : 1);
    const dividend = q * divisor;
    return {
      id,
      topic: 'muldiv',
      prompt: `${formatSigned(dividend)} ÷ □ = ${formatAnswerInt(q)}`,
      answer: divisor,
      answerLabel: formatAnswerInt(divisor),
      options: buildIntOptions(divisor, 5, true),
      keypadCompatible: true,
    };
  }
  // Chained multiply/divide
  const d = randInt(3, 9);
  const k = randInt(3, 11);
  const m = randInt(2, 7) * (Math.random() < 0.5 ? -1 : 1);
  const dividend = d * k;
  const answer = (dividend / d) * m;
  return {
    id,
    topic: 'muldiv',
    prompt: `(${dividend} ÷ ${d}) × ${formatSigned(m)} = ?`,
    answer,
    answerLabel: formatAnswerInt(answer),
    options: buildIntOptions(answer, 12, true),
    keypadCompatible: true,
  };
}

// ============================================================
// DÖRT İŞLEM (Ağırlık: %65 çarpma/bölme, %35 toplama/çıkarma)
// ============================================================
function genArithmetic(difficulty: Difficulty): MathQuestion {
  const roll = Math.random();
  if (roll < 0.65) {
    const q = genMulDiv(difficulty);
    return { ...q, topic: 'arithmetic' };
  }

  const id = `q_${++questionCounter}`;
  if (difficulty === 'easy') {
    const isAdd = Math.random() < 0.5;
    if (isAdd) {
      const a = randInt(12, 48);
      const b = randInt(9, 36);
      const answer = a + b;
      return { id, topic: 'arithmetic', prompt: `${a} + ${b} = ?`, answer, answerLabel: String(answer), options: buildIntOptions(answer, 10, false), keypadCompatible: true };
    }
    const a = randInt(25, 85);
    const b = randInt(8, a - 5);
    const answer = a - b;
    return { id, topic: 'arithmetic', prompt: `${a} − ${b} = ?`, answer, answerLabel: String(answer), options: buildIntOptions(answer, 9, false), keypadCompatible: true };
  }

  if (difficulty === 'medium') {
    const divisor = randInt(3, 9);
    const q = randInt(4, 14);
    const dividend = divisor * q;
    const extra = randInt(5, 22);
    const isAdd = Math.random() < 0.5;
    const answer = isAdd ? q + extra : q - extra;
    return {
      id,
      topic: 'arithmetic',
      prompt: `${dividend} ÷ ${divisor} ${isAdd ? '+' : '−'} ${extra} = ?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 8, true),
      keypadCompatible: true,
    };
  }

  const a = randInt(4, 12) * (Math.random() < 0.4 ? -1 : 1);
  const b = randInt(3, 9);
  const d = randInt(2, 8);
  const q = randInt(3, 12);
  const answer = a * b + q;
  return {
    id,
    topic: 'arithmetic',
    prompt: `${formatSigned(a)} × ${b} + ${d * q} ÷ ${d} = ?`,
    answer,
    answerLabel: formatAnswerInt(answer),
    options: buildIntOptions(answer, 12, true),
    keypadCompatible: true,
  };
}

// ============================================================
// 7. SINIF 1. ÜNİTE: TAM SAYILARLA İŞLEMLER
// ============================================================
function genIntegers(difficulty: Difficulty): MathQuestion {
  const id = `q_${++questionCounter}`;
  const roll = Math.random();

  // 1) Signed multiplication & division (heavy weight)
  if (roll < 0.44) {
    const isDiv = Math.random() < 0.52;
    const maxFactor = difficulty === 'easy' ? 9 : difficulty === 'medium' ? 14 : 18;
    const aMag = randInt(2, maxFactor);
    const bMag = randInt(2, maxFactor);
    const aSign = Math.random() < 0.7 ? -1 : 1;
    const bSign = Math.random() < 0.6 ? -1 : 1;
    const a = aMag * aSign;
    const b = bMag * bSign;

    if (isDiv) {
      const dividend = a * b;
      return {
        id,
        topic: 'integers',
        prompt: `${formatSigned(dividend)} ÷ ${formatSigned(a)} = ?`,
        answer: b,
        answerLabel: formatAnswerInt(b),
        options: buildIntOptions(b, 6, true),
        keypadCompatible: true,
      };
    }
    const answer = a * b;
    return {
      id,
      topic: 'integers',
      prompt: `${formatSigned(a)} × ${formatSigned(b)} = ?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 14, true),
      keypadCompatible: true,
    };
  }

  // 2) Integer powers (classic 7th grade Unit 1 exam questions: (-3)² vs -3², (-1)ⁿ)
  if (roll < 0.62) {
    const powerStyle = randInt(1, difficulty === 'easy' ? 2 : 4);
    if (powerStyle === 1) {
      const base = randInt(2, difficulty === 'easy' ? 6 : 9) * -1;
      const answer = base * base;
      return {
        id,
        topic: 'integers',
        prompt: `(${formatAnswerInt(base)})² = ?`,
        answer,
        answerLabel: formatAnswerInt(answer),
        options: buildIntOptions(answer, 10, true),
        keypadCompatible: true,
      };
    }
    if (powerStyle === 2) {
      const base = randInt(2, difficulty === 'easy' ? 4 : 5) * -1;
      const answer = base * base * base;
      return {
        id,
        topic: 'integers',
        prompt: `(${formatAnswerInt(base)})³ = ?`,
        answer,
        answerLabel: formatAnswerInt(answer),
        options: buildIntOptions(answer, 12, true),
        keypadCompatible: true,
      };
    }
    if (powerStyle === 3) {
      // Without parentheses: -a² = -(a²)
      const mag = randInt(2, 9);
      const answer = -(mag * mag);
      return {
        id,
        topic: 'integers',
        prompt: `−${mag}² = ?`,
        answer,
        answerLabel: formatAnswerInt(answer),
        options: buildIntOptions(answer, 10, true),
        keypadCompatible: true,
      };
    }
    const exp = randInt(5, 29);
    const answer = exp % 2 === 0 ? 1 : -1;
    return {
      id,
      topic: 'integers',
      prompt: `(−1)^${exp} = ?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 2, true),
      keypadCompatible: true,
    };
  }

  // 3) Absolute value (Mutlak Değer)
  if (roll < 0.74) {
    const a = randInt(3, difficulty === 'easy' ? 12 : 24) * -1;
    const b = randInt(2, difficulty === 'easy' ? 8 : 15) * (Math.random() < 0.6 ? -1 : 1);
    const isAdd = Math.random() < 0.55;
    const answer = isAdd ? Math.abs(a) + Math.abs(b) : Math.abs(a) - Math.abs(b);
    return {
      id,
      topic: 'integers',
      prompt: `|${formatAnswerInt(a)}| ${isAdd ? '+' : '−'} |${formatAnswerInt(b)}| = ?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 8, true),
      keypadCompatible: true,
    };
  }

  // 4) Additive inverse (Toplama işlemine göre tersi)
  if (roll < 0.82) {
    const n = randInt(4, difficulty === 'easy' ? 20 : 60) * (Math.random() < 0.6 ? -1 : 1);
    const answer = -n;
    return {
      id,
      topic: 'integers',
      prompt: `${formatAnswerInt(n)} sayısının toplamaya göre tersi?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 6, true),
      keypadCompatible: true,
    };
  }

  // 5) Real-life temperature / elevator word problem
  if (roll < 0.90) {
    const startTemp = randInt(2, 12) * -1;
    const delta = randInt(3, 18);
    const rises = Math.random() < 0.55;
    const answer = rises ? startTemp + delta : startTemp - delta;
    return {
      id,
      topic: 'integers',
      prompt: `Hava ${formatAnswerInt(startTemp)}°C iken ${delta}°C ${rises ? 'ısınırsa' : 'soğursa'}?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 6, true),
      keypadCompatible: true,
    };
  }

  // 6) Signed add/subtract
  const limit = difficulty === 'easy' ? 15 : difficulty === 'medium' ? 30 : 50;
  const a = randInt(3, limit) * (Math.random() < 0.6 ? -1 : 1);
  const b = randInt(3, limit) * (Math.random() < 0.6 ? -1 : 1);
  const isAdd = Math.random() < 0.5;
  const answer = isAdd ? a + b : a - b;
  return {
    id,
    topic: 'integers',
    prompt: `${formatSigned(a)} ${isAdd ? '+' : '−'} ${formatSigned(b)} = ?`,
    answer,
    answerLabel: formatAnswerInt(answer),
    options: buildIntOptions(answer, 10, true),
    keypadCompatible: true,
  };
}

// ============================================================
// 7. SINIF 2. ÜNİTE: RASYONEL SAYILAR (Aktif Ünite!)
// ============================================================
function genRational(difficulty: Difficulty, requireKeypad = false): MathQuestion {
  const id = `q_${++questionCounter}`;

  // Keypad-friendly rational questions (integer results)
  if (requireKeypad || Math.random() < 0.45) {
    const denom = pick(difficulty === 'easy' ? [2, 3, 4, 5] : [3, 4, 5, 6, 8]);
    const num = difficulty === 'easy' ? 1 : randInt(2, denom - 1);
    const mult = randInt(2, difficulty === 'easy' ? 12 : 15);
    const useNeg = difficulty !== 'easy' && Math.random() < 0.4;
    const whole = denom * mult * (useNeg ? -1 : 1);
    const answer = num * mult * (useNeg ? -1 : 1);

    if (Math.random() < 0.5) {
      return {
        id,
        topic: 'rational',
        prompt: `${formatSigned(whole)} × (${num}/${denom}) = ?`,
        answer,
        answerLabel: formatAnswerInt(answer),
        options: buildIntOptions(answer, 8, true),
        keypadCompatible: true,
      };
    }

    // Integer result from dividing by a unit fraction: e.g. 12 ÷ (1/3) = 36
    if (difficulty !== 'easy') {
      const base = randInt(2, 12) * (Math.random() < 0.4 ? -1 : 1);
      const d = pick([2, 3, 4, 5]);
      const ans = base * d;
      return {
        id,
        topic: 'rational',
        prompt: `${formatSigned(base)} ÷ (1/${d}) = ?`,
        answer: ans,
        answerLabel: formatAnswerInt(ans),
        options: buildIntOptions(ans, 10, true),
        keypadCompatible: true,
      };
    }

    return {
      id,
      topic: 'rational',
      prompt: `${whole} sayısının ${num}/${denom}’i kaçtır?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 7, false),
      keypadCompatible: true,
    };
  }

  // Multiple-choice rich 7. Sınıf Unit 2 questions (fractions, decimals, ops)
  const style = randInt(1, difficulty === 'easy' ? 3 : 4);

  if (style === 1) {
    // Fraction → Decimal conversion
    const pairs: [number, number, string, string[]][] = [
      [1, 2, '0,5', ['0,2', '0,25', '0,75', '1,2']],
      [1, 4, '0,25', ['0,4', '0,5', '0,75', '0,14']],
      [3, 4, '0,75', ['0,34', '0,65', '0,25', '0,8']],
      [1, 5, '0,2', ['0,5', '0,25', '0,15', '0,4']],
      [2, 5, '0,4', ['0,25', '0,5', '0,6', '0,2']],
      [3, 5, '0,6', ['0,35', '0,5', '0,75', '0,8']],
      [4, 5, '0,8', ['0,45', '0,75', '0,6', '0,9']],
      [3, 10, '0,3', ['0,03', '3,0', '0,33', '0,7']],
      [7, 20, '0,35', ['0,7', '0,14', '0,45', '0,27']],
      [1, 8, '0,125', ['0,8', '0,25', '0,18', '0,375']],
      [3, 8, '0,375', ['0,38', '0,625', '0,25', '0,125']],
    ];
    const [n, d, dec, wrongPool] = pick(difficulty === 'easy' ? pairs.slice(0, 7) : pairs);
    const neg = difficulty !== 'easy' && Math.random() < 0.45;
    const label = neg ? `−${dec}` : dec;
    const distractors = neg
      ? [dec, ...wrongPool.slice(0, 2).map((w) => `−${w}`)]
      : wrongPool;
    return {
      id,
      topic: 'rational',
      prompt: `${neg ? `−${n}/${d}` : `${n}/${d}`} sayısının ondalık gösterimi nedir?`,
      answer: 1,
      answerLabel: label,
      options: buildLabelOptions(label, distractors),
      keypadCompatible: false,
    };
  }

  if (style === 2) {
    // Rational multiplication: (a/b) × (c/d)
    const dens = difficulty === 'easy' ? [2, 3, 4, 5] : [3, 4, 5, 6, 8];
    const b = pick(dens);
    const d = pick(dens);
    const a = randInt(1, b - 1) * (difficulty !== 'easy' && Math.random() < 0.5 ? -1 : 1);
    const c = randInt(1, d - 1) * (difficulty !== 'easy' && Math.random() < 0.45 ? -1 : 1);
    const ansLabel = formatFraction(a * c, b * d);
    return {
      id,
      topic: 'rational',
      prompt: `${a < 0 ? `(−${Math.abs(a)}/${b})` : `${a}/${b}`} × ${c < 0 ? `(−${Math.abs(c)}/${d})` : `${c}/${d}`} = ?`,
      answer: 1,
      answerLabel: ansLabel,
      options: buildLabelOptions(ansLabel, [
        formatFraction(-(a * c), b * d),
        formatFraction(a + c, b + d),
        formatFraction(a * d, b * c),
        formatFraction(a * c, b + d),
      ]),
      keypadCompatible: false,
    };
  }

  if (style === 3) {
    // Rational division: (a/b) ÷ (c/d)
    const dens = difficulty === 'easy' ? [2, 3, 4, 5] : [2, 3, 4, 5, 6];
    const b = pick(dens);
    const d = pick(dens);
    const a = randInt(1, 5) * (difficulty !== 'easy' && Math.random() < 0.45 ? -1 : 1);
    const c = randInt(1, 5) * (difficulty !== 'easy' && Math.random() < 0.45 ? -1 : 1);
    const ansLabel = formatFraction(a * d, b * c);
    return {
      id,
      topic: 'rational',
      prompt: `${a < 0 ? `(−${Math.abs(a)}/${b})` : `${a}/${b}`} ÷ ${c < 0 ? `(−${Math.abs(c)}/${d})` : `${c}/${d}`} = ?`,
      answer: 1,
      answerLabel: ansLabel,
      options: buildLabelOptions(ansLabel, [
        formatFraction(a * c, b * d),
        formatFraction(-(a * d), b * c),
        formatFraction(b * c, a * d),
        formatFraction(a * d + 1, b * c),
      ]),
      keypadCompatible: false,
    };
  }

  // Simplifying rational numbers
  const b = pick([2, 3, 4, 5, 6]);
  const a = randInt(1, b + 2);
  if (gcd(a, b) !== 1) return genRational(difficulty, false);
  const k = randInt(2, 5);
  const neg = Math.random() < 0.5;
  const label = formatFraction(neg ? -a : a, b);
  return {
    id,
    topic: 'rational',
    prompt: `${neg ? `−${a * k}/${b * k}` : `${a * k}/${b * k}`} kesrinin en sade hali hangisidir?`,
    answer: 1,
    answerLabel: label,
    options: buildLabelOptions(label, [
      formatFraction(neg ? a : -a, b),
      formatFraction(neg ? -(a + 1) : a + 1, b),
      formatFraction(neg ? -a : a, b + 1),
      formatFraction(neg ? -b : b, a),
    ]),
    keypadCompatible: false,
  };
}

// ============================================================
// 7. SINIF 3. ÜNİTE: CEBİRSEL İFADELER, EŞİTLİK VE DENKLEM
// ============================================================
function formatLinear(coeff: number, constant: number, variable = 'x'): string {
  const varPart =
    coeff === 0
      ? ''
      : coeff === 1
      ? variable
      : coeff === -1
      ? `−${variable}`
      : coeff < 0
      ? `−${Math.abs(coeff)}${variable}`
      : `${coeff}${variable}`;
  if (constant === 0) return varPart || '0';
  if (!varPart) return formatAnswerInt(constant);
  return constant > 0 ? `${varPart} + ${constant}` : `${varPart} − ${Math.abs(constant)}`;
}

function genEquations(difficulty: Difficulty, requireKeypad = false): MathQuestion {
  const id = `q_${++questionCounter}`;

  // Algebraic expression MC questions (when keypad is not required)
  if (!requireKeypad && Math.random() < 0.48) {
    const algStyle = randInt(1, 3);

    // 1) Distributive property: k · (ax + b)
    if (algStyle === 1) {
      const k = randInt(2, difficulty === 'easy' ? 4 : 7) * (difficulty === 'hard' && Math.random() < 0.4 ? -1 : 1);
      const a = randInt(1, difficulty === 'easy' ? 3 : 5);
      const b = randInt(1, 8) * (Math.random() < 0.5 ? -1 : 1);
      const ansLabel = formatLinear(k * a, k * b);
      return {
        id,
        topic: 'equations',
        prompt: `${formatSigned(k)} · (${formatLinear(a, b)}) = ?`,
        answer: 1,
        answerLabel: ansLabel,
        options: buildLabelOptions(ansLabel, [
          formatLinear(k * a, b),
          formatLinear(k * a, -k * b),
          formatLinear(a + k, k * b),
          formatLinear(k * a + 1, k * b),
        ]),
        keypadCompatible: false,
      };
    }

    // 2) Add/subtract algebraic expressions
    if (algStyle === 2) {
      const a1 = randInt(2, 7);
      const b1 = randInt(1, 9) * (Math.random() < 0.5 ? -1 : 1);
      const a2 = randInt(1, Math.min(5, a1));
      const b2 = randInt(1, 9) * (Math.random() < 0.5 ? -1 : 1);
      const isAdd = Math.random() < 0.55;
      const resA = isAdd ? a1 + a2 : a1 - a2;
      const resB = isAdd ? b1 + b2 : b1 - b2;
      if (resA !== 0) {
        const ansLabel = formatLinear(resA, resB);
        return {
          id,
          topic: 'equations',
          prompt: `(${formatLinear(a1, b1)}) ${isAdd ? '+' : '−'} (${formatLinear(a2, b2)}) = ?`,
          answer: 1,
          answerLabel: ansLabel,
          options: buildLabelOptions(ansLabel, [
            formatLinear(resA, isAdd ? -resB : b1 + b2),
            formatLinear(isAdd ? a1 - a2 : a1 + a2, resB),
            formatLinear(resA, resB + 2),
            formatLinear(resA + 1, resB),
          ]),
          keypadCompatible: false,
        };
      }
    }

    // 3) Pattern rule (Örüntü kuralı: an + b)
    const step = randInt(2, difficulty === 'easy' ? 5 : 8);
    const offset = randInt(-3, 6);
    const terms = [1, 2, 3, 4].map((n) => formatAnswerInt(step * n + offset)).join(', ');
    const ansLabel = formatLinear(step, offset, 'n');
    return {
      id,
      topic: 'equations',
      prompt: `${terms}, … örüntüsünün kuralı?`,
      answer: 1,
      answerLabel: ansLabel,
      options: buildLabelOptions(ansLabel, [
        formatLinear(step, offset + 1, 'n'),
        formatLinear(step, -offset, 'n'),
        formatLinear(step + 1, offset - 1, 'n'),
        formatLinear(step - 1, offset + 2, 'n'),
      ]),
      keypadCompatible: false,
    };
  }

  // Pattern nth term (keypad-compatible!)
  if (Math.random() < 0.25) {
    const step = randInt(2, 6);
    const offset = randInt(-4, 7);
    const n = randInt(5, difficulty === 'easy' ? 8 : 12);
    const answer = step * n + offset;
    return {
      id,
      topic: 'equations',
      prompt: `Kuralı ${formatLinear(step, offset, 'n')} olan örüntünün ${n}. terimi?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 6, true),
      keypadCompatible: true,
    };
  }

  // Evaluate algebraic expression (keypad-compatible!)
  if (Math.random() < 0.22) {
    const a = randInt(2, 7);
    const b = randInt(1, 10) * (Math.random() < 0.5 ? -1 : 1);
    const xVal = randInt(2, 9) * (difficulty !== 'easy' && Math.random() < 0.4 ? -1 : 1);
    const answer = a * xVal + b;
    return {
      id,
      topic: 'equations',
      prompt: `x = ${formatAnswerInt(xVal)} için ${formatLinear(a, b)} = ?`,
      answer,
      answerLabel: formatAnswerInt(answer),
      options: buildIntOptions(answer, 8, true),
      keypadCompatible: true,
    };
  }

  // Linear Equations (Birinci dereceden bir bilinmeyenli denklemler)
  if (difficulty === 'easy') {
    const useMulDiv = Math.random() < 0.65;
    if (useMulDiv) {
      if (Math.random() < 0.5) {
        const a = randInt(3, 12);
        const x = randInt(2, 14);
        return {
          id,
          topic: 'equations',
          prompt: `${a}x = ${a * x}`,
          promptSub: 'x kaçtır?',
          answer: x,
          answerLabel: String(x),
          options: buildIntOptions(x, 5, false),
          keypadCompatible: true,
        };
      }
      const d = randInt(2, 9);
      const rhs = randInt(3, 12);
      const x = d * rhs;
      return {
        id,
        topic: 'equations',
        prompt: `x ÷ ${d} = ${rhs}`,
        promptSub: 'x kaçtır?',
        answer: x,
        answerLabel: String(x),
        options: buildIntOptions(x, 12, false),
        keypadCompatible: true,
      };
    }
    const add = randInt(4, 22);
    const x = randInt(add + 2, add + 20);
    return {
      id,
      topic: 'equations',
      prompt: `x − ${add} = ${x - add}`,
      promptSub: 'x kaçtır?',
      answer: x,
      answerLabel: String(x),
      options: buildIntOptions(x, 6, false),
      keypadCompatible: true,
    };
  }

  if (difficulty === 'medium') {
    if (Math.random() < 0.4) {
      // Distributive equation: a(x + b) = c
      const a = randInt(2, 6);
      const b = randInt(1, 7) * (Math.random() < 0.5 ? -1 : 1);
      const x = randInt(2, 11);
      const rhs = a * (x + b);
      return {
        id,
        topic: 'equations',
        prompt: `${a}(${formatLinear(1, b)}) = ${formatAnswerInt(rhs)}`,
        promptSub: 'x kaçtır?',
        answer: x,
        answerLabel: formatAnswerInt(x),
        options: buildIntOptions(x, 5, true),
        keypadCompatible: true,
      };
    }
    const a = randInt(2, 7);
    const x = randInt(2, 14) * (Math.random() < 0.35 ? -1 : 1);
    const b = randInt(2, 18);
    const isPlus = Math.random() < 0.6;
    const rhs = isPlus ? a * x + b : a * x - b;
    return {
      id,
      topic: 'equations',
      prompt: `${a}x ${isPlus ? '+' : '−'} ${b} = ${formatAnswerInt(rhs)}`,
      promptSub: 'x kaçtır?',
      answer: x,
      answerLabel: formatAnswerInt(x),
      options: buildIntOptions(x, 5, true),
      keypadCompatible: true,
    };
  }

  const c = randInt(1, 4);
  const diff = randInt(2, 5);
  const a = c + diff;
  const x = randInt(2, 12) * (Math.random() < 0.4 ? -1 : 1);
  const b = randInt(2, 15);
  const d = diff * x + b;
  return {
    id,
    topic: 'equations',
    prompt: `${a}x + ${b} = ${c === 1 ? '' : c}x ${d >= 0 ? '+' : '−'} ${Math.abs(d)}`,
    promptSub: 'x kaçtır?',
    answer: x,
    answerLabel: formatAnswerInt(x),
    options: buildIntOptions(x, 5, true),
    keypadCompatible: true,
  };
}

// ============================================================
// ANA SORU ÜRETİCİ
// ============================================================
export function generateQuestion(
  topic: MathTopic,
  difficulty: Difficulty,
  requireKeypad = false,
  grade: LegacyGradeLevel = 7
): MathQuestion {
  if (grade !== 7) {
    return generateQuestionForOtherGrade(grade, topic, difficulty, requireKeypad);
  }
  let chosen: Exclude<MathTopic, 'mixed'>;
  if (topic === 'mixed') {
    // Balanced 7th grade blend: Units 1, 2, 3 + extra multiplication & division!
    const r = Math.random();
    if (r < 0.26) chosen = 'integers';
    else if (r < 0.52) chosen = 'rational';
    else if (r < 0.76) chosen = 'equations';
    else if (r < 0.93) chosen = 'muldiv';
    else chosen = 'arithmetic';
  } else {
    chosen = topic;
  }

  switch (chosen) {
    case 'muldiv':
      return genMulDiv(difficulty);
    case 'arithmetic':
      return genArithmetic(difficulty);
    case 'rational':
      return genRational(difficulty, requireKeypad);
    case 'integers':
      return genIntegers(difficulty);
    case 'equations':
      return genEquations(difficulty, requireKeypad);
  }
}

// ============================================================
// DOĞRU / YANLIŞ MODU SORU ÜRETİCİ
// ============================================================
export function generateTrueFalseQuestion(
  topic: MathTopic,
  difficulty: Difficulty,
  grade: LegacyGradeLevel = 7
): TrueFalseQuestion {
  if (grade !== 7) {
    return generateTrueFalseForOtherGrade(grade, topic, difficulty);
  }
  const id = `tf_${++questionCounter}`;
  const makeTrue = Math.random() < 0.5;

  // Dedicated 3. Ünite (Cebirsel İfadeler ve Denklem) true/false statements
  if (topic === 'equations' || (topic === 'mixed' && Math.random() < 0.26)) {
    const unit3Samples: { stmt: string; ok: boolean; exp: string }[] = [
      { stmt: '3 · (x + 4) = 3x + 4', ok: false, exp: 'Yanlış! 3 sayısı 4 ile de çarpılır: 3x + 12.' },
      { stmt: '4 · (2x − 1) = 8x − 4', ok: true, exp: 'Doğru! Dağılma özelliği doğru uygulanmış.' },
      { stmt: '(5x + 2) + (x − 5) = 6x − 3', ok: true, exp: 'Doğru! 5x+x = 6x ve 2−5 = −3 olur.' },
      { stmt: '(7x + 3) − (2x + 1) = 5x + 4', ok: false, exp: 'Yanlış! Eksi paranteze dağılır: 3 − 1 = +2, cevap 5x + 2.' },
      { stmt: '3, 6, 9, 12… kuralı 3n dir', ok: true, exp: 'Doğru! Her adımda 3 artıyor ve 1. terim 3.' },
      { stmt: '2, 5, 8, 11… kuralı 3n + 1 dir', ok: false, exp: 'Yanlış! 1. terim 2 olduğu için kural 3n − 1 olmalı.' },
      { stmt: '2x + 6 = 14  →  x = 4', ok: true, exp: 'Doğru! 2·4 + 6 = 14.' },
      { stmt: '5x − 5 = 20  →  x = 3', ok: false, exp: 'Yanlış! 5x = 25 olduğu için x = 5 olmalı.' },
    ];
    if (Math.random() < 0.65) {
      const sample = pick(unit3Samples);
      return {
        id,
        topic: 'equations',
        statement: sample.stmt,
        isTrue: sample.ok,
        explanation: sample.exp,
      };
    }
  }

  // Dedicated 1. Ünite (Tam Sayılar) true/false statements
  if (topic === 'integers' || (topic === 'mixed' && Math.random() < 0.25)) {
    const unit1Samples: { stmt: string; ok: boolean; exp: string }[] = [
      { stmt: '|−7| = −7', ok: false, exp: 'Yanlış! Mutlak değer asla negatif olmaz, |−7| = 7 olur.' },
      { stmt: '|−12| = 12', ok: true, exp: 'Doğru! −12 sayısının sıfıra uzaklığı 12’dir.' },
      { stmt: '(−3)² = 9', ok: true, exp: 'Doğru! Parantez içinde negatif sayının çift kuvveti pozitiftir.' },
      { stmt: '−3² = 9', ok: false, exp: 'Yanlış! Parantez olmadığı için eksi dışarıda kalır: −3² = −9.' },
      { stmt: '(−2)³ = −8', ok: true, exp: 'Doğru! Negatif sayının tek kuvveti negatiftir.' },
      { stmt: '(−1)²⁰ = −1', ok: false, exp: 'Yanlış! 20 çift sayı olduğu için (−1)²⁰ = +1 olur.' },
      { stmt: '(−1)¹⁵ = −1', ok: true, exp: 'Doğru! 15 tek sayı olduğu için (−1)¹⁵ = −1 olur.' },
      { stmt: '−5 > −2', ok: false, exp: 'Yanlış! Sayı doğrusunda −2 sağda olduğu için −2 > −5 olur.' },
      { stmt: '(−24) ÷ (−6) = 4', ok: true, exp: 'Doğru! Negatif ÷ negatif = pozitif.' },
      { stmt: '(−36) ÷ 9 = 4', ok: false, exp: 'Yanlış! Negatif ÷ pozitif = negatif, cevap −4 olmalı.' },
    ];
    if (Math.random() < 0.55) {
      const sample = pick(unit1Samples);
      return {
        id,
        topic: 'integers',
        statement: sample.stmt,
        isTrue: sample.ok,
        explanation: sample.exp,
      };
    }
  }

  // Dedicated rich rational true/false statements when topic is rational/mixed
  if (topic === 'rational' || (topic === 'mixed' && Math.random() < 0.3)) {
    const decimalSamples: [string, number][] = [
      ['1/2', 0.5],
      ['1/4', 0.25],
      ['3/4', 0.75],
      ['2/5', 0.4],
      ['3/5', 0.6],
      ['4/5', 0.8],
      ['1/8', 0.125],
      ['3/10', 0.3],
    ];
    const [frac, val] = pick(decimalSamples);
    const neg = difficulty !== 'easy' && Math.random() < 0.45;
    const shownFrac = neg ? `−${frac}` : frac;
    const trueVal = neg ? -val : val;
    if (makeTrue) {
      return {
        id,
        topic: 'rational',
        statement: `${shownFrac} = ${formatDecimalTR(trueVal)}`,
        isTrue: true,
        explanation: `Doğru! ${shownFrac} kesrinin ondalık karşılığı ${formatDecimalTR(trueVal)} olur.`,
      };
    }
    const wrongVal = pick([
      -trueVal,
      Number((trueVal + 0.15).toFixed(2)),
      Number((trueVal + 0.2).toFixed(2)),
    ].filter((w) => w !== trueVal));
    return {
      id,
      topic: 'rational',
      statement: `${shownFrac} = ${formatDecimalTR(wrongVal)}`,
      isTrue: false,
      explanation: `Yanlış! Doğrusu ${formatDecimalTR(trueVal)} olmalıydı.`,
    };
  }

  // Integer / multiplication / division true/false (skip text-only word prompts)
  let q = generateQuestion(topic === 'mixed' ? 'muldiv' : topic, difficulty, true);
  let tries = 0;
  while (
    (q.prompt.includes('Hava ') ||
      q.prompt.includes('toplamaya') ||
      q.prompt.includes('sayısının') ||
      q.prompt.includes('örüntünün')) &&
    tries < 6
  ) {
    q = generateQuestion(topic === 'mixed' ? 'muldiv' : topic, difficulty, true);
    tries += 1;
  }
  const expr = q.prompt.replace(' = ?', '').replace(' kaçtır?', '');

  if (q.topic === 'equations') {
    if (q.prompt.includes('için ')) {
      const shown = makeTrue ? q.answer : q.answer + pick([-3, -2, 2, 3]);
      return {
        id,
        topic: 'equations',
        statement: `${expr} = ${formatAnswerInt(shown)}`,
        isTrue: makeTrue,
        explanation: makeTrue
          ? `Doğru! Sonuç ${q.answerLabel}.`
          : `Yanlış! Doğru değer ${q.answerLabel} olmalıydı.`,
      };
    }
    if (!q.prompt.includes('örüntünün')) {
      const shown = makeTrue ? q.answer : q.answer + pick([-2, -1, 1, 2, 3]);
      return {
        id,
        topic: 'equations',
        statement: `${q.prompt}  →  x = ${formatAnswerInt(shown)}`,
        isTrue: makeTrue,
        explanation: makeTrue
          ? `Doğru! x gerçekten ${formatAnswerInt(q.answer)} olur.`
          : `Yanlış! Doğru değer x = ${formatAnswerInt(q.answer)} olmalıydı.`,
      };
    }
  }

  if (q.prompt.includes('□')) {
    const shown = makeTrue ? q.answer : q.answer + pick([-2, -1, 1, 2, 3]);
    const finalExpr = q.prompt.replace('□', formatAnswerInt(shown));
    return {
      id,
      topic: q.topic,
      statement: finalExpr,
      isTrue: makeTrue,
      explanation: makeTrue
        ? `Doğru! Eksik sayı ${formatAnswerInt(q.answer)} olur.`
        : `Yanlış! Doğru sayı ${formatAnswerInt(q.answer)} olmalıydı.`,
    };
  }

  if (
    expr.includes('Hava ') ||
    expr.includes('toplamaya') ||
    expr.includes('sayısının') ||
    expr.includes('örüntünün')
  ) {
    const a = randInt(3, 12) * -1;
    const b = randInt(3, 12) * (Math.random() < 0.5 ? -1 : 1);
    const ans = a * b;
    const shownVal = makeTrue ? ans : -ans;
    return {
      id,
      topic: 'integers',
      statement: `${formatSigned(a)} × ${formatSigned(b)} = ${formatAnswerInt(shownVal)}`,
      isTrue: makeTrue,
      explanation: makeTrue
        ? `Doğru! Sonuç ${formatAnswerInt(ans)}.`
        : `Yanlış! Doğru cevap ${formatAnswerInt(ans)} olmalıydı.`,
    };
  }

  const wrongOffset = pick([
    q.answer !== 0 ? -q.answer * 2 : 2,
    pick([-10, -6, -4, -2, 2, 4, 6, 8, 10]),
  ]);
  const shown = makeTrue ? q.answer : q.answer + wrongOffset;
  return {
    id,
    topic: q.topic,
    statement: `${expr} = ${formatAnswerInt(shown)}`,
    isTrue: makeTrue,
    explanation: makeTrue
      ? `Doğru! Sonuç gerçekten ${q.answerLabel}.`
      : `Yanlış! Doğru cevap ${q.answerLabel} olmalıydı.`,
  };
}

// ============================================================
// SAYI EŞLEŞTİRME DESTESİ
// ============================================================
export function generateMatchDeck(
  topic: MathTopic,
  difficulty: Difficulty,
  pairCount = 6,
  grade: LegacyGradeLevel = 7
): MatchCard[] {
  const usedLabels = new Set<string>();
  const cards: MatchCard[] = [];
  let attempts = 0;

  while (cards.length < pairCount * 2 && attempts < 200) {
    attempts += 1;
    const q = generateQuestion(topic, difficulty, false, grade);
    if (usedLabels.has(q.answerLabel)) continue;
    usedLabels.add(q.answerLabel);
    const pairId = `pair_${cards.length / 2}`;
    const cleanExpr = q.prompt
      .replace(' = ?', '')
      .replace(' sayısının ondalık gösterimi nedir?', ' = ?')
      .replace(' kesrinin en sade hali hangisidir?', ' (sade)')
      .replace(' sayısının yüzde gösterimi nedir?', ' (%)')
      .replace(' kaçtır?', '')
      .replace(' sayısının', ' için');

    cards.push(
      {
        id: `${pairId}_e`,
        pairId,
        kind: 'expression',
        label: cleanExpr,
        matched: false,
      },
      {
        id: `${pairId}_a`,
        pairId,
        kind: 'answer',
        label: q.promptSub === 'x kaçtır?' ? `x = ${q.answerLabel}` : q.answerLabel,
        matched: false,
      }
    );
  }

  return shuffle(cards);
}
