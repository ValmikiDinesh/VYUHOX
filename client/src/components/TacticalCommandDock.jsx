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
      {/* 1. Proactive Jarvis Whisper Bubble (Holographic Ambient Intelligence) */}
      {!isWhisperDismissed && whisperData?.proactiveWhisper && !isSanjayaOpen && (
        <div
          style={{
            pointerEvents: 'auto',
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.92) 100%)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(218, 174, 98, 0.35)',
            boxShadow: '0 12px 35px rgba(0, 0, 0, 0.6), 0 0 25px rgba(218, 174, 98, 0.2)',
            borderRadius: '16px',
            padding: '12px 16px',
            maxWidth: '460px',
            color: '#F8FAFC',
            animation: 'fadeInUp 0.3s ease-out',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: '#DAAE62',
                  boxShadow: '0 0 8px #DAAE62',
                }}
              />
              <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#ECC986', letterSpacing: '0.05em' }}>
                SANJAYA AI CO-FOUNDER WHISPER
              </span>
            </div>
            <button
              onClick={() => setIsWhisperDismissed(true)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94A3B8',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex',
              }}
              title="Dismiss whisper"
            >
              <X size={14} />
            </button>
          </div>

          <p style={{ margin: 0, fontSize: '0.82rem', lineHeight: 1.45, color: '#E2E8F0' }}>
            {whisperData.proactiveWhisper}
          </p>

          {/* 1-Click Action Pills */}
          {whisperData.quickActions && whisperData.quickActions.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
              {whisperData.quickActions.slice(0, 2).map((action, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendCommand(action.command)}
                  style={{
                    background: 'rgba(218, 174, 98, 0.15)',
                    border: '1px solid rgba(218, 174, 98, 0.4)',
                    color: '#67E8F9',
                    borderRadius: '20px',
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
                    e.currentTarget.style.background = 'rgba(218, 174, 98, 0.3)';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(218, 174, 98, 0.15)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  <Zap size={11} />
                  <span>{action.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Main Ambient Tactical Command Dock */}
      <div
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 10px',
          borderRadius: '40px',
          background: 'rgba(11, 17, 32, 0.92)',
          backdropFilter: 'blur(25px)',
          WebkitBackdropFilter: 'blur(25px)',
          border: isListening
            ? '1px solid rgba(218, 174, 98, 0.8)'
            : '1px solid rgba(255, 255, 255, 0.14)',
          boxShadow: isListening
            ? '0 12px 40px rgba(0, 0, 0, 0.7), 0 0 30px rgba(218, 174, 98, 0.4)'
            : '0 12px 35px rgba(0, 0, 0, 0.65), 0 0 20px rgba(218, 174, 98, 0.15)',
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
              ? 'linear-gradient(135deg, #DAAE62 0%, #DAAE62 100%)'
              : 'rgba(245, 158, 11, 0.15)',
            border: isListening ? '2px solid #67E8F9' : '1px solid rgba(245, 158, 11, 0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            flexShrink: 0,
            boxShadow: isListening ? '0 0 15px #DAAE62' : 'none',
          }}
        >
          {isListening ? (
            <Mic size={18} color="#FFFFFF" />
          ) : (
            <Mic size={16} color="#F59E0B" />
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
                border: '2px solid rgba(218, 174, 98, 0.6)',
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
            background: 'rgba(218, 174, 98, 0.08)',
            border: '1px solid rgba(218, 174, 98, 0.25)',
            borderRadius: '16px',
            padding: '2px 6px',
            flexShrink: 0,
          }}
          title="Voice AI Language"
        >
          <Languages size={11} color="#ECC986" />
          <select
            value={selectedLang}
            onChange={(e) => handleSelectLanguage(e.target.value)}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#ECC986',
              fontSize: '0.68rem',
              fontWeight: '700',
              outline: 'none',
              cursor: 'pointer',
              maxWidth: '85px',
            }}
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} style={{ background: '#0F172A', color: '#F8FAFC' }}>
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
              color: '#F8FAFC',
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
                background: '#DAAE62',
                border: 'none',
                borderRadius: '50%',
                width: '28px',
                height: '28px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: '#0F172A',
                flexShrink: 0,
                transition: 'transform 0.15s ease',
              }}
            >
              <Send size={13} />
            </button>
          )}
        </form>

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
              ? 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)'
              : 'rgba(245, 158, 11, 0.12)',
            color: isSanjayaOpen ? '#0F172A' : '#FBBF24',
            border: isSanjayaOpen ? '1px solid #F59E0B' : '1px solid rgba(245, 158, 11, 0.25)',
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
              background: isSanjayaOpen ? 'rgba(0, 0, 0, 0.25)' : 'rgba(245, 158, 11, 0.2)',
              color: isSanjayaOpen ? '#FFFFFF' : '#FDE68A',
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
            background: 'rgba(255, 255, 255, 0.12)',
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
              ? 'linear-gradient(135deg, #DAAE62 0%, #0369A1 100%)'
              : 'rgba(218, 174, 98, 0.1)',
            color: isSupportOpen ? '#FFFFFF' : '#ECC986',
            border: isSupportOpen ? '1px solid #ECC986' : '1px solid rgba(218, 174, 98, 0.25)',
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
