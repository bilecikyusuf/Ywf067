import type { Difficulty, MathQuestion, MathTopic, QuestionOption, TrueFalseQuestion } from '../types/game';
import type { GradeId } from '../types/curriculum';
import { GRADE_UNITS } from '../types/curriculum';
import { generateQuestion as genLegacyQuestion, generateTrueFalseQuestion as genLegacyTf } from './mathGenerator';
import {
  markPromptUsed,
  pickFromMegaBank,
  pickTrueFalseFromMegaBank,
  wasPromptRecentlyUsed,
} from '../data/megaQuestionBank';
import {
  generateInfiniteQuestion,
  generateInfiniteTrueFalse,
} from '../data/infiniteQuestionEngine';

let qSeq = 0;
function nextId(prefix = 'ag'): string {
  qSeq += 1;
  return `${prefix}_${Date.now()}_${qSeq}`;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function numOptions(answer: number, spread = 4, minVal = -9999): QuestionOption[] {
  const set = new Set<number>([answer]);
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard += 1;
    const delta = pick([-3, -2, -1, 1, 2, 3, -spread, spread, 5, -5, 10, -10]);
    const cand = answer + delta;
    if (cand >= minVal && cand !== answer) set.add(cand);
  }
  while (set.size < 4) set.add(answer + set.size);
  return shuffle([...set]).map((v) => ({ value: v, label: String(v) }));
}

function buildNumQ(
  prompt: string,
  answer: number,
  topic: Exclude<MathTopic, 'mixed'> = 'arithmetic',
  promptSub?: string,
  minVal = -9999,
  spread = 4
): MathQuestion {
  return {
    id: nextId('q'),
    topic,
    prompt,
    promptSub,
    answer,
    answerLabel: String(answer),
    options: numOptions(answer, spread, minVal),
    keypadCompatible: true,
  };
}

function buildLabelQ(
  prompt: string,
  correctLabel: string,
  wrongLabels: string[],
  topic: Exclude<MathTopic, 'mixed'> = 'arithmetic',
  promptSub?: string
): MathQuestion {
  const unique = Array.from(new Set([correctLabel, ...wrongLabels.filter((w) => w !== correctLabel)])).slice(0, 4);
  const opts = shuffle(unique).map((label, idx) => ({ value: idx, label }));
  const ansIdx = opts.findIndex((o) => o.label === correctLabel);
  return {
    id: nextId('ql'),
    topic,
    prompt,
    promptSub,
    answer: ansIdx >= 0 ? ansIdx : 0,
    answerLabel: correctLabel,
    options: opts,
    keypadCompatible: false,
  };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function fact(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i += 1) r *= i;
  return r;
}

function pickUnit(grade: GradeId, selectedUnits?: string[]): string {
  const all = GRADE_UNITS[grade];
  if (!selectedUnits || selectedUnits.length === 0) return pick(all).id;
  const valid = selectedUnits.filter((id) => all.some((u) => u.id === id));
  return valid.length > 0 ? pick(valid) : pick(all).id;
}

// ==========================================
// ANAOKULU (Grade 0)
// ==========================================
function genPreschool(unit: string, difficulty: Difficulty): MathQuestion {
  const maxN = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 15;
  if (unit === 'u1') {
    const n = randInt(2, Math.min(maxN, 12));
    const item = pick(['★', '●', '▲', '◆', '♥']);
    const row = Array.from({ length: n }, () => item).join(' ');
    return buildNumQ(row, n, 'arithmetic', 'Kaç tane şekil var?', 1, 2);
  }
  if (unit === 'u2') {
    // Memory / sequence completion
    const symbols = [
      { name: 'Yıldız', sym: '★' },
      { name: 'Kare', sym: '■' },
      { name: 'Daire', sym: '●' },
      { name: 'Üçgen', sym: '▲' },
    ];
    const [a, b] = shuffle(symbols);
    return buildLabelQ(
      `${a.sym}  ${b.sym}  ${a.sym}  ${b.sym}  ?`,
      a.sym,
      symbols.filter((s) => s.sym !== a.sym).map((s) => s.sym),
      'arithmetic',
      'Sırada hangi şekil var?'
    );
  }
  if (unit === 'u3') {
    const shapes = [
      { q: '3 kenarı olan şekil hangisi?', a: 'Üçgen', w: ['Kare', 'Daire', 'Dikdörtgen'] },
      { q: '4 eşit kenarı olan şekil hangisi?', a: 'Kare', w: ['Üçgen', 'Daire', 'Elips'] },
      { q: 'Hiç köşesi olmayan şekil hangisi?', a: 'Daire', w: ['Kare', 'Üçgen', 'Beşgen'] },
      { q: 'Uzun ve kısa kenarlı 4 kenarlı şekil?', a: 'Dikdörtgen', w: ['Üçgen', 'Daire', 'Altıgen'] },
    ];
    const s = pick(shapes);
    return buildLabelQ(s.q, s.a, s.w, 'equations', 'Şekli seç');
  }
  // u4: Büyük-küçük veya kolay toplama
  if (Math.random() < 0.5) {
    const a = randInt(1, Math.min(maxN, 9));
    const b = randInt(1, Math.min(maxN, 9));
    return buildNumQ(`${a} + ${b} = ?`, a + b, 'arithmetic', 'Toplamı bul', 0, 2);
  }
  const a = randInt(1, maxN);
  let b = randInt(1, maxN);
  if (a === b) b = a + 1;
  return buildLabelQ(
    `${a} ile ${b} sayısından hangisi daha BÜYÜK?`,
    String(Math.max(a, b)),
    [String(Math.min(a, b)), String(Math.max(a, b) + 1), String(Math.max(0, Math.min(a, b) - 1))],
    'arithmetic',
    'Büyük sayıyı seç'
  );
}

// ==========================================
// İLKOKUL (1–4. Sınıf)
// ==========================================
function genPrimary(grade: GradeId, unit: string, difficulty: Difficulty): MathQuestion {
  const hard = difficulty === 'hard';
  const med = difficulty === 'medium';

  if (grade === 1) {
    if (unit === 'u1') {
      const n = randInt(2, hard ? 20 : 12);
      return buildNumQ(`${n - 1},  ?,  ${n + 1}`, n, 'arithmetic', 'Aradaki sayı kaç?', 0, 2);
    }
    if (unit === 'u2') {
      const a = randInt(1, hard ? 12 : 8);
      const b = randInt(1, hard ? 10 : 7);
      return buildNumQ(`${a} + ${b} = ?`, a + b, 'arithmetic', 'Toplamı bul', 0, 3);
    }
    if (unit === 'u3') {
      const a = randInt(5, hard ? 20 : 14);
      const b = randInt(1, a - 1);
      return buildNumQ(`${a} − ${b} = ?`, a - b, 'arithmetic', 'Farkı bul', 0, 3);
    }
    const items = [
      { p: '1 haftada kaç gün var?', a: 7 },
      { p: 'Bir üçgenin kaç köşesi var?', a: 3 },
      { p: 'Bir karenin kaç kenarı var?', a: 4 },
      { p: '1 düzine kaç tanedir?', a: 12 },
    ];
    const it = pick(items);
    return buildNumQ(it.p, it.a, 'equations', undefined, 0, 2);
  }

  if (grade === 2) {
    if (unit === 'u1') {
      const tens = randInt(1, 8);
      const ones = randInt(1, 9);
      return buildNumQ(`${tens} onluk + ${ones} birlik = ?`, tens * 10 + ones, 'arithmetic', 'Sayıyı bul', 0, 10);
    }
    if (unit === 'u2') {
      if (Math.random() < 0.5) {
        const a = randInt(12, hard ? 75 : 48);
        const b = randInt(6, hard ? 35 : 22);
        return buildNumQ(`${a} + ${b} = ?`, a + b, 'arithmetic', undefined, 0, 6);
      }
      const a = randInt(25, hard ? 95 : 65);
      const b = randInt(5, a - 8);
      return buildNumQ(`${a} − ${b} = ?`, a - b, 'arithmetic', undefined, 0, 6);
    }
    if (unit === 'u3') {
      if (Math.random() < 0.6) {
        const a = randInt(2, hard ? 9 : 6);
        const b = randInt(2, 5);
        return buildNumQ(`${a} × ${b} = ?`, a * b, 'muldiv', undefined, 0, 4);
      }
      const b = randInt(2, 5);
      const q = randInt(2, 9);
      return buildNumQ(`${b * q} ÷ ${b} = ?`, q, 'muldiv', undefined, 0, 3);
    }
    const items = [
      { p: '1 saat kaç dakikadır?', a: 60 },
      { p: 'Yarım saat kaç dakikadır?', a: 30 },
      { p: 'Çeyrek saat kaç dakikadır?', a: 15 },
      { p: '2 yarım elma kaç bütün eder?', a: 1 },
      { p: '4 çeyrek ekmek kaç bütün eder?', a: 1 },
    ];
    const it = pick(items);
    return buildNumQ(it.p, it.a, 'rational', undefined, 0, 5);
  }

  if (grade === 3) {
    if (unit === 'u1') {
      const h = randInt(1, 7);
      const t = randInt(0, 9);
      const o = randInt(1, 9);
      const n = h * 100 + t * 10 + o;
      return buildNumQ(`${n} sayısının onlar basamağı?`, t, 'arithmetic', 'Rakamı seç', 0, 2);
    }
    if (unit === 'u2') {
      if (Math.random() < 0.5) {
        const a = randInt(100, hard ? 550 : 320);
        const b = randInt(25, hard ? 280 : 140);
        return buildNumQ(`${a} + ${b} = ?`, a + b, 'arithmetic', undefined, 0, 12);
      }
      const a = randInt(150, hard ? 650 : 420);
      const b = randInt(30, a - 40);
      return buildNumQ(`${a} − ${b} = ?`, a - b, 'arithmetic', undefined, 0, 12);
    }
    if (unit === 'u3') {
      if (Math.random() < 0.55) {
        const a = randInt(3, hard ? 12 : 9);
        const b = randInt(3, hard ? 9 : 8);
        return buildNumQ(`${a} × ${b} = ?`, a * b, 'muldiv', undefined, 0, 6);
      }
      const b = randInt(2, 9);
      const q = randInt(3, hard ? 14 : 10);
      return buildNumQ(`${b * q} ÷ ${b} = ?`, q, 'muldiv', undefined, 0, 4);
    }
    const side = randInt(3, 12);
    return buildNumQ(`Kenarı ${side} cm olan karenin çevresi?`, side * 4, 'equations', 'cm', 0, 4);
  }

  // grade === 4
  if (unit === 'u1') {
    const a = randInt(120, hard ? 950 : 450);
    const b = randInt(50, hard ? 480 : 250);
    return Math.random() < 0.5
      ? buildNumQ(`${a} + ${b} = ?`, a + b, 'arithmetic', undefined, 0, 15)
      : buildNumQ(`${a + b} − ${b} = ?`, a, 'arithmetic', undefined, 0, 15);
  }
  if (unit === 'u2') {
    if (Math.random() < 0.55) {
      const a = randInt(6, hard ? 24 : 15);
      const b = randInt(3, hard ? 12 : 9);
      return buildNumQ(`${a} × ${b} = ?`, a * b, 'muldiv', undefined, 0, 8);
    }
    const b = randInt(3, 12);
    const q = randInt(5, hard ? 24 : 15);
    return buildNumQ(`${b * q} ÷ ${b} = ?`, q, 'muldiv', undefined, 0, 5);
  }
  if (unit === 'u3') {
    const den = pick([2, 3, 4, 5, 6, 8]);
    const mult = randInt(2, hard ? 12 : 8);
    const whole = den * mult;
    const num = randInt(1, den - 1);
    return buildNumQ(`${whole} sayısının ${num}/${den}’i kaçtır?`, num * mult, 'rational', undefined, 0, 4);
  }
  const w = randInt(4, 15);
  const h = randInt(3, 12);
  return Math.random() < 0.5
    ? buildNumQ(`${w} cm × ${h} cm dikdörtgenin çevresi?`, 2 * (w + h), 'equations', 'cm', 0, 6)
    : buildNumQ(`${w} cm × ${h} cm dikdörtgenin alanı?`, w * h, 'equations', 'cm²', 0, 8);
}

// ==========================================
// ORTAOKUL (5, 6, 8 — 7 routes to mathGenerator)
// ==========================================
function genMiddle(grade: GradeId, unit: string, difficulty: Difficulty): MathQuestion {
  const hard = difficulty === 'hard';
  if (grade === 5) {
    if (unit === 'u1') {
      const base = randInt(2, hard ? 12 : 8);
      const exp = pick([2, 3]);
      return buildNumQ(`${base}${exp === 2 ? '²' : '³'} = ?`, Math.pow(base, exp), 'integers', 'Üslü ifade', 0, 8);
    }
    if (unit === 'u2') {
      const den = pick([4, 5, 6, 8, 10]);
      const n1 = randInt(1, den - 1);
      const n2 = randInt(1, den - 1);
      return buildNumQ(`${den * 2}’nin ${n1}/${den}’i kaçtır?`, n1 * 2, 'rational', undefined, 0, 3);
    }
    if (unit === 'u3') {
      const pct = pick([10, 20, 25, 50, 75]);
      const mult = randInt(2, hard ? 10 : 6);
      const base = 20 * mult;
      return buildNumQ(`${base}’nin %${pct}’i kaçtır?`, (base * pct) / 100, 'rational', 'Yüzde', 0, 5);
    }
    const w = randInt(4, 16);
    const h = randInt(3, 12);
    return buildNumQ(`Kenarları ${w} ve ${h} olan dikdörtgen alanı?`, w * h, 'equations', undefined, 0, 10);
  }

  if (grade === 6) {
    if (unit === 'u1') {
      const a = randInt(2, 12);
      const b = randInt(2, 8);
      const c = randInt(2, 6);
      return buildNumQ(`${a} + ${b} × ${c} = ?`, a + b * c, 'arithmetic', 'İşlem önceliği', 0, 6);
    }
    if (unit === 'u2') {
      const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];
      const p = pick(primes);
      return buildLabelQ(
        'Hangisi asal sayıdır?',
        String(p),
        [String(p + 1 === 2 ? 4 : pick([9, 15, 21, 25, 27, 33, 35, 39])), '12', '18'].filter((x) => x !== String(p)),
        'integers',
        'Asal sayıyı seç'
      );
    }
    if (unit === 'u3') {
      const b = randInt(2, 9);
      const a = randInt(1, 5);
      const mult = randInt(2, 5);
      return buildNumQ(`${b * mult} ÷ (${a} + ${b - a}) × ${a} = ?`, mult * a, 'muldiv', undefined, 0, 4);
    }
    const k = randInt(2, 8);
    const a = randInt(2, 6);
    return buildNumQ(`Oran ${a} / 5 = x / ${5 * k}`, a * k, 'equations', 'x kaçtır?', 0, 4);
  }

  // grade === 8
  if (unit === 'u1') {
    const g = randInt(2, hard ? 8 : 6);
    const a = g * pick([2, 3, 5]);
    const b = g * pick([4, 6, 7]);
    return buildNumQ(`EBOB(${a}, ${b}) = ?`, gcd(a, b), 'integers', undefined, 1, 4);
  }
  if (unit === 'u2') {
    const a = randInt(2, 5);
    const e1 = randInt(2, 5);
    const e2 = randInt(1, 3);
    return buildNumQ(`${a}^${e1} × ${a}^${e2} = ${a}^x`, e1 + e2, 'integers', 'x kaçtır?', 0, 2);
  }
  if (unit === 'u3') {
    const r = randInt(2, hard ? 16 : 12);
    return buildNumQ(`√${r * r} + √${pick([4, 9, 16, 25])} = ?`, r + Math.sqrt(pick([4, 9, 16, 25])), 'rational', undefined, 0, 3);
  }
  if (unit === 'u4') {
    const x = randInt(2, 8);
    const y = randInt(1, 5);
    return buildNumQ(`${x}² − ${y}² = ?`, x * x - y * y, 'equations', 'İki kare farkı', 0, 8);
  }
  // u5: Doğrusal denklemler
  const x = randInt(2, 12);
  const a = randInt(2, 6);
  const b = randInt(1, 10);
  return buildNumQ(`${a}x + ${b} = ${a * x + b}`, x, 'equations', 'x kaçtır?', -20, 3);
}

// ==========================================
// LİSE (9–12. Sınıf)
// ==========================================
function genHigh(grade: GradeId, unit: string, difficulty: Difficulty): MathQuestion {
  const hard = difficulty === 'hard';

  if (grade === 9) {
    if (unit === 'u1') {
      const qs = [
        { p: '1 ∧ 0 ≡ ?', a: 0 },
        { p: '1 ∨ 0 ≡ ?', a: 1 },
        { p: '0′ ∧ 1 ≡ ?', a: 1 },
        { p: '(1 ∧ 1)′ ≡ ?', a: 0 },
        { p: '1 ⇒ 0 ≡ ?', a: 0 },
        { p: '0 ⇒ 1 ≡ ?', a: 1 },
      ];
      const q = pick(qs);
      return buildLabelQ(q.p, String(q.a), [q.a === 1 ? '0' : '1', 'p', 'q'], 'integers', 'Doğruluk değeri');
    }
    if (unit === 'u2') {
      const sA = randInt(4, 10);
      const sB = randInt(4, 10);
      const inter = randInt(1, Math.min(sA, sB) - 1);
      return buildNumQ(
        `s(A) = ${sA}, s(B) = ${sB}, s(A∩B) = ${inter} → s(A∪B) = ?`,
        sA + sB - inter,
        'arithmetic',
        'Birleşim eleman sayısı',
        0,
        4
      );
    }
    if (unit === 'u3') {
      const x = randInt(-6, 12);
      const a = randInt(2, 7);
      const b = randInt(-8, 12);
      const sign = b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`;
      return buildNumQ(`${a}x ${sign} = ${a * x + b}`, x, 'equations', 'x kaçtır?', -20, 4);
    }
    // u4: Üçgenler
    const a1 = randInt(30, 80);
    const a2 = randInt(30, 130 - a1);
    return buildNumQ(`İki açısı ${a1}° ve ${a2}° olan üçgenin 3. açısı?`, 180 - a1 - a2, 'equations', 'Derece', 0, 10);
  }

  if (grade === 10) {
    if (unit === 'u1') {
      const n = randInt(3, hard ? 6 : 5);
      return buildNumQ(`${n}! = ?`, fact(n), 'muldiv', 'Faktöriyel', 1, 10);
    }
    if (unit === 'u2') {
      const a = randInt(2, 6);
      const b = randInt(-5, 9);
      const x = randInt(1, 6);
      const sign = b >= 0 ? `+ ${b}` : `− ${Math.abs(b)}`;
      return buildNumQ(`f(x) = ${a}x ${sign} ise f(${x}) = ?`, a * x + b, 'equations', undefined, -50, 5);
    }
    if (unit === 'u3') {
      const x = randInt(1, 4);
      const c = randInt(1, 6);
      return buildNumQ(`P(x) = x² + ${c}x − 2 ise P(${x}) = ?`, x * x + c * x - 2, 'equations', undefined, -50, 6);
    }
    // u4: 2. derece
    const r1 = randInt(1, 6);
    const r2 = randInt(1, 6);
    return buildNumQ(`x² − ${r1 + r2}x + ${r1 * r2} = 0  (kökler toplamı?)`, r1 + r2, 'equations', 'x₁ + x₂', -20, 3);
  }

  if (grade === 11) {
    if (unit === 'u1') {
      const trig = [
        { p: 'sin(30°) = ?', a: '1/2', w: ['√3/2', '√2/2', '1'] },
        { p: 'cos(60°) = ?', a: '1/2', w: ['√3/2', '0', '1'] },
        { p: 'tan(45°) = ?', a: '1', w: ['0', '√3', '1/2'] },
        { p: 'sin(90°) = ?', a: '1', w: ['0', '-1', '1/2'] },
        { p: 'cos(0°) = ?', a: '1', w: ['0', '-1', '1/2'] },
        { p: 'sin²(x) + cos²(x) = ?', a: '1', w: ['0', '2', 'sin(2x)'] },
      ];
      const q = pick(trig);
      return buildLabelQ(q.p, q.a, q.w, 'rational', 'Trigonometri');
    }
    if (unit === 'u2') {
      const x1 = randInt(0, 6);
      const y1 = randInt(0, 6);
      const dx = pick([3, 6]);
      const dy = pick([4, 8]);
      const ans = Math.round(Math.hypot(dx, dy));
      return buildNumQ(`A(${x1}, ${y1}) ve B(${x1 + dx}, ${y1 + dy}) arası uzaklık?`, ans, 'equations', 'İki nokta arası', 0, 2);
    }
    if (unit === 'u3') {
      const m = randInt(2, 6);
      const n = randInt(-4, 6);
      return buildNumQ(`y = ${m}x + (${n}) doğrusunun eğimi?`, m, 'equations', 'm değeri', -10, 2);
    }
    const r = randInt(2, 10);
    return buildNumQ(`Yarıçapı ${r} olan çemberin çevresi? (π = 3)`, 2 * 3 * r, 'equations', 'Çevre', 0, 6);
  }

  // grade === 12
  if (unit === 'u1') {
    const base = pick([2, 3, 5, 10]);
    const exp = randInt(1, base === 2 ? 5 : base === 3 ? 4 : 3);
    return buildNumQ(`log_${base}(${Math.pow(base, exp)}) = ?`, exp, 'integers', 'Logaritma', 0, 2);
  }
  if (unit === 'u2') {
    const a1 = randInt(1, 10);
    const d = randInt(2, 7);
    const n = randInt(3, 8);
    return buildNumQ(`Aritmetik dizi: a₁ = ${a1}, d = ${d} → a${n} = ?`, a1 + (n - 1) * d, 'equations', 'n. terim', 0, 6);
  }
  if (unit === 'u3') {
    const x0 = randInt(1, 6);
    const a = randInt(2, 5);
    const b = randInt(1, 9);
    return buildNumQ(`lim (x → ${x0}) (${a}x + ${b}) = ?`, a * x0 + b, 'equations', 'Limit değeri', 0, 5);
  }
  // u4: Türev
  const a = randInt(2, 6);
  const n = pick([2, 3]);
  const x = randInt(1, 4);
  const ans = a * n * Math.pow(x, n - 1);
  return buildNumQ(`f(x) = ${a}x${n === 2 ? '²' : '³'} ise f′(${x}) = ?`, ans, 'equations', 'Türev değeri', 0, 8);
}

// ==========================================
// PUBLIC UNIFIED GENERATORS (All Grades 0–12 + Multi-Unit!)
// ==========================================
export function generateGradeQuestion(
  grade: GradeId,
  selectedUnits: string[] | undefined,
  difficulty: Difficulty,
  requireKeypad = false,
  legacyTopic: MathTopic = 'mixed'
): MathQuestion {
  // Pull from 100,000+ unique combinatorial question space per grade with 8,000-prompt anti-repeat Set!
  const usingAllUnits =
    !selectedUnits || selectedUnits.length === 0 || selectedUnits.length >= GRADE_UNITS[grade].length;
  if (usingAllUnits) {
    const roll = Math.random();
    // 72% from 100,000+ infinite combinatorial engine (virtually zero repeats!)
    if (roll < 0.72) {
      for (let attempt = 0; attempt < 16; attempt += 1) {
        const cand = generateInfiniteQuestion(grade, difficulty, requireKeypad);
        if (!wasPromptRecentlyUsed(cand.prompt) || attempt === 15) {
          markPromptUsed(cand.prompt);
          return cand;
        }
      }
    }
    // 15% from curated mega bank (fresh-only so old bank prompts never repeat)
    if (roll < 0.87) {
      const bankQ = pickFromMegaBank(grade, difficulty, requireKeypad);
      if (bankQ) return bankQ;
    }
  }

  // Grade 7 delegates to rich existing mathGenerator with anti-repeat check
  if (grade === 7) {
    const mapUnitToTopic: Record<string, MathTopic> = {
      u1: 'integers',
      u2: 'rational',
      u3: 'equations',
      u4: 'rational',
      u5: 'muldiv',
      u6: 'equations',
    };
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const chosenTopic =
        selectedUnits && selectedUnits.length > 0
          ? mapUnitToTopic[pickUnit(7, selectedUnits)] ?? 'mixed'
          : legacyTopic;
      const cand = genLegacyQuestion(chosenTopic, difficulty, requireKeypad, 7);
      if (!wasPromptRecentlyUsed(cand.prompt) || attempt === 15) {
        markPromptUsed(cand.prompt);
        return cand;
      }
    }
  }

  let q: MathQuestion | null = null;
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const unit = pickUnit(grade, selectedUnits);
    let cand: MathQuestion;
    if (attempt >= 6) {
      cand = generateInfiniteQuestion(grade, difficulty, requireKeypad);
    } else if (grade === 0) cand = genPreschool(unit, difficulty);
    else if (grade <= 4) cand = genPrimary(grade, unit, difficulty);
    else if (grade <= 8) cand = genMiddle(grade, unit, difficulty);
    else cand = genHigh(grade, unit, difficulty);

    if (requireKeypad && !cand.keypadCompatible) {
      cand = generateInfiniteQuestion(grade, difficulty, true);
    }

    q = cand;
    if (!wasPromptRecentlyUsed(cand.prompt) || attempt === 15) {
      markPromptUsed(cand.prompt);
      break;
    }
  }

  return q!;
}

export function generateGradeTrueFalse(
  grade: GradeId,
  selectedUnits: string[] | undefined,
  difficulty: Difficulty
): TrueFalseQuestion {
  const usingAllUnits =
    !selectedUnits || selectedUnits.length === 0 || selectedUnits.length >= GRADE_UNITS[grade].length;
  if (usingAllUnits) {
    if (Math.random() < 0.72) {
      for (let attempt = 0; attempt < 14; attempt += 1) {
        const tf = generateInfiniteTrueFalse(grade, difficulty);
        if (!wasPromptRecentlyUsed(`tf:${tf.statement}`) || attempt === 13) {
          markPromptUsed(`tf:${tf.statement}`);
          return tf;
        }
      }
    }
    const bankTf = pickTrueFalseFromMegaBank(grade, difficulty);
    if (bankTf) return bankTf;
  }

  if (grade === 7) {
    const mapUnitToTopic: Record<string, MathTopic> = {
      u1: 'integers',
      u2: 'rational',
      u3: 'equations',
      u4: 'rational',
      u5: 'muldiv',
      u6: 'equations',
    };
    const topic =
      selectedUnits && selectedUnits.length > 0
        ? mapUnitToTopic[pickUnit(7, selectedUnits)] ?? 'mixed'
        : 'mixed';
    return genLegacyTf(topic, difficulty, 7);
  }

  const q = generateGradeQuestion(grade, selectedUnits, difficulty, true);
  const makeTrue = Math.random() < 0.5;
  const shown = makeTrue ? q.answer : q.answer + pick([-3, -2, -1, 1, 2, 3, 4]);
  const basePrompt = q.prompt.replace(' = ?', '').replace('?', '').trim();
  const isEq = q.promptSub?.toLowerCase().includes('x kaçtır');
  const statement = isEq ? `${basePrompt}  →  x = ${shown}` : `${basePrompt} = ${shown}`;

  return {
    id: nextId('tf'),
    topic: q.topic,
    statement,
    isTrue: makeTrue,
    explanation: makeTrue
      ? `Doğru! Cevap gerçekten ${q.answer}.`
      : `Yanlış! Doğru sonuç ${q.answer} olmalıydı.`,
  };
}

export function generateMatchDeckForUnits(
  grade: GradeId,
  selectedUnits: string[] | undefined,
  difficulty: Difficulty,
  pairCount = 6
): { id: string; pairId: string; kind: 'expression' | 'answer'; label: string; matched: boolean }[] {
  const usedAnswers = new Set<string>();
  const cards: { id: string; pairId: string; kind: 'expression' | 'answer'; label: string; matched: boolean }[] = [];
  let guard = 0;

  while (cards.length < pairCount * 2 && guard < 120) {
    guard += 1;
    const q = generateGradeQuestion(grade, selectedUnits, difficulty, false);
    const exprLabel = q.prompt.replace(' = ?', '').trim();
    if (exprLabel.length > 26 || usedAnswers.has(q.answerLabel)) continue;
    usedAnswers.add(q.answerLabel);
    const pairId = nextId('pair');
    cards.push(
      { id: `${pairId}_e`, pairId, kind: 'expression', label: exprLabel, matched: false },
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

