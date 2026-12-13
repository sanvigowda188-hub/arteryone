import React, {useEffect, useRef, useState} from 'react';
import {MessageSquare, Mic, MicOff, Send, Volume2, X} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {sendChatMessage, type ChatTurn} from '../../services/chatService';
import type {Language} from '../../types';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export const BilingualChatbot: React.FC<{userRole?: string}> = ({userRole}) => {
  const {t, i18n} = useTranslation();
  const lang: Language = i18n.language === 'kn' ? 'kn' : 'en';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {role: 'model', text: t('chatbot.welcomeMsg')},
  ]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].role === 'model') {
        return [{role: 'model', text: t('chatbot.welcomeMsg')}];
      }
      return prev;
    });
  }, [i18n.language, t]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages, open]);

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    setInput('');
    setErrorMsg(null);
    const nextHistory: ChatTurn[] = [...messages, {role: 'user', text}];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const reply = await sendChatMessage({
        message: text,
        history: messages.slice(-8),
        lang,
        userRole,
      });
      setMessages((prev) => [...prev, {role: 'model', text: reply}]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach assistant.');
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg(
        lang === 'kn'
          ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ.'
          : 'Voice input is not supported in this browser.'
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang === 'kn' ? 'kn-IN' : 'en-IN';
    window.speechSynthesis.speak(utterance);
  };

  const quickPrompts =
    lang === 'kn'
      ? ['ರಕ್ತದಾನಕ್ಕೆ ಅರ್ಹತೆ ಏನು?', 'ರಕ್ತದಾನ ಮಾಡಲು ಎಷ್ಟು ದಿನ ಅಂತರ ಬೇಕು?']
      : ['Who is eligible to donate blood?', 'How does ArteryOne protect my phone number?'];

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 flex h-13 w-13 items-center justify-center rounded-2xl bg-[#C62828] text-white shadow-lg shadow-[#C62828]/25 hover:bg-[#B71C1C] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C62828] focus-visible:ring-offset-2 cursor-pointer"
          aria-label={t('chatbot.title')}
        >
          <MessageSquare className="w-6 h-6" />
        </button>
      )}

      {open && (
        <div
          className="fixed bottom-20 right-3 left-3 sm:left-auto sm:right-6 lg:bottom-6 z-50 sm:w-[390px] rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col max-h-[75vh]"
          role="dialog"
          aria-label={t('chatbot.title')}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-[#C62828] text-white rounded-t-2xl">
            <div>
              <h3 className="text-sm font-bold leading-tight">{t('chatbot.title')}</h3>
              <p className="text-[11px] text-red-100">{t('chatbot.subtitle')}</p>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-white/15 cursor-pointer"
              aria-label={t('app.close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-amber-50 border-b border-amber-200/70 px-3.5 py-2 text-[11px] font-medium text-amber-900">
            {t('chatbot.disclaimer')}
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F8F9FA]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#C62828] text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {m.text}
                </div>
                {m.role === 'model' && (
                  <button
                    onClick={() => speakText(m.text)}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#C62828] cursor-pointer px-1"
                  >
                    <Volume2 className="w-3 h-3" />
                    <span>{t('chatbot.speakReply')}</span>
                  </button>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-500 px-2">{t('app.loading')}</div>
            )}
            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {errorMsg}
              </div>
            )}
            <div ref={listEndRef} />
          </div>

          <div className="border-t border-slate-200 px-3 py-2 bg-white flex gap-1.5 overflow-x-auto">
            {quickPrompts.map((qp, i) => (
              <button
                key={i}
                onClick={() => handleSend(qp)}
                className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {qp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-slate-200 p-3 bg-white rounded-b-2xl"
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                listening
                  ? 'border-[#C62828] bg-red-50 text-[#C62828]'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
              aria-label={listening ? t('chatbot.voiceListening') : t('chatbot.voiceInput')}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? t('chatbot.voiceListening') : t('chatbot.placeholder')}
              className="flex-1 min-h-[42px] rounded-xl border border-slate-200 px-3 text-sm text-slate-900 focus:outline-none focus:border-[#C62828]"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-[#C62828] text-white hover:bg-[#B71C1C] disabled:opacity-40 cursor-pointer"
              aria-label={t('hospital.sendMessage')}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
