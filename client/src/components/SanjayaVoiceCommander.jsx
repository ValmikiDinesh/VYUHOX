import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Sparkles,
  X,
  Send,
  Cpu,
  PhoneCall,
  Compass,
  DollarSign,
  Layers,
  Bot,
  Flame,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Activity,
  Plus,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Languages,
  Globe,
} from 'lucide-react';
import { api, authorizeSanjayaAction } from '../services/api';
import { DivyaDrishtiCore3D, SovereignShaderBackdrop } from './visuals';
import {
  normalizeSanjayaTranscript,
  normalizeForComparison,
  detectSpeechLocale,
  isLikelyTtsEcho,
  isDuplicateCommand,
} from '../utils/sanjayaSpeechUtils';
import { notifyToast } from '../utils/safeFormat';

export {
  normalizeSanjayaTranscript,
  normalizeForComparison,
  detectSpeechLocale,
  isLikelyTtsEcho,
  isDuplicateCommand,
};

export const SUPPORTED_LANGUAGES = [
  { code: 'auto', label: 'Auto • Any Language AI' },
  { code: 'en-IN', label: 'English / Tinglish / Hinglish (en-IN)' },
  { code: 'te-IN', label: 'తెలుగు • Telugu (te-IN)' },
  { code: 'hi-IN', label: 'हिन्दी • Hindi (hi-IN)' },
  { code: 'ta-IN', label: 'தமிழ் • Tamil (ta-IN)' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ • Kannada (kn-IN)' },
  { code: 'ml-IN', label: 'മലയാളം • Malayalam (ml-IN)' },
  { code: 'mr-IN', label: 'मराठी • Marathi (mr-IN)' },
  { code: 'es-ES', label: 'Español (es-ES)' },
  { code: 'fr-FR', label: 'Français (fr-FR)' },
  { code: 'ar-SA', label: 'العربية (ar-SA)' },
];

/**
 * SafeMarkdownRenderer
 * Renders Markdown headings, bold, italic, code spans, lists, and dividers cleanly
 * as native React JSX elements with 0 dangerouslySetInnerHTML and 100% XSS immunity.
 */
export function SafeMarkdownRenderer({ text }) {
  if (!text || typeof text !== 'string') return null;

  const lines = text.split('\n');
  const elements = [];
  let currentList = null; // { type: 'ul' | 'ol', items: [] }

  const flushList = () => {
    if (!currentList) return;
    if (currentList.type === 'ul') {
      elements.push(
        <ul key={`ul-${elements.length}`} style={{ margin: '6px 0', paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {currentList.items.map((item, idx) => (
            <li key={idx} style={{ color: 'var(--vy-text-primary)', fontSize: '0.85rem', lineHeight: '1.45' }}>
              {renderInlineSpans(item)}
            </li>
          ))}
        </ul>
      );
    } else {
      elements.push(
        <ol key={`ol-${elements.length}`} style={{ margin: '6px 0', paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {currentList.items.map((item, idx) => (
            <li key={idx} style={{ color: 'var(--vy-text-primary)', fontSize: '0.85rem', lineHeight: '1.45' }}>
              {renderInlineSpans(item)}
            </li>
          ))}
        </ol>
      );
    }
    currentList = null;
  };

  const renderInlineSpans = (str) => {
    if (!str) return null;
    const parts = str.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, pIdx) => {
      if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
        return (
          <code key={pIdx} style={{ background: 'rgba(0, 0, 0, 0.45)', color: 'var(--vy-accent-hi)', padding: '1px 5px', borderRadius: '4px', fontSize: '0.82em', fontFamily: 'monospace' }}>
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
        return <strong key={pIdx} style={{ color: 'var(--vy-text-primary)', fontWeight: '800' }}>{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
        return <em key={pIdx} style={{ color: 'var(--vy-text-secondary)', fontStyle: 'italic' }}>{part.slice(1, -1)}</em>;
      }
      return part;
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      flushList();
      continue;
    }

    // Horizontal Rule
    if (/^[-*_]{3,}$/.test(line)) {
      flushList();
      elements.push(<hr key={`hr-${i}`} style={{ border: 'none', borderTop: '1px solid var(--vy-border-subtle)', margin: '10px 0' }} />);
      continue;
    }

    // Heading 1 (# ...)
    if (line.startsWith('# ')) {
      flushList();
      elements.push(
        <h3 key={`h1-${i}`} style={{ fontSize: '1.02rem', fontWeight: '800', color: 'var(--vy-accent-hi)', margin: '10px 0 4px 0' }}>
          {renderInlineSpans(line.slice(2))}
        </h3>
      );
      continue;
    }

    // Heading 2 (## ...)
    if (line.startsWith('## ')) {
      flushList();
      elements.push(
        <h4 key={`h2-${i}`} style={{ fontSize: '0.94rem', fontWeight: '800', color: 'var(--vy-text-primary)', margin: '8px 0 4px 0' }}>
          {renderInlineSpans(line.slice(3))}
        </h4>
      );
      continue;
    }

    // Heading 3 or 4 (### ... or #### ...)
    if (line.startsWith('### ') || line.startsWith('#### ')) {
      flushList();
      const content = line.replace(/^#{3,4}\s+/, '');
      elements.push(
        <h5 key={`h3-${i}`} style={{ fontSize: '0.88rem', fontWeight: '700', color: 'var(--vy-accent-primary)', margin: '6px 0 3px 0' }}>
          {renderInlineSpans(content)}
        </h5>
      );
      continue;
    }

    // Bullet list item
    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (!currentList || currentList.type !== 'ul') {
        flushList();
        currentList = { type: 'ul', items: [] };
      }
      currentList.items.push(bulletMatch[1]);
      continue;
    }

    // Numbered list item
    const numMatch = line.match(/^\d+[.)]\s+(.*)$/);
    if (numMatch) {
      if (!currentList || currentList.type !== 'ol') {
        flushList();
        currentList = { type: 'ol', items: [] };
      }
      currentList.items.push(numMatch[1]);
      continue;
    }

    // Standard paragraph line
    flushList();
    elements.push(
      <p key={`p-${i}`} style={{ margin: '4px 0', fontSize: '0.85rem', lineHeight: '1.5', color: 'var(--vy-text-primary)' }}>
        {renderInlineSpans(line)}
      </p>
    );
  }

  flushList();
  return <div style={{ display: 'flex', flexDirection: 'column' }}>{elements}</div>;
}

/**
 * SANJAYA (सञ्जय) • Autonomous AI Co-Founder & Voice Commander
 * 
 * Named after Sanjaya from the Mahabharata/Puranas endowed with celestial vision.
 * Autonomous voice controller orchestrating end-to-end GTM, prospecting, calling,
 * analytics, and tactical switches with 0 manual clicks.
 */
export default function SanjayaVoiceCommander({
  isOpen,
  onClose,
  activeWorkspace,
  onNavigateTab,
  onToggleOperatingMode,
  onOpenAddFundsModal,
  onRefreshData,
  uiContext,
  socket,
  walletBalance = null,
}) {
  const [isListening, setIsListening] = useState(false);
  const [viewMode, setViewMode] = useState('copilot'); // 'copilot' (side HUD) | 'warroom' (expanded overlay) | 'holographic' (liquid-glass voice)
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [processing, setProcessing] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [trajectorySteps, setTrajectorySteps] = useState([]);
  const [activeGenerativeUi, setActiveGenerativeUi] = useState(null);
  const [proactiveTasks, setProactiveTasks] = useState(null);
  const [proactiveBriefCards, setProactiveBriefCards] = useState([]);
  const [responseLog, setResponseLog] = useState([
    {
      id: 'welcome',
      role: 'sanjaya',
      title: 'Sanjaya AI Co-Founder',
      message: 'Connecting to live enterprise intelligence...',
      action: null,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioWaves, setAudioWaves] = useState([20, 45, 80, 60, 30, 90, 40, 75]);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [governance, setGovernance] = useState(null);
  const [agentTimeline, setAgentTimeline] = useState([]);
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const [isGovModalOpen, setIsGovModalOpen] = useState(false);
  const [govUpdating, setGovUpdating] = useState(false);
  const [selectedLang, setSelectedLang] = useState(() => {
    try {
      return localStorage.getItem('vyuhox_voice_lang') || 'auto';
    } catch (e) {
      return 'auto';
    }
  });

  // Socket.IO trajectory & executed event listener
  useEffect(() => {
    if (!socket) return;
    const handleTrajectory = (data) => {
      if (data) {
        setTrajectorySteps((prev) => {
          const next = [...prev, data];
          return next.slice(-6);
        });
      }
    };
    const handleExecuted = (data) => {
      if (data?.generativeUi) {
        setActiveGenerativeUi(data.generativeUi);
      }
    };
    socket.on('sanjaya:trajectory', handleTrajectory);
    socket.on('sanjaya:executed', handleExecuted);
    return () => {
      socket.off('sanjaya:trajectory', handleTrajectory);
      socket.off('sanjaya:executed', handleExecuted);
    };
  }, [socket]);

  const recognitionRef = useRef(null);
  const logEndRef = useRef(null);
  const inputRef = useRef(null);
  const speechDebounceTimerRef = useRef(null);
  const speechAccumulatorRef = useRef('');
  const pendingFinalTranscriptRef = useRef('');
  const inFlightRef = useRef(false);
  const lastDispatchedRef = useRef({ text: '', ts: 0 });
  const isSpeakingRef = useRef(false);
  const lastSpokenTextRef = useRef('');

  // MediaRecorder & Web Audio VAD Refs for Any-Language Transcription
  const mediaRecorderRef = useRef(null);
  const audioContextRef = useRef(null);
  const audioChunksRef = useRef([]);
  const silenceTimerRef = useRef(null);
  const isRecordingAudioRef = useRef(false);
  const recordingLockRef = useRef(false);
  const recordingStartTimeRef = useRef(0);
  const speechDetectedRef = useRef(false);
  const vadIntervalRef = useRef(null);

  const handleSelectLanguage = (langCode) => {
    setSelectedLang(langCode);
    try {
      localStorage.setItem('vyuhox_voice_lang', langCode);
      window.dispatchEvent(new CustomEvent('vyuhox:voice-lang-changed', { detail: { lang: langCode } }));
    } catch (e) {}
    if (recognitionRef.current && langCode !== 'auto') {
      recognitionRef.current.lang = langCode;
    }
  };

  // Persistent Conversation & Execution History Rehydration
  useEffect(() => {
    if (!activeWorkspace?._id) return;
    let isMounted = true;

    const loadHistory = async () => {
      try {
        const res = await api.getSanjayaHistory(activeWorkspace._id);
        if (!isMounted || !res || !res.success) return;

        if (res.sessionId) {
          setCurrentSessionId(res.sessionId);
        }
        if (res.governance) {
          setGovernance(res.governance);
        }
        if (Array.isArray(res.agentTimeline)) {
          setAgentTimeline(res.agentTimeline);
        }

        if (Array.isArray(res.turns) && res.turns.length > 0) {
          const rehydrated = res.turns.map((turn) => {
            if (turn.role === 'user') {
              return {
                id: `turn-${turn._id}`,
                role: 'user',
                message: turn.content,
                timestamp: new Date(turn.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              };
            }
            const meta = turn.metadata || {};
            return {
              id: `turn-${turn._id}`,
              role: 'sanjaya',
              title: meta.title || 'Executed Directive',
              message: turn.content,
              action: meta.action || null,
              targetTab: meta.targetTab || null,
              summary: meta.details || null,
              recommendedActions: meta.recommendedActions || [],
              authorizationCard: meta.authorizationCard || null,
              actionId: meta.actionId || null,
              idempotencyKey: meta.idempotencyKey || null,
              executedTask: meta.executedTask || null,
              authorized: meta.authorized || false,
              timestamp: new Date(turn.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            };
          });

          setResponseLog(rehydrated);
        }
      } catch (err) {
        console.warn('[Sanjaya History Rehydration Warning]:', err.message);
      }
    };

    loadHistory();
    return () => {
      isMounted = false;
    };
  }, [activeWorkspace?._id, isOpen]);

  // Proactive Jarvis briefing & tailored suggestions based on workspace onboarding state
  useEffect(() => {
    if (!isOpen || !activeWorkspace?._id) return;
    const fetchBriefing = async () => {
      try {
        const [suggestionsRes, welcomeRes, briefRes] = await Promise.allSettled([
          api.getSanjayaSuggestions(activeWorkspace._id),
          api.getSanjayaWelcome(activeWorkspace._id),
          api.getSanjayaProactiveBrief(activeWorkspace._id),
        ]);

        if (briefRes.status === 'fulfilled' && briefRes.value?.success && Array.isArray(briefRes.value?.cards)) {
          setProactiveBriefCards(briefRes.value.cards);
        }

        if (welcomeRes.status === 'fulfilled' && welcomeRes.value?.success) {
          const w = welcomeRes.value;
          setResponseLog((prev) => {
            if (prev.length <= 1) {
              return [
                {
                  id: 'welcome',
                  role: 'sanjaya',
                  title: 'Sanjaya • AI Co-Founder',
                  message: w.welcomeMessage || w.greeting || w.spokenText || w.detailedMessage || 'Welcome back. Let us review pipeline velocity and growth moves.',
                  action: null,
                  llmTelemetry: w.llmTelemetry,
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
              ];
            }
            return prev;
          });
          if (Array.isArray(w.starterPrompts) && w.starterPrompts.length > 0) {
            setProactiveTasks(w.starterPrompts.map(p => ({
              label: p.label || p.command,
              command: p.command || p.label,
              agent: p.agent || 'Sanjaya',
              style: p.style || 'outline',
            })));
          }
        } else if (suggestionsRes.status === 'fulfilled' && suggestionsRes.value?.success && suggestionsRes.value.jarvisBriefing) {
          const { proactiveMessage, quickTasks, headline } = suggestionsRes.value.jarvisBriefing;
          if (proactiveMessage) {
            setResponseLog((prev) => {
              if (prev.length <= 1) {
                return [
                  {
                    id: 'welcome',
                    role: 'sanjaya',
                    title: headline || 'Sanjaya • AI Co-Founder',
                    message: proactiveMessage,
                    action: null,
                    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  },
                ];
              }
              return prev;
            });
          }
          if (Array.isArray(quickTasks) && quickTasks.length > 0) {
            setProactiveTasks(quickTasks);
          }
        }
      } catch (err) {
        console.warn('[Sanjaya Welcome/Briefing Fetch Warning]:', err.message);
      }
    };
    fetchBriefing();
  }, [isOpen, activeWorkspace?._id]);

  // Auto-scroll log to bottom
  useEffect(() => {
    if (isOpen) {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [responseLog, isOpen, processing]);

  // Listen for ambient quick-command events dispatched from TacticalCommandDock
  useEffect(() => {
    const handleQuickCmd = (e) => {
      if (e.detail?.command) {
        handleExecuteCommand(e.detail.command, {}, e.detail.uiContext || uiContext);
      }
    };
    window.addEventListener('vyuhox:sanjaya-quick-command', handleQuickCmd);
    return () => window.removeEventListener('vyuhox:sanjaya-quick-command', handleQuickCmd);
  }, [currentSessionId, activeWorkspace?._id, uiContext]);

  // Listen for vyuhox:ask-sanjaya events from inline buttons across revenue modules
  useEffect(() => {
    const handleAskSanjaya = (e) => {
      const detail = e?.detail || {};
      if (detail.prompt) {
        if (detail.autoSend) {
          handleExecuteCommand(detail.prompt, {}, detail.uiContext || uiContext);
        } else {
          setTranscript(detail.prompt);
          if (inputRef.current) {
            inputRef.current.focus();
          }
        }
      }
    };
    window.addEventListener('vyuhox:ask-sanjaya', handleAskSanjaya);
    return () => window.removeEventListener('vyuhox:ask-sanjaya', handleAskSanjaya);
  }, [currentSessionId, activeWorkspace?._id, uiContext]);

  // Speech Recognition setup (Web Speech API)
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
      setInterimTranscript('');
      pendingFinalTranscriptRef.current = '';
    };

    recognition.onresult = (event) => {
      // Strict TTS Echo Lock: drop incoming mic audio when Sanjaya is speaking
      if (isSpeakingRef.current) {
        return;
      }

      let interim = '';
      let newFinal = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          newFinal += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }

      // If no new final text, only update the interim preview caption. NEVER trigger timers or dispatch on partial syllables.
      if (!newFinal && interim) {
        if (isLikelyTtsEcho(interim, lastSpokenTextRef.current)) {
          return;
        }
        setInterimTranscript(interim);
        return;
      }

      if (newFinal) {
        const cleanedFinal = normalizeSanjayaTranscript(newFinal);
        if (!cleanedFinal || isLikelyTtsEcho(cleanedFinal, lastSpokenTextRef.current)) {
          console.log('[Sanjaya Echo Guard] Suppressed likely TTS echo:', cleanedFinal);
          return;
        }

        pendingFinalTranscriptRef.current = pendingFinalTranscriptRef.current
          ? `${pendingFinalTranscriptRef.current} ${cleanedFinal}`
          : cleanedFinal;
        setInterimTranscript('');
        setTranscript(pendingFinalTranscriptRef.current);

        // Single-shot command commit: debounce on finalized chunks only
        if (speechDebounceTimerRef.current) {
          clearTimeout(speechDebounceTimerRef.current);
        }

        speechDebounceTimerRef.current = setTimeout(() => {
          const commandText = pendingFinalTranscriptRef.current ? pendingFinalTranscriptRef.current.trim() : '';
          pendingFinalTranscriptRef.current = '';
          if (!commandText || inFlightRef.current || isDuplicateCommand(commandText, lastDispatchedRef.current, 4000)) {
            return;
          }
          try {
            recognition.stop();
          } catch (e) {}
          setIsListening(false);
          setTranscript(commandText);
          handleExecuteCommand(commandText);
        }, 1200);
      }
    };

    recognition.onerror = (event) => {
      console.warn('[Sanjaya Speech Error]:', event.error);
      setIsListening(false);
      if (speechDebounceTimerRef.current) {
        clearTimeout(speechDebounceTimerRef.current);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.stop();
      } catch (e) {}
    };
  }, [activeWorkspace]);

  // Reset conversation session ID when active workspace changes
  useEffect(() => {
    setCurrentSessionId(null);
  }, [activeWorkspace?._id]);

  // Audio wave animation when listening
  useEffect(() => {
    let interval;
    if (isListening) {
      interval = setInterval(() => {
        setAudioWaves([
          Math.floor(Math.random() * 70) + 20,
          Math.floor(Math.random() * 85) + 15,
          Math.floor(Math.random() * 95) + 10,
          Math.floor(Math.random() * 60) + 25,
          Math.floor(Math.random() * 80) + 20,
          Math.floor(Math.random() * 100) + 10,
          Math.floor(Math.random() * 75) + 20,
          Math.floor(Math.random() * 60) + 30,
        ]);
      }, 100);
    }
    return () => clearInterval(interval);
  }, [isListening]);

  // Audible Multilingual TTS with Missing-Voice Latin Fallback
  const speakResponse = (text, spokenFallbackText = null) => {
    if (voiceMuted || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      // Hard TTS Echo Lock: abort active recognition and stop active audio recording
      if (recognitionRef.current) {
        try {
          if (typeof recognitionRef.current.abort === 'function') {
            recognitionRef.current.abort();
          } else {
            recognitionRef.current.stop();
          }
        } catch (e) {}
      }
      stopAudioRecording();

      setIsListening(false);
      isSpeakingRef.current = true;
      setIsSpeaking(true);

      const rawText = (text || '').replace(/[*_#`]/g, '').trim();
      if (!rawText) {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        return;
      }

      // Detect reply script/locale
      const detectedLocale = detectSpeechLocale(rawText);
      const voices = window.speechSynthesis.getVoices() || [];

      // Find system voice matching regional script (e.g., te-IN, hi-IN, ta-IN, kn-IN)
      const nativeVoice = voices.find((v) => {
        const vLang = (v.lang || '').toLowerCase();
        const targetLang = detectedLocale.toLowerCase();
        return vLang === targetLang || vLang.startsWith(targetLang.split('-')[0]);
      });

      let textToSpeak = rawText;
      let selectedVoice = nativeVoice;

      // If no native system voice exists for regional script (standard on Windows for Telugu/Kannada/Tamil),
      // seamlessly fall back to Latin-phonetic spokenFallbackText (Tinglish / Hinglish) read with en-IN voice!
      if (!nativeVoice && detectedLocale !== 'en-IN') {
        if (spokenFallbackText && typeof spokenFallbackText === 'string' && spokenFallbackText.trim()) {
          textToSpeak = spokenFallbackText.replace(/[*_#`]/g, '').trim();
        }
        selectedVoice = voices.find(
          (v) =>
            v.lang === 'en-IN' ||
            /india|prabhat|neerja|ravi|heera|google.*india/i.test(v.name)
        ) || voices.find((v) => v.lang.startsWith('en'));
      }

      const normalizedSpeech = textToSpeak.replace(/\s+/g, ' ').trim();
      const spokenBounded = normalizedSpeech.slice(0, 1100);
      lastSpokenTextRef.current = spokenBounded.toLowerCase();

      // Split into clean sentence chunks so Chrome SpeechSynthesis never drops or cuts mid-sentence
      const rawSentences = spokenBounded.match(/[^.!?।]+[.!?।]+|[^.!?।]+$/g) || [spokenBounded];
      const chunks = [];
      let currentChunk = '';
      for (const s of rawSentences) {
        const piece = s.trim();
        if (!piece) continue;
        if ((currentChunk + ' ' + piece).trim().length <= 190) {
          currentChunk = (currentChunk + ' ' + piece).trim();
        } else {
          if (currentChunk) chunks.push(currentChunk);
          currentChunk = piece;
        }
      }
      if (currentChunk) chunks.push(currentChunk);

      let activeIdx = 0;
      const speakNextChunk = () => {
        if (activeIdx >= chunks.length) {
          setIsSpeaking(false);
          setTimeout(() => {
            isSpeakingRef.current = false;
          }, 600);
          return;
        }
        const utterance = new SpeechSynthesisUtterance(chunks[activeIdx]);
        utterance.rate = 1.02;
        utterance.pitch = 1.0;
        if (selectedVoice) {
          utterance.voice = selectedVoice;
        }
        utterance.onstart = () => {
          isSpeakingRef.current = true;
          setIsSpeaking(true);
        };
        utterance.onend = () => {
          activeIdx += 1;
          speakNextChunk();
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          setTimeout(() => {
            isSpeakingRef.current = false;
          }, 600);
        };
        window.speechSynthesis.speak(utterance);
      };

      speakNextChunk();
    } catch (err) {
      console.warn('[SpeechSynthesis Error]:', err);
      setIsSpeaking(false);
      isSpeakingRef.current = false;
    }
  };

  // Stop active MediaRecorder and Web Audio VAD
  const stopAudioRecording = () => {
    recordingLockRef.current = false;
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (vadIntervalRef.current) {
      clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        audioContextRef.current.close();
      } catch (e) {}
      audioContextRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {}
    }
    isRecordingAudioRef.current = false;
  };

  // Start Any-Language Audio Recording with Web Audio VAD silence auto-stop
  const startAudioRecording = async () => {
    if (isSpeakingRef.current || recordingLockRef.current || isRecordingAudioRef.current || mediaRecorderRef.current?.state === 'recording') {
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      startListening();
      return;
    }

    recordingLockRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!stream.getAudioTracks().length) {
        stream.getTracks().forEach((t) => t.stop());
        recordingLockRef.current = false;
        notifyToast('No active microphone audio track found.', 'error');
        return;
      }

      let mimeType = 'audio/webm;codecs=opus';
      if (typeof MediaRecorder !== 'undefined') {
        if (!MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          if (MediaRecorder.isTypeSupported('audio/webm')) {
            mimeType = 'audio/webm';
          } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
            mimeType = 'audio/mp4';
          } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
            mimeType = 'audio/ogg;codecs=opus';
          } else {
            mimeType = '';
          }
        }
      }

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      speechDetectedRef.current = false;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        recordingLockRef.current = false;
        stream.getTracks().forEach((t) => t.stop());
        const chunks = audioChunksRef.current;
        audioChunksRef.current = [];
        const elapsedMs = Date.now() - (recordingStartTimeRef.current || Date.now());
        if (!chunks.length) {
          setInterimTranscript('');
          return;
        }

        const recordedBlob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'audio/webm' });
        if (recordedBlob.size < 1500 || elapsedMs < 350 || (!speechDetectedRef.current && recordedBlob.size < 3000)) {
          setInterimTranscript('No clear speech detected — tap the orb, speak clearly, then pause.');
          return;
        }

        setProcessing(true);
        setInterimTranscript('Processing any-language speech via AI...');

        try {
          const transRes = await api.transcribeSanjayaAudio(
            activeWorkspace?._id,
            recordedBlob,
            recordedBlob.type,
            selectedLang
          );

          if (transRes && transRes.success && transRes.transcript) {
            const transText = transRes.transcript.trim();
            setTranscript(transText);
            setInterimTranscript('');
            handleExecuteCommand(transText, {
              detectedLanguage: transRes.detectedLanguage,
              languageStyle: transRes.languageStyle,
            });
          } else {
            setInterimTranscript('');
            const rawMsg = transRes?.message || '';
            const failMsg = /empty|corrupted|malformed|INVALID_AUDIO|AUDIO_TOO_SHORT/i.test(rawMsg)
              ? 'Audio clip was too short or silent to decode. Click the orb, speak clearly, then pause.'
              : (rawMsg || 'Speech audio transcription failed. Please check microphone or try again.');
            console.warn('[Audio Transcribe Warning]:', rawMsg);
            setResponseLog((prev) => [
              ...prev,
              {
                id: `audio-err-${Date.now()}`,
                role: 'sanjaya',
                title: 'Audio Clarification Required',
                message: failMsg,
                action: 'ERROR',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            ]);
          }
        } catch (err) {
          setInterimTranscript('');
          const errMsg = /empty|corrupted|malformed/i.test(err.message || '')
            ? 'Audio clip could not be decoded cleanly. Click the orb, speak clearly, then pause.'
            : `Could not process voice audio: ${err.message}. Please verify microphone permissions.`;
          console.warn('[Audio Transcribe Error]:', err.message);
          setResponseLog((prev) => [
            ...prev,
            {
              id: `audio-err-${Date.now()}`,
              role: 'sanjaya',
              title: 'Audio Capture Failure',
              message: errMsg,
              action: 'ERROR',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ]);
        } finally {
          setProcessing(false);
        }
      };

      // VAD Setup via Web Audio AnalyserNode (~1600ms silence auto-stop)
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          audioContextRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 512;
          analyser.smoothingTimeConstant = 0.4;
          source.connect(analyser);

          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);

          vadIntervalRef.current = setInterval(() => {
            if (!isRecordingAudioRef.current) return;
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < bufferLength; i++) {
              sum += dataArray[i];
            }
            const average = sum / bufferLength;

            if (average > 14) {
              speechDetectedRef.current = true;
              if (silenceTimerRef.current) {
                clearTimeout(silenceTimerRef.current);
                silenceTimerRef.current = null;
              }
            } else if (speechDetectedRef.current) {
              if (!silenceTimerRef.current) {
                silenceTimerRef.current = setTimeout(() => {
                  stopAudioRecording();
                  setIsListening(false);
                }, 1600);
              }
            }
          }, 100);
        }
      } catch (vadErr) {
        console.warn('[VAD AudioContext Error]:', vadErr);
      }

      recordingStartTimeRef.current = Date.now();
      recorder.start();
      isRecordingAudioRef.current = true;
      recordingLockRef.current = false;
      setIsListening(true);
      setTranscript('');
      setInterimTranscript('Listening in any language... speak naturally');
    } catch (err) {
      recordingLockRef.current = false;
      console.warn('[MediaRecorder Error]:', err);
      startListening();
    }
  };

  const startListening = () => {
    if (!speechSupported || !recognitionRef.current) {
      notifyToast('Speech recognition is not supported in this browser. Type your command below.', 'info');
      return;
    }
    try {
      setTranscript('');
      setInterimTranscript('');
      if (recognitionRef.current && selectedLang !== 'auto') {
        recognitionRef.current.lang = selectedLang;
      }
      recognitionRef.current.start();
    } catch (e) {
      console.warn('[Speech Start]', e);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    stopAudioRecording();
    setIsListening(false);
  };

  const handleToggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      // If Auto or Indic languages, prefer startAudioRecording for robust multi-lingual transcription
      if (selectedLang === 'auto' || ['te-IN', 'ta-IN', 'kn-IN', 'ml-IN', 'mr-IN'].includes(selectedLang)) {
        startAudioRecording();
      } else {
        if (speechSupported && recognitionRef.current) {
          startListening();
        } else {
          startAudioRecording();
        }
      }
    }
  };

  // Start fresh conversation session
  const handleStartNewSession = async () => {
    if (!activeWorkspace?._id) return;
    try {
      const res = await api.startNewSanjayaSession(activeWorkspace._id);
      if (res && res.success) {
        setCurrentSessionId(res.sessionId);
        let welcomeMsg = 'Fresh tactical co-founder session started. What revenue move or playbook shall we execute today?';
        let llmTel = null;
        try {
          const wRes = await api.getSanjayaWelcome(activeWorkspace._id);
          if (wRes?.success && (wRes.welcomeMessage || wRes.spokenText || wRes.detailedMessage)) {
            welcomeMsg = wRes.welcomeMessage || wRes.spokenText || wRes.detailedMessage;
            llmTel = wRes.llmTelemetry;
          }
        } catch (e) {}

        setResponseLog([
          {
            id: `welcome-${Date.now()}`,
            role: 'sanjaya',
            title: 'Strategy Thread Initialized',
            message: welcomeMsg,
            action: null,
            llmTelemetry: llmTel,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch (err) {
      console.warn('[Start New Session Error]:', err.message);
    }
  };

  // Toggle Emergency Stop / Kill Switch
  const handleToggleEmergencyStop = async () => {
    if (!activeWorkspace?._id || govUpdating) return;
    setGovUpdating(true);
    const newEmergencyStop = !governance?.emergencyStop;
    try {
      const res = await api.updateSanjayaGovernance(activeWorkspace._id, {
        emergencyStop: newEmergencyStop,
      });
      if (res && res.success && res.governance) {
        setGovernance(res.governance);
        const alertMsg = {
          id: `gov-alert-${Date.now()}`,
          role: 'sanjaya',
          title: newEmergencyStop ? '🛑 Emergency Kill Switch Active' : '▶️ Specialist Agents Resumed',
          message: newEmergencyStop
            ? 'Emergency Stop engaged. All autonomous database mutating tools and spend workflows have been instantly frozen across all 6 specialist agents.'
            : `Specialist agents resumed under Autonomy Level ${res.governance.autonomyLevel}. Tactical execution back online.`,
          action: 'GOVERNANCE_CONTROL',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setResponseLog((prev) => [...prev, alertMsg]);
      }
    } catch (err) {
      console.error('[Toggle Emergency Stop Error]:', err);
    } finally {
      setGovUpdating(false);
    }
  };

  // Calibrate Autonomy Level (1-5)
  const handleUpdateAutonomyLevel = async (level) => {
    if (!activeWorkspace?._id || govUpdating) return;
    setGovUpdating(true);
    try {
      const res = await api.updateSanjayaGovernance(activeWorkspace._id, {
        autonomyLevel: level,
      });
      if (res && res.success && res.governance) {
        setGovernance(res.governance);
        setIsGovModalOpen(false);
        const levelMsg = {
          id: `gov-level-${Date.now()}`,
          role: 'sanjaya',
          title: `Autonomy Level ${level} Engaged`,
          message: `Calibrated autonomy to Level ${level} (${res.governance.autonomyDetails?.name || 'Updated'}). Execution constraints updated across all agents.`,
          action: 'GOVERNANCE_CONTROL',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setResponseLog((prev) => [...prev, levelMsg]);
      }
    } catch (err) {
      console.error('[Update Autonomy Level Error]:', err);
    } finally {
      setGovUpdating(false);
    }
  };

  // Execute command through backend Sanjaya AI Commander
  const handleExecuteCommand = async (commandToRun, customParams = {}, callUiContext = null) => {
    const text = (commandToRun || transcript).trim();
    if (!text) return;

    if (inFlightRef.current) {
      console.warn('[Sanjaya Guard] Command already in flight, dropping duplicate:', text);
      return;
    }
    if (isDuplicateCommand(text, lastDispatchedRef.current, 4000)) {
      console.warn('[Sanjaya Guard] Duplicate command throttled within 4000ms cooldown:', text);
      return;
    }

    inFlightRef.current = true;
    lastDispatchedRef.current = { text, ts: Date.now() };

    stopListening();
    setProcessing(true);

    // Append user message
    const userMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      message: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setResponseLog((prev) => [...prev, userMsg]);
    setTranscript('');
    setInterimTranscript('');

    try {
      const effectiveUiContext = callUiContext || uiContext || null;
      const result = await api.sendSanjayaCommand(text, activeWorkspace?._id, currentSessionId, customParams, effectiveUiContext);

      if (result && result.success) {
        if (result.sessionId) {
          setCurrentSessionId(result.sessionId);
        }
        if (result.generativeUi) {
          setActiveGenerativeUi(result.generativeUi);
        }

        const spokenText =
          result.speechResponse ||
          result.result?.spokenResponse ||
          result.actionTaken ||
          result.result?.message ||
          result.message ||
          'Command executed successfully.';

        const intentName = result.intent || result.result?.action || 'ACTION_EXECUTED';
        const summaryData = result.details || result.result?.summary || null;
        const executedTask = result.executedTask || result.result?.executedTask || null;

        const isTaskExecuted = Boolean(executedTask);
        const sanjayaMsg = {
          id: `sanjaya-${Date.now()}`,
          role: 'sanjaya',
          title: isTaskExecuted ? (executedTask.title || 'Task Executed') : (result.isGarbledAudio ? 'Audio Clarification Required' : 'Sanjaya • AI Co-Founder'),
          message: spokenText,
          action: isTaskExecuted ? intentName : null,
          targetTab: result.targetTab || result.result?.data?.tab,
          summary: summaryData,
          recommendedActions: result.recommendedActions || [],
          authorizationCard: result.authorizationCard || result.result?.authorizationCard,
          actionId: result.actionId || result.result?.actionId || (result.authorizationCard?.actionId),
          idempotencyKey: result.idempotencyKey || result.result?.idempotencyKey,
          executedTask,
          generatedAssets: result.generatedAssets || result.result?.generatedAssets || [],
          llmTelemetry: result.llmTelemetry || result.result?.llmTelemetry,
          isGarbledAudio: result.isGarbledAudio,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setResponseLog((prev) => [...prev, sanjayaMsg]);
        const voiceToSpeak = result.spokenText || (sanjayaMsg.message.length > 250 ? sanjayaMsg.message.slice(0, 240) + '...' : sanjayaMsg.message);
        speakResponse(voiceToSpeak, result.spokenFallbackText || result.result?.spokenFallbackText);

        if (result.targetTab && onNavigateTab) {
          onNavigateTab(result.targetTab);
        }

        if (result.refreshWorkspace || executedTask || onRefreshData) {
          if (onRefreshData) onRefreshData();
        }

        // Perform real-time client side-effects based on Sanjaya intent
        executeClientSideEffects(result);
      } else {
        const errMsg = {
          id: `err-${Date.now()}`,
          role: 'sanjaya',
          title: 'Perception Obscured',
          message: result?.message || 'Could not execute the voice command. Please check your instructions.',
          action: null,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setResponseLog((prev) => [...prev, errMsg]);
        speakResponse(errMsg.message);
      }
    } catch (err) {
      const errMsg = {
        id: `err-${Date.now()}`,
        role: 'sanjaya',
        title: 'Communication Disrupted',
        message: err.message || 'Network error communicating with Sanjaya voice commander.',
        action: null,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setResponseLog((prev) => [...prev, errMsg]);
    } finally {
      inFlightRef.current = false;
      setProcessing(false);
    }
  };

  // Physical 1-click confirmation endpoint for staged financial transactions
  const handleAuthorizeAction = async (actionId, idempotencyKey) => {
    const targetActionId = typeof actionId === 'object' && actionId !== null ? actionId.actionId : actionId;
    if (!targetActionId) return;

    // Neutralize card on the target message to prevent duplicate submissions
    setResponseLog((prev) =>
      prev.map((msg) =>
        msg.actionId === targetActionId || msg.authorizationCard?.actionId === targetActionId
          ? { ...msg, authorizationCard: null, authorized: true }
          : msg
      )
    );

    const pendingId = `exec-${Date.now()}`;
    const pendingMsg = {
      id: pendingId,
      role: 'sanjaya',
      title: 'Executing Directive',
      message: 'Financial authorization confirmed. Launching autonomous execution...',
      action: 'EXECUTING',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setResponseLog((prev) => [...prev, pendingMsg]);
    setProcessing(true);

    try {
      const result = await authorizeSanjayaAction(targetActionId, idempotencyKey, activeWorkspace?._id);

      // Remove temporary pending message
      setResponseLog((prev) => prev.filter((msg) => msg.id !== pendingId));

      if (result && result.success) {
        if (result.sessionId) {
          setCurrentSessionId(result.sessionId);
        }
        if (result.generativeUi) {
          setActiveGenerativeUi(result.generativeUi);
        }

        const spokenText =
          result.speechResponse ||
          result.result?.spokenResponse ||
          result.actionTaken ||
          result.result?.message ||
          result.message ||
          'Action authorized and launched successfully.';

        const intentName = result.intent || result.result?.action || 'ACTION_AUTHORIZED';
        const summaryData = result.details || result.result?.summary || null;

        const successMsg = {
          id: `sanjaya-auth-${Date.now()}`,
          role: 'sanjaya',
          title: `Authorized: ${intentName.replace(/_/g, ' ')}`,
          message: spokenText,
          action: intentName,
          targetTab: result.targetTab || result.result?.data?.tab,
          summary: summaryData,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setResponseLog((prev) => [...prev, successMsg]);
        speakResponse(successMsg.message);
        executeClientSideEffects(result);
        if (onRefreshData) onRefreshData();
      } else {
        const errMsg = {
          id: `err-${Date.now()}`,
          role: 'sanjaya',
          title: 'Authorization Rejected',
          message: result?.message || 'Could not authorize and execute action.',
          action: null,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setResponseLog((prev) => [...prev, errMsg]);
        speakResponse(errMsg.message);
      }
    } catch (err) {
      setResponseLog((prev) => prev.filter((msg) => msg.id !== pendingId));
      const errMsg = {
        id: `err-${Date.now()}`,
        role: 'sanjaya',
        title: 'Communication Disrupted',
        message: err.message || 'Network error authorizing action.',
        action: null,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setResponseLog((prev) => [...prev, errMsg]);
    } finally {
      setProcessing(false);
    }
  };

  // Perform immediate UI transitions requested by Sanjaya
  const executeClientSideEffects = (commandResult) => {
    if (!commandResult) return;
    const action = commandResult.intent || commandResult.action || commandResult.result?.action;
    const targetTab = commandResult.targetTab || commandResult.data?.tab || commandResult.result?.data?.tab;
    const data = commandResult.details || commandResult.data || commandResult.result?.data;

    if (targetTab && onNavigateTab) {
      onNavigateTab(targetTab);
    } else if (action === 'NAVIGATE_TAB' && data?.tab && onNavigateTab) {
      onNavigateTab(data.tab);
    } else if (action === 'LEAD_DISCOVERY') {
      if (onNavigateTab) onNavigateTab('leads');
      if (onRefreshData) onRefreshData();
    } else if (action === 'VOICE_CALL') {
      if (onNavigateTab) onNavigateTab('voice');
      if (onRefreshData) onRefreshData();
    } else if (action === 'SEND_MESSAGES') {
      if (onNavigateTab) onNavigateTab('inbox');
      if (onRefreshData) onRefreshData();
    } else if (action === 'SWITCH_MODE' && onToggleOperatingMode) {
      const mode = data?.targetMode || (action === 'SWITCH_MODE' ? 'AI_COMPANY' : null);
      if (mode) {
        onToggleOperatingMode(mode);
      }
    } else if (action === 'TOPUP_WALLET' && onOpenAddFundsModal) {
      onOpenAddFundsModal();
    } else if (action === 'CEO_BRIEFING') {
      if (onNavigateTab) onNavigateTab('ai-company');
      if (onRefreshData) onRefreshData();
    } else if (action === 'COMPLETE_ONBOARDING') {
      if (onNavigateTab) onNavigateTab('strategy');
      if (onRefreshData) onRefreshData();
    } else if (action === 'CREATE_SOCIAL_POST') {
      if (onNavigateTab) onNavigateTab('social');
      if (onRefreshData) onRefreshData();
    } else if (action === 'CREATE_AD_CAMPAIGN') {
      if (onNavigateTab) onNavigateTab('ads');
      if (onRefreshData) onRefreshData();
    } else if (action === 'AUDIT_AND_QUALIFY_LEADS') {
      if (onNavigateTab) onNavigateTab('leads');
      if (onRefreshData) onRefreshData();
    } else if (action === 'EXECUTE_GROWTH_PLAN') {
      if (onNavigateTab) onNavigateTab('ai-software-org');
      if (onRefreshData) onRefreshData();
    } else if (action === 'GOVERNANCE_CONTROL') {
      if (onNavigateTab) onNavigateTab('ai-company');
      if (onRefreshData) onRefreshData();
    }
  };

  const companyName = activeWorkspace?.branding?.companyName || activeWorkspace?.name || 'our enterprise';
  const industryName = activeWorkspace?.industry || activeWorkspace?.businessCategory || 'target market';

  const baseCommands = [
    { label: `🔍 Find 10 leads for ${industryName.slice(0, 18)}`, cmd: `Find 10 high-intent leads and decision makers for ${companyName}` },
    { label: '📞 Call leads with Maya', cmd: `Mobilize Maya Vance to call top qualified prospects for ${companyName}` },
    { label: '🎯 Who are our buyers?', cmd: `Sanjaya, who are our most profitable buyer personas for ${companyName} and how should we reach them?` },
    { label: '💰 Check revenue & stats', cmd: 'Show me my revenue, conversion rates, and wallet balance' },
    { label: '⚡ Run autonomous mode', cmd: 'Switch my workspace to Autonomous AI Company mode' },
    { label: '📊 Brief me like a CEO', cmd: 'Give me an executive CEO morning briefing of all sales activities' },
  ];

  const quickCommands = proactiveTasks && proactiveTasks.length > 0
    ? proactiveTasks.map((t) => {
        if (typeof t === 'string') {
          const clean = t.startsWith('⚡') ? t : `⚡ ${t}`;
          return { label: clean, cmd: t };
        }
        const labelText = t?.label || t?.text || t?.command || t?.title || '';
        const cmdText = t?.command || t?.cmd || t?.text || t?.label || '';
        const cleanLabel = typeof labelText === 'string' ? labelText : String(labelText || '');
        const cleanCmd = typeof cmdText === 'string' ? cmdText : String(cmdText || '');
        const formattedLabel = cleanLabel.startsWith('⚡') || cleanLabel.startsWith('📊') || cleanLabel.startsWith('📢') || cleanLabel.startsWith('🎯')
          ? cleanLabel
          : `⚡ ${cleanLabel}`;
        return {
          label: formattedLabel,
          cmd: cleanCmd,
        };
      })
    : baseCommands;

  if (!isOpen) return null;

  const isCoPilot = viewMode === 'copilot';
  const isWarRoom = viewMode === 'warroom';
  const isHolographic = viewMode === 'holographic';
  const isIndia = activeWorkspace?.region === 'IN' || activeWorkspace?.currency === 'INR';
  const currencySymbol = isIndia ? '₹' : '$';
  const nativeCurrency = isIndia ? 'INR' : 'USD';
  const fxRate = activeWorkspace?.exchangeRate || 85;

  const renderGenerativeUiCard = (genUi, inHolographic = false) => {
    if (!genUi) return null;
    const type = genUi.type;

    if (type === 'LEAD_CARDS_DECK') {
      return (
        <div
          style={{
            background: 'var(--vy-bg-glass)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '14px',
            padding: '16px 18px',
            marginTop: '12px',
            width: '100%',
            maxWidth: inHolographic ? '840px' : '100%',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22C58B' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>{genUi.title || 'High-Value Verified Pipeline'}</span>
            </div>
            <span style={{ fontSize: '0.7rem', fontWeight: '700', padding: '3px 8px', borderRadius: '6px', background: 'var(--vy-accent-soft)', color: 'var(--vy-accent-primary)', border: '1px solid var(--vy-border-accent)' }}>
              {genUi.leadsCount || 12} Verified • {genUi.currency || nativeCurrency}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: inHolographic ? 'repeat(3, 1fr)' : 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '12px' }}>
            {(genUi.sampleLeads || []).map((ld, lIdx) => (
              <div key={lIdx} style={{ background: 'rgba(12, 12, 15, 0.8)', border: '1px solid var(--vy-border-subtle)', borderRadius: '10px', padding: '10px 12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>{ld.name}</span>
                  <span style={{ fontSize: '0.65rem', fontWeight: '800', color: '#22C58B' }}>Score: {ld.score}</span>
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>{ld.title} • {ld.company}</div>
                <div style={{ fontSize: '0.62rem', color: 'var(--vy-accent-primary)', marginTop: '4px' }}>{ld.verifiedChannel}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => onNavigateTab ? onNavigateTab('leads') : null}
              style={{
                background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                color: 'var(--vy-on-accent)',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 14px',
                fontSize: '0.72rem',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              Open Pipeline &amp; CRM Hub
            </button>
            <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>Engage All via WhatsApp • Voice Pre-Dial</span>
          </div>
        </div>
      );
    }

    if (type === 'CAMPAIGN_CONFIGURATOR') {
      return (
        <div
          style={{
            background: 'var(--vy-bg-glass)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '14px',
            padding: '16px 18px',
            marginTop: '12px',
            width: '100%',
            maxWidth: inHolographic ? '840px' : '100%',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--vy-accent-hi)' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>{genUi.title || 'Sovereign 4-Platform Campaign Configurator'}</span>
            </div>
            <span style={{ fontSize: '0.68rem', fontWeight: '800', padding: '3px 8px', borderRadius: '6px', background: 'rgba(34, 197, 139, 0.15)', color: '#22C58B', border: '1px solid rgba(34, 197, 139, 0.3)' }}>
              Schema Pre-Flight: 0 Errors
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            {['META', 'GOOGLE', 'LINKEDIN', 'SNAPCHAT'].map((plat) => (
              <span key={plat} style={{ padding: '4px 10px', borderRadius: '6px', background: 'var(--vy-accent-soft)', border: '1px solid var(--vy-border-accent)', color: 'var(--vy-accent-hi)', fontSize: '0.7rem', fontWeight: '800' }}>
                {plat}
              </span>
            ))}
            <span style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginLeft: 'auto' }}>
              Budget: {genUi.symbol || currencySymbol}{genUi.dailyBudget || (isIndia ? 2500 : 50)}/day (Min: {genUi.symbol || currencySymbol}{genUi.minDailyBudget || (isIndia ? 500 : 5)})
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => onNavigateTab ? onNavigateTab('ads') : null}
              style={{
                background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                color: 'var(--vy-on-accent)',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 14px',
                fontSize: '0.72rem',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              Open Paid Growth Hub
            </button>
            <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>Zero-hardcode Meta v26.0, Google v26.2, LinkedIn &amp; Snapchat v1</span>
          </div>
        </div>
      );
    }

    if (type === 'PLAYBOOK_STATUS_BOARD') {
      return (
        <div
          style={{
            background: 'var(--vy-bg-glass)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '14px',
            padding: '16px 18px',
            marginTop: '12px',
            width: '100%',
            maxWidth: inHolographic ? '840px' : '100%',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#22C58B' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>{genUi.title || 'Autonomous Revenue Playbooks Matrix'}</span>
            </div>
            <span style={{ fontSize: '0.7rem', fontWeight: '700', color: '#22C58B' }}>3 Sequences Active</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: inHolographic ? 'repeat(3, 1fr)' : 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '12px' }}>
            {(genUi.activePlaybooks || []).map((pb, pbIdx) => (
              <div key={pbIdx} style={{ background: 'rgba(12, 12, 15, 0.8)', border: '1px solid var(--vy-border-subtle)', borderRadius: '10px', padding: '10px 12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>{pb.name}</span>
                  <span style={{ fontSize: '0.62rem', fontWeight: '800', color: '#22C58B', background: 'rgba(34, 197, 139, 0.1)', padding: '2px 5px', borderRadius: '4px' }}>{pb.status}</span>
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)', marginTop: '4px' }}>Trigger: {pb.trigger}</div>
                <div style={{ fontSize: '0.65rem', color: 'var(--vy-accent-hi)', marginTop: '2px' }}>Latency: {pb.responseTime} • Conv: {pb.conversions}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => onNavigateTab ? onNavigateTab('playbooks') : null}
              style={{
                background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                color: 'var(--vy-on-accent)',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 14px',
                fontSize: '0.72rem',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              Open Revenue Playbooks Hub
            </button>
            <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>Auto-stop-on-reply/book/pay armed</span>
          </div>
        </div>
      );
    }

    if (type === 'MEDIA_STUDIO_PREVIEW') {
      return (
        <div
          style={{
            background: 'var(--vy-bg-glass)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '14px',
            padding: '16px 18px',
            marginTop: '12px',
            width: '100%',
            maxWidth: inHolographic ? '840px' : '100%',
            boxShadow: '0 12px 30px rgba(0, 0, 0, 0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--vy-accent-hi)' }} />
              <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>{genUi.title || 'Creative Studio Asset Matrix'}</span>
            </div>
            <span style={{ fontSize: '0.7rem', color: 'var(--vy-accent-primary)' }}>3 Ratios Rendered</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: inHolographic ? 'repeat(3, 1fr)' : 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '12px' }}>
            {(genUi.formats || []).map((fmt, fIdx) => (
              <div key={fIdx} style={{ background: 'rgba(12, 12, 15, 0.8)', border: '1px solid var(--vy-border-subtle)', borderRadius: '10px', padding: '10px 12px', textAlign: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>{fmt.ratio}</span>
                <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>{fmt.platform}</div>
                <div style={{ fontSize: '0.62rem', color: 'var(--vy-text-tertiary)', marginTop: '2px' }}>{fmt.resolution}</div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => onNavigateTab ? onNavigateTab('social') : null}
              style={{
                background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)',
                color: 'var(--vy-on-accent)',
                border: 'none',
                borderRadius: '6px',
                padding: '6px 14px',
                fontSize: '0.72rem',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              Open Creative Studio Hub
            </button>
            <span style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>AI image &amp; video generator ready</span>
          </div>
        </div>
      );
    }

    return null;
  };

  const renderHolographicMode = () => {
    const latestTurn = responseLog[responseLog.length - 1];
    const subtitleText =
      interimTranscript ? `"${interimTranscript}..."` :
      transcript ? `"${transcript}"` :
      latestTurn?.message ||
      "Awaiting founder directive. Speak naturally to find leads, orchestrate 4-platform ads, or run revenue playbooks.";

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          flex: 1,
          minHeight: 0,
          padding: '28px 24px 20px',
          position: 'relative',
          zIndex: 1,
          overflowY: 'auto',
          gap: '18px',
        }}
      >
        {/* 1. Oversized Centered DivyaDrishtiCore3D */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: '8px' }}>
          <div
            style={{
              width: '140px',
              height: '140px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              filter: 'drop-shadow(0 0 35px var(--vy-border-accent))',
            }}
          >
            <DivyaDrishtiCore3D
              size={140}
              state={processing ? 'thinking' : (isListening ? 'listening' : (isSpeaking ? 'executing' : 'idle'))}
              onClick={handleToggleListening}
            />
          </div>
          <div style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--vy-accent-hi)', marginTop: '12px', letterSpacing: '0.06em' }}>
            {processing ? 'SYNTHESIZING EXECUTIVE DIRECTIVES...' : (isListening ? 'SOVEREIGN EAR ACTIVE • LISTENING...' : (isSpeaking ? 'VOICE SYNTHESIS ACTIVE...' : 'DIVYA-DRISHTI HOLOGRAPHIC CORE ACTIVE'))}
          </div>
          <div style={{ fontSize: '0.72rem', color: 'var(--vy-text-secondary)', marginTop: '2px' }}>
            {isListening ? 'Speak naturally in English, Telugu, Hindi, or Tinglish' : 'Click the holographic core to speak your directive'}
          </div>
        </div>

        {/* 2. Floating Subtitle Ribbon */}
        <div
          style={{
            maxWidth: '820px',
            width: '100%',
            background: 'rgba(12, 12, 15, 0.85)',
            backdropFilter: 'blur(16px)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '24px',
            padding: '12px 24px',
            textAlign: 'center',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.5)',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--vy-text-primary)', lineHeight: 1.5, fontWeight: '500' }}>
            {subtitleText}
          </p>
        </div>

        {/* 3. Live Streaming Agent Trajectory Rail */}
        <div
          style={{
            maxWidth: '840px',
            width: '100%',
            background: 'var(--vy-bg-glass)',
            border: '1px solid var(--vy-border-subtle)',
            borderRadius: '12px',
            padding: '10px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            scrollbarWidth: 'thin',
            scrollbarColor: 'var(--vy-border-accent) transparent',
          }}
        >
          <span style={{ fontSize: '0.68rem', fontWeight: '800', color: 'var(--vy-accent-hi)', textTransform: 'uppercase', flexShrink: 0, letterSpacing: '0.04em' }}>
            Agent Trajectory:
          </span>
          {trajectorySteps.length > 0 ? (
            trajectorySteps.map((step, sIdx) => (
              <div
                key={sIdx}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  background: step.status === 'COMPLETED' ? 'rgba(34, 197, 139, 0.12)' : 'var(--vy-accent-soft)',
                  border: step.status === 'COMPLETED' ? '1px solid rgba(34, 197, 139, 0.35)' : '1px solid var(--vy-border-accent)',
                  fontSize: '0.68rem',
                  color: step.status === 'COMPLETED' ? '#22C58B' : 'var(--vy-accent-hi)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ fontWeight: '800' }}>{step.step}/{step.totalSteps || 4}</span>
                <span>{step.agent}: {step.label}</span>
              </div>
            ))
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.68rem', color: 'var(--vy-text-secondary)', flexWrap: 'wrap' }}>
              <span style={{ color: '#22C58B' }}>● Orchestrator Ready</span>
              <span>→</span>
              <span style={{ color: 'var(--vy-accent-hi)' }}>● Autonomy Guardrails Armed</span>
              <span>→</span>
              <span style={{ color: 'var(--vy-accent-hi)' }}>● 4-Platform Ads &amp; Omnichannel Active</span>
            </div>
          )}
        </div>

        {/* 4. Materialized Generative UI Card */}
        {renderGenerativeUiCard(
          activeGenerativeUi || {
            type: 'CAMPAIGN_CONFIGURATOR',
            title: 'Sovereign 4-Platform Campaign Configurator',
            currency: nativeCurrency,
            symbol: currencySymbol,
            dailyBudget: isIndia ? 2500 : 50,
            minDailyBudget: isIndia ? 500 : 5,
            platforms: ['META', 'GOOGLE', 'LINKEDIN', 'SNAPCHAT'],
          },
          true
        )}

        {/* 5. Quick Directive Command Chips */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
          {[
            'Deploy 4-platform ad campaign',
            'Find 25 high-intent B2B leads',
            'Launch speed-to-lead WhatsApp playbook',
            'Check daily spend and wallet runway',
          ].map((cmd, cIdx) => (
            <button
              key={cIdx}
              onClick={() => handleExecuteCommand(cmd)}
              style={{
                background: 'var(--vy-bg-subtle)',
                border: '1px solid var(--vy-border-subtle)',
                color: 'var(--vy-text-secondary)',
                borderRadius: '16px',
                padding: '5px 12px',
                fontSize: '0.7rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--vy-accent-primary)';
                e.currentTarget.style.color = 'var(--vy-accent-hi)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--vy-border-subtle)';
                e.currentTarget.style.color = 'var(--vy-text-secondary)';
              }}
            >
              ⚡ {cmd}
            </button>
          ))}
        </div>
      </div>
    );
  };

  const contentCard = (
    <div
      className={isHolographic ? 'vy-liquid-glass' : ''}
      style={{
        width: '100%',
        maxWidth: isCoPilot ? '480px' : '1240px',
        height: isCoPilot ? '100%' : '88vh',
        maxHeight: isCoPilot ? 'none' : '880px',
        background: isHolographic
          ? 'var(--vy-bg-glass)'
          : 'linear-gradient(180deg, #111114 0%, #09090B 100%)',
        backdropFilter: isHolographic ? 'blur(20px) saturate(145%)' : undefined,
        WebkitBackdropFilter: isHolographic ? 'blur(20px) saturate(145%)' : undefined,
        borderRadius: isCoPilot ? '20px' : '18px',
        border: isHolographic
          ? '1px solid var(--vy-border-accent)'
          : '1px solid var(--vy-border-accent)',
        boxShadow: isHolographic
          ? 'inset 0 1px 0 var(--vy-border-accent), 0 30px 80px rgba(0, 0, 0, 0.8), 0 0 50px var(--vy-border-accent)'
          : (isCoPilot
              ? '0 20px 60px rgba(0, 0, 0, 0.8), 0 0 35px var(--vy-accent-soft)'
              : '0 25px 70px -15px rgba(0, 0, 0, 0.85), 0 0 45px var(--vy-accent-soft)'),
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
        pointerEvents: 'auto',
      }}
    >
      {isHolographic && (
        <div style={{ position: 'absolute', inset: 0, zIndex: 0, opacity: 0.75, pointerEvents: 'none', overflow: 'hidden' }}>
          <SovereignShaderBackdrop />
        </div>
      )}
      {/* Header */}
      <div
        style={{
          padding: '14px 20px',
          borderBottom: '1px solid var(--vy-border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'var(--vy-bg-glass)',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <DivyaDrishtiCore3D
              size={42}
              state={processing ? 'thinking' : (isListening ? 'listening' : (isSpeaking ? 'executing' : 'idle'))}
              onClick={handleToggleListening}
            />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  fontWeight: '800',
                  color: 'var(--vy-text-primary)',
                  letterSpacing: '0.02em',
                }}
              >
                SANJAYA <span style={{ color: '#F59E0B', fontSize: '0.9rem' }}>(सञ्जय)</span>
              </h3>
              <span
                style={{
                  fontSize: '0.62rem',
                  textTransform: 'uppercase',
                  fontWeight: '800',
                  padding: '2px 7px',
                  borderRadius: '16px',
                  background: 'rgba(245, 158, 11, 0.18)',
                  color: '#FBBF24',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                }}
              >
                Divya-Drishti AI
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px', flexWrap: 'wrap' }}>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.72rem',
                  color: 'var(--vy-text-secondary)',
                }}
              >
                Autonomous AI Co-Founder &amp; Strategic Orchestrator
              </p>
              {uiContext?.viewLabel && (
                <span
                  style={{
                    fontSize: '0.65rem',
                    fontFamily: 'monospace',
                    padding: '1px 6px',
                    borderRadius: '4px',
                    background: 'var(--vy-accent-soft)',
                    color: 'var(--vy-accent-hi)',
                    border: '1px solid var(--vy-border-accent)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                  title="Live screen context automatically piped into Sanjaya reasoning"
                >
                  <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: 'var(--vy-accent-hi)', display: 'inline-block' }} />
                  Screen: {uiContext.viewLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Mode Toggle: Co-Pilot vs War Room vs Holographic Voice */}
          <div
            style={{
              display: 'flex',
              background: 'var(--vy-border-subtle)',
              borderRadius: '8px',
              padding: '2px',
              border: '1px solid var(--vy-border-subtle)',
            }}
          >
            <button
              onClick={() => setViewMode('copilot')}
              style={{
                background: viewMode === 'copilot' ? 'var(--vy-accent-primary)' : 'transparent',
                color: viewMode === 'copilot' ? 'var(--vy-bg-surface)' : 'var(--vy-text-secondary)',
                border: 'none',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '0.7rem',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              title="Dock to right side as non-blocking Co-Pilot"
            >
              Side HUD
            </button>
            <button
              onClick={() => setViewMode('warroom')}
              style={{
                background: viewMode === 'warroom' ? 'var(--vy-accent-primary)' : 'transparent',
                color: viewMode === 'warroom' ? 'var(--vy-bg-surface)' : 'var(--vy-text-secondary)',
                border: 'none',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '0.7rem',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              title="Expand to centered War Room"
            >
              War Room
            </button>
            <button
              onClick={() => setViewMode('holographic')}
              style={{
                background: viewMode === 'holographic' ? 'var(--vy-accent-primary)' : 'transparent',
                color: viewMode === 'holographic' ? 'var(--vy-bg-surface)' : 'var(--vy-text-secondary)',
                border: 'none',
                borderRadius: '6px',
                padding: '3px 8px',
                fontSize: '0.7rem',
                fontWeight: '700',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              title="Voice-first liquid-glass holographic interface"
            >
              Holographic Voice
            </button>
          </div>

          {/* Audio Voice Toggle */}
          <button
            onClick={() => setVoiceMuted(!voiceMuted)}
            style={{
              background: voiceMuted ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
              border: `1px solid ${voiceMuted ? 'rgba(239, 68, 68, 0.3)' : 'rgba(16, 185, 129, 0.3)'}`,
              color: voiceMuted ? '#F87171' : '#34D399',
              padding: '5px 8px',
              borderRadius: '8px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '0.72rem',
              fontWeight: '600',
            }}
            title={voiceMuted ? 'Unmute voice synthesis' : 'Mute voice synthesis'}
          >
            {voiceMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>

          {/* Close Button */}
          <button
            onClick={() => {
              stopListening();
              onClose();
            }}
            style={{
              background: 'var(--vy-border-subtle)',
              border: '1px solid var(--vy-border-strong)',
              color: 'var(--vy-text-secondary)',
              width: '28px',
              height: '28px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            title="Close Sanjaya"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Proactive Executive Brief Strip (Real MongoDB Insights) */}
      {proactiveBriefCards.length > 0 && (
        <div
          style={{
            padding: '7px 16px',
            background: 'var(--vy-accent-soft)',
            borderBottom: '1px solid var(--vy-accent-soft)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            scrollbarWidth: 'thin',
            scrollbarColor: 'var(--vy-border-accent) transparent',
            position: 'relative',
            zIndex: 2,
          }}
        >
          <span
            style={{
              fontSize: '0.625rem',
              fontWeight: '800',
              color: 'var(--vy-accent-primary)',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              whiteSpace: 'nowrap',
            }}
          >
            Proactive Brief ({proactiveBriefCards.length})
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {proactiveBriefCards.map((card) => {
              const urgencyColor = card.urgency === 'HIGH' ? '#E5484D' : card.urgency === 'MEDIUM' ? '#F59E0B' : '#22C58B';
              return (
                <button
                  key={card.id}
                  onClick={() => handleExecuteCommand(card.commandText || card.title)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: 'var(--vy-bg-glass)',
                    border: '1px solid var(--vy-border-subtle)',
                    color: 'var(--vy-text-primary)',
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--vy-accent-primary)')}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--vy-border-subtle)')}
                >
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: urgencyColor }} />
                  <span style={{ fontWeight: '600' }}>{card.title}</span>
                  {(card.metricLabel || card.actionLabel) ? (
                    <span style={{ fontSize: '0.65rem', color: 'var(--vy-accent-primary)' }}>({card.metricLabel || card.actionLabel})</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Governance & Multi-Agent Tactical Control Strip */}
      <div
        style={{
          padding: '8px 18px',
          background: 'var(--vy-bg-glass)',
          borderBottom: '1px solid var(--vy-border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          fontSize: '0.72rem',
          position: 'relative',
          zIndex: 2,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Autonomy Level Badge */}
          <button
            onClick={() => setIsGovModalOpen(!isGovModalOpen)}
            style={{
              background: 'var(--vy-accent-soft)',
              border: '1px solid var(--vy-border-accent)',
              color: 'var(--vy-accent-hi)',
              borderRadius: '6px',
              padding: '3px 8px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              transition: 'all 0.15s ease',
            }}
            title="Click to calibrate Autonomy Level (1-5)"
          >
            <ShieldCheck size={12} />
            <span>
              L{governance?.autonomyLevel || 2} • {
                ({
                  1: 'Observe & Advise',
                  2: 'Recommend & Stage',
                  3: 'Bounded Autonomy',
                  4: 'High Autonomy',
                  5: 'Full Autonomous',
                })[governance?.autonomyLevel] || governance?.autonomyDetails?.name || 'Recommend & Stage'
              }
            </span>
            <ChevronDown size={10} />
          </button>

          {/* Spend Usage Meter */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              background: 'var(--vy-bg-subtle)',
              border: '1px solid var(--vy-border-subtle)',
              borderRadius: '6px',
              padding: '3px 8px',
              color: 'var(--vy-text-secondary)',
            }}
            title={isIndia
              ? `Today Spend: ₹${Math.round((governance?.todaySpendUSD || 0) * fxRate).toLocaleString('en-IN')} INR / Daily Cap: ₹${Math.round((governance?.maxDailySpendUSD ?? 100) * fxRate).toLocaleString('en-IN')} INR`
              : `Today Spend: $${governance?.todaySpendUSD || 0} USD / Daily Cap: $${governance?.maxDailySpendUSD || 100} USD`}
          >
            {isIndia ? (
              <span style={{ color: '#22C58B', fontWeight: '800', fontSize: '0.72rem' }}>₹</span>
            ) : (
              <DollarSign size={11} color="#10B981" />
            )}
            <span style={{ color: 'var(--vy-text-primary)', fontWeight: '600' }}>
              {isIndia
                ? `₹${Math.round((governance?.todaySpendUSD || 0) * fxRate).toLocaleString('en-IN')}`
                : `$${governance?.todaySpendUSD || 0}`}
            </span>
            <span>/</span>
            <span>
              {isIndia
                ? `₹${Math.round((governance?.maxDailySpendUSD ?? 100) * fxRate).toLocaleString('en-IN')} cap`
                : `$${governance?.maxDailySpendUSD || 100} cap`}
            </span>
          </div>

          {/* Emergency Stop / Kill Switch */}
          <button
            onClick={handleToggleEmergencyStop}
            disabled={govUpdating}
            style={{
              background: governance?.emergencyStop
                ? '#EF4444'
                : 'rgba(239, 68, 68, 0.12)',
              border: `1px solid ${governance?.emergencyStop ? '#DC2626' : 'rgba(239, 68, 68, 0.35)'}`,
              color: governance?.emergencyStop ? '#FFFFFF' : '#F87171',
              borderRadius: '6px',
              padding: '3px 8px',
              fontWeight: '700',
              cursor: govUpdating ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              boxShadow: governance?.emergencyStop ? '0 0 12px rgba(239, 68, 68, 0.6)' : 'none',
              transition: 'all 0.2s ease',
            }}
            title={governance?.emergencyStop ? 'Click to resume all AI agents' : 'Instantly freeze all AI agents & database mutations'}
          >
            <ShieldAlert size={12} />
            <span>{governance?.emergencyStop ? '🚨 FROZEN (Click to Resume)' : '🛑 Kill Switch'}</span>
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Language Selector Dropdown */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              background: 'var(--vy-accent-soft)',
              border: '1px solid var(--vy-border-accent)',
              borderRadius: '6px',
              padding: '2px 6px',
            }}
            title="Sanjaya Voice AI Language"
          >
            <Languages size={12} color='var(--vy-accent-hi)' />
            <select
              value={selectedLang}
              onChange={(e) => handleSelectLanguage(e.target.value)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--vy-accent-hi)',
                fontSize: '0.72rem',
                fontWeight: '700',
                outline: 'none',
                cursor: 'pointer',
              }}
              title="Select Voice Language"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} style={{ background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)' }}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          {/* New Thread Button */}
          <button
            onClick={handleStartNewSession}
            style={{
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              color: '#FBBF24',
              borderRadius: '6px',
              padding: '3px 8px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
            title="Archive current thread and start fresh conversation"
          >
            <Plus size={11} />
            <span>New Thread</span>
          </button>

          {/* Specialist Agent Timeline Toggle */}
          <button
            onClick={() => setIsTimelineOpen(!isTimelineOpen)}
            style={{
              background: isTimelineOpen ? 'rgba(16, 185, 129, 0.2)' : 'var(--vy-bg-subtle)',
              border: `1px solid ${isTimelineOpen ? 'rgba(16, 185, 129, 0.4)' : 'var(--vy-border-subtle)'}`,
              color: isTimelineOpen ? '#34D399' : 'var(--vy-text-secondary)',
              borderRadius: '6px',
              padding: '3px 8px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
            title="Toggle live execution timeline of 6 specialist agents"
          >
            <Activity size={11} />
            <span>Agents ({agentTimeline.length})</span>
            {isTimelineOpen ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
          </button>
        </div>
      </div>

      {/* Autonomy Level Calibration Popover */}
      {isGovModalOpen && (
        <div
          style={{
            background: 'var(--vy-bg-glass)',
            borderBottom: '1px solid var(--vy-border-accent)',
            padding: '12px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'fadeIn 0.15s ease',
            fontSize: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--vy-text-primary)', fontWeight: '700' }}>Select Workspace Autonomy Level (1-5):</span>
            <button
              onClick={() => setIsGovModalOpen(false)}
              style={{ background: 'transparent', border: 'none', color: 'var(--vy-text-secondary)', cursor: 'pointer' }}
            >
              <X size={12} />
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '6px' }}>
            {[
              { lvl: 1, name: 'L1: Observe & Advise', desc: 'Read-only mode. No mutations or spend.' },
              { lvl: 2, name: 'L2: Recommend & Stage', desc: 'Default. Drafts created; paid actions staged.' },
              { lvl: 3, name: 'L3: Bounded Autonomy', desc: 'Auto-executes within spend caps.' },
              { lvl: 4, name: 'L4: High Autonomy', desc: 'Omnichannel multi-agent velocity within caps.' },
              { lvl: 5, name: 'L5: Full Autonomous', desc: 'Maximum velocity. Strict spend limits enforced.' },
            ].map((opt) => (
              <button
                key={opt.lvl}
                onClick={() => handleUpdateAutonomyLevel(opt.lvl)}
                disabled={govUpdating}
                style={{
                  background: (governance?.autonomyLevel === opt.lvl) ? 'var(--vy-border-accent)' : 'var(--vy-bg-subtle)',
                  border: `1px solid ${(governance?.autonomyLevel === opt.lvl) ? 'var(--vy-accent-primary)' : 'var(--vy-border-subtle)'}`,
                  color: (governance?.autonomyLevel === opt.lvl) ? 'var(--vy-accent-hi)' : 'var(--vy-text-secondary)',
                  borderRadius: '6px',
                  padding: '6px 8px',
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                <strong style={{ fontSize: '0.72rem' }}>{opt.name}</strong>
                <span style={{ fontSize: '0.65rem', color: 'var(--vy-text-secondary)' }}>{opt.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Specialist Agent Execution Timeline Drawer */}
      {isTimelineOpen && (
        <div
          style={{
            maxHeight: '160px',
            overflowY: 'auto',
            background: 'var(--vy-bg-glass)',
            borderBottom: '1px solid var(--vy-border-subtle)',
            padding: '10px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            fontSize: '0.72rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'var(--vy-text-secondary)', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase' }}>
            <span>Live Specialist Agent Activity Feed</span>
            <span>{agentTimeline.length} Recent Tasks</span>
          </div>
          {agentTimeline.length === 0 ? (
            <div style={{ color: 'var(--vy-text-tertiary)', fontStyle: 'italic', padding: '6px 0' }}>
              No specialist actions executed yet. Instruct Sanjaya to dispatch Alexander, Ethan, Sarah, Maya, Marcus, or Chloe.
            </div>
          ) : (
            agentTimeline.map((item, idx) => (
              <div
                key={item._id || idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '6px 10px',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  borderRadius: '6px',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                  <span
                    style={{
                      fontSize: '0.62rem',
                      fontWeight: '800',
                      padding: '1px 6px',
                      borderRadius: '4px',
                      background: 'var(--vy-accent-soft)',
                      color: 'var(--vy-accent-hi)',
                      flexShrink: 0,
                    }}
                  >
                    {item.agentRole || 'SPECIALIST'}
                  </span>
                  <span style={{ color: 'var(--vy-text-primary)', fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.actionTitle}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <span style={{ color: '#10B981', fontSize: '0.65rem' }}>✓ {item.status || 'COMPLETED'}</span>
                  <span style={{ color: 'var(--vy-text-tertiary)', fontSize: '0.62rem' }}>
                    {item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

        
      {/* 2-Pane War Room for expanded mode, Single Column for Side HUD, or Holographic Voice */}
      {isHolographic ? (
        renderHolographicMode()
      ) : !isCoPilot ? (
        <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
          {/* Left 34% Command Board */}
          <div
            style={{
              width: '34%',
              minWidth: '320px',
              maxWidth: '380px',
              borderRight: '1px solid var(--vy-border-subtle)',
              background: 'rgba(12, 12, 15, 0.85)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              padding: '16px',
              overflowY: 'auto',
            }}
          >
            {/* 1. DivyaDrishtiCore3D state orb */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                padding: '18px 12px',
                borderRadius: '12px',
                background: 'var(--vy-bg-glass)',
                border: '1px solid var(--vy-border-accent)',
                textAlign: 'center',
              }}
            >
              <div style={{ width: '80px', height: '80px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <DivyaDrishtiCore3D
                  size={80}
                  state={processing ? 'thinking' : (isListening ? 'listening' : (isSpeaking ? 'executing' : 'idle'))}
                  onClick={handleToggleListening}
                />
              </div>
              <div style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--vy-accent-hi)', marginTop: '10px', letterSpacing: '0.04em' }}>
                {processing ? 'SYNTHESIZING DIRECTIVES...' : (isListening ? 'SOVEREIGN EAR ACTIVE...' : (isSpeaking ? 'VOICE SYNTHESIS ACTIVE...' : 'DIVYA DRISHTI IDLE'))}
              </div>
              <div style={{ fontSize: '0.68rem', color: 'var(--vy-text-secondary)', marginTop: '3px' }}>
                {isListening ? 'Listening via browser audio channel' : 'Click orb to speak directive'}
              </div>
            </div>

            {/* 2. Native Wallet Runway Card */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '10px',
                background: 'var(--vy-bg-glass)',
                border: '1px solid var(--vy-border-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
            {(() => {
              const realBalUSD = governance?.walletBalanceUSD !== undefined && governance?.walletBalanceUSD !== null
                ? Number(governance.walletBalanceUSD)
                : Number(walletBalance ?? 0);
              const dailyCapUSD = Number(governance?.maxDailySpendUSD ?? 100);
              const isFunded = realBalUSD > 0.01;
              const estDays = isFunded ? Math.max(1, Math.floor(realBalUSD / Math.max(governance?.todaySpendUSD || 0, 5))) : 0;
              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--vy-text-secondary)', textTransform: 'uppercase' }}>Growth Wallet Runway</span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        fontWeight: '700',
                        color: isFunded ? '#22C58B' : '#F59E0B',
                        background: isFunded ? 'rgba(34, 197, 139, 0.12)' : 'rgba(245, 158, 11, 0.14)',
                        padding: '2px 6px',
                        borderRadius: '4px',
                      }}
                    >
                      {isFunded ? 'Funded' : 'Empty • Top Up'}
                    </span>
                  </div>
                  <div style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                    {isIndia
                      ? `₹${Math.round(realBalUSD * fxRate).toLocaleString('en-IN')}`
                      : `$${realBalUSD.toFixed(2)}`}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)' }}>
                    {isIndia
                      ? `₹${Math.round(dailyCapUSD * fxRate).toLocaleString('en-IN')} daily cap • ${isFunded ? `~${estDays}d est. runway` : '0d runway (Top up for paid calls/ads)'}`
                      : `$${dailyCapUSD} daily cap • ${isFunded ? `~${estDays}d est. runway` : '0d runway (Top up for paid calls/ads)'}`}
                  </div>
                </>
              );
            })()}
              <button
                onClick={onOpenAddFundsModal}
                style={{
                  marginTop: '4px',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  background: 'var(--vy-accent-soft)',
                  border: '1px solid var(--vy-border-accent)',
                  color: 'var(--vy-accent-hi)',
                  fontSize: '0.72rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                }}
              >
                + Add Operating Funds
              </button>
            </div>

            {/* 3. Proactive Briefs List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--vy-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Active Briefs ({proactiveBriefCards.length})
              </div>
              {proactiveBriefCards.length === 0 ? (
                <div style={{ fontSize: '0.72rem', color: '#71717A', fontStyle: 'italic', padding: '6px 0' }}>
                  All systems optimal. Zero urgent bottlenecks.
                </div>
              ) : (
                proactiveBriefCards.map((card, idx) => {
                  const urgencyColor = card.urgency === 'HIGH' ? '#EF4444' : (card.urgency === 'MEDIUM' ? '#F59E0B' : '#10B981');
                  return (
                    <button
                      key={idx}
                      onClick={() => handleExecuteCommand(card.command)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        background: 'var(--vy-bg-glass)',
                        border: '1px solid var(--vy-border-subtle)',
                        color: 'var(--vy-text-primary)',
                        fontSize: '0.72rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'border-color 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--vy-accent-primary)')}
                      onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--vy-border-subtle)')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: urgencyColor, flexShrink: 0 }} />
                        <span style={{ fontWeight: '600', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{card.title}</span>
                      </div>
                      {(card.metricLabel || card.actionLabel) ? (
                        <span style={{ fontSize: '0.65rem', color: 'var(--vy-accent-primary)', flexShrink: 0, marginLeft: '6px' }}>({card.metricLabel || card.actionLabel})</span>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            {/* 4. Workspace KPI Snapshot */}
            <div
              style={{
                marginTop: 'auto',
                padding: '12px',
                borderRadius: '10px',
                background: 'var(--vy-bg-glass)',
                border: '1px solid var(--vy-border-subtle)',
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px',
              }}
            >
              <div>
                <div style={{ fontSize: '0.62rem', color: '#71717A', textTransform: 'uppercase' }}>AI SDR</div>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>Sarah • Ready</div>
              </div>
              <div>
                <div style={{ fontSize: '0.62rem', color: '#71717A', textTransform: 'uppercase' }}>Voice AI</div>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-text-primary)' }}>Maya • Sub-800ms</div>
              </div>
              <div>
                <div style={{ fontSize: '0.62rem', color: '#71717A', textTransform: 'uppercase' }}>Autonomy</div>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--vy-accent-hi)' }}>L{governance?.autonomyLevel || 2} Bounded</div>
              </div>
              <div>
                <div style={{ fontSize: '0.62rem', color: '#71717A', textTransform: 'uppercase' }}>Region</div>
                <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#22C58B' }}>{isIndia ? 'IN • ₹' : 'GLOBAL • $'}</div>
              </div>
            </div>
          </div>

          {/* Right 66% Co-Founder Desk */}
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
              background: 'var(--vy-bg-glass)',
              overflow: 'hidden',
            }}
          >
            {/* Conversation / Execution Feed */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* Active Maya Speaking Live Animation */}
          {isSpeaking && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 18px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, rgba(16, 185, 129, 0.12) 100%)',
                border: '1px solid var(--vy-border-accent)',
                boxShadow: '0 0 25px var(--vy-border-accent)',
                marginBottom: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    position: 'relative',
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, #10B981 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 15px var(--vy-border-accent)',
                  }}
                >
                  <Bot size={20} color='var(--vy-bg-canvas)' />
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '-2px',
                      right: '-2px',
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: '#10B981',
                      border: '2px solid #060a17',
                    }}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      Maya Vance • Speaking Live
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        fontWeight: '700',
                        color: '#10B981',
                        background: 'rgba(16, 185, 129, 0.15)',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                      }}
                    >
                      Active Voice
                    </span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-accent-hi)', marginTop: '2px' }}>
                    Sub-800ms Voice Synthesis • Addressing Directive
                  </div>
                </div>
              </div>

              {/* Reactive Soundwave Animation */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                {[14, 28, 20, 36, 24, 16, 32, 18].map((h, i) => (
                  <div
                    key={i}
                    style={{
                      width: '3px',
                      height: `${h}px`,
                      borderRadius: '3px',
                      background: i % 2 === 0 ? 'var(--vy-accent-primary)' : '#10B981',
                      transition: 'height 0.15s ease',
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {responseLog.map((item) => (
            <div
              key={item.id}
              style={{
                alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: item.role === 'user' ? '80%' : '90%',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: '700',
                    color: item.role === 'user' ? 'var(--vy-accent-hi)' : '#F59E0B',
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                  }}
                >
                  {item.role === 'user' ? 'You (Voice Command)' : 'Sanjaya AI'}
                </span>
                <span style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)' }}>{item.timestamp}</span>
              </div>

              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: item.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background:
                    item.role === 'user'
                      ? 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)'
                      : 'var(--vy-bg-glass)',
                  border:
                    item.role === 'user'
                      ? '1px solid var(--vy-border-accent)'
                      : '1px solid rgba(245, 158, 11, 0.25)',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.88rem',
                  lineHeight: '1.55',
                  boxShadow:
                    item.role === 'user'
                      ? '0 4px 15px var(--vy-accent-soft)'
                      : '0 4px 20px rgba(0, 0, 0, 0.4)',
                }}
              >
                {item.title && item.role === 'sanjaya' && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '8px',
                      paddingBottom: '8px',
                      borderBottom: '1px solid var(--vy-border-subtle)',
                    }}
                  >
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: '6px',
                        background: 'rgba(245, 158, 11, 0.15)',
                        color: '#FBBF24',
                        fontSize: '0.72rem',
                        fontWeight: '700',
                      }}
                    >
                      {item.title}
                    </span>
                    {item.llmTelemetry && item.llmTelemetry.liveLlm === false && (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: 'rgba(239, 68, 68, 0.2)',
                          color: '#FCA5A5',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        ⚠️ Live LLM Offline
                      </span>
                    )}
                    {item.llmTelemetry && item.llmTelemetry.liveLlm !== false && (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: 'var(--vy-accent-soft)',
                          color: 'var(--vy-accent-hi)',
                          border: '1px solid var(--vy-border-accent)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        ⚡ {item.llmTelemetry.model || 'gemini'} • {item.llmTelemetry.latencyMs || 0}ms
                      </span>
                    )}
                    {item.action && item.action !== 'ERROR' && item.action !== 'EXECUTING' && item.title !== 'Perception Obscured' && item.title !== 'Communication Disrupted' && item.title !== 'Authorization Rejected' && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          color: '#34D399',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <CheckCircle2 size={12} /> Auto-Executed
                      </span>
                    )}
                  </div>
                )}
                {item.role === 'sanjaya' ? (
                  <SafeMarkdownRenderer text={item.message} />
                ) : (
                  <div style={{ whiteSpace: 'pre-line' }}>{item.message}</div>
                )}

                {/* Structured metrics summary card if available */}
                
                {/* Generated Media Assets Card (WP-05.5) */}
                {item.generatedAssets && item.generatedAssets.length > 0 && (
                  <div
                    style={{
                      marginTop: '12px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-accent)',
                      borderRadius: '12px',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#A5B4FC', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Sparkles size={14} /> Generated Media Assets ({item.generatedAssets.length})
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                      {item.generatedAssets.map((asset, aIdx) => (
                        <div key={aIdx} style={{ borderRadius: '8px', overflow: 'hidden', background: '#000000', border: '1px solid var(--vy-border-subtle)' }}>
                          {asset.assetType === 'VIDEO' ? (
                            <video src={asset.url} controls style={{ width: '100%', maxHeight: '120px', display: 'block' }} />
                          ) : asset.assetType === 'AUDIO' ? (
                            <div style={{ padding: '8px' }}>
                              <audio src={asset.url} controls style={{ width: '100%' }} />
                            </div>
                          ) : (
                            <img src={asset.url} alt="Generated visual" style={{ width: '100%', height: '100px', objectFit: 'cover', display: 'block' }} />
                          )}
                          <div style={{ padding: '6px', fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>
                            <div style={{ fontWeight: '700' }}>{asset.provider || 'AI'} • {asset.aspectRatio || '1:1'}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {item.authorizationCard && (
                  <div
                    style={{
                      marginTop: '12px',
                      background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-bg-glass) 100%)',
                      border: '1px solid var(--vy-border-accent)',
                      borderRadius: '12px',
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>
                        💳 FINANCIAL AUTHORIZATION REQUIRED
                      </span>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>
                        Cost: {isIndia
                          ? `₹${Math.round(item.authorizationCard.costUSD * fxRate).toLocaleString('en-IN')} INR`
                          : `$${item.authorizationCard.costUSD.toFixed(2)} USD`}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--vy-text-primary)', fontWeight: '700', marginBottom: '4px' }}>
                      {item.authorizationCard.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '10px' }}>
                      {item.authorizationCard.description}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'rgba(0, 0, 0, 0.35)',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        fontSize: '0.72rem',
                        color: 'var(--vy-text-secondary)',
                        marginBottom: '12px',
                      }}
                    >
                      <span>Wallet Balance: <strong>{isIndia
                        ? `₹${Math.round(item.authorizationCard.currentBalanceUSD * fxRate).toLocaleString('en-IN')}`
                        : `$${item.authorizationCard.currentBalanceUSD.toFixed(2)}`}</strong></span>
                      <span>➔</span>
                      <span>After Debit: <strong style={{ color: '#22C58B' }}>{isIndia
                        ? `₹${Math.round(item.authorizationCard.balanceAfterUSD * fxRate).toLocaleString('en-IN')}`
                        : `$${item.authorizationCard.balanceAfterUSD.toFixed(2)}`}</strong></span>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        onClick={() => handleAuthorizeAction(item.actionId || item.authorizationCard?.actionId, item.idempotencyKey)}
                        disabled={processing}
                        style={{
                          flex: 1,
                          padding: '9px',
                          borderRadius: '8px',
                          background: 'var(--vy-cta-gradient)',
                          border: 'none',
                          color: 'var(--vy-on-accent)',
                          fontWeight: '800',
                          fontSize: '0.78rem',
                          cursor: processing ? 'not-allowed' : 'pointer',
                          opacity: processing ? 0.7 : 1,
                        }}
                      >
                        ✅ Authorize {isIndia
                          ? `₹${Math.round(item.authorizationCard.costUSD * fxRate).toLocaleString('en-IN')}`
                          : `$${item.authorizationCard.costUSD.toFixed(2)}`} & Launch
                      </button>
                      <button
                        onClick={() => {
                          setResponseLog(prev => prev.filter(msg => msg.id !== item.id));
                        }}
                        style={{
                          padding: '9px 14px',
                          borderRadius: '8px',
                          background: 'var(--vy-border-subtle)',
                          border: '1px solid var(--vy-border-subtle)',
                          color: 'var(--vy-text-secondary)',
                          fontWeight: '700',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {item.executedTask && (
                  <div
                    style={{
                      marginTop: '12px',
                      background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, rgba(16, 185, 129, 0.08) 100%)',
                      border: '1px solid var(--vy-border-accent)',
                      borderRadius: '12px',
                      padding: '14px 16px',
                      boxShadow: '0 4px 20px var(--vy-accent-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--vy-accent-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981', display: 'inline-block', boxShadow: '0 0 8px #10B981' }} />
                        ⚡ JARVIS EXECUTION RECEIPT
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: '700', padding: '2px 8px', borderRadius: '6px', background: 'var(--vy-accent-soft)', color: 'var(--vy-accent-hi)' }}>
                        {item.executedTask.agentName} • {item.executedTask.agentRole}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.85rem', color: 'var(--vy-text-primary)', fontWeight: '800', marginBottom: '4px' }}>
                      {item.executedTask.title}
                    </div>

                    <div style={{ fontSize: '0.76rem', color: 'var(--vy-text-secondary)', marginBottom: '10px', lineHeight: 1.4 }}>
                      {item.executedTask.summary}
                    </div>

                    {item.executedTask.metrics && (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '8px',
                          background: 'rgba(0, 0, 0, 0.3)',
                          padding: '8px 12px',
                          borderRadius: '8px',
                          marginBottom: '12px',
                        }}
                      >
                        {Object.entries(item.executedTask.metrics).map(([key, val]) => (
                          <div key={key} style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)' }}>
                            <span style={{ color: 'var(--vy-text-tertiary)' }}>{key}: </span>
                            <strong style={{ color: typeof val === 'boolean' && val ? '#10B981' : 'var(--vy-text-primary)' }}>
                              {String(val)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        onClick={() => {
                          if (item.executedTask.targetTab && onNavigateTab) {
                            onNavigateTab(item.executedTask.targetTab);
                            onClose();
                          }
                        }}
                        style={{
                          padding: '7px 14px',
                          borderRadius: '8px',
                          background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, #10B981 100%)',
                          border: 'none',
                          color: '#030712',
                          fontWeight: '800',
                          fontSize: '0.75rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span>Open in Dashboard</span>
                        <span>→</span>
                      </button>
                    </div>
                  </div>
                )}

                {item.authorized && (
                  <div
                    style={{
                      marginTop: '8px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: 'rgba(16, 185, 129, 0.15)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      color: '#34D399',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <CheckCircle2 size={14} /> Action Authorized & Dispatched
                  </div>
                )}



                {/* Interactive Clickable Recommended Action Pills */}
                {item.recommendedActions && item.recommendedActions.length > 0 && (
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: '800', color: 'var(--vy-text-secondary)', letterSpacing: '0.04em' }}>
                      RECOMMENDED ACTIONS:
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {item.recommendedActions.map((act, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleExecuteCommand(act.command)}
                          style={{
                            background: 'var(--vy-accent-soft)',
                            border: '1px solid var(--vy-border-accent)',
                            color: '#67E8F9',
                            borderRadius: '16px',
                            padding: '4px 10px',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--vy-border-accent)';
                            e.currentTarget.style.transform = 'translateY(-1px)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'var(--vy-accent-soft)';
                            e.currentTarget.style.transform = 'translateY(0)';
                          }}
                        >
                          <span>{act.label}</span>
                          <ArrowRight size={11} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Processing Indicator */}
          {processing && (
            <div
              style={{
                alignSelf: 'flex-start',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 18px',
                borderRadius: '14px',
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                color: '#FBBF24',
                fontSize: '0.85rem',
              }}
            >
              <div
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  border: '2px solid rgba(245, 158, 11, 0.3)',
                  borderTopColor: '#F59E0B',
                  animation: 'spin 0.8s linear infinite',
                }}
              />
              <span>Sanjaya is synthesizing strategic directive & orchestrating autonomous agents...</span>
            </div>
          )}

          {activeGenerativeUi && renderGenerativeUiCard(activeGenerativeUi)}
          <div ref={logEndRef} />
        </div>

        {/* Suggestion Chips */}
        <div
          style={{
            padding: '8px 20px',
            background: 'rgba(12, 12, 15, 0.95)',
            borderTop: '1px solid var(--vy-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>Try saying:</span>
          {quickCommands.map((item, idx) => {
            const displayLabel = typeof item === 'string'
              ? item
              : (typeof item?.label === 'string' ? item.label : (item?.text || item?.command || ''));
            const commandStr = typeof item === 'string'
              ? item
              : (item?.cmd || item?.command || item?.text || displayLabel);
            if (!displayLabel) return null;
            return (
              <button
                key={idx}
                onClick={() => handleExecuteCommand(typeof commandStr === 'string' ? commandStr : String(commandStr))}
                disabled={processing}
                style={{
                  padding: '4px 10px',
                  borderRadius: '20px',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#F59E0B';
                  e.currentTarget.style.color = '#FBBF24';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--vy-border-subtle)';
                  e.currentTarget.style.color = 'var(--vy-text-secondary)';
                }}
              >
                {displayLabel}
              </button>
            );
          })}
        </div>

        {/* Voice Control & Input Bar */}
        <div
          style={{
            padding: '16px 24px',
            background: 'var(--vy-bg-glass)',
            borderTop: '1px solid rgba(245, 158, 11, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {/* Active Listening Visualizer Bar */}
          {isListening && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px',
                borderRadius: '10px',
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
              }}
            >
              <span style={{ fontSize: '0.75rem', color: '#FBBF24', fontWeight: '700', marginRight: '8px' }}>
                Listening to your divine command...
              </span>
              {audioWaves.map((h, i) => (
                <div
                  key={i}
                  style={{
                    width: '4px',
                    height: `${Math.max(6, (h / 100) * 26)}px`,
                    borderRadius: '2px',
                    background: i % 2 === 0 ? '#F59E0B' : 'var(--vy-accent-primary)',
                    transition: 'height 0.1s ease',
                  }}
                />
              ))}
              <span
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--vy-text-secondary)',
                  fontStyle: 'italic',
                  marginLeft: '8px',
                  maxWidth: '300px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {interimTranscript || 'Speak naturally...'}
              </span>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Primary Voice Mic Trigger Orb */}
            <button
              onClick={handleToggleListening}
              disabled={processing}
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '50%',
                background: isListening
                  ? 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)'
                  : 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                border: 'none',
                color: 'var(--vy-text-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: isListening
                  ? '0 0 25px rgba(239, 68, 68, 0.7)'
                  : '0 0 20px rgba(245, 158, 11, 0.5)',
                transition: 'all 0.2s',
                flexShrink: 0,
              }}
              title={isListening ? 'Click to stop listening' : 'Click to speak to Sanjaya'}
            >
              {isListening ? <MicOff size={24} /> : <Mic size={24} />}
            </button>

            {/* Text Input Fallback */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                background: 'var(--vy-bg-input)',
                borderRadius: '12px',
                border: '1px solid var(--vy-border-subtle)',
                padding: '4px 14px',
              }}
            >
              <input
                ref={inputRef}
                type="text"
                placeholder={
                  isListening
                    ? interimTranscript || 'Listening...'
                    : 'Speak via microphone or type your voice command (e.g. "Find 10 leads")...'
                }
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleExecuteCommand(transcript);
                  }
                }}
                disabled={processing || isListening}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.88rem',
                  outline: 'none',
                  padding: '8px 0',
                }}
              />
              <button
                onClick={() => handleExecuteCommand(transcript)}
                disabled={processing || !transcript.trim()}
                style={{
                  background: 'none',
                  border: 'none',
                  color: transcript.trim() ? '#F59E0B' : 'var(--vy-text-tertiary)',
                  cursor: transcript.trim() ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '4px',
                }}
              >
                <Send size={18} />
              </button>
            </div>
          </div>
        </div>
          </div>
        </div>
      ) : (
        <>
          {/* Conversation / Execution Feed */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {/* Active Maya Speaking Live Animation */}
          {isSpeaking && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 18px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, rgba(16, 185, 129, 0.12) 100%)',
                border: '1px solid var(--vy-border-accent)',
                boxShadow: '0 0 25px var(--vy-border-accent)',
                marginBottom: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div
                  style={{
                    position: 'relative',
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, #10B981 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 15px var(--vy-border-accent)',
                  }}
                >
                  <Bot size={20} color='var(--vy-bg-canvas)' />
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '-2px',
                      right: '-2px',
                      width: '10px',
                      height: '10px',
                      borderRadius: '50%',
                      background: '#10B981',
                      border: '2px solid #060a17',
                    }}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--vy-text-primary)' }}>
                      Maya Vance • Speaking Live
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        fontWeight: '700',
                        color: '#10B981',
                        background: 'rgba(16, 185, 129, 0.15)',
                        padding: '1px 6px',
                        borderRadius: '4px',
                        border: '1px solid rgba(16, 185, 129, 0.3)',
                      }}
                    >
                      Active Voice
                    </span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--vy-accent-hi)', marginTop: '2px' }}>
                    Sub-800ms Voice Synthesis • Addressing Directive
                  </div>
                </div>
              </div>

              {/* Reactive Soundwave Animation */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                {[14, 28, 20, 36, 24, 16, 32, 18].map((h, i) => (
                  <div
                    key={i}
                    style={{
                      width: '3px',
                      height: `${h}px`,
                      borderRadius: '3px',
                      background: i % 2 === 0 ? 'var(--vy-accent-primary)' : '#10B981',
                      transition: 'height 0.15s ease',
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {responseLog.map((item) => (
            <div
              key={item.id}
              style={{
                alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: item.role === 'user' ? '80%' : '90%',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: '700',
                    color: item.role === 'user' ? 'var(--vy-accent-hi)' : '#F59E0B',
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                  }}
                >
                  {item.role === 'user' ? 'You (Voice Command)' : 'Sanjaya AI'}
                </span>
                <span style={{ fontSize: '0.65rem', color: 'var(--vy-text-tertiary)' }}>{item.timestamp}</span>
              </div>

              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: item.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background:
                    item.role === 'user'
                      ? 'linear-gradient(135deg, var(--vy-accent-primary) 0%, var(--vy-accent-deep) 100%)'
                      : 'var(--vy-bg-glass)',
                  border:
                    item.role === 'user'
                      ? '1px solid var(--vy-border-accent)'
                      : '1px solid rgba(245, 158, 11, 0.25)',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.88rem',
                  lineHeight: '1.55',
                  boxShadow:
                    item.role === 'user'
                      ? '0 4px 15px var(--vy-accent-soft)'
                      : '0 4px 20px rgba(0, 0, 0, 0.4)',
                }}
              >
                {item.title && item.role === 'sanjaya' && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      marginBottom: '8px',
                      paddingBottom: '8px',
                      borderBottom: '1px solid var(--vy-border-subtle)',
                    }}
                  >
                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: '6px',
                        background: 'rgba(245, 158, 11, 0.15)',
                        color: '#FBBF24',
                        fontSize: '0.72rem',
                        fontWeight: '700',
                      }}
                    >
                      {item.title}
                    </span>
                    {item.llmTelemetry && item.llmTelemetry.liveLlm === false && (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: 'rgba(239, 68, 68, 0.2)',
                          color: '#FCA5A5',
                          border: '1px solid rgba(239, 68, 68, 0.35)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        ⚠️ Live LLM Offline
                      </span>
                    )}
                    {item.llmTelemetry && item.llmTelemetry.liveLlm !== false && (
                      <span
                        style={{
                          fontSize: '0.68rem',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          background: 'var(--vy-accent-soft)',
                          color: 'var(--vy-accent-hi)',
                          border: '1px solid var(--vy-border-accent)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        ⚡ {item.llmTelemetry.model || 'gemini'} • {item.llmTelemetry.latencyMs || 0}ms
                      </span>
                    )}
                    {item.action && item.action !== 'ERROR' && item.action !== 'EXECUTING' && item.title !== 'Perception Obscured' && item.title !== 'Communication Disrupted' && item.title !== 'Authorization Rejected' && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          color: '#34D399',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <CheckCircle2 size={12} /> Auto-Executed
                      </span>
                    )}
                  </div>
                )}
                {item.role === 'sanjaya' ? (
                  <SafeMarkdownRenderer text={item.message} />
                ) : (
                  <div style={{ whiteSpace: 'pre-line' }}>{item.message}</div>
                )}

                {/* Structured metrics summary card if available */}
                
                {/* Generated Media Assets Card (WP-05.5) */}
                {item.generatedAssets && item.generatedAssets.length > 0 && (
                  <div
                    style={{
                      marginTop: '12px',
                      background: 'var(--vy-bg-glass)',
                      border: '1px solid var(--vy-border-accent)',
                      borderRadius: '12px',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#A5B4FC', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Sparkles size={14} /> Generated Media Assets ({item.generatedAssets.length})
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                      {item.generatedAssets.map((asset, aIdx) => (
                        <div key={aIdx} style={{ borderRadius: '8px', overflow: 'hidden', background: '#000000', border: '1px solid var(--vy-border-subtle)' }}>
                          {asset.assetType === 'VIDEO' ? (
                            <video src={asset.url} controls style={{ width: '100%', maxHeight: '120px', display: 'block' }} />
                          ) : asset.assetType === 'AUDIO' ? (
                            <div style={{ padding: '8px' }}>
                              <audio src={asset.url} controls style={{ width: '100%' }} />
                            </div>
                          ) : (
                            <img src={asset.url} alt="Generated visual" style={{ width: '100%', height: '100px', objectFit: 'cover', display: 'block' }} />
                          )}
                          <div style={{ padding: '6px', fontSize: '0.68rem', color: 'var(--vy-text-secondary)' }}>
                            <div style={{ fontWeight: '700' }}>{asset.provider || 'AI'} • {asset.aspectRatio || '1:1'}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {item.authorizationCard && (
                  <div
                    style={{
                      marginTop: '12px',
                      background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, var(--vy-bg-glass) 100%)',
                      border: '1px solid var(--vy-border-accent)',
                      borderRadius: '12px',
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>
                        💳 FINANCIAL AUTHORIZATION REQUIRED
                      </span>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--vy-accent-hi)' }}>
                        Cost: {isIndia
                          ? `₹${Math.round(item.authorizationCard.costUSD * fxRate).toLocaleString('en-IN')} INR`
                          : `$${item.authorizationCard.costUSD.toFixed(2)} USD`}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--vy-text-primary)', fontWeight: '700', marginBottom: '4px' }}>
                      {item.authorizationCard.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--vy-text-secondary)', marginBottom: '10px' }}>
                      {item.authorizationCard.description}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'rgba(0, 0, 0, 0.35)',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        fontSize: '0.72rem',
                        color: 'var(--vy-text-secondary)',
                        marginBottom: '12px',
                      }}
                    >
                      <span>Wallet Balance: <strong>{isIndia
                        ? `₹${Math.round(item.authorizationCard.currentBalanceUSD * fxRate).toLocaleString('en-IN')}`
                        : `$${item.authorizationCard.currentBalanceUSD.toFixed(2)}`}</strong></span>
                      <span>➔</span>
                      <span>After Debit: <strong style={{ color: '#22C58B' }}>{isIndia
                        ? `₹${Math.round(item.authorizationCard.balanceAfterUSD * fxRate).toLocaleString('en-IN')}`
                        : `$${item.authorizationCard.balanceAfterUSD.toFixed(2)}`}</strong></span>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        onClick={() => handleAuthorizeAction(item.actionId || item.authorizationCard?.actionId, item.idempotencyKey)}
                        disabled={processing}
                        style={{
                          flex: 1,
                          padding: '9px',
                          borderRadius: '8px',
                          background: 'var(--vy-cta-gradient)',
                          border: 'none',
                          color: 'var(--vy-on-accent)',
                          fontWeight: '800',
                          fontSize: '0.78rem',
                          cursor: processing ? 'not-allowed' : 'pointer',
                          opacity: processing ? 0.7 : 1,
                        }}
                      >
                        ✅ Authorize {isIndia
                          ? `₹${Math.round(item.authorizationCard.costUSD * fxRate).toLocaleString('en-IN')}`
                          : `$${item.authorizationCard.costUSD.toFixed(2)}`} & Launch
                      </button>
                      <button
                        onClick={() => {
                          setResponseLog(prev => prev.filter(msg => msg.id !== item.id));
                        }}
                        style={{
                          padding: '9px 14px',
                          borderRadius: '8px',
                          background: 'var(--vy-border-subtle)',
                          border: '1px solid var(--vy-border-subtle)',
                          color: 'var(--vy-text-secondary)',
                          fontWeight: '700',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {item.executedTask && (
                  <div
                    style={{
                      marginTop: '12px',
                      background: 'linear-gradient(135deg, var(--vy-accent-soft) 0%, rgba(16, 185, 129, 0.08) 100%)',
                      border: '1px solid var(--vy-border-accent)',
                      borderRadius: '12px',
                      padding: '14px 16px',
                      boxShadow: '0 4px 20px var(--vy-accent-soft)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--vy-accent-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981', display: 'inline-block', boxShadow: '0 0 8px #10B981' }} />
                        ⚡ JARVIS EXECUTION RECEIPT
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: '700', padding: '2px 8px', borderRadius: '6px', background: 'var(--vy-accent-soft)', color: 'var(--vy-accent-hi)' }}>
                        {item.executedTask.agentName} • {item.executedTask.agentRole}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.85rem', color: 'var(--vy-text-primary)', fontWeight: '800', marginBottom: '4px' }}>
                      {item.executedTask.title}
                    </div>

                    <div style={{ fontSize: '0.76rem', color: 'var(--vy-text-secondary)', marginBottom: '10px', lineHeight: 1.4 }}>
                      {item.executedTask.summary}
                    </div>

                    {item.executedTask.metrics && (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '8px',
                          background: 'rgba(0, 0, 0, 0.3)',
                          padding: '8px 12px',
                          borderRadius: '8px',
                          marginBottom: '12px',
                        }}
                      >
                        {Object.entries(item.executedTask.metrics).map(([key, val]) => (
                          <div key={key} style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)' }}>
                            <span style={{ color: 'var(--vy-text-tertiary)' }}>{key}: </span>
                            <strong style={{ color: typeof val === 'boolean' && val ? '#10B981' : 'var(--vy-text-primary)' }}>
                              {String(val)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        onClick={() => {
                          if (item.executedTask.targetTab && onNavigateTab) {
                            onNavigateTab(item.executedTask.targetTab);
                            onClose();
                          }
                        }}
                        style={{
                          padding: '7px 14px',
                          borderRadius: '8px',
                          background: 'linear-gradient(135deg, var(--vy-accent-primary) 0%, #10B981 100%)',
                          border: 'none',
                          color: '#030712',
                          fontWeight: '800',
                          fontSize: '0.75rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                      >
                        <span>Open in Dashboard</span>
                        <span>→</span>
                      </button>
                    </div>
                  </div>
                )}

                {item.authorized && (
                  <div
                    style={{
                      marginTop: '8px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: 'rgba(16, 185, 129, 0.15)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      color: '#34D399',
                      fontSize: '0.75rem',
                      fontWeight: '700',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <CheckCircle2 size={14} /> Action Authorized & Dispatched
                  </div>
                )}



                {/* Interactive Clickable Recommended Action Pills */}
                {item.recommendedActions && item.recommendedActions.length > 0 && (
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: '800', color: 'var(--vy-text-secondary)', letterSpacing: '0.04em' }}>
                      RECOMMENDED ACTIONS:
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {item.recommendedActions.map((act, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleExecuteCommand(act.command)}
                          style={{
                            background: 'var(--vy-accent-soft)',
                            border: '1px solid var(--vy-border-accent)',
                            color: '#67E8F9',
                            borderRadius: '16px',
                            padding: '4px 10px',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            transition: 'all 0.15s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = 'var(--vy-border-accent)';
                            e.currentTarget.style.transform = 'translateY(-1px)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'var(--vy-accent-soft)';
                            e.currentTarget.style.transform = 'translateY(0)';
                          }}
                        >
                          <span>{act.label}</span>
                          <ArrowRight size={11} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Processing Indicator */}
          {processing && (
            <div
              style={{
                alignSelf: 'flex-start',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 18px',
                borderRadius: '14px',
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                color: '#FBBF24',
                fontSize: '0.85rem',
              }}
            >
              <div
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  border: '2px solid rgba(245, 158, 11, 0.3)',
                  borderTopColor: '#F59E0B',
                  animation: 'spin 0.8s linear infinite',
                }}
              />
              <span>Sanjaya is synthesizing strategic directive & orchestrating autonomous agents...</span>
            </div>
          )}

          {activeGenerativeUi && renderGenerativeUiCard(activeGenerativeUi)}
          <div ref={logEndRef} />
        </div>

        {/* Suggestion Chips */}
        <div
          style={{
            padding: '8px 20px',
            background: 'rgba(12, 12, 15, 0.95)',
            borderTop: '1px solid var(--vy-border-subtle)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ fontSize: '0.7rem', color: 'var(--vy-text-secondary)', fontWeight: '700' }}>Try saying:</span>
          {quickCommands.map((item, idx) => {
            const displayLabel = typeof item === 'string'
              ? item
              : (typeof item?.label === 'string' ? item.label : (item?.text || item?.command || ''));
            const commandStr = typeof item === 'string'
              ? item
              : (item?.cmd || item?.command || item?.text || displayLabel);
            if (!displayLabel) return null;
            return (
              <button
                key={idx}
                onClick={() => handleExecuteCommand(typeof commandStr === 'string' ? commandStr : String(commandStr))}
                disabled={processing}
                style={{
                  padding: '4px 10px',
                  borderRadius: '20px',
                  background: 'var(--vy-bg-subtle)',
                  border: '1px solid var(--vy-border-subtle)',
                  color: 'var(--vy-text-secondary)',
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#F59E0B';
                  e.currentTarget.style.color = '#FBBF24';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'var(--vy-border-subtle)';
                  e.currentTarget.style.color = 'var(--vy-text-secondary)';
                }}
              >
                {displayLabel}
              </button>
            );
          })}
        </div>

        {/* Voice Control & Input Bar */}
        <div
          style={{
            padding: '16px 24px',
            background: 'var(--vy-bg-glass)',
            borderTop: '1px solid rgba(245, 158, 11, 0.2)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {/* Active Listening Visualizer Bar */}
          {isListening && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '8px',
                borderRadius: '10px',
                background: 'rgba(245, 158, 11, 0.12)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
              }}
            >
              <span style={{ fontSize: '0.75rem', color: '#FBBF24', fontWeight: '700', marginRight: '8px' }}>
                Listening to your divine command...
              </span>
              {audioWaves.map((h, i) => (
                <div
                  key={i}
                  style={{
                    width: '4px',
                    height: `${Math.max(6, (h / 100) * 26)}px`,
                    borderRadius: '2px',
                    background: i % 2 === 0 ? '#F59E0B' : 'var(--vy-accent-primary)',
                    transition: 'height 0.1s ease',
                  }}
                />
              ))}
              <span
                style={{
                  fontSize: '0.75rem',
                  color: 'var(--vy-text-secondary)',
                  fontStyle: 'italic',
                  marginLeft: '8px',
                  maxWidth: '300px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {interimTranscript || 'Speak naturally...'}
              </span>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Primary Voice Mic Trigger Orb */}
            <button
              onClick={handleToggleListening}
              disabled={processing}
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '50%',
                background: isListening
                  ? 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)'
                  : 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                border: 'none',
                color: 'var(--vy-text-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: isListening
                  ? '0 0 25px rgba(239, 68, 68, 0.7)'
                  : '0 0 20px rgba(245, 158, 11, 0.5)',
                transition: 'all 0.2s',
                flexShrink: 0,
              }}
              title={isListening ? 'Click to stop listening' : 'Click to speak to Sanjaya'}
            >
              {isListening ? <MicOff size={24} /> : <Mic size={24} />}
            </button>

            {/* Text Input Fallback */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                background: 'var(--vy-bg-input)',
                borderRadius: '12px',
                border: '1px solid var(--vy-border-subtle)',
                padding: '4px 14px',
              }}
            >
              <input
                ref={inputRef}
                type="text"
                placeholder={
                  isListening
                    ? interimTranscript || 'Listening...'
                    : 'Speak via microphone or type your voice command (e.g. "Find 10 leads")...'
                }
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleExecuteCommand(transcript);
                  }
                }}
                disabled={processing || isListening}
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--vy-text-primary)',
                  fontSize: '0.88rem',
                  outline: 'none',
                  padding: '8px 0',
                }}
              />
              <button
                onClick={() => handleExecuteCommand(transcript)}
                disabled={processing || !transcript.trim()}
                style={{
                  background: 'none',
                  border: 'none',
                  color: transcript.trim() ? '#F59E0B' : 'var(--vy-text-tertiary)',
                  cursor: transcript.trim() ? 'pointer' : 'default',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '4px',
                }}
              >
                <Send size={18} />
              </button>
            </div>
          </div>
        </div>
        </>
      )}

    </div>
  );

  if (isCoPilot) {
    return (
      <div
        style={{
          position: 'fixed',
          right: '20px',
          top: '20px',
          bottom: '20px',
          width: '480px',
          maxWidth: 'calc(100vw - 40px)',
          zIndex: 9995,
          display: 'flex',
          flexDirection: 'column',
          animation: 'fadeInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          pointerEvents: 'none',
        }}
      >
        {contentCard}
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(2, 6, 23, 0.78)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        animation: 'fadeIn 0.2s ease-out',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopListening();
          onClose();
        }
      }}
    >
      {contentCard}
    </div>
  );
}
