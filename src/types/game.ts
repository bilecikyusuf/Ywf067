export type GameScreen = 'LAUNCHER' | 'GRADE_SELECT' | 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type GradeLevel = 5 | 6 | 7 | 8;

export type GameMode = 'tug' | 'buzzer' | 'xox' | 'solo' | 'truefalse' | 'match';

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
  tugTarget: 5 | 7 | 9;
  boardLargeText: boolean;
  showFeedbackText: boolean;
  teamBlueName: string;
  teamRedName: string;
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

export const GRADE_LEVELS: GradeLevel[] = [5, 6, 7, 8];

export const GRADE_INFO: Record<
  GradeLevel,
  { title: string; summary: string; curriculum: string }
> = {
  5: {
    title: '5. Sınıf',
    summary: 'Doğal Sayılar · Kesirler · Yüzdeler · Geometri',
    curriculum: '5. Sınıf Matematik · Doğal Sayılar, Çarpma–Bölme, Kesirler ve Yüzdeler',
  },
  6: {
    title: '6. Sınıf',
    summary: 'Üslü Sayılar · Çarpanlar · Kesirler · Oran',
    curriculum: '6. Sınıf Matematik · İşlem Önceliği, Çarpanlar–Katlar, Kesirler ve Oran',
  },
  7: {
    title: '7. Sınıf',
    summary: '1. Tam Sayılar · 2. Rasyonel · 3. Cebir ve Denklem',
    curriculum:
      '7. Sınıf Matematik · 1. Ünite (Tam Sayılar) · 2. Ünite (Rasyonel) · 3. Ünite (Cebir ve Denklem)',
  },
  8: {
    title: '8. Sınıf',
    summary: 'EBOB / EKOK · Üslü · Karekök · Denklemler',
    curriculum: '8. Sınıf Matematik · Çarpanlar–Katlar, Üslü, Kareköklü ve Cebirsel İfadeler',
  },
};

export const MODE_LABELS: Record<GameMode, { title: string; subtitle: string; isTeam: boolean }> = {
  tug: {
    title: 'Halat Çekme',
    subtitle: '2 takım aynı anda tahtada yarışır, doğru cevap halatı çeker',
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
  match: {
    title: 'Sayı Eşleştir',
    subtitle: 'İşlem ve sonuç kartlarını eşleştirerek tahtayı temizle',
    isTeam: false,
  },
};

export const TOPIC_LABELS: Record<MathTopic, string> = {
  mixed: 'Karışık (1–3. Ünite)',
  integers: '1. Ünite: Tam Sayılar',
  rational: '2. Ünite: Rasyonel Sayılar',
  equations: '3. Ünite: Cebir ve Denklem',
  muldiv: 'Çarpma ve Bölme',
  arithmetic: 'Dört İşlem',
};

const GRADE_TOPIC_LABELS: Record<GradeLevel, Partial<Record<MathTopic, string>>> = {
  5: {
    mixed: 'Karışık (5. Sınıf)',
    integers: 'Doğal Sayılar ve Üslü',
    rational: 'Kesirler ve Yüzdeler',
    equations: 'Çevre, Alan ve Şekil',
    muldiv: 'Çarpma ve Bölme',
    arithmetic: 'Dört İşlem',
  },
  6: {
    mixed: 'Karışık (6. Sınıf)',
    integers: 'Çarpanlar ve Katlar',
    rational: 'Kesirler ve Ondalık',
    equations: 'Oran ve Cebir',
    muldiv: 'Çarpma ve Bölme',
    arithmetic: 'İşlem Önceliği',
  },
  7: TOPIC_LABELS,
  8: {
    mixed: 'Karışık (8. Sınıf)',
    integers: 'EBOB / EKOK ve Üslü',
    rational: 'Kareköklü İfadeler',
    equations: 'Özdeşlik ve Denklem',
    muldiv: 'Çarpma ve Bölme',
    arithmetic: 'Dört İşlem',
  },
};

export function getTopicLabel(grade: GradeLevel, topic: MathTopic): string {
  return GRADE_TOPIC_LABELS[grade]?.[topic] ?? TOPIC_LABELS[topic];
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
