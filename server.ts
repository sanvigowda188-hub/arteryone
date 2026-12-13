import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface ChatHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: string;
  history?: ChatHistoryItem[];
  lang?: 'en' | 'kn';
  userRole?: string;
}

const SYSTEM_INSTRUCTION = `You are the ArteryOne Assistant, a helpful, concise bilingual (English and Kannada) community blood donor and volunteer network guide for Karnataka, India.

Key Guidelines:
1. Language: If the user's preferred language is 'kn' or they write in Kannada, reply in clear, natural Kannada (ಕನ್ನಡ Unicode). Otherwise reply in clear, warm Indian English.
2. Scope: Answer questions about blood donation eligibility in India (age 18-65, minimum 90 days interval between whole blood donations, general preparation like hydration and a light meal), how blood donation works, blood components (Whole Blood, PRBC, Platelets, FFP), Karnataka blood centres/districts (Bengaluru, Mysuru, Shivamogga, Davanagere, Hubballi, Mangaluru, Belagavi), volunteering at NGO camps, and how ArteryOne protects donor privacy (DPDP-aligned consent, masked phone numbers until acceptance, patient_ref_code hidden from donors).
3. Strict Medical Safety Boundary: You MUST NEVER provide medical diagnoses, interpret clinical test reports, or prescribe treatments/medications. Always clarify that final medical eligibility screening is performed by qualified medical staff at the blood centre.
4. Emergencies: If the user mentions an active medical emergency, trauma, hemorrhage, or urgent life-threatening situation, immediately advise calling 112 (Emergency) or 108 (Ambulance in Karnataka) and proceeding to the nearest hospital emergency ward.
5. Style: Keep responses crisp, supportive, and practical (typically 2-5 short sentences or clean bullet points).`;

async function startServer() {
  const app = express();
  app.use(express.json({limit: '1mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', service: 'ArteryOne'});
  });

  app.post('/api/chat', async (req, res) => {
    const body = (req.body || {}) as ChatRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const lang = body.lang === 'kn' ? 'kn' : 'en';
    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

    if (!message) {
      res.status(400).json({error: 'Message is required.'});
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          lang === 'kn'
            ? 'Gemini API ಕೀ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು Settings > Secrets ನಲ್ಲಿ GEMINI_API_KEY ಪರಿಶೀಲಿಸಿ.'
            : 'Gemini API key is not configured. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents = [
        ...history.map((item) => ({
          role: item.role === 'model' ? 'model' : 'user',
          parts: [{text: item.text}],
        })),
        {
          role: 'user',
          parts: [
            {
              text: `[Preferred UI language: ${lang === 'kn' ? 'Kannada (ಕನ್ನಡ)' : 'English'}]\n${message}`,
            },
          ],
        },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({error: 'Empty response from Gemini API.'});
        return;
      }

      res.json({reply});
    } catch (err: unknown) {
      const errMessage = err instanceof Error ? err.message : 'Failed to generate response.';
      const status = errMessage.includes('403') || errMessage.includes('PERMISSION_DENIED')
        ? 403
        : errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 500;
      res.status(status).json({error: errMessage});
    }
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArteryOne server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
