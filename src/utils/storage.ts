import type { GameSettings, GradeLevel, HighScoreEntry } from '../types/game';

const SETTINGS_KEY = 'sayi_arenasi_settings_v2';
const SCORES_KEY = 'sayi_arenasi_scores_v2';
const GRADE_KEY = 'sayi_arenasi_grade_v1';

export function loadGrade(): GradeLevel {
  try {
    const raw = localStorage.getItem(GRADE_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isInteger(n) && n >= 0 && n <= 12) return n as GradeLevel;
    }
  } catch {
    // Ignore storage errors
  }
  return 7;
}

export function saveGrade(grade: GradeLevel): void {
  try {
    localStorage.setItem(GRADE_KEY, String(grade));
  } catch {
    // Ignore storage errors
  }
}

export const DEFAULT_SETTINGS: GameSettings = {
  inputMode: 'touch',
  answerMode: 'multiple',
  soundEnabled: true,
  roundDuration: 60,
  questionTimerSec: 0,
  tugTarget: 5,
  boardLargeText: false,
  showFeedbackText: true,
  teamBlueName: 'Mavi Takım',
  teamRedName: 'Kırmızı Takım',
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      inputMode: parsed.inputMode === 'desktop' ? 'desktop' : 'touch',
      answerMode: parsed.answerMode === 'keypad' ? 'keypad' : 'multiple',
      roundDuration: parsed.roundDuration === 90 || parsed.roundDuration === 120 ? parsed.roundDuration : 60,
      questionTimerSec:
        parsed.questionTimerSec === 10 ||
        parsed.questionTimerSec === 15 ||
        parsed.questionTimerSec === 20 ||
        parsed.questionTimerSec === 30
          ? parsed.questionTimerSec
          : 0,
      tugTarget: parsed.tugTarget === 7 || parsed.tugTarget === 9 ? parsed.tugTarget : 5,
      teamBlueName:
        typeof parsed.teamBlueName === 'string' && parsed.teamBlueName.trim()
          ? parsed.teamBlueName.trim().slice(0, 20)
          : DEFAULT_SETTINGS.teamBlueName,
      teamRedName:
        typeof parsed.teamRedName === 'string' && parsed.teamRedName.trim()
          ? parsed.teamRedName.trim().slice(0, 20)
          : DEFAULT_SETTINGS.teamRedName,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadHighScores(): HighScoreEntry[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function saveHighScore(entry: HighScoreEntry): HighScoreEntry[] {
  const existing = loadHighScores();
  const next = [entry, ...existing]
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function clearHighScores(): void {
  try {
    localStorage.removeItem(SCORES_KEY);
  } catch {
    // Ignore
  }
}
