export const QUESTION_MIN = 5;
export const QUESTION_MAX = 500;
export const QUESTION_MIN_MESSAGE = "Add a little more detail so the question is researchable.";
export const QUESTION_MAX_MESSAGE = "Keep the research question to 500 characters or fewer.";

export function validateQuestion(value: string): string | null {
  const clean = value.trim();
  if (!clean) return "Enter a research question to begin.";
  if (clean.length < QUESTION_MIN) {
    return `A research question needs at least ${QUESTION_MIN} characters (currently ${clean.length}).`;
  }
  if (clean.length > QUESTION_MAX) {
    return `Keep the research question to ${QUESTION_MAX} characters or fewer (currently ${clean.length}).`;
  }
  return null;
}
