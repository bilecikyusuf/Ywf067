import type { GradeId } from './curriculum';

export type GameScreen =
  | 'LAUNCHER'
  | 'SAYI_KRALLIGI'
  | 'SERBEST_DUNYA'
  | 'ESCAPE_ROOM'
  | 'GRADE_SELECT'
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER';

export type GradeLevel = GradeId;

export type LegacyGradeLevel = 5 | 6 | 7 | 8;

export type GameMode =
  | 'tug'
  | 'buzzer'
  | 'xox'
  | 'solo'
  | 'truefalse'
  | 'cardtf'
  | 'match'
  | 'snake'
  | 'views'
  | 'ladder';

export type InputMode = 'touch' | 'desktop';

export type AnswerMode = 'multiple' | 'keypad';

export type MathTopic =
  | 'mixed'
  | 'muldiv'
  | 'arithmetic'
  | 'rational'
  | 'integers'
  | 'equations';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type TeamId = 'blue' | 'red';

export interface GameSettings {
  inputMode: InputMode;
  answerMode: AnswerMode;
  soundEnabled: boolean;
  roundDuration: 60 | 90 | 120;
  questionTimerSec: 0 | 10 | 15 | 20 | 30;
  tugTarget: 5 | 7 | 9;
  boardLargeText: boolean;
  showFeedbackText: boolean;
  teamBlueName: string;
  teamRedName: string;
  mouseSensitivity?: number;
}

export interface QuestionOption {
  value: number;
  label: string;
}

export interface MathQuestion {
  id: string;
  topic: Exclude<MathTopic, 'mixed'>;
  prompt: string;
  promptSub?: string;
  answer: number;
  answerLabel: string;
  options: QuestionOption[];
  keypadCompatible: boolean;
  hint?: string;
}

export interface TrueFalseQuestion {
  id: string;
  topic: Exclude<MathTopic, 'mixed'>;
  statement: string;
  isTrue: boolean;
  explanation: string;
}

export interface MatchCard {
  id: string;
  pairId: string;
  kind: 'expression' | 'answer';
  label: string;
  matched: boolean;
}

export interface HighScoreEntry {
  id: string;
  grade?: GradeLevel;
  mode: GameMode;
  topic: MathTopic;
  unitSummary?: string;
  difficulty: Difficulty;
  score: number;
  accuracy: number;
  date: string;
  winner?: string;
}

export interface GameResult {
  grade: GradeLevel;
  mode: GameMode;
  topic: MathTopic;
  unitSummary?: string;
  difficulty: Difficulty;
  winner?: TeamId | 'draw';
  blueScore?: number;
  redScore?: number;
  blueCorrect?: number;
  redCorrect?: number;
  score: number;
  correctCount: number;
  wrongCount: number;
  bestStreak: number;
  timeUsedSec: number;
  moves?: number;
}

export const GRADE_LEVELS: GradeLevel[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export const GRADE_INFO: Record<
  GradeLevel,
  { title: string; summary: string; curriculum: string }
> = {
  0: {
    title: 'Anaokulu',
    summary: 'Sayı Sayma · Hafıza · Şekil · Büyük / Küçük',
    curriculum: 'Anaokulu · Sayı Sayma, Hafıza Geliştirme ve Temel Şekiller',
  },
  1: {
    title: '1. Sınıf',
    summary: 'Doğal Sayılar · Toplama · Çıkarma · Ölçme',
    curriculum: '1. Sınıf Matematik · Tüm Üniteler',
  },
  2: {
    title: '2. Sınıf',
    summary: 'Basamak · Top./Çık. · Çarp./Böl. · Kesir/Saat',
    curriculum: '2. Sınıf Matematik · Tüm Üniteler',
  },
  3: {
    title: '3. Sınıf',
    summary: '3 Basamaklı · Dört İşlem · Kesirler · Çevre',
    curriculum: '3. Sınıf Matematik · Tüm Üniteler',
  },
  4: {
    title: '4. Sınıf',
    summary: 'Dört İşlem · Çarp./Böl. · Kesirler · Geometri',
    curriculum: '4. Sınıf Matematik · Tüm Üniteler',
  },
  5: {
    title: '5. Sınıf',
    summary: 'Doğal Sayılar · Kesirler · Yüzdeler · Geometri',
    curriculum: '5. Sınıf Matematik · Tüm Üniteler',
  },
  6: {
    title: '6. Sınıf',
    summary: 'İşlem Önceliği · Çarpanlar · Kesirler · Oran',
    curriculum: '6. Sınıf Matematik · Tüm Üniteler',
  },
  7: {
    title: '7. Sınıf',
    summary: 'Tam Sayılar · Rasyonel · Cebir · Oran/Yüzde · Açılar',
    curriculum: '7. Sınıf Matematik · 1–6. Ünite (Tam Sayılar, Rasyonel, Cebir ve Daha Fazlası)',
  },
  8: {
    title: '8. Sınıf',
    summary: 'EBOB / EKOK · Üslü · Karekök · Özdeşlik · Denklem',
    curriculum: '8. Sınıf Matematik · Tüm Üniteler',
  },
  9: {
    title: '9. Sınıf',
    summary: 'Mantık · Kümeler · Denklem · Üçgenler',
    curriculum: '9. Sınıf Matematik (Lise) · Tüm Üniteler',
  },
  10: {
    title: '10. Sınıf',
    summary: 'Olasılık · Fonksiyonlar · Polinomlar · 2. Derece',
    curriculum: '10. Sınıf Matematik (Lise) · Tüm Üniteler',
  },
  11: {
    title: '11. Sınıf',
    summary: 'Trigonometri · Analitik · Fonksiyon · Çember',
    curriculum: '11. Sınıf Matematik (Lise) · Tüm Üniteler',
  },
  12: {
    title: '12. Sınıf',
    summary: 'Logaritma · Diziler · Limit · Türev / İntegral',
    curriculum: '12. Sınıf Matematik (Lise) · Tüm Üniteler',
  },
};

export const MODE_LABELS: Record<GameMode, { title: string; subtitle: string; isTeam: boolean }> = {
  tug: {
    title: 'Halat Çekme',
    subtitle: '2 takım yarışır; yanlış cevap rakibe puan kazandırır ve halatı çeker',
    isTeam: true,
  },
  buzzer: {
    title: 'Hızlı Bas',
    subtitle: 'Soruyu önce gören takım zile basar, cevabı verip puanı kapar',
    isTeam: true,
  },
  xox: {
    title: 'XOX Matematik',
    subtitle: 'Kareyi seç, soruyu çöz, X veya O işaretini koyup 3’lü yap',
    isTeam: true,
  },
  solo: {
    title: 'Hızlı Çöz',
    subtitle: 'Süreye karşı seri yaparak en yüksek puanı topla',
    isTeam: false,
  },
  truefalse: {
    title: 'Doğru / Yanlış',
    subtitle: 'Eşitlik doğru mu yanlış mı? Hızlı karar ver, rekor kır',
    isTeam: false,
  },
  cardtf: {
    title: 'Kart Doğru / Yanlış',
    subtitle: 'Kart seç; içindeki 4–5 soruyu Doğru veya Yanlış olarak çöz',
    isTeam: false,
  },
  match: {
    title: 'Sayı Eşleştir',
    subtitle: 'İşlem ve sonuç kartlarını eşleştirerek tahtayı temizle',
    isTeam: false,
  },
  snake: {
    title: 'Matematik Yılanı',
    subtitle: 'Çarpım tablosu veya sınıf sorularıyla doğru yemi ye, yılanı büyüt',
    isTeam: false,
  },
  views: {
    title: 'Görünümler',
    subtitle: '3B küp kur, 6 yön görünümünü gör ve kapanan küp (açınım) yap',
    isTeam: false,
  },
  ladder: {
    title: 'Birim Merdiveni',
    subtitle: 'Uzunluk, alan, hacim, kütle ve sıvı birimlerini merdivenle dönüştür',
    isTeam: false,
  },
};

export const TOPIC_LABELS: Record<MathTopic, string> = {
  mixed: 'Karışık (Tümü)',
  integers: '1. Ünite: Tam Sayılar',
  rational: '2. Ünite: Rasyonel Sayılar',
  equations: '3. Ünite: Cebir ve Denklem',
  muldiv: 'Çarpma ve Bölme',
  arithmetic: 'Dört İşlem',
};

export function getTopicLabel(grade: GradeLevel, topic: MathTopic): string {
  if (grade === 7) return TOPIC_LABELS[topic];
  if (topic === 'mixed') return 'Karışık (Tümü)';
  return TOPIC_LABELS[topic];
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
};

export function formatTeamName(name: string, fallback: string): string {
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 20) : fallback;
}
