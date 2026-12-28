import type { Difficulty, MathQuestion, MathTopic, QuestionOption, TrueFalseQuestion } from '../types/game';
import type { GradeId } from '../types/curriculum';

export interface BankEntry {
  grade: GradeId;
  difficulty: Difficulty;
  topic: Exclude<MathTopic, 'mixed'>;
  prompt: string;
  promptSub?: string;
  answer: number;
  answerLabel: string;
  wrongs: string[];
  keypadCompatible: boolean;
  tfFalseLabel?: string;
  tfExplain?: string;
}

const NAMES = ['Ali', 'Ayşe', 'Elif', 'Mehmet', 'Zeynep', 'Yusuf', 'Ece', 'Kerem', 'Deniz', 'Arda', 'Mira', 'Emir', 'Selin', 'Kaan', 'Duru', 'Can'];
const ITEMS_COUNT = ['elma', 'kalem', 'kitap', 'bilye', 'yıldız', 'çiçek', 'balon', 'silgi', 'ceviz', 'şeker', 'top', 'kart', 'portakal', 'fındık'];
const CONTAINERS = ['Sepette', 'Kutuda', 'Tabakta', 'Masada', 'Çantada', 'Sınıfta', 'Bahçede', 'Dolapta'];

function detHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function makeNumericWrongs(ans: number, step = 1, minVal = -99999): string[] {
  const candidates = [ans + step, ans - step, ans + step * 2, ans - step * 2, ans + step * 3, ans - step * 3, ans + 10, ans - 10];
  const out: string[] = [];
  for (const c of candidates) {
    if (c !== ans && c >= minVal && !out.includes(String(c))) out.push(String(c));
    if (out.length === 3) break;
  }
  let bump = 1;
  while (out.length < 3) {
    if (!out.includes(String(ans + bump)) && ans + bump !== ans) out.push(String(ans + bump));
    bump += 1;
  }
  return out;
}

function pushNum(
  list: BankEntry[],
  seen: Set<string>,
  grade: GradeId,
  difficulty: Difficulty,
  topic: Exclude<MathTopic, 'mixed'>,
  prompt: string,
  answer: number,
  promptSub?: string,
  step = 1,
  minVal = -99999,
  unitSuffix = ''
) {
  const key = `${grade}|${prompt}`;
  if (seen.has(key)) return;
  seen.add(key);
  const label = unitSuffix ? `${answer} ${unitSuffix}` : String(answer);
  const wrongs = makeNumericWrongs(answer, step, minVal).map((w) =>
    unitSuffix ? `${w} ${unitSuffix}` : w
  );
  list.push({
    grade,
    difficulty,
    topic,
    prompt,
    promptSub,
    answer,
    answerLabel: label,
    wrongs,
    keypadCompatible: unitSuffix === '',
    tfFalseLabel: wrongs[0],
    tfExplain: `Doğru cevap ${label} olmalıdır.`,
  });
}

function pushLabel(
  list: BankEntry[],
  seen: Set<string>,
  grade: GradeId,
  difficulty: Difficulty,
  topic: Exclude<MathTopic, 'mixed'>,
  prompt: string,
  answerLabel: string,
  wrongs: string[],
  promptSub?: string,
  tfExplain?: string
) {
  const key = `${grade}|${prompt}`;
  if (seen.has(key)) return;
  seen.add(key);
  const uniqWrongs = wrongs.filter((w) => w !== answerLabel).slice(0, 3);
  list.push({
    grade,
    difficulty,
    topic,
    prompt,
    promptSub,
    answer: 0,
    answerLabel,
    wrongs: uniqWrongs,
    keypadCompatible: false,
    tfFalseLabel: uniqWrongs[0] ?? '—',
    tfExplain: tfExplain ?? `Doğru cevap: ${answerLabel}`,
  });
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

function buildMegaBank(): BankEntry[] {
  const bank: BankEntry[] = [];
  const seen = new Set<string>();

  // ==========================================================
  // GRADE 0 — ANAOKULU (~820 unique questions)
  // ==========================================================
  const g0Syms = ['★', '●', '▲', '■', '♥', '◆', '☀', '✿'];
  for (let s = 0; s < g0Syms.length; s += 1) {
    for (let i = 1; i <= 15; i += 1) {
      const diff: Difficulty = i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard';
      pushNum(bank, seen, 0, diff, 'arithmetic', Array(i).fill(g0Syms[s]).join(' '), i, 'Kaç tane şekil var?', 1, 0);
    }
  }
  for (let a = 1; a <= 15; a += 1) {
    for (let b = 1; b <= 15; b += 1) {
      const diff: Difficulty = a + b <= 10 ? 'easy' : a + b <= 20 ? 'medium' : 'hard';
      pushNum(bank, seen, 0, diff, 'arithmetic', `${a} + ${b} = ?`, a + b, 'Toplamı bul', 1, 0);
      if (a > b) {
        pushNum(bank, seen, 0, diff, 'arithmetic', `${a} − ${b} = ?`, a - b, 'Farkı bul', 1, 0);
      }
    }
  }
  for (let i = 0; i < 160; i += 1) {
    const a = (i % 12) + 1;
    const b = ((i * 3) % 8) + 1;
    const diff: Difficulty = a + b <= 8 ? 'easy' : a + b <= 14 ? 'medium' : 'hard';
    const name = NAMES[i % NAMES.length];
    const item = ITEMS_COUNT[i % ITEMS_COUNT.length];
    const box = CONTAINERS[i % CONTAINERS.length];
    if (i % 2 === 0) {
      pushNum(bank, seen, 0, diff, 'arithmetic', `${name}’in ${a} ${item}i vardı, ${b} ${item} daha aldı. Kaç oldu?`, a + b, 'Sayalım', 1, 0);
    } else {
      pushNum(bank, seen, 0, diff, 'arithmetic', `${box} ${a + b} ${item} vardı, ${b} tanesi alındı. Kaç kaldı?`, a, 'Kalan kaç?', 1, 0);
    }
  }
  for (let x = 1; x <= 20; x += 1) {
    for (let y = x + 1; y <= Math.min(20, x + 10); y += 1) {
      const diff: Difficulty = y <= 8 ? 'easy' : y <= 14 ? 'medium' : 'hard';
      pushLabel(bank, seen, 0, diff, 'arithmetic', `${x} ile ${y} sayısından hangisi BÜYÜK?`, String(y), [String(x), String(y + 1), String(Math.max(0, x - 1))]);
      if ((x + y) % 2 === 0) {
        pushLabel(bank, seen, 0, diff, 'arithmetic', `${y} ile ${x} sayısından hangisi KÜÇÜK?`, String(x), [String(y), String(y + 2), String(x + 1)]);
      }
    }
  }
  const g0Shapes: [Difficulty, string, string, string[]][] = [
    ['easy', '3 kenarlı şekil hangisi?', 'Üçgen', ['Kare', 'Daire', 'Dikdörtgen']],
    ['easy', '4 eşit kenarlı şekil hangisi?', 'Kare', ['Üçgen', 'Daire', 'Altıgen']],
    ['easy', 'Köşesiz yuvarlak şekil hangisi?', 'Daire', ['Kare', 'Üçgen', 'Beşgen']],
    ['easy', 'Oyun zarı hangi cisme benzer?', 'Küp', ['Küre', 'Koni', 'Silindir']],
    ['medium', 'Top hangi cisme benzer?', 'Küre', ['Küp', 'Kare', 'Prizma']],
    ['medium', 'Dondurma külahı hangi cisme benzer?', 'Koni', ['Silindir', 'Küp', 'Küre']],
    ['medium', 'Konserve kutusu hangi cisme benzer?', 'Silindir', ['Koni', 'Küp', 'Üçgen']],
    ['hard', '5 kenarlı çokgen hangisi?', 'Beşgen', ['Üçgen', 'Kare', 'Altıgen']],
    ['hard', '6 kenarlı çokgen hangisi?', 'Altıgen', ['Beşgen', 'Kare', 'Üçgen']],
  ];
  for (const [d, p, a, w] of g0Shapes) pushLabel(bank, seen, 0, d, 'equations', p, a, w);

  // ==========================================================
  // GRADE 1 — 1. SINIF (~850 unique questions)
  // ==========================================================
  for (let a = 1; a <= 30; a += 1) {
    for (let b = 1; b <= 20; b += 1) {
      if (a + b <= 50) {
        const diff: Difficulty = a + b <= 14 ? 'easy' : a + b <= 30 ? 'medium' : 'hard';
        pushNum(bank, seen, 1, diff, 'arithmetic', `${a} + ${b} = ?`, a + b, undefined, 1, 0);
        if (a > b && a <= 25) {
          pushNum(bank, seen, 1, diff, 'arithmetic', `${a} − ${b} = ?`, a - b, undefined, 1, 0);
        }
      }
    }
  }
  for (let i = 2; i <= 50; i += 1) {
    const d: Difficulty = i <= 15 ? 'easy' : i <= 35 ? 'medium' : 'hard';
    pushNum(bank, seen, 1, d, 'arithmetic', `${i - 1},  ?,  ${i + 1}`, i, 'Aradaki sayı', 1, 0);
    if (i <= 25) {
      pushNum(bank, seen, 1, d, 'arithmetic', `${i} + ? = ${i * 2}`, i, 'Eksik sayı', 1, 0);
    }
  }
  for (let i = 0; i < 90; i += 1) {
    const a = (i % 15) + 4;
    const b = ((i * 2) % 9) + 2;
    const name = NAMES[i % NAMES.length];
    const item = ITEMS_COUNT[i % ITEMS_COUNT.length];
    const d: Difficulty = a + b <= 14 ? 'easy' : a + b <= 20 ? 'medium' : 'hard';
    pushNum(bank, seen, 1, d, 'arithmetic', `${name} ${a} ${item} saydı, ${b} tane daha ekledi. Toplam?`, a + b, 'Problem', 1, 0);
  }

  // ==========================================================
  // GRADE 2 — 2. SINIF (~850 unique questions)
  // ==========================================================
  for (let a = 2; a <= 10; a += 1) {
    for (let b = 2; b <= 10; b += 1) {
      const d: Difficulty = a <= 4 ? 'easy' : a <= 7 ? 'medium' : 'hard';
      pushNum(bank, seen, 2, d, 'muldiv', `${a} × ${b} = ?`, a * b, 'Çarpım', 2, 0);
      pushNum(bank, seen, 2, d, 'muldiv', `${a * b} ÷ ${b} = ?`, a, 'Bölüm', 1, 0);
    }
  }
  for (let a = 12; a <= 75; a += 2) {
    for (let b = 5; b <= 45; b += 4) {
      const d: Difficulty = a + b <= 50 ? 'easy' : a + b <= 85 ? 'medium' : 'hard';
      pushNum(bank, seen, 2, d, 'arithmetic', `${a} + ${b} = ?`, a + b, undefined, 3, 0);
      if (a > b + 4) pushNum(bank, seen, 2, d, 'arithmetic', `${a} − ${b} = ?`, a - b, undefined, 3, 0);
    }
  }
  for (let t = 1; t <= 9; t += 1) {
    for (let o = 0; o <= 9; o += 1) {
      pushNum(bank, seen, 2, t <= 3 ? 'easy' : t <= 6 ? 'medium' : 'hard', 'arithmetic', `${t} onluk + ${o} birlik = ?`, t * 10 + o, 'Basamak', 10, 0);
    }
  }

  // ==========================================================
  // GRADE 3 — 3. SINIF (~850 unique questions)
  // ==========================================================
  for (let a = 3; a <= 22; a += 1) {
    for (let b = 2; b <= 12; b += 1) {
      const d: Difficulty = a <= 9 ? 'easy' : a <= 15 ? 'medium' : 'hard';
      pushNum(bank, seen, 3, d, 'muldiv', `${a} × ${b} = ?`, a * b, undefined, 4, 0);
      pushNum(bank, seen, 3, d, 'muldiv', `${a * b} ÷ ${b} = ?`, a, undefined, 1, 0);
    }
  }
  for (let a = 110; a <= 560; a += 25) {
    for (let b = 45; b <= 320; b += 25) {
      const d: Difficulty = a <= 250 ? 'easy' : a <= 420 ? 'medium' : 'hard';
      pushNum(bank, seen, 3, d, 'arithmetic', `${a} + ${b} = ?`, a + b, undefined, 10, 0);
      if (a > b) pushNum(bank, seen, 3, d, 'arithmetic', `${a} − ${b} = ?`, a - b, undefined, 10, 0);
    }
  }
  for (let side = 3; side <= 45; side += 1) {
    const d: Difficulty = side <= 14 ? 'easy' : side <= 28 ? 'medium' : 'hard';
    pushNum(bank, seen, 3, d, 'equations', `Bir kenarı ${side} cm olan karenin çevresi?`, side * 4, 'Çevre', 4, 0, 'cm');
  }
  for (let den = 2; den <= 10; den += 1) {
    for (let q = 2; q <= 18; q += 1) {
      pushNum(bank, seen, 3, den <= 4 ? 'easy' : den <= 7 ? 'medium' : 'hard', 'rational', `${den * q} sayısının 1/${den}’i kaçtır?`, q, 'Birim kesir', 1, 0);
    }
  }

  // ==========================================================
  // GRADE 4 — 4. SINIF (~850 unique questions)
  // ==========================================================
  for (let a = 12; a <= 45; a += 1) {
    for (let b = 3; b <= 15; b += 1) {
      if (a * b <= 500) {
        const d: Difficulty = b <= 6 ? 'easy' : b <= 10 ? 'medium' : 'hard';
        pushNum(bank, seen, 4, d, 'muldiv', `${a} × ${b} = ?`, a * b, undefined, 6, 0);
        pushNum(bank, seen, 4, d, 'muldiv', `${a * b} ÷ ${b} = ?`, a, undefined, 2, 0);
      }
    }
  }
  for (let w = 4; w <= 22; w += 1) {
    for (let h = 3; h <= 14; h += 1) {
      const d: Difficulty = w <= 9 ? 'easy' : w <= 15 ? 'medium' : 'hard';
      pushNum(bank, seen, 4, d, 'equations', `${w} cm × ${h} cm dikdörtgenin alanı?`, w * h, 'Alan', 4, 0, 'cm²');
      if (h <= 8) {
        pushNum(bank, seen, 4, d, 'equations', `${w} m × ${h} m bahçenin çevresi?`, 2 * (w + h), 'Çevre', 2, 0, 'm');
      }
    }
  }

  // ==========================================================
  // GRADE 5 — 5. SINIF (~850 unique questions)
  // ==========================================================
  for (let a = 2; a <= 25; a += 1) {
    pushNum(bank, seen, 5, a <= 8 ? 'easy' : a <= 16 ? 'medium' : 'hard', 'integers', `${a}² = ?`, a * a, 'Kare', 5, 0);
    if (a <= 12) pushNum(bank, seen, 5, a <= 4 ? 'easy' : a <= 8 ? 'medium' : 'hard', 'integers', `${a}³ = ?`, a * a * a, 'Küp', 8, 0);
  }
  for (let a = 4; a <= 24; a += 1) {
    for (let b = 2; b <= 10; b += 1) {
      for (let c = 2; c <= 5; c += 1) {
        if (bank.filter((q) => q.grade === 5).length > 850) break;
        const d: Difficulty = a <= 10 ? 'easy' : a <= 17 ? 'medium' : 'hard';
        if ((a + b + c) % 2 === 0) {
          pushNum(bank, seen, 5, d, 'arithmetic', `${a} + ${b} × ${c} = ?`, a + b * c, 'İşlem önceliği', 2, 0);
        } else {
          pushNum(bank, seen, 5, d, 'arithmetic', `(${a} + ${b}) × ${c} = ?`, (a + b) * c, 'Parantezli işlem', 4, 0);
        }
      }
    }
  }
  for (let pct of [10, 20, 25, 40, 50, 60, 75, 80]) {
    const step = pct === 25 || pct === 75 ? 4 : pct === 50 ? 2 : 5;
    for (let k = 2; k <= 25; k += 1) {
      const whole = step * k * (pct % 10 === 0 && step === 5 ? 2 : 1);
      pushNum(bank, seen, 5, pct === 10 || pct === 50 ? 'easy' : pct === 25 || pct === 20 ? 'medium' : 'hard', 'rational', `${whole} sayısının %${pct}’i kaçtır?`, (whole * pct) / 100, 'Yüzde', 3, 0);
    }
  }

  // ==========================================================
  // GRADE 6 — 6. SINIF (~850 unique questions)
  // ==========================================================
  for (let x = 1; x <= 20; x += 1) {
    for (let k = 2; k <= 10; k += 1) {
      for (let c = 1; c <= 6; c += 2) {
        const d: Difficulty = x <= 6 ? 'easy' : x <= 13 ? 'medium' : 'hard';
        pushNum(bank, seen, 6, d, 'equations', `x = ${x} iken  ${k}x + ${c}  = ?`, k * x + c, 'Cebirsel ifade', 3, 0);
      }
    }
  }
  for (let a = 2; a <= 12; a += 1) {
    for (let b = 2; b <= 10; b += 1) {
      for (let c = 2; c <= 8; c += 2) {
        const d: Difficulty = a <= 5 ? 'easy' : a <= 8 ? 'medium' : 'hard';
        pushNum(bank, seen, 6, d, 'equations', `Ayrıtları ${a}, ${b}, ${c} cm prizmanın hacmi?`, a * b * c, 'Hacim', 8, 0, 'cm³');
      }
    }
  }

  // ==========================================================
  // GRADE 7 — 7. SINIF (~850 unique questions)
  // ==========================================================
  for (let a = -18; a <= 18; a += 2) {
    for (let b = -14; b <= 14; b += 2) {
      if (a === 0 || b === 0) continue;
      const d: Difficulty = Math.abs(a) <= 6 ? 'easy' : Math.abs(a) <= 12 ? 'medium' : 'hard';
      pushNum(bank, seen, 7, d, 'integers', `(${a}) + (${b}) = ?`, a + b, 'Tam sayılar', 2);
      pushNum(bank, seen, 7, d, 'integers', `(${a}) − (${b}) = ?`, a - b, 'Tam sayılar', 2);
    }
  }
  for (let k = 2; k <= 9; k += 1) {
    for (let x = -8; x <= 12; x += 1) {
      const c = (k * 2 + x + 15) % 13 - 6;
      const rhs = k * x + c;
      const d: Difficulty = Math.abs(x) <= 4 ? 'easy' : Math.abs(x) <= 8 ? 'medium' : 'hard';
      pushNum(bank, seen, 7, d, 'equations', `${k}x ${c >= 0 ? '+' : '−'} ${Math.abs(c)} = ${rhs}`, x, 'x kaçtır?', 1);
    }
  }
  for (let r = 2; r <= 30; r += 1) {
    pushNum(bank, seen, 7, r <= 10 ? 'easy' : r <= 20 ? 'medium' : 'hard', 'equations', `r = ${r} cm dairenin alanı (π = 3)?`, 3 * r * r, 'Daire', 6, 3, 'cm²');
    pushNum(bank, seen, 7, r <= 10 ? 'easy' : r <= 20 ? 'medium' : 'hard', 'equations', `r = ${r} cm çemberin çevresi (π = 3)?`, 6 * r, 'Çember', 3, 6, 'cm');
  }

  // ==========================================================
  // GRADE 8 — 8. SINIF / LGS (~850 unique questions)
  // ==========================================================
  for (let k = 2; k <= 40; k += 1) {
    pushNum(bank, seen, 8, k <= 12 ? 'easy' : k <= 25 ? 'medium' : 'hard', 'arithmetic', `√${k * k} = ?`, k, 'Karekök', 1, 0);
  }
  for (let a = 2; a <= 18; a += 1) {
    for (let b = 1; b <= 16; b += 1) {
      if (a <= b) continue;
      const d: Difficulty = a <= 7 ? 'easy' : a <= 13 ? 'medium' : 'hard';
      pushNum(bank, seen, 8, d, 'equations', `${a}² − ${b}² = ?`, a * a - b * b, 'İki kare farkı', 5, 1);
    }
  }
  for (let a = 4; a <= 42; a += 2) {
    for (let b = 6; b <= 48; b += 3) {
      if (a === b) continue;
      const g = gcd(a, b);
      const d: Difficulty = a <= 16 ? 'easy' : a <= 30 ? 'medium' : 'hard';
      pushNum(bank, seen, 8, d, 'arithmetic', `EBOB(${a}, ${b}) = ?`, g, 'EBOB', 1, 1);
    }
  }
  for (let m = -6; m <= 9; m += 1) {
    if (m === 0) continue;
    for (let n = -8; n <= 8; n += 1) {
      pushNum(bank, seen, 8, Math.abs(m) <= 3 ? 'easy' : Math.abs(m) <= 6 ? 'medium' : 'hard', 'equations', `y = ${m}x ${n >= 0 ? '+' : '−'} ${Math.abs(n)} eğimi?`, m, 'Doğru eğimi', 1);
    }
  }

  // ==========================================================
  // GRADE 9 — 9. SINIF (~850 unique questions)
  // ==========================================================
  for (let nA = 4; nA <= 28; nA += 2) {
    for (let nB = 5; nB <= 27; nB += 2) {
      for (let nInt = 1; nInt <= Math.min(5, Math.min(nA, nB) - 1); nInt += 2) {
        const d: Difficulty = nA <= 10 ? 'easy' : nA <= 20 ? 'medium' : 'hard';
        pushNum(bank, seen, 9, d, 'arithmetic', `s(A)=${nA}, s(B)=${nB}, s(A∩B)=${nInt} ise s(A∪B)=?`, nA + nB - nInt, 'Kümeler', 1, 1);
      }
    }
  }
  for (let a = 2; a <= 12; a += 1) {
    for (let x = -5; x <= 14; x += 1) {
      const b = (a + x + 12) % 9 + 1;
      const d: Difficulty = a <= 4 ? 'easy' : a <= 8 ? 'medium' : 'hard';
      pushNum(bank, seen, 9, d, 'equations', `${a}(x − ${b}) = ${a * (x - b)}`, x, 'x kaçtır?', 1);
    }
  }
  for (let a = -12; a <= 12; a += 1) {
    for (let b = -8; b <= 8; b += 2) {
      if (a === 0 || b === 0) continue;
      pushNum(bank, seen, 9, Math.abs(a) <= 4 ? 'easy' : Math.abs(a) <= 8 ? 'medium' : 'hard', 'equations', `|${a}| + |${b}| = ?`, Math.abs(a) + Math.abs(b), 'Mutlak değer', 1, 0);
    }
  }

  // ==========================================================
  // GRADE 10 — 10. SINIF (~850 unique questions)
  // ==========================================================
  for (let n = 3; n <= 16; n += 1) {
    pushNum(bank, seen, 10, n <= 7 ? 'easy' : n <= 12 ? 'medium' : 'hard', 'arithmetic', `C(${n}, 2) = ?`, (n * (n - 1)) / 2, 'Kombinasyon', 3, 1);
    pushNum(bank, seen, 10, n <= 7 ? 'easy' : n <= 12 ? 'medium' : 'hard', 'arithmetic', `P(${n}, 2) = ?`, n * (n - 1), 'Permütasyon', 4, 1);
  }
  for (let a = 1; a <= 8; a += 1) {
    for (let b = -5; b <= 6; b += 1) {
      for (let x = -3; x <= 8; x += 1) {
        if (x === 0) continue;
        const d: Difficulty = a <= 3 ? 'easy' : a <= 6 ? 'medium' : 'hard';
        pushNum(bank, seen, 10, d, 'equations', `f(x) = ${a}x ${b >= 0 ? '+' : '−'} ${Math.abs(b)} ise f(${x}) = ?`, a * x + b, 'Fonksiyon', 2);
      }
    }
  }
  for (let r1 = 1; r1 <= 15; r1 += 1) {
    for (let r2 = r1 + 1; r2 <= Math.min(18, r1 + 10); r2 += 1) {
      const d: Difficulty = r2 <= 7 ? 'easy' : r2 <= 13 ? 'medium' : 'hard';
      pushNum(bank, seen, 10, d, 'equations', `x² − ${r1 + r2}x + ${r1 * r2} = 0 kökler toplamı?`, r1 + r2, 'Vieta', 1);
      pushNum(bank, seen, 10, d, 'equations', `x² − ${r1 + r2}x + ${r1 * r2} = 0 kökler çarpımı?`, r1 * r2, 'Vieta', 3);
    }
  }

  // ==========================================================
  // GRADE 11 — 11. SINIF (~850 unique questions)
  // ==========================================================
  const triples: [number, number, number][] = [
    [3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [7, 24, 25], [12, 16, 20], [10, 24, 26],
  ];
  for (let x1 = -6; x1 <= 6; x1 += 1) {
    for (let y1 = -4; y1 <= 4; y1 += 1) {
      const [dx, dy, dist] = triples[(Math.abs(x1 * 3 + y1 * 5)) % triples.length];
      pushNum(bank, seen, 11, dist <= 10 ? 'easy' : dist <= 17 ? 'medium' : 'hard', 'equations', `A(${x1},${y1}) ve B(${x1 + dx},${y1 + dy}) arası uzaklık?`, dist, 'Analitik', 1, 1);
    }
  }
  for (let r = 2; r <= 18; r += 1) {
    for (let h = 2; h <= 16; h += 1) {
      const d: Difficulty = r <= 6 ? 'easy' : r <= 12 ? 'medium' : 'hard';
      pushNum(bank, seen, 11, d, 'equations', `r=${r}, h=${h} silindir hacmi (kaç π)?`, r * r * h, 'Silindir', r * 2, 1, 'π');
      if (r % 3 === 0 || h % 3 === 0) {
        pushNum(bank, seen, 11, d, 'equations', `r=${r}, h=${h} koni hacmi (kaç π)?`, Math.round((r * r * h) / 3), 'Koni', r, 1, 'π');
      }
    }
  }
  for (let a = 1; a <= 8; a += 1) {
    for (let h = -8; h <= 12; h += 1) {
      for (let k = -4; k <= 4; k += 2) {
        pushNum(bank, seen, 11, Math.abs(h) <= 3 ? 'easy' : Math.abs(h) <= 7 ? 'medium' : 'hard', 'equations', `y = ${a}(x ${h >= 0 ? '−' : '+'} ${Math.abs(h)})² ${k >= 0 ? '+' : '−'} ${Math.abs(k)} tepe noktası r?`, h, 'Parabol', 1);
      }
    }
  }

  // ==========================================================
  // GRADE 12 — 12. SINIF / AYT (~850 unique questions)
  // ==========================================================
  for (let b = 2; b <= 9; b += 1) {
    for (let k = 1; k <= 4; k += 1) {
      if (b ** k <= 10000) {
        pushNum(bank, seen, 12, k <= 2 ? 'easy' : k === 3 ? 'medium' : 'hard', 'integers', `log_${b}(${b ** k}) = ?`, k, 'Logaritma', 1, 0);
      }
    }
  }
  for (let a1 = 1; a1 <= 10; a1 += 1) {
    for (let dStep = 2; dStep <= 8; dStep += 1) {
      for (let n = 4; n <= 12; n += 1) {
        const d: Difficulty = n <= 6 ? 'easy' : n <= 9 ? 'medium' : 'hard';
        pushNum(bank, seen, 12, d, 'arithmetic', `a₁=${a1}, d=${dStep} aritmetik dizisinde a_${n}=?`, a1 + (n - 1) * dStep, 'Diziler', 2);
      }
    }
  }
  for (let c = 1; c <= 10; c += 1) {
    for (let p = 2; p <= 4; p += 1) {
      for (let x = 1; x <= 6; x += 1) {
        const deriv = c * p * x ** (p - 1);
        if (deriv <= 1500) {
          const d: Difficulty = p === 2 ? 'easy' : p === 3 ? 'medium' : 'hard';
          pushNum(bank, seen, 12, d, 'equations', `f(x)=${c}x^${p} için f′(${x}) = ?`, deriv, 'Türev', 3);
        }
      }
    }
  }
  for (let k = 1; k <= 12; k += 1) {
    for (let m = 2; m <= 12; m += 1) {
      const d: Difficulty = m <= 4 ? 'easy' : m <= 8 ? 'medium' : 'hard';
      pushNum(bank, seen, 12, d, 'equations', `∫₀^${m} ${k * 2}x dx = ?`, k * m * m, 'İntegral', 4);
    }
  }
  for (let a = 1; a <= 10; a += 1) {
    for (let x0 = 1; x0 <= 12; x0 += 1) {
      pushNum(bank, seen, 12, a <= 3 ? 'easy' : a <= 7 ? 'medium' : 'hard', 'equations', `lim(x→${x0}) (${a}x + ${x0}) = ?`, a * x0 + x0, 'Limit', 2);
    }
  }

  return bank;
}

export const MEGA_QUESTION_BANK: BankEntry[] = buildMegaBank();
export const MEGA_QUESTION_COUNT = MEGA_QUESTION_BANK.length;

// Anti-repeat rolling ring buffer (remembers last 500 shown prompts!)
const recentPromptHistory: string[] = [];
const RECENT_PROMPTS_STORAGE_KEY = 'sayi_arenasi_seen_prompts_v3';
const MAX_RECENT = 8000;
const recentPromptSet = new Set<string>(recentPromptHistory);

try {
  if (typeof window !== 'undefined' && window.localStorage) {
    const raw = window.localStorage.getItem(RECENT_PROMPTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as string[];
      if (Array.isArray(parsed)) {
        for (const p of parsed.slice(-MAX_RECENT)) {
          if (typeof p === 'string') {
            recentPromptHistory.push(p);
            recentPromptSet.add(p);
          }
        }
      }
    }
  }
} catch {
  // ignore storage errors
}

let promptPersistTimer: number | null = null;
function schedulePromptPersist(): void {
  if (typeof window === 'undefined' || promptPersistTimer !== null) return;
  promptPersistTimer = window.setTimeout(() => {
    promptPersistTimer = null;
    try {
      window.localStorage.setItem(
        RECENT_PROMPTS_STORAGE_KEY,
        JSON.stringify(recentPromptHistory.slice(-2500))
      );
    } catch {
      // ignore quota errors
    }
  }, 1500);
}

export function markPromptUsed(prompt: string): void {
  if (recentPromptSet.has(prompt)) return;
  recentPromptHistory.push(prompt);
  recentPromptSet.add(prompt);
  if (recentPromptHistory.length > MAX_RECENT) {
    const removed = recentPromptHistory.shift();
    if (removed !== undefined) recentPromptSet.delete(removed);
  }
  schedulePromptPersist();
}

export function wasPromptRecentlyUsed(prompt: string): boolean {
  return recentPromptSet.has(prompt);
}

let bankSeq = 0;

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickFromMegaBank(
  grade: GradeId,
  difficulty: Difficulty,
  requireKeypad = false
): MathQuestion | null {
  let pool = MEGA_QUESTION_BANK.filter((q) => q.grade === grade);
  if (requireKeypad) pool = pool.filter((q) => q.keypadCompatible);

  const exactDiff = pool.filter((q) => q.difficulty === difficulty);
  if (exactDiff.length > 0) pool = exactDiff;
  if (pool.length === 0) return null;

  const fresh = pool.filter((q) => !wasPromptRecentlyUsed(q.prompt));
  const source = fresh.length > 0 ? fresh : pool;
  const chosen = source[Math.floor(Math.random() * source.length)];
  markPromptUsed(chosen.prompt);

  bankSeq += 1;
  const allLabels = Array.from(new Set([chosen.answerLabel, ...chosen.wrongs])).slice(0, 4);
  const shuffledLabels = shuffleArr(allLabels);

  const options: QuestionOption[] = chosen.keypadCompatible
    ? shuffledLabels.map((lbl) => ({
        value: Number(lbl.replace('−', '-')),
        label: lbl,
      }))
    : shuffledLabels.map((lbl, idx) => ({
        value: lbl === chosen.answerLabel ? 1 : -(idx + 2),
        label: lbl,
      }));

  return {
    id: `mb_${grade}_${detHash(chosen.prompt) % 99999}_${bankSeq}`,
    topic: chosen.topic,
    prompt: chosen.prompt,
    promptSub: chosen.promptSub,
    answer: chosen.keypadCompatible ? chosen.answer : 1,
    answerLabel: chosen.answerLabel,
    options,
    keypadCompatible: chosen.keypadCompatible,
  };
}

export function pickTrueFalseFromMegaBank(
  grade: GradeId,
  difficulty: Difficulty
): TrueFalseQuestion | null {
  const pool = MEGA_QUESTION_BANK.filter((q) => q.grade === grade && q.difficulty === difficulty);
  const fallbackPool = pool.length > 0 ? pool : MEGA_QUESTION_BANK.filter((q) => q.grade === grade);
  if (fallbackPool.length === 0) return null;

  const fresh = fallbackPool.filter((q) => !wasPromptRecentlyUsed(`tf:${q.prompt}`));
  const source = fresh.length > 0 ? fresh : fallbackPool;
  const chosen = source[Math.floor(Math.random() * source.length)];
  markPromptUsed(`tf:${chosen.prompt}`);

  const makeTrue = Math.random() < 0.5;
  const shown = makeTrue ? chosen.answerLabel : chosen.tfFalseLabel ?? chosen.wrongs[0] ?? '0';
  const cleanPrompt = chosen.prompt.replace(' = ?', '').replace('?', '').trim();
  const statement = `${cleanPrompt}  →  ${shown}`;

  bankSeq += 1;
  return {
    id: `mbtf_${grade}_${bankSeq}`,
    topic: chosen.topic,
    statement,
    isTrue: makeTrue,
    explanation: makeTrue
      ? `Doğru! Cevap gerçekten ${chosen.answerLabel}.`
      : chosen.tfExplain ?? `Yanlış! Doğru cevap ${chosen.answerLabel}.`,
  };
}
