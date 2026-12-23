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

const NAMES = ['Ali', 'Ayşe', 'Elif', 'Mehmet', 'Zeynep', 'Yusuf', 'Ece', 'Kerem', 'Deniz', 'Arda', 'Mira', 'Emir'];
const ITEMS_COUNT = ['elma', 'kalem', 'kitap', 'bilye', 'yıldız', 'çiçek', 'balon', 'silgi', 'ceviz', 'şeker'];

function detHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function makeNumericWrongs(ans: number, step = 1, minVal = -9999): string[] {
  const candidates = [ans + step, ans - step, ans + step * 2, ans - step * 2, ans + step * 3, ans + 10, ans - 10];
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
  minVal = -9999,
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

function buildMegaBank(): BankEntry[] {
  const bank: BankEntry[] = [];
  const seen = new Set<string>();

  // ==========================================================
  // GRADE 0 — ANAOKULU (~96 soru)
  // ==========================================================
  const g0Symbols = ['★', '●', '▲', '■', '♥', '◆'];
  for (let i = 1; i <= 12; i += 1) {
    const sym = g0Symbols[i % g0Symbols.length];
    const diff: Difficulty = i <= 5 ? 'easy' : i <= 9 ? 'medium' : 'hard';
    pushNum(bank, seen, 0, diff, 'arithmetic', Array(i).fill(sym).join(' '), i, 'Kaç tane şekil var?', 1, 0);
  }
  for (let i = 1; i <= 10; i += 1) {
    const a = i;
    const b = (i % 5) + 1;
    const diff: Difficulty = a + b <= 6 ? 'easy' : a + b <= 10 ? 'medium' : 'hard';
    pushNum(bank, seen, 0, diff, 'arithmetic', `${NAMES[i % NAMES.length]}’in ${a} ${ITEMS_COUNT[i % ITEMS_COUNT.length]}i var. ${b} tane daha aldı. Kaç oldu?`, a + b, 'Toplam kaç?', 1, 0);
    pushNum(bank, seen, 0, diff, 'arithmetic', `Tabakta ${a + b} kurabiye vardı. ${b} tanesi yendi. Kaç kaldı?`, a, 'Kalan kaç?', 1, 0);
  }
  const g0Concepts: [Difficulty, string, string, string[]][] = [
    ['easy', '3 kenarı ve 3 köşesi olan şekil hangisi?', 'Üçgen', ['Kare', 'Daire', 'Dikdörtgen']],
    ['easy', '4 eşit kenarı olan şekil hangisi?', 'Kare', ['Üçgen', 'Daire', 'Yıldız']],
    ['easy', 'Yuvarlak ve köşesiz şekil hangisi?', 'Daire', ['Kare', 'Üçgen', 'Beşgen']],
    ['easy', 'Uzun ve kısa kenarlı 4 köşeli şekil?', 'Dikdörtgen', ['Daire', 'Üçgen', 'Küre']],
    ['easy', 'Oyun zarı hangi cisme benzer?', 'Küp', ['Küre', 'Koni', 'Silindir']],
    ['easy', 'Futbol topu hangi cisme benzer?', 'Küre', ['Küp', 'Kare', 'Prizma']],
    ['medium', 'Dondurma külahı hangi cisme benzer?', 'Koni', ['Silindir', 'Küp', 'Küre']],
    ['medium', 'Su şişesi gövdesi hangi cisme benzer?', 'Silindir', ['Koni', 'Üçgen', 'Kare']],
    ['medium', 'Sabah uyanınca ne zaman olur?', 'Gündüz', ['Gece', 'Akşam', 'Gece yarısı']],
    ['medium', 'Yıldızları gökyüzünde ne zaman görürüz?', 'Gece', ['Sabah', 'Öğle', 'İkindi']],
    ['easy', '2, 4, 6, 8 sırasından sonra hangi sayı gelir?', '10', ['9', '11', '12']],
    ['medium', '1, 3, 5, 7 sırasından sonra hangi sayı gelir?', '9', ['8', '10', '11']],
    ['hard', '10, 9, 8, 7 geriye sayarken sırada kaç var?', '6', ['5', '8', '4']],
    ['hard', '5, 10, 15 sırasından sonra kaç gelir?', '20', ['16', '18', '25']],
  ];
  for (const [d, p, a, w] of g0Concepts) pushLabel(bank, seen, 0, d, 'equations', p, a, w, 'Doğru cevabı seç');
  for (let i = 1; i <= 24; i += 1) {
    const x = (i * 2) % 14 + 1;
    const y = (i * 3) % 14 + 2;
    if (x === y) continue;
    const big = Math.max(x, y);
    const small = Math.min(x, y);
    const d: Difficulty = big <= 7 ? 'easy' : big <= 12 ? 'medium' : 'hard';
    if (i % 2 === 0) {
      pushLabel(bank, seen, 0, d, 'arithmetic', `${x} ile ${y} sayısından hangisi DAHA BÜYÜK?`, String(big), [String(small), String(big + 1), String(Math.max(0, small - 1))]);
    } else {
      pushLabel(bank, seen, 0, d, 'arithmetic', `${x} ile ${y} sayısından hangisi DAHA KÜÇÜK?`, String(small), [String(big), String(big + 1), String(small + 2)]);
    }
  }
  for (let i = 1; i <= 24; i += 1) {
    const n = (i % 9) + 1;
    const d: Difficulty = n <= 4 ? 'easy' : n <= 7 ? 'medium' : 'hard';
    pushNum(bank, seen, 0, d, 'arithmetic', `${n} + ${n} = ?`, n * 2, 'İki katını bul', 1, 0);
  }

  // ==========================================================
  // GRADE 1 — 1. SINIF (~95 soru)
  // ==========================================================
  for (let i = 1; i <= 20; i += 1) {
    const a = i + 2;
    const b = (i % 9) + 1;
    const d: Difficulty = a + b <= 12 ? 'easy' : a + b <= 20 ? 'medium' : 'hard';
    pushNum(bank, seen, 1, d, 'arithmetic', `${a} + ${b} = ?`, a + b, 'Toplam kaç?', 1, 0);
    pushNum(bank, seen, 1, d, 'arithmetic', `${a + b} − ${b} = ?`, a, 'Fark kaç?', 1, 0);
  }
  for (let i = 1; i <= 15; i += 1) {
    const a = 3 + i;
    const b = 1 + (i % 5);
    const d: Difficulty = i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard';
    pushNum(bank, seen, 1, d, 'arithmetic', `${NAMES[i % NAMES.length]}’in ${a} ${ITEMS_COUNT[i % ITEMS_COUNT.length]}i var. Arkadaşı ${b} tane verdi. Toplam kaç oldu?`, a + b, 'Problem çöz', 1, 0);
    pushNum(bank, seen, 1, d, 'arithmetic', `Otobüste ${a + 4} kişi vardı. ${b + 1} kişi indi. Otobüste kaç kişi kaldı?`, a + 3 - b, 'Problem çöz', 1, 0);
  }
  for (let i = 2; i <= 16; i += 1) {
    pushNum(bank, seen, 1, i <= 7 ? 'easy' : i <= 12 ? 'medium' : 'hard', 'arithmetic', `${i - 1},  ?,  ${i + 1}`, i, 'Aradaki sayı', 1, 0);
  }
  const g1Facts: [Difficulty, string, number][] = [
    ['easy', '1 haftada kaç gün vardır?', 7],
    ['easy', 'Bir üçgenin kaç köşesi vardır?', 3],
    ['easy', 'Bir karenin kaç kenarı vardır?', 4],
    ['medium', '1 düzine kaç tanedir?', 12],
    ['medium', '1 deste kaç tanedir?', 10],
    ['medium', 'Yarım düzine kaç tanedir?', 6],
    ['medium', '2 bütün ekmek kaç yarım ekmek eder?', 4],
    ['hard', '3 bütün elma kaç yarım elma eder?', 6],
    ['hard', '1 yılda kaç ay vardır?', 12],
    ['hard', 'Bir küpün kaç tane yüzü vardır?', 6],
  ];
  for (const [d, p, a] of g1Facts) pushNum(bank, seen, 1, d, 'equations', p, a, undefined, 1, 0);

  // ==========================================================
  // GRADE 2 — 2. SINIF (~95 soru)
  // ==========================================================
  for (let t = 1; t <= 9; t += 1) {
    const o = (t * 3) % 9 + 1;
    pushNum(bank, seen, 2, t <= 4 ? 'easy' : t <= 7 ? 'medium' : 'hard', 'arithmetic', `${t} onluk + ${o} birlik = ?`, t * 10 + o, 'Sayıyı yaz', 10, 0);
  }
  for (let a = 2; a <= 9; a += 1) {
    for (let b = 2; b <= 5; b += 1) {
      const d: Difficulty = a <= 4 ? 'easy' : a <= 7 ? 'medium' : 'hard';
      pushNum(bank, seen, 2, d, 'muldiv', `${a} × ${b} = ?`, a * b, 'Çarpım kaç?', 2, 0);
      if (b >= 2 && a <= 6) {
        pushNum(bank, seen, 2, d, 'muldiv', `${a * b} ÷ ${b} = ?`, a, 'Bölüm kaç?', 1, 0);
      }
    }
  }
  for (let i = 1; i <= 15; i += 1) {
    const a = 18 + i * 3;
    const b = 7 + i * 2;
    const d: Difficulty = i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard';
    pushNum(bank, seen, 2, d, 'arithmetic', `${NAMES[i % NAMES.length]} ${a} sayfalık kitabın ${b} sayfasını okudu. Kaç sayfa kaldı?`, a - b, 'Problem', 2, 0);
    pushNum(bank, seen, 2, d, 'arithmetic', `Bir sepette ${a} mavi, ${b} sarı top var. Toplam kaç top var?`, a + b, 'Problem', 3, 0);
  }
  const g2Facts: [Difficulty, string, number][] = [
    ['easy', '1 saat kaç dakikadır?', 60],
    ['easy', 'Yarım saat kaç dakikadır?', 30],
    ['medium', 'Çeyrek saat kaç dakikadır?', 15],
    ['medium', '1 TL kaç kuruştur?', 100],
    ['medium', '1 metre kaç santimetredir?', 100],
    ['hard', '2 saat kaç dakikadır?', 120],
    ['hard', '8 çeyrek ekmek kaç bütün eder?', 2],
    ['hard', '6 yarım simit kaç bütün eder?', 3],
  ];
  for (const [d, p, a] of g2Facts) pushNum(bank, seen, 2, d, 'rational', p, a, undefined, 5, 0);

  // ==========================================================
  // GRADE 3 — 3. SINIF (~95 soru)
  // ==========================================================
  for (let i = 1; i <= 15; i += 1) {
    const h = (i % 7) + 1;
    const t = (i * 2) % 10;
    const o = (i * 3) % 9 + 1;
    const n = h * 100 + t * 10 + o;
    const d: Difficulty = i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard';
    if (i % 2 === 0) pushNum(bank, seen, 3, d, 'arithmetic', `${n} sayısının yüzler basamağındaki rakam?`, h, undefined, 1, 0);
    else pushNum(bank, seen, 3, d, 'arithmetic', `${n} sayısının onlar basamağındaki rakam?`, t, undefined, 1, 0);
  }
  for (let a = 3; a <= 9; a += 1) {
    for (let b = 6; b <= 9; b += 1) {
      const d: Difficulty = a <= 5 ? 'easy' : a <= 7 ? 'medium' : 'hard';
      pushNum(bank, seen, 3, d, 'muldiv', `${a} × ${b} = ?`, a * b, undefined, 3, 0);
    }
  }
  for (let i = 2; i <= 14; i += 1) {
    const side = i + 2;
    const d: Difficulty = i <= 5 ? 'easy' : i <= 9 ? 'medium' : 'hard';
    pushNum(bank, seen, 3, d, 'equations', `Bir kenarı ${side} cm olan karenin çevresi?`, side * 4, 'Çevre', 2, 0, 'cm');
    pushNum(bank, seen, 3, d, 'equations', `Kenarları ${side} cm ve ${side + 3} cm olan dikdörtgenin çevresi?`, 2 * (side + side + 3), 'Çevre', 2, 0, 'cm');
  }
  for (let i = 1; i <= 12; i += 1) {
    const den = (i % 4) + 2;
    const num = den * (i + 1);
    pushNum(bank, seen, 3, i <= 4 ? 'easy' : i <= 8 ? 'medium' : 'hard', 'rational', `${num} sayısının 1/${den}’i kaçtır?`, num / den, 'Birim kesir', 1, 0);
  }
  for (let i = 1; i <= 12; i += 1) {
    const a = 120 + i * 25;
    const b = 45 + i * 15;
    pushNum(bank, seen, 3, i <= 4 ? 'easy' : i <= 8 ? 'medium' : 'hard', 'arithmetic', `Bir çiftlikte ${a} koyun ve ${b} keçi var. Toplam kaç hayvan?`, a + b, undefined, 10, 0);
  }

  // ==========================================================
  // GRADE 4 — 4. SINIF (~95 soru)
  // ==========================================================
  for (let i = 1; i <= 18; i += 1) {
    const a = 12 + i * 2;
    const b = 3 + (i % 7);
    const d: Difficulty = i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard';
    pushNum(bank, seen, 4, d, 'muldiv', `${a} × ${b} = ?`, a * b, undefined, 6, 0);
    pushNum(bank, seen, 4, d, 'muldiv', `${a * b} ÷ ${b} = ?`, a, undefined, 2, 0);
  }
  for (let i = 1; i <= 15; i += 1) {
    const w = 3 + i;
    const h = 2 + (i % 8);
    const d: Difficulty = i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard';
    pushNum(bank, seen, 4, d, 'equations', `Kenarları ${w} cm ve ${h} cm olan dikdörtgenin alanı?`, w * h, 'Alan', 4, 0, 'cm²');
    pushNum(bank, seen, 4, d, 'equations', `Kısa kenarı ${h} m, uzun kenarı ${w} m olan bahçenin çevresi?`, 2 * (w + h), 'Çevre', 2, 0, 'm');
  }
  for (let i = 1; i <= 15; i += 1) {
    const n = (i % 3) + 1;
    const den = n + ((i % 4) + 2);
    const whole = den * (i + 2);
    pushNum(bank, seen, 4, i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard', 'rational', `${whole} sayısının ${n}/${den}’si kaçtır?`, (whole / den) * n, 'Kesir', 2, 0);
  }
  const g4Angles: [Difficulty, string, string, string[]][] = [
    ['easy', '90 dereceden küçük açılara ne denir?', 'Dar açı', ['Dik açı', 'Geniş açı', 'Doğru açı']],
    ['easy', 'Ölçüsü tam 90° olan açıya ne denir?', 'Dik açı', ['Dar açı', 'Geniş açı', 'Tam açı']],
    ['medium', '90° ile 180° arasındaki açıya ne denir?', 'Geniş açı', ['Dar açı', 'Dik açı', 'Doğru açı']],
    ['medium', 'Ölçüsü 180° olan açıya ne denir?', 'Doğru açı', ['Dik açı', 'Geniş açı', 'Tam açı']],
    ['hard', 'Bir tam açı kaç derecedir?', '360°', ['90°', '180°', '270°']],
    ['hard', '1 kg kaç gramdır?', '1000 g', ['100 g', '500 g', '10000 g']],
    ['medium', '1 litre kaç mililitredir?', '1000 mL', ['10 mL', '100 mL', '500 mL']],
    ['hard', '45° dar açıyı dik açıya tamamlamak için kaç derece gerekir?', '45°', ['35°', '55°', '135°']],
    ['hard', '120° geniş açıyı doğru açıya tamamlamak için kaç derece gerekir?', '60°', ['30°', '50°', '80°']],
  ];
  for (const [d, p, a, w] of g4Angles) pushLabel(bank, seen, 4, d, 'equations', p, a, w);
  for (let i = 1; i <= 10; i += 1) {
    const a = 1200 + i * 350;
    const b = 450 + i * 120;
    pushNum(bank, seen, 4, i <= 3 ? 'easy' : i <= 7 ? 'medium' : 'hard', 'arithmetic', `${a} + ${b} = ?`, a + b, undefined, 50, 0);
  }

  // ==========================================================
  // GRADE 5 — 5. SINIF (~95 soru)
  // ==========================================================
  for (let b = 2; b <= 12; b += 1) {
    pushNum(bank, seen, 5, b <= 6 ? 'easy' : b <= 9 ? 'medium' : 'hard', 'integers', `${b}² = ?`, b * b, 'Karesi', 3, 0);
  }
  for (let b = 2; b <= 7; b += 1) {
    pushNum(bank, seen, 5, b <= 4 ? 'easy' : b <= 5 ? 'medium' : 'hard', 'integers', `${b}³ = ?`, b * b * b, 'Küpü', 6, 0);
  }
  for (let i = 1; i <= 20; i += 1) {
    const pct = [10, 20, 25, 40, 50, 75][i % 6];
    const step = pct === 25 || pct === 75 ? 4 : pct === 50 ? 2 : pct === 20 || pct === 40 ? 5 : 10;
    const whole = step * (i + 2);
    pushNum(bank, seen, 5, i <= 6 ? 'easy' : i <= 13 ? 'medium' : 'hard', 'rational', `${whole} sayısının %${pct}’i kaçtır?`, (whole * pct) / 100, 'Yüzde', 3, 0);
  }
  for (let i = 1; i <= 18; i += 1) {
    const a = 5 + i;
    const b = 3 + (i % 6);
    const c = 2 + (i % 4);
    const d: Difficulty = i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard';
    pushNum(bank, seen, 5, d, 'arithmetic', `${a} + ${b} × ${c} = ?`, a + b * c, 'İşlem önceliği', 2, 0);
    pushNum(bank, seen, 5, d, 'arithmetic', `(${a} + ${b}) × ${c} = ?`, (a + b) * c, 'Parantezli işlem', 4, 0);
  }
  for (let i = 1; i <= 15; i += 1) {
    const a1 = 35 + i * 3;
    const a2 = 40 + i * 2;
    const d: Difficulty = i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard';
    pushNum(bank, seen, 5, d, 'equations', `İki açısı ${a1}° ve ${a2}° olan üçgenin 3. açısı kaç derecedir?`, 180 - a1 - a2, 'Üçgen açıları', 5, 1, '°');
  }
  for (let i = 1; i <= 10; i += 1) {
    const d1 = 2 + i;
    pushNum(bank, seen, 5, i <= 3 ? 'easy' : i <= 7 ? 'medium' : 'hard', 'equations', `${d1}00 cm kaç metredir?`, d1, 'Uzunluk', 1, 0, 'm');
  }

  // ==========================================================
  // GRADE 6 — 6. SINIF (~95 soru)
  // ==========================================================
  for (let i = 1; i <= 18; i += 1) {
    const a = 4 + (i % 10);
    const b = 2 + (i % 6);
    const c = 3 + (i % 5);
    const d: Difficulty = i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard';
    pushNum(bank, seen, 6, d, 'arithmetic', `${a} × ${b} + ${c}² = ?`, a * b + c * c, 'İşlem önceliği', 3, 0);
    pushNum(bank, seen, 6, d, 'equations', `Ayrıtları ${a}, ${b} ve ${c} cm olan prizmanın hacmi?`, a * b * c, 'Hacim', 6, 0, 'cm³');
  }
  for (let i = 1; i <= 16; i += 1) {
    const x = i + 1;
    const k = (i % 5) + 2;
    const c = (i % 7) + 1;
    const d: Difficulty = i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard';
    pushNum(bank, seen, 6, d, 'equations', `x = ${x} için  ${k}x + ${c}  ifadesinin değeri?`, k * x + c, 'Cebirsel ifade', 2, 0);
  }
  for (let i = 1; i <= 15; i += 1) {
    const base = 2 + i;
    const h = 3 + (i % 6);
    pushNum(bank, seen, 6, i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard', 'equations', `Tabanı ${base * 2} cm, yüksekliği ${h} cm olan üçgenin alanı?`, base * h, 'Üçgen alanı', 4, 0, 'cm²');
  }
  for (let i = 1; i <= 15; i += 1) {
    const n = i * 2 + 2;
    const k = (i % 4) + 2;
    pushNum(bank, seen, 6, i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard', 'rational', `${n} : ${k * 2} oranı ${n / 2} : ? oranına eşitse ? kaçtır?`, k, 'Oran', 1, 1);
  }
  const g6Primes: [Difficulty, string, string, string[]][] = [
    ['easy', 'En küçük asal sayı kaçtır?', '2', ['1', '3', '0']],
    ['easy', 'Aşağıdakilerden hangisi asal sayıdır?', '17', ['15', '21', '27']],
    ['medium', 'Aşağıdakilerden hangisi asal sayı DEĞİLDİR?', '51', ['47', '53', '59']],
    ['medium', '12 sayısının pozitif çarpan sayısı kaçtır?', '6', ['4', '5', '8']],
    ['hard', '36 sayısının asal çarpanlarının toplamı kaçtır?', '5', ['6', '9', '12']],
    ['hard', '3 ile kalansız bölünebilen en küçük 3 basamaklı sayı?', '102', ['100', '103', '105']],
    ['medium', '6 ve 8 sayılarının en küçük ortak katı (EKOK)?', '24', ['12', '16', '48']],
    ['hard', '18 ve 24 sayılarının en büyük ortak böleni (EBOB)?', '6', ['3', '4', '12']],
    ['easy', 'Sayı doğrusunda −4 mü yoksa −9 mu daha büyüktür?', '−4', ['−9', 'Eşitler', '0']],
    ['medium', '|−13| + |+5| işleminin sonucu kaçtır?', '18', ['8', '−8', '−18']],
    ['hard', 'Çemberde çap 12 cm ise yarıçap kaç cm’dir?', '6 cm', ['3 cm', '12 cm', '24 cm']],
    ['hard', 'r = 5 cm olan çemberin çevresi (π = 3 alınız)?', '30 cm', ['15 cm', '25 cm', '75 cm']],
  ];
  for (const [d, p, a, w] of g6Primes) pushLabel(bank, seen, 6, d, 'arithmetic', p, a, w);

  // ==========================================================
  // GRADE 7 — 7. SINIF (~110 soru)
  // ==========================================================
  for (let i = 1; i <= 22; i += 1) {
    const a = -15 + i;
    const b = -8 + (i % 14);
    const d: Difficulty = i <= 7 ? 'easy' : i <= 15 ? 'medium' : 'hard';
    pushNum(bank, seen, 7, d, 'integers', `(${a}) + (${b}) = ?`, a + b, 'Tam sayılar', 2);
    pushNum(bank, seen, 7, d, 'integers', `(${a}) − (${b}) = ?`, a - b, 'Tam sayılar', 2);
  }
  for (let i = 1; i <= 18; i += 1) {
    const k = (i % 6) + 2;
    const x = -5 + i;
    const c = (i % 9) - 3;
    const rhs = k * x + c;
    const d: Difficulty = i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard';
    pushNum(bank, seen, 7, d, 'equations', `${k}x ${c >= 0 ? '+' : '−'} ${Math.abs(c)} = ${rhs}`, x, 'x kaçtır?', 1);
  }
  for (let i = 1; i <= 16; i += 1) {
    const price = 100 + i * 50;
    const pct = [10, 20, 25, 30, 50][i % 5];
    const sale = price - (price * pct) / 100;
    const d: Difficulty = i <= 5 ? 'easy' : i <= 11 ? 'medium' : 'hard';
    pushNum(bank, seen, 7, d, 'rational', `${price} TL’lik ürüne %${pct} indirim yapılırsa yeni fiyatı?`, sale, 'Yüzde', 10, 0, 'TL');
  }
  for (let i = 1; i <= 16; i += 1) {
    const sides = (i % 6) + 5;
    const intSum = (sides - 2) * 180;
    pushNum(bank, seen, 7, i <= 5 ? 'easy' : i <= 11 ? 'medium' : 'hard', 'equations', `${sides} kenarlı bir çokgenin iç açıları toplamı kaç derecedir?`, intSum, 'Çokgenler', 180, 180, '°');
  }
  for (let r = 2; r <= 12; r += 1) {
    pushNum(bank, seen, 7, r <= 5 ? 'easy' : r <= 8 ? 'medium' : 'hard', 'equations', `Yarıçapı ${r} cm olan dairenin alanı? (π = 3 alınız)`, 3 * r * r, 'Daire alanı', 6, 3, 'cm²');
  }

  // ==========================================================
  // GRADE 8 — 8. SINIF / LGS (~105 soru)
  // ==========================================================
  for (let k = 2; k <= 16; k += 1) {
    pushNum(bank, seen, 8, k <= 6 ? 'easy' : k <= 11 ? 'medium' : 'hard', 'arithmetic', `√${k * k} = ?`, k, 'Karekök', 1, 0);
  }
  for (let i = 1; i <= 18; i += 1) {
    const a = (i % 5) + 2;
    const e1 = (i % 4) + 1;
    const e2 = (i % 3) + 2;
    const d: Difficulty = i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard';
    pushLabel(bank, seen, 8, d, 'muldiv', `${a}^${e1} · ${a}^${e2} ifadesi hangisine eşittir?`, `${a}^${e1 + e2}`, [`${a}^${e1 * e2}`, `${a}^${Math.abs(e1 - e2) + 1}`, `${a * 2}^${e1 + e2}`], 'Üslü sayılar');
  }
  for (let i = 1; i <= 18; i += 1) {
    const x = i + 2;
    const y = (i % 5) + 1;
    const d: Difficulty = i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard';
    pushNum(bank, seen, 8, d, 'equations', `(${x} + ${y})² − (${x} − ${y})² = ?`, 4 * x * y, 'Özdeşlik', 4, 0);
  }
  const pythTriples: [number, number, number][] = [
    [3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [7, 24, 25], [12, 16, 20], [10, 24, 26], [15, 20, 25], [9, 40, 41],
  ];
  for (let i = 0; i < pythTriples.length; i += 1) {
    const [a, b, c] = pythTriples[i];
    const d: Difficulty = i < 3 ? 'easy' : i < 7 ? 'medium' : 'hard';
    pushNum(bank, seen, 8, d, 'equations', `Dik kenarları ${a} cm ve ${b} cm olan dik üçgende hipotenüs?`, c, 'Pisagor', 1, 1, 'cm');
    pushNum(bank, seen, 8, d, 'equations', `Hipotenüsü ${c} cm ve bir dik kenarı ${a} cm olan üçgende diğer dik kenar?`, b, 'Pisagor', 1, 1, 'cm');
  }
  for (let i = 1; i <= 15; i += 1) {
    const m = (i % 6) + 1;
    const n = (i % 7) - 3;
    pushNum(bank, seen, 8, i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard', 'equations', `y = ${m}x ${n >= 0 ? '+' : '−'} ${Math.abs(n)} doğrusunun eğimi kaçtır?`, m, 'Eğim', 1);
  }
  for (let i = 1; i <= 12; i += 1) {
    const p = i * 2 + 2;
    const q = i * 3 + 3;
    const gcdVal = (a: number, b: number): number => (b === 0 ? a : gcdVal(b, a % b));
    const g = gcdVal(p, q);
    pushNum(bank, seen, 8, i <= 4 ? 'easy' : i <= 8 ? 'medium' : 'hard', 'arithmetic', `EBOB(${p}, ${q}) kaçtır?`, g, 'EBOB', 1, 1);
  }

  // ==========================================================
  // GRADE 9 — 9. SINIF (~95 soru)
  // ==========================================================
  for (let i = 1; i <= 20; i += 1) {
    const a = (i % 7) + 2;
    const b = (i % 6) + 1;
    const d: Difficulty = i <= 7 ? 'easy' : i <= 14 ? 'medium' : 'hard';
    pushNum(bank, seen, 9, d, 'equations', `|${a - b - 5}| + |${b - a}| = ?`, Math.abs(a - b - 5) + Math.abs(b - a), 'Mutlak değer', 1, 0);
  }
  for (let i = 1; i <= 18; i += 1) {
    const k = (i % 4) + 2;
    const nA = k + i;
    const nB = k + (i % 5) + 2;
    const nInt = Math.min(k, nA - 1);
    pushNum(bank, seen, 9, i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard', 'arithmetic', `s(A) = ${nA}, s(B) = ${nB} ve s(A ∩ B) = ${nInt} ise s(A ∪ B) kaçtır?`, nA + nB - nInt, 'Kümeler', 1, 1);
  }
  for (let i = 1; i <= 18; i += 1) {
    const x = i + 1;
    const a = (i % 5) + 2;
    const b = (i % 6) + 1;
    pushNum(bank, seen, 9, i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard', 'equations', `${a}(x − ${b}) = ${a * (x - b)}`, x, 'x kaçtır?', 1);
  }
  const g9Logic: [Difficulty, string, string, string[]][] = [
    ['easy', 'p ≡ 1, q ≡ 0 iken  p ∧ q  önermesinin doğruluk değeri?', '0', ['1', 'p', 'q']],
    ['easy', 'p ≡ 1, q ≡ 0 iken  p ∨ q  önermesinin doğruluk değeri?', '1', ['0', 'p′', 'q']],
    ['medium', 'p ≡ 1, q ≡ 0 iken  p ⇒ q  koşullu önermesinin değeri?', '0', ['1', 'p', 'q′']],
    ['medium', 'p ≡ 0, q ≡ 1 iken  p ⇒ q  önermesinin değeri?', '1', ['0', 'p', 'q′']],
    ['hard', 'p ≡ 1, q ≡ 0 iken  p ⇔ q  önermesinin değeri?', '0', ['1', 'p', 'q′']],
    ['hard', '(p ∨ q)′ önermesinin De Morgan eşdeğeri nedir?', 'p′ ∧ q′', ['p′ ∨ q′', 'p ∧ q', 'p ⇒ q']],
    ['medium', '4 elemanlı bir kümenin kaç tane alt kümesi vardır?', '16', ['8', '12', '32']],
    ['hard', '5 elemanlı bir kümenin öz alt küme sayısı kaçtır?', '31', ['32', '15', '25']],
  ];
  for (const [d, p, a, w] of g9Logic) pushLabel(bank, seen, 9, d, 'arithmetic', p, a, w, 'Mantık & Kümeler');
  for (let i = 1; i <= 15; i += 1) {
    const k = i + 1;
    pushNum(bank, seen, 9, i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard', 'equations', `Benzerlik oranı 1/${k} olan iki üçgenin alanları oranı 1/? olur?`, k * k, 'Benzerlik', 2, 2);
  }

  // ==========================================================
  // GRADE 10 — 10. SINIF (~95 soru)
  // ==========================================================
  const factVals = [1, 1, 2, 6, 24, 120, 720, 5040];
  for (let n = 2; n <= 7; n += 1) {
    pushNum(bank, seen, 10, n <= 4 ? 'easy' : n <= 5 ? 'medium' : 'hard', 'arithmetic', `${n}! kaçtır?`, factVals[n], 'Faktöriyel', n <= 4 ? 2 : 12, 1);
    pushNum(bank, seen, 10, n <= 4 ? 'easy' : n <= 5 ? 'medium' : 'hard', 'arithmetic', `C(${n}, 2) = ?`, (n * (n - 1)) / 2, 'Kombinasyon', 2, 1);
    pushNum(bank, seen, 10, n <= 4 ? 'easy' : n <= 5 ? 'medium' : 'hard', 'arithmetic', `P(${n}, 2) = ?`, n * (n - 1), 'Permütasyon', 2, 1);
  }
  for (let i = 1; i <= 20; i += 1) {
    const a = (i % 5) + 2;
    const b = (i % 7) - 3;
    const x = (i % 6) + 1;
    const d: Difficulty = i <= 7 ? 'easy' : i <= 14 ? 'medium' : 'hard';
    pushNum(bank, seen, 10, d, 'equations', `f(x) = ${a}x ${b >= 0 ? '+' : '−'} ${Math.abs(b)} ise f(${x}) kaçtır?`, a * x + b, 'Fonksiyon', 2);
  }
  for (let i = 1; i <= 18; i += 1) {
    const r1 = (i % 5) + 1;
    const r2 = ((i * 2) % 6) + 1;
    const d: Difficulty = i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard';
    pushNum(bank, seen, 10, d, 'equations', `x² − ${r1 + r2}x + ${r1 * r2} = 0 denkleminin kökler toplamı?`, r1 + r2, '2. Derece', 1);
    pushNum(bank, seen, 10, d, 'equations', `x² − ${r1 + r2}x + ${r1 * r2} = 0 denkleminin kökler çarpımı?`, r1 * r2, '2. Derece', 2);
  }
  for (let i = 1; i <= 18; i += 1) {
    const c = (i % 6) + 1;
    const a = (i % 3) + 1;
    const b = (i % 5) - 2;
    pushNum(bank, seen, 10, i <= 6 ? 'easy' : i <= 12 ? 'medium' : 'hard', 'equations', `P(x) = ${a}x² + ${b}x + ${c} polinomunun P(2) değeri?`, a * 4 + b * 2 + c, 'Polinom', 2);
  }

  // ==========================================================
  // GRADE 11 — 11. SINIF (~95 soru)
  // ==========================================================
  const g11Trig: [Difficulty, string, string, string[]][] = [
    ['easy', 'sin(30°) + cos(60°) = ?', '1', ['1/2', '√3/2', '0']],
    ['easy', 'tan(45°) + cot(45°) = ?', '2', ['1', '0', '√2']],
    ['easy', 'sin²(x) + cos²(x) = ?', '1', ['0', '2', 'sin(2x)']],
    ['medium', 'sin(90°) − cos(180°) = ?', '2', ['0', '1', '−2']],
    ['medium', 'tan(60°) · cot(60°) = ?', '1', ['√3', '1/√3', '3']],
    ['medium', 'sin(150°) değeri nedir?', '1/2', ['−1/2', '√3/2', '−√3/2']],
    ['hard', 'cos(120°) değeri nedir?', '−1/2', ['1/2', '√3/2', '−√3/2']],
    ['hard', 'tan(135°) değeri nedir?', '−1', ['1', '0', '√2']],
    ['hard', 'sin(270°) + cos(0°) = ?', '0', ['1', '−1', '2']],
    ['hard', 'cos(300°) değeri nedir?', '1/2', ['−1/2', '√3/2', '−√3/2']],
  ];
  for (const [d, p, a, w] of g11Trig) pushLabel(bank, seen, 11, d, 'equations', p, a, w, 'Trigonometri');
  for (let i = 1; i <= 24; i += 1) {
    const x1 = (i % 6) - 2;
    const y1 = (i % 5) - 1;
    const dx = [3, 6, 5, 8][i % 4];
    const dy = [4, 8, 12, 15][i % 4];
    const dist = Math.round(Math.hypot(dx, dy));
    pushNum(bank, seen, 11, i <= 8 ? 'easy' : i <= 16 ? 'medium' : 'hard', 'equations', `A(${x1}, ${y1}) ile B(${x1 + dx}, ${y1 + dy}) noktaları arası uzaklık?`, dist, 'Analitik Geometri', 1, 1);
  }
  for (let i = 1; i <= 20; i += 1) {
    const h = (i % 5) + 1;
    const k = (i % 6) - 2;
    const a = (i % 3) + 1;
    pushNum(bank, seen, 11, i <= 7 ? 'easy' : i <= 14 ? 'medium' : 'hard', 'equations', `y = ${a}(x − ${h})² ${k >= 0 ? '+' : '−'} ${Math.abs(k)} parabolünün tepe noktasının apsisi (r)?`, h, 'Parabol', 1);
  }
  for (let i = 1; i <= 20; i += 1) {
    const r = (i % 6) + 2;
    const h = (i % 5) + 3;
    pushNum(bank, seen, 11, i <= 7 ? 'easy' : i <= 14 ? 'medium' : 'hard', 'equations', `r = ${r}, h = ${h} olan silindirin hacmi kaç π’dir?`, r * r * h, 'Silindir', r, 1, 'π');
  }

  // ==========================================================
  // GRADE 12 — 12. SINIF / AYT (~95 soru)
  // ==========================================================
  for (let b = 2; b <= 5; b += 1) {
    for (let k = 1; k <= 4; k += 1) {
      pushNum(bank, seen, 12, k <= 2 ? 'easy' : k === 3 ? 'medium' : 'hard', 'integers', `log_${b}(${b ** k}) = ?`, k, 'Logaritma', 1, 0);
    }
  }
  for (let i = 1; i <= 20; i += 1) {
    const a1 = (i % 6) + 1;
    const d = (i % 5) + 2;
    const n = (i % 6) + 5;
    pushNum(bank, seen, 12, i <= 7 ? 'easy' : i <= 14 ? 'medium' : 'hard', 'arithmetic', `İlk terimi a₁ = ${a1}, ortak farkı d = ${d} olan aritmetik dizide a_${n} kaçtır?`, a1 + (n - 1) * d, 'Diziler', 2);
  }
  for (let i = 1; i <= 20; i += 1) {
    const c = (i % 5) + 1;
    const p = (i % 3) + 2;
    const x = (i % 4) + 1;
    const deriv = c * p * x ** (p - 1);
    pushNum(bank, seen, 12, i <= 7 ? 'easy' : i <= 14 ? 'medium' : 'hard', 'equations', `f(x) = ${c}x^${p} için f′(${x}) türevi kaçtır?`, deriv, 'Türev', 2);
  }
  for (let i = 1; i <= 20; i += 1) {
    const k = (i % 6) + 1;
    const m = (i % 5) + 2;
    const x = (i % 4) + 1;
    pushNum(bank, seen, 12, i <= 7 ? 'easy' : i <= 14 ? 'medium' : 'hard', 'equations', `∫₀^${m} ${k * 2}x dx belirli integrali kaçtır?`, k * m * m, 'İntegral', 2);
  }
  for (let i = 1; i <= 15; i += 1) {
    const a = (i % 5) + 1;
    const x0 = (i % 6) + 1;
    pushNum(bank, seen, 12, i <= 5 ? 'easy' : i <= 10 ? 'medium' : 'hard', 'equations', `lim(x→${x0}) (${a}x + 4) = ?`, a * x0 + 4, 'Limit', 2);
  }

  return bank;
}

export const MEGA_QUESTION_BANK: BankEntry[] = buildMegaBank();
export const MEGA_QUESTION_COUNT = MEGA_QUESTION_BANK.length;

// Anti-repeat rolling ring buffer (remembers last 180 shown prompts!)
const recentPromptHistory: string[] = [];
const MAX_RECENT = 180;

export function markPromptUsed(prompt: string): void {
  recentPromptHistory.push(prompt);
  if (recentPromptHistory.length > MAX_RECENT) {
    recentPromptHistory.splice(0, recentPromptHistory.length - MAX_RECENT);
  }
}

export function wasPromptRecentlyUsed(prompt: string): boolean {
  return recentPromptHistory.includes(prompt);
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
