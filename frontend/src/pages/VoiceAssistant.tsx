import * as React from "react";
import { AlertCircle, Mic, MicOff, Volume2 } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/common/Card";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { type SupportedLanguage, useAppState } from "@/context/AppStateContext";
import { formatINR } from "@/utils/formatters";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

const LANG_CONFIG: Record<
  SupportedLanguage,
  { bcp47: string; samplePrompt: string; greeting: string; note: string }
> = {
  English: {
    bcp47: "en-IN",
    samplePrompt: "What is my estimated monthly profit?",
    greeting: "Listening in Indian English. Ask about profit, expenses, or schemes.",
    note: "Full browser Web Speech support on Chrome/Edge.",
  },
  Hindi: {
    bcp47: "hi-IN",
    samplePrompt: "मेरे व्यवसाय का मासिक लाभ और सरकारी योजना बताएं।",
    greeting: "हिन्दी में सुन रहा हूँ। मुनाफा, खर्च या सरकारी योजना के बारे में पूछें।",
    note: "Supported on modern Chromium browsers with hi-IN speech packs.",
  },
  Bengali: {
    bcp47: "bn-IN",
    samplePrompt: "আমার ব্যবসার মাসিক লাভ এবং সরকারি প্রকল্প সম্পর্কে বলুন।",
    greeting: "বাংলায় শুনছি। লাভ, খরচ বা সরকারি প্রকল্প সম্পর্কে জিজ্ঞাসা করুন।",
    note: "Speech recognition accuracy depends on browser & OS Bengali voice availability.",
  },
  Assamese: {
    bcp47: "as-IN",
    samplePrompt: "মোৰ ব্যৱসায়ৰ মাহিলী লাভ আৰু চৰকাৰী আঁচনিৰ বিষয়ে জনাওক।",
    greeting: "অসমীয়াত শুনি আছোঁ। ব্যৱসায় বা চৰকাৰী আঁচনিৰ বিষয়ে সোধক।",
    note: "Browser Web Speech support for Assamese is limited; text fallback is always available.",
  },
  Odia: {
    bcp47: "or-IN",
    samplePrompt: "ମୋ ବ୍ୟବସାୟର ମାସିକ ଲାଭ ଏବଂ ସରକାରୀ ଯୋଜନା ବିଷୟରେ କୁହନ୍ତୁ।",
    greeting: "ଓଡ଼ିଆରେ ଶୁଣୁଛି। ଲାଭ, ଖର୍ଚ୍ଚ କିମ୍ବା ସରକାରୀ ଯୋଜନା ବିଷୟରେ ପଚାରନ୍ତୁ।",
    note: "Browser Web Speech support for Odia varies by device; sample prompt simulation is provided.",
  },
};

export function VoiceAssistant() {
  const { user, settings } = useAppState();
  const [language, setLanguage] = React.useState<SupportedLanguage>(settings.language);
  const [listening, setListening] = React.useState(false);
  const [statusText, setStatusText] = React.useState("Ready to listen");
  const [recognizedText, setRecognizedText] = React.useState("");
  const [aiResponse, setAiResponse] = React.useState("");
  const [browserError, setBrowserError] = React.useState("");
  const [history, setHistory] = React.useState<
    { lang: SupportedLanguage; userText: string; replyText: string }[]
  >([]);

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null);

  const speechSupported = React.useMemo(() => {
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  const buildReply = React.useCallback(
    (transcript: string, lang: SupportedLanguage) => {
      const profit = user.monthlyRevenue - user.monthlyExpenses;
      if (lang === "Hindi") {
        return `डेमो उत्तर (${user.businessName}): आपकी मासिक आय ${formatINR(user.monthlyRevenue)} और खर्च ${formatINR(user.monthlyExpenses)} के आधार पर अनुमानित मासिक लाभ ${formatINR(profit)} है। पात्र ऋण योजनाओं के लिए Government Schemes पेज देखें।`;
      }
      if (lang === "Bengali") {
        return `ডেমো উত্তর (${user.businessName}): আপনার মাসিক আয় ${formatINR(user.monthlyRevenue)} এবং ব্যয় ${formatINR(user.monthlyExpenses)} অনুযায়ী আনুমানিক মাসিক লাভ ${formatINR(profit)}।`;
      }
      return `Demo Voice Response for "${transcript}": ${user.businessName} shows ${formatINR(user.monthlyRevenue)} monthly revenue and ${formatINR(profit)} estimated monthly surplus. Explore Government Schemes for PM MUDRA or PMEGP details.`;
    },
    [user],
  );

  const speakResponse = (text: string, lang: SupportedLanguage) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = LANG_CONFIG[lang].bcp47;
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleTurn = (transcript: string) => {
    const reply = buildReply(transcript, language);
    setRecognizedText(transcript);
    setAiResponse(reply);
    setHistory((prev) => [{ lang: language, userText: transcript, replyText: reply }, ...prev]);
    speakResponse(reply, language);
  };

  const toggleListening = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      setStatusText("Stopped listening");
      return;
    }

    setBrowserError("");
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setBrowserError(
        "Web Speech API speech recognition is not supported in this browser. Use the sample regional phrase button below to test text-to-speech and response behavior.",
      );
      setStatusText("Browser speech recognition unavailable");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = LANG_CONFIG[language].bcp47;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onstart = () => {
        setListening(true);
        setStatusText(`Listening in ${language}...`);
      };
      rec.onend = () => {
        setListening(false);
        setStatusText("Ready to listen");
      };
      rec.onerror = (ev) => {
        setListening(false);
        setBrowserError(
          `Microphone or speech recognition unavailable (${ev.error}). Ensure microphone permissions are granted or test with the sample phrase button.`,
        );
        setStatusText("Recognition paused");
      };
      rec.onresult = (ev) => {
        const transcript = ev.results[0]?.[0]?.transcript ?? "";
        if (transcript) handleTurn(transcript);
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setBrowserError("Unable to start microphone capture in this environment.");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          breadcrumbs={[
            { label: "Dashboard", to: "/dashboard" },
            { label: "Voice Assistant" },
          ]}
          title="Regional Language Voice Assistant"
          description="Accessible speech-to-text and text-to-speech across English, Hindi, Bengali, Assamese, and Odia."
          badge={<StatusBadge tone="info">Browser Web Speech API</StatusBadge>}
          actions={
            <select
              aria-label="Voice assistant language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="h-9 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink"
            >
              {(Object.keys(LANG_CONFIG) as SupportedLanguage[]).map((lang) => (
                <option key={lang} value={lang}>
                  {lang} ({LANG_CONFIG[lang].bcp47})
                </option>
              ))}
            </select>
          }
        />

        <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface px-4 py-3 text-xs text-ink-muted">
          <AlertCircle className="h-4 w-4 text-[#F5B942] shrink-0 mt-0.5" />
          <div>
            <strong className="text-ink">Browser &amp; Language Support Note:</strong>{" "}
            {LANG_CONFIG[language].note} Speech API availability:{" "}
            <span className="font-mono">{speechSupported ? "Detected" : "Unavailable"}</span>.
          </div>
        </div>

        {browserError && (
          <div
            role="alert"
            className="rounded-xl border border-[#F5B942]/45 bg-[#F5B942]/12 px-4 py-3 text-xs text-ink"
          >
            {browserError}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5 overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-[#38BDF8] via-[#16A36A] to-[#8B5CF6]" />
            <CardHeader className="text-center">
              <CardTitle>Voice Control</CardTitle>
              <CardDescription>{LANG_CONFIG[language].greeting}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center space-y-5">
              <button
                type="button"
                onClick={toggleListening}
                aria-label={listening ? "Stop listening" : "Start listening"}
                className={`flex h-24 w-24 items-center justify-center rounded-full border-4 transition-all ${
                  listening
                    ? "border-[#35C982]/40 bg-gradient-to-br from-[#16A36A] to-[#35C982] text-white animate-pulse shadow-elevated"
                    : "border-line bg-gradient-to-br from-[#10243A] to-[#1D3E63] text-white hover:opacity-95"
                }`}
              >
                {listening ? <MicOff className="h-9 w-9" /> : <Mic className="h-9 w-9" />}
              </button>

              <div className="flex h-8 items-end gap-1.5" aria-hidden="true">
                {[12, 22, 16, 28, 18, 24, 14].map((h, i) => (
                  <span
                    key={i}
                    className={`w-1.5 rounded-full transition-all ${
                      listening ? "bg-[#16A36A] dark:bg-[#35C982] animate-bounce" : "bg-line"
                    }`}
                    style={{
                      height: listening ? `${h}px` : "8px",
                      animationDelay: `${i * 80}ms`,
                    }}
                  />
                ))}
              </div>

              <p className="text-xs font-medium text-ink">{statusText}</p>

              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTurn(LANG_CONFIG[language].samplePrompt)}
              >
                Test Sample {language} Prompt
              </Button>
            </CardContent>
          </Card>

          <div className="space-y-4 lg:col-span-7">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Recognized Speech &amp; AI Response</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="rounded-lg border border-line bg-surface-subtle p-3">
                  <p className="text-[11px] font-semibold uppercase text-ink-muted">
                    Recognized Text
                  </p>
                  <p className="mt-1 text-ink">
                    {recognizedText || "Press the microphone or test a sample prompt."}
                  </p>
                </div>

                <div className="rounded-lg border border-[#16A36A]/30 bg-[#16A36A]/8 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase text-[#16A36A] dark:text-[#35C982]">
                      Assistant Response (Demo)
                    </p>
                    {aiResponse && (
                      <button
                        type="button"
                        onClick={() => speakResponse(aiResponse, language)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:underline"
                      >
                        <Volume2 className="h-3.5 w-3.5" /> Speak Again
                      </button>
                    )}
                  </div>
                  <p className="mt-1 text-ink">
                    {aiResponse || "Voice responses appear here and read aloud when supported."}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Voice Conversation History</CardTitle>
              </CardHeader>
              <CardContent>
                {history.length === 0 ? (
                  <p className="text-xs text-ink-muted">No voice turns recorded in this session yet.</p>
                ) : (
                  <ul className="divide-y divide-line text-xs">
                    {history.map((item, idx) => (
                      <li key={idx} className="py-2.5 space-y-1">
                        <StatusBadge tone="navy">{item.lang}</StatusBadge>
                        <p className="font-medium text-ink">{item.userText}</p>
                        <p className="text-ink-muted">{item.replyText}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
