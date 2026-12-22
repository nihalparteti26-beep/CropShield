import React, { useEffect, useState, useRef } from "react";
import { Bot, Send, Mic, MicOff, Volume2, Trash2, RotateCcw, AlertCircle } from "lucide-react";
import { apiFetch } from "../utils/api";
import { AuthUser } from "../types";
import { useI18n } from "../i18n/I18nContext";

interface AssistantPageProps {
  user: AuthUser | null;
  onNavigate: (page: string) => void;
}

export const AssistantPage: React.FC<AssistantPageProps> = ({ user, onNavigate }) => {
  const { lang } = useI18n();
  const [messages, setMessages] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcriptPreview, setTranscriptPreview] = useState("");
  const [voiceWarning, setVoiceWarning] = useState("");
  const [lastBotReply, setLastBotReply] = useState("");
  const recognitionRef = useRef<any>(null);

  const suggested =
    lang === "hi"
      ? [
          "मेरी फसल की पत्तियां पीली क्यों हो रही हैं?",
          "मेरी नवीनतम फसल स्वास्थ्य रिपोर्ट समझाएं",
          "मेरे खेत में पानी की कमी है, मैं क्या करूं?",
          "आज सिंचाई करनी चाहिए या नहीं?",
        ]
      : lang === "malwi"
      ? [
          "म्हारी फसल का पत्ता पीला क्यूं पड़ रिया है?",
          "म्हारी नई फसल रिपोर्ट समझावो",
          "म्हारे खेत में पाणी की कमी है, कई करूं?",
        ]
      : [
          "Why are my crop leaves turning yellow?",
          "Explain my latest crop health report",
          "Should I irrigate today?",
          "How should I distribute water between my crops?",
        ];

  useEffect(() => {
    if (!user) return;
    apiFetch<{ messages: any[] }>("/api/chatbot/history")
      .then((res) => {
        setMessages(res.messages || []);
        const lastBot = [...(res.messages || [])].reverse().find((m) => m.sender === "assistant");
        if (lastBot) setLastBotReply(lastBot.message);
      })
      .catch(() => {});
  }, [user]);

  const sendMessage = async (text: string, isVoice = false) => {
    if (!user) {
      onNavigate("login");
      return;
    }
    if (!text.trim()) return;
    const userMsg = { id: Date.now(), sender: "user", message: text, voice_input: isVoice };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const res = await apiFetch<{ reply: string; model_mode: string; is_demo: boolean; message_id: number }>(
        "/api/chatbot/message",
        {
          method: "POST",
          body: JSON.stringify({ message: text, language: lang, voice_input: isVoice }),
        }
      );
      setMessages((prev) => [
        ...prev,
        { id: res.message_id, sender: "assistant", message: res.reply, model_mode: res.model_mode },
      ]);
      setLastBotReply(res.reply);
      if (isVoice) speakText(res.reply);
    } finally {
      setSending(false);
    }
  };

  const clearChat = async () => {
    if (!user) return;
    await apiFetch("/api/chatbot/history", { method: "DELETE" });
    setMessages([]);
    setLastBotReply("");
  };

  const speakText = (text: string) => {
    if (!("speechSynthesis" in window)) {
      setVoiceWarning("Text-to-speech is not supported in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/\[.*?\]/g, ""));
    utter.lang = lang === "en" ? "en-IN" : "hi-IN";
    window.speechSynthesis.speak(utter);
  };

  const toggleListening = () => {
    setVoiceWarning("");
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceWarning("Browser speech recognition is unavailable here. Please type your question or use Chrome/Edge.");
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = lang === "en" ? "en-IN" : "hi-IN";
    rec.interimResults = true;
    rec.onresult = (event: any) => {
      const txt = Array.from(event.results)
        .map((r: any) => r[0].transcript)
        .join("");
      setTranscriptPreview(txt);
      if (event.results[0].isFinal) {
        setListening(false);
        sendMessage(txt, true);
      }
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceWarning("Microphone permission denied or speech service unavailable.");
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-5 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#287A4B] bg-[#E8F3EA] px-3 py-1 rounded-full">
            Kisan Saathi AI • Context-Aware Chatbot & Voice Assistant
          </span>
          <h1 className="text-2xl font-extrabold text-[#174F35] mt-2 flex items-center gap-2">
            <Bot className="w-6 h-6 text-[#287A4B]" />
            <span>Kisan Saathi AI Assistant</span>
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {lastBotReply && (
            <button
              onClick={() => speakText(lastBotReply)}
              className="inline-flex items-center gap-1.5 bg-[#E8F3EA] text-[#174F35] font-bold px-3 py-2 rounded-xl text-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Repeat Voice Reply
            </button>
          )}
          {user && (
            <button
              onClick={clearChat}
              className="inline-flex items-center gap-1.5 bg-white border border-[#dce8de] text-red-700 font-bold px-3 py-2 rounded-xl text-xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear Chat
            </button>
          )}
        </div>
      </div>

      {voiceWarning && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{voiceWarning}</span>
        </div>
      )}

      {transcriptPreview && (
        <div className="p-3 rounded-xl bg-[#E8F3EA] border border-[#b4d6bc] text-xs text-[#174F35]">
          <strong>Voice Transcript:</strong> "{transcriptPreview}"
        </div>
      )}

      {/* Suggested Questions */}
      <div className="flex flex-wrap gap-2">
        {suggested.map((q) => (
          <button
            key={q}
            onClick={() => sendMessage(q, false)}
            className="text-xs font-semibold bg-white hover:bg-[#E8F3EA] text-[#174F35] border border-[#cfe0d2] px-3 py-1.5 rounded-full cursor-pointer transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Box */}
      <div className="bg-white rounded-3xl border border-[#dce8de] shadow-xs flex flex-col h-[460px]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-[#55715E] text-xs px-4">
              <Bot className="w-10 h-10 text-[#287A4B] mb-2" />
              <p className="font-bold text-[#174F35]">Ask Kisan Saathi anything about your crops, water, or budget!</p>
              <p className="mt-1">Try speaking in Hindi: "Mere khet mein paani ki kami hai, main kya karun?"</p>
            </div>
          ) : (
            messages.map((m, idx) => (
              <div key={m.id || idx} className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    m.sender === "user"
                      ? "bg-[#174F35] text-white"
                      : "bg-[#F2F7F3] text-[#243329] border border-[#dce8de]"
                  }`}
                >
                  <p>{m.message}</p>
                  {m.sender === "assistant" && (
                    <div className="mt-2 pt-1.5 border-t border-[#dce8de] flex items-center justify-between gap-3 text-[10px] text-[#55715E]">
                      <span>{m.model_mode === "demo_contextual_ai" ? "Demo Contextual AI Mode" : m.model_mode}</span>
                      <button
                        onClick={() => speakText(m.message)}
                        className="inline-flex items-center gap-1 font-bold text-[#174F35] hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" /> Read Aloud
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="text-xs text-[#55715E] italic px-2">Kisan Saathi AI is thinking...</div>
          )}
        </div>

        {/* Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input, false);
          }}
          className="p-3 border-t border-[#dce8de] flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleListening}
            className={`p-2.5 rounded-xl font-bold cursor-pointer transition-colors ${
              listening ? "bg-red-600 text-white animate-pulse" : "bg-[#E8F3EA] text-[#174F35]"
            }`}
            title={listening ? "Stop Listening" : "Start Voice Input"}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              lang === "hi"
                ? "अपना प्रश्न लिखें या माइक दबाएं..."
                : "Type your farming question or press mic..."
            }
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#cfe0d2] text-xs focus:outline-none focus:border-[#287A4B]"
          />

          <button
            type="submit"
            disabled={sending}
            className="bg-[#174F35] hover:bg-[#287A4B] text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
};
