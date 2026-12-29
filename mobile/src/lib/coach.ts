export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

export const GREETING = "Welcome back. Speak plainly. What needs your attention today?";
export const UNREACHABLE = "The monk is unreachable right now. Return when the connection is restored.";
export const LIMIT_REACHED =
  "You've used today's free messages. Sit with what we've discussed, and return tomorrow.";

// Written by the app, not by the coach
const APP_TEXTS = [GREETING, UNREACHABLE, LIMIT_REACHED];
const MAX_TURNS = 20;

/** Whether the AI wrote it, so it can be reported. */
export const isFromCoach = (m: Message) => m.role === "assistant" && !APP_TEXTS.includes(m.content);

/** The recent conversation in the form the server expects. AI providers need it to start with the user. */
export function toCoachHistory(messages: Message[]): Pick<Message, "role" | "content">[] {
  const turns = messages
    .filter((m) => m.role === "user" || isFromCoach(m))
    .slice(-MAX_TURNS)
    .map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
  const firstUser = turns.findIndex((t) => t.role === "user");
  return firstUser === -1 ? [] : turns.slice(firstUser);
}

/** What to show in the chat when the server didn't reply with a message. */
export function coachFailure(status: number, body: any): string {
  return status === 429 && body?.detail?.code === "DAILY_LIMIT_REACHED" ? LIMIT_REACHED : UNREACHABLE;
}
