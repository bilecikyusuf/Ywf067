export interface WrongAnswerRecord {
  id: string;
  prompt: string;
  given: string;
  correct: string;
  actor?: string;
}

let wrongBuffer: WrongAnswerRecord[] = [];

export function resetWrongLog(): void {
  wrongBuffer = [];
}

export function recordWrongAnswer(entry: Omit<WrongAnswerRecord, 'id'>): void {
  if (wrongBuffer.length >= 40) return;
  wrongBuffer.push({
    id: `w_${Date.now()}_${wrongBuffer.length}`,
    prompt: entry.prompt,
    given: entry.given,
    correct: entry.correct,
    actor: entry.actor,
  });
}

export function getWrongLog(): WrongAnswerRecord[] {
  return [...wrongBuffer];
}
