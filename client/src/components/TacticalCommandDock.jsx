import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Send, Sparkles, X, LifeBuoy, Zap, ChevronRight, Volume2, Languages } from 'lucide-react';
import { api } from '../services/api';
import { normalizeSanjayaTranscript, isLikelyTtsEcho, isDuplicateCommand } from '../utils/sanjayaSpeechUtils';
import { SUPPORTED_LANGUAGES } from './SanjayaVoiceCommander';

export default function TacticalCommandDock({
  isSanjayaOpen,
  setIsSanjayaOpen,
  isSupportOpen,
  setIsSupportOpen,
  unreadTicketsCount = 0,
  activeWorkspace,
  activeTab,
  onNavigateTab,
  onRefreshData,
  onExecuteExternalCommand,
  uiContext,
}) {
  const [quickInput, setQuickInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [whisperData, setWhisperData] = useState(null);
  const [isWhisperDismissed, setIsWhisperDismissed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedLang, setSelectedLang] = useState(() => {
    try {
      return localStorage.getItem('vyuhox_voice_lang') || 'auto';
    } catch (e) {
      return 'auto';
    }
  });

  const recognitionRef = useRef(null);
  const lastDispatchedRef = useRef({ text: '', ts: 0 });
  const inFlightRef = useRef(false);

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

  useEffect(() => {
    const handleSyncLang = (e) => {
      if (e.detail?.lang) {
        setSelectedLang(e.detail.lang);
        if (recognitionRef.current && e.detail.lang !== 'auto') {
          recognitionRef.current.lang = e.detail.lang;
        }
      }
    };
    window.addEventListener('vyuhox:voice-lang-changed', handleSyncLang);
    return () => window.removeEventListener('vyuhox:voice-lang-changed', handleSyncLang);
  }, []);

  // Load proactive Jarvis whisper & telemetry when workspace is active
  useEffect(() => {
    if (!activeWorkspace?._id) return;
    let isMounted = true;
    const fetchWhisper = async () => {
      try {
        const res = await api.getSanjayaSuggestions(activeWorkspace._id);
        if (isMounted && res?.jarvisBriefing) {
          setWhisperData(res.jarvisBriefing);
        }
      } catch (err) {
        console.warn('[TacticalCommandDock] Failed to fetch whisper briefing:', err.message);
      }
    };
    fetchWhisper();
    return () => {
      isMounted = false;
    };
  }, [activeWorkspace?._id]);

  // Setup Web Speech Recognition for the live ambient voice orb
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechSupported(true);
      const recognizer = new SpeechRecognition();
      recognizer.continuous = false;
      recognizer.interimResults = false;
      recognizer.lang = 'en-US';

      recognizer.onstart = () => {
        setIsListening(true);
      };

      recognizer.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            transcript += event.results[i][0].transcript;
          }
        }
        if (!transcript && event.results[0] && event.results[0].isFinal) {
          transcript = event.results[0][0].transcript;
        }
        if (transcript && transcript.trim()) {
          const cleaned = normalizeSanjayaTranscript(transcript.trim());
          if (cleaned) {
            handleSendCommand(cleaned);
          }
        }
      };

      recognizer.onerror = (e) => {
        console.warn('[Dock Speech Error]:', e.error);
        setIsListening(false);
      };

      recognizer.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognizer;
    }
  }, []);

  const toggleListening = (e) => {
    e.stopPropagation();
    if (selectedLang === 'auto' || ['te-IN', 'ta-IN', 'kn-IN', 'ml-IN', 'mr-IN'].includes(selectedLang)) {
      if (!isSanjayaOpen) {
        setIsSupportOpen(false);
        setIsSanjayaOpen(true);
      }
      return;
    }

    if (!speechSupported || !recognitionRef.current) {
      // Fallback: open Sanjaya modal
      setIsSanjayaOpen(true);
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        if (recognitionRef.current && selectedLang !== 'auto') {
          recognitionRef.current.lang = selectedLang;
        }
        recognitionRef.current.start();
      } catch (err) {
        console.warn('Speech start error:', err);
      }
    }
  };

  const handleSendCommand = async (commandToSend) => {
    const text = normalizeSanjayaTranscript((commandToSend || quickInput).trim());
    if (!text || isSubmitting || inFlightRef.current) return;
    if (isDuplicateCommand(text, lastDispatchedRef.current, 4000)) {
      console.warn('[TacticalDock Guard] Duplicate command throttled within 4000ms cooldown:', text);
      return;
    }

    inFlightRef.current = true;
    lastDispatchedRef.current = { text, ts: Date.now() };

    setQuickInput('');
    setIsSubmitting(true);

    try {
      // Abort active dock speech recognition immediately
      if (recognitionRef.current) {
        try {
          if (typeof recognitionRef.current.abort === 'function') {
            recognitionRef.current.abort();
          } else {
            recognitionRef.current.stop();
          }
        } catch (e) {}
      }
      setIsListening(false);

      // Open Sanjaya Side HUD if not already open
      if (!isSanjayaOpen) {
        setIsSupportOpen(false);
        setIsSanjayaOpen(true);
      }

      // If external execution handler is provided, pass directly
      if (onExecuteExternalCommand) {
        await onExecuteExternalCommand(text);
        return;
      }

      // Default: Dispatch custom event so SanjayaVoiceCommander catches it
      window.dispatchEvent(new CustomEvent('vyuhox:sanjaya-quick-command', { detail: { command: text, uiContext } }));
    } finally {
      setIsSubmitting(false);
      setTimeout(() => {
        inFlightRef.current = false;
      }, 500);
    }
  };

  const toggleSanjaya = () => {
    if (!isSanjayaOpen) {
      setIsSupportOpen(false);
      setIsSanjayaOpen(true);
    } else {
      setIsSanjayaOpen(false);
    }
  };

  const toggleSupport = () => {
    if (!isSupportOpen) {
      setIsSanjayaOpen(false);
      setIsSupportOpen(true);
    } else {
      setIsSupportOpen(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 9990,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: '10px',
        maxWidth: '560px',
        width: 'calc(100vw - 48px)',
        pointerEvents: 'none',
      }}
    >
      {/* 2. Main Ambient Tactical Command Dock (Zero Auto-Popping Blocking Overlays) */}
      <div
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 10px',
          borderRadius: '40px',
          background: 'var(--vy-bg-glass)',
          backdropFilter: 'blur(25px)',
          WebkitBackdropFilter: 'blur(25px)',
          border: isListening
            ? '1px solid var(--vy-border-accent)'
            : '1px solid var(--vy-border-strong)',
          boxShadow: isListening
            ? '0 12px 40px rgba(0, 0, 0, 0.7), 0 0 30px var(--vy-border-accent)'
            : '0 12px 35px rgba(0, 0, 0, 0.65), 0 0 20px var(--vy-accent-soft)',
          transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
          maxWidth: '100%',
        }}
      >
        {/* Live Voice Orb Button */}
        <button
          onClick={toggleListening}
          title={isListening ? 'Listening... click to stop' : 'Tap to speak to Sanjaya (Web Speech API)'}
          style={{
            position: 'relative',
            width: '38px',
            height: '38px',
            borderRadius: '50%',
            background: isListening
              ? 'var(--vy-cta-gradient)'
              : 'var(--vy-accent-soft)',
            border: isListening ? '2px solid var(--vy-accent-primary)' : '1px solid var(--vy-border-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            flexShrink: 0,
            boxShadow: isListening ? '0 0 15px var(--vy-accent-primary)' : 'none',
          }}
        >
          {isListening ? (
            <Mic size={18} color='var(--vy-bg-canvas)' />
          ) : (
            <Mic size={16} color='var(--vy-accent-primary)' />
          )}

          {/* Ripple wave when listening */}
          {isListening && (
            <span
              style={{
                position: 'absolute',
                top: '-4px',
                left: '-4px',
                right: '-4px',
                bottom: '-4px',
                borderRadius: '50%',
                border: '2px solid var(--vy-border-accent)',
                animation: 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite',
              }}
            />
          )}
        </button>

        {/* Compact Voice AI Language Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '2px',
            background: 'var(--vy-accent-soft)',
            border: '1px solid var(--vy-border-accent)',
            borderRadius: '16px',
            padding: '2px 6px',
            flexShrink: 0,
          }}
          title="Voice AI Language"
        >
          <Languages size={11} color='var(--vy-accent-hi)' />
          <select
            value={selectedLang}
            onChange={(e) => handleSelectLanguage(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--vy-accent-hi)',
              fontSize: '0.68rem',
              fontWeight: '700',
              outline: 'none',
              cursor: 'pointer',
              maxWidth: '85px',
            }}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} style={{ background: 'var(--vy-bg-surface)', color: 'var(--vy-text-primary)' }}>
                {lang.label.split(' ')[0]} {lang.code}
              </option>
            ))}
          </select>
        </div>

        {/* Inline Quick-Command Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendCommand();
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            flex: 1,
            minWidth: '220px',
          }}
        >
          <input
            type="text"
            value={quickInput}
            onChange={(e) => setQuickInput(e.target.value)}
            placeholder={isListening ? 'Listening to voice...' : "Ask or command Sanjaya (e.g. 'Draft a Meta ad', 'What are we missing?')..."}
            style={{
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: 'var(--vy-text-primary)',
              fontSize: '0.82rem',
              width: '100%',
              padding: '6px 8px',
            }}
          />
          {quickInput.trim() && (
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                background: 'var(--vy-accent-primary)',
                border: 'none',
                borderRadius: '50%',
                width: '28px',
                height: '28px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'var(--vy-bg-surface)',
                flexShrink: 0,
                transition: 'transform 0.15s ease',
              }}
            >
              <Send size={13} />
            </button>
          )}
        </form>

        {/* Subtle Clickable Proactive Briefs Badge (Non-Blocking) */}
        {whisperData && !isSanjayaOpen && (
          <button
            type="button"
            onClick={toggleSanjaya}
            title={whisperData.proactiveWhisper || 'Review active AI co-founder strategic briefs'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '24px',
              background: 'var(--vy-accent-soft)',
              border: '1px solid var(--vy-border-accent)',
              color: 'var(--vy-accent-hi)',
              fontSize: '0.72rem',
              fontWeight: '700',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              whiteSpace: 'nowrap',
              flexShrink: 0,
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
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#22C58B', boxShadow: '0 0 6px #22C58B' }} />
            <span>3 Briefs</span>
          </button>
        )}

        {/* Toggle HUD Button */}
        <button
          onClick={toggleSanjaya}
          title="Toggle Sanjaya Co-Pilot HUD (Cmd+J / Ctrl+J)"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '6px 12px',
            borderRadius: '24px',
            background: isSanjayaOpen
              ? 'var(--vy-cta-gradient)'
              : 'var(--vy-accent-soft)',
            color: isSanjayaOpen ? 'var(--vy-bg-canvas)' : 'var(--vy-accent-hi)',
            border: isSanjayaOpen ? '1px solid var(--vy-accent-primary)' : '1px solid var(--vy-border-accent)',
            cursor: 'pointer',
            fontWeight: '800',
            fontSize: '0.75rem',
            transition: 'all 0.2s ease',
            flexShrink: 0,
          }}
        >
          <Sparkles size={13} />
          <span>HUD</span>
          <span
            style={{
              fontSize: '0.62rem',
              padding: '1px 5px',
              borderRadius: '6px',
              background: isSanjayaOpen ? 'rgba(0, 0, 0, 0.25)' : 'var(--vy-accent-soft)',
              color: isSanjayaOpen ? 'var(--vy-bg-canvas)' : 'var(--vy-accent-hi)',
              fontWeight: '700',
            }}
          >
            ⌘J
          </span>
        </button>

        {/* Capsule Divider */}
        <div
          style={{
            width: '1px',
            height: '20px',
            background: 'var(--vy-border-subtle)',
            margin: '0 2px',
            flexShrink: 0,
          }}
        />

        {/* Support Button */}
        <button
          onClick={toggleSupport}
          title="Open Support Desk"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            background: isSupportOpen
              ? 'var(--vy-cta-gradient)'
              : 'var(--vy-accent-soft)',
            color: isSupportOpen ? 'var(--vy-bg-canvas)' : 'var(--vy-accent-hi)',
            border: isSupportOpen ? '1px solid var(--vy-accent-hi)' : '1px solid var(--vy-border-accent)',
            cursor: 'pointer',
            flexShrink: 0,
            transition: 'all 0.2s ease',
          }}
        >
          <LifeBuoy size={15} />
        </button>
      </div>
    </div>
  );
}
