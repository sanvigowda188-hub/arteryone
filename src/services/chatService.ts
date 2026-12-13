import type {Language} from '../types';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

/** Maps to: POST /api/chat (backed by server-side Gemini 4 Hydrogen) */
export async function sendChatMessage(params: {
  message: string;
  history: ChatTurn[];
  lang: Language;
  userRole?: string;
}): Promise<string> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(params),
  });

  const data = (await response.json()) as {reply?: string; error?: string};
  if (!response.ok || !data.reply) {
    throw new Error(data.error || 'Assistant unavailable right now.');
  }
  return data.reply;
}
