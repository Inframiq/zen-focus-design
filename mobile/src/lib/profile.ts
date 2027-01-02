export const MIN_AGE = 13; // as in the privacy policy
export const MAX_AGE = 120;
export const MAX_TEXT = 100; // name and occupation, as in the database

export interface ProfileDraft {
  displayName: string;
  age: string;
  gender: string;
  occupation: string;
  work_start_time: string;
  work_end_time: string;
  daily_focus_goal: string;
}

const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;

/** What PUT /users/me should be sent, or what the user has to change first. */
export function checkProfile(draft: ProfileDraft): { body: Record<string, string | number | null> } | { error: string } {
  const name = draft.displayName.trim();
  const age = draft.age.trim();
  const goal = draft.daily_focus_goal.trim();
  const start = draft.work_start_time.trim();
  const end = draft.work_end_time.trim();
  const within = (v: string, min: number, max: number) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max;

  if (!name) return { error: "Your name can't be empty." };
  if (age && !within(age, MIN_AGE, MAX_AGE)) return { error: `Age must be a whole number from ${MIN_AGE} to ${MAX_AGE}.` };
  if ([start, end].some((t) => t && !TIME.test(t))) return { error: "Write work hours like 09:00 or 17:30." };
  if (goal && !within(goal, 1, 24)) return { error: "The focus goal must be a whole number of hours from 1 to 24." };

  return {
    body: {
      display_name: name,
      gender: draft.gender || null,
      age: age ? Number(age) : null,
      occupation: draft.occupation.trim() || null,
      work_start_time: start ? start.padStart(5, "0") : null,
      work_end_time: end ? end.padStart(5, "0") : null,
      daily_focus_goal: goal ? Number(goal) : null,
    },
  };
}
