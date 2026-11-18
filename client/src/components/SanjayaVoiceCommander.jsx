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
} from 'lucide-react';
import { api, authorizeSanjayaAction } from '../services/api';
import { normalizeSanjayaTranscript } from '../utils/sanjayaSpeechUtils';

export { normalizeSanjayaTranscript };

/**
 * SANJAYA (सञ्जय) • Divya-Drishti Celestial Voice Commander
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
}) {
  const [isListening, setIsListening] = useState(false);
  const [viewMode, setViewMode] = useState('copilot'); // 'copilot' (side HUD) | 'warroom' (expanded overlay)
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [processing, setProcessing] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [proactiveTasks, setProactiveTasks] = useState(null);
  const [responseLog, setResponseLog] = useState([
    {
      id: 'welcome',
      role: 'sanjaya',
      title: 'Divya-Drishti Online',
      message:
        'Pranam! I am Sanjaya (सञ्जय), your celestial voice commander. Speak any command — I perceive your workspace in real-time and execute lead discovery, automated phone calls with Maya, outreach, revenue analytics, and system modes immediately.',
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

  const recognitionRef = useRef(null);
  const logEndRef = useRef(null);
  const inputRef = useRef(null);
  const speechDebounceTimerRef = useRef(null);
  const speechAccumulatorRef = useRef('');
  const isSpeakingRef = useRef(false);
  const lastSpokenTextRef = useRef('');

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
    if (!isOpen) return;
    const fetchBriefing = async () => {
      try {
        const res = await api.getSanjayaSuggestions(activeWorkspace?._id);
        if (res && res.success && res.jarvisBriefing) {
          const { proactiveMessage, quickTasks, headline } = res.jarvisBriefing;
          if (proactiveMessage) {
            setResponseLog((prev) => {
              if (prev.length <= 1) {
                return [
                  {
                    id: 'welcome',
                    role: 'sanjaya',
                    title: headline || 'Divya-Drishti Online',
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
        console.warn('[Sanjaya Suggestions Fetch Warning]:', err.message);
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
        handleExecuteCommand(e.detail.command);
      }
    };
    window.addEventListener('vyuhox:sanjaya-quick-command', handleQuickCmd);
    return () => window.removeEventListener('vyuhox:sanjaya-quick-command', handleQuickCmd);
  }, [currentSessionId, activeWorkspace?._id]);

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
    };

    recognition.onresult = (event) => {
      // Strict TTS Echo Lock: drop incoming mic audio when Sanjaya is speaking
      if (isSpeakingRef.current) {
        return;
      }

      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }

      const rawChunk = final || interim;
      const normalizedChunk = normalizeSanjayaTranscript(rawChunk);

      // Echo suppression: reject if transcript is a subphrase of Sanjaya's own speech
      const lastSpoken = (lastSpokenTextRef.current || '').toLowerCase();
      if (lastSpoken && normalizedChunk.length > 3) {
        const lowerNorm = normalizedChunk.toLowerCase();
        if (lastSpoken.includes(lowerNorm) || lowerNorm.includes('credits first') || lowerNorm.includes('compute credits') || lowerNorm.includes('so we can launch')) {
          console.log('[Sanjaya Echo Guard] Suppressed mic loop hearing own speech:', normalizedChunk);
          return;
        }
      }

      if (final) {
        speechAccumulatorRef.current = speechAccumulatorRef.current
          ? `${speechAccumulatorRef.current} ${final.trim()}`
          : final.trim();
      } else {
        setInterimTranscript(interim);
      }

      // 1400ms Silence Debounce: wait for founder to finish speaking full thought
      if (speechDebounceTimerRef.current) {
        clearTimeout(speechDebounceTimerRef.current);
      }

      speechDebounceTimerRef.current = setTimeout(() => {
        const fullUtterance = speechAccumulatorRef.current || final;
        speechAccumulatorRef.current = '';
        if (fullUtterance && fullUtterance.trim()) {
          const cleaned = normalizeSanjayaTranscript(fullUtterance.trim());
          setTranscript(cleaned);
          setInterimTranscript('');
          handleExecuteCommand(cleaned);
        }
      }, 1400);
    };

    recognition.onerror = (event) => {
      console.warn('[Sanjaya Speech Error]:', event.error);
      setIsListening(false);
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

  // Speak Sanjaya response back
  const speakResponse = (text) => {
    if (voiceMuted || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      // Strict TTS Echo Lock: Pause recognition while speaking
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (e) {}
      }
      isSpeakingRef.current = true;
      setIsSpeaking(true);

      const cleanText = text.replace(/[*_#`]/g, '').slice(0, 320);
      lastSpokenTextRef.current = cleanText.toLowerCase();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;

      // Select Indian-accent voice priority for natural pronunciation
      const voices = window.speechSynthesis.getVoices() || [];
      const indianVoice = voices.find(
        (v) => v.lang === 'en-IN' || v.lang === 'te-IN' || v.lang === 'hi-IN' || /india|prabhat|neerja|ravi|heera|google.*india/i.test(v.name)
      );
      if (indianVoice) {
        utterance.voice = indianVoice;
      }

      utterance.onstart = () => {
        isSpeakingRef.current = true;
        setIsSpeaking(true);
      };

      const handleSpeechEnd = () => {
        setIsSpeaking(false);
        // Wait 500ms cooldown after speech ends before clearing echo lock
        setTimeout(() => {
          isSpeakingRef.current = false;
        }, 500);
      };

      utterance.onend = handleSpeechEnd;
      utterance.onerror = handleSpeechEnd;

      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('[SpeechSynthesis Error]:', err);
      setIsSpeaking(false);
      isSpeakingRef.current = false;
    }
  };

  const startListening = () => {
    if (!speechSupported || !recognitionRef.current) {
      alert('Speech recognition is not supported in this browser. You can type commands below.');
      return;
    }
    try {
      setTranscript('');
      setInterimTranscript('');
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
    setIsListening(false);
  };

  const handleToggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  // Start fresh conversation session
  const handleStartNewSession = async () => {
    if (!activeWorkspace?._id) return;
    try {
      const res = await api.startNewSanjayaSession(activeWorkspace._id);
      if (res && res.success) {
        setCurrentSessionId(res.sessionId);
        setResponseLog([
          {
            id: `welcome-${Date.now()}`,
            role: 'sanjaya',
            title: 'New Strategy Thread Initialized',
            message: 'Greetings Commander! Fresh tactical session started. How can Alexander, Ethan, Sarah, Maya, Marcus, and Chloe accelerate your pipeline today?',
            action: null,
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
  const handleExecuteCommand = async (commandToRun) => {
    const text = (commandToRun || transcript).trim();
    if (!text) return;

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
      const result = await api.sendSanjayaCommand(text, activeWorkspace?._id, currentSessionId);

      if (result && result.success) {
        if (result.sessionId) {
          setCurrentSessionId(result.sessionId);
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
          title: isTaskExecuted ? (executedTask.title || 'Task Executed') : 'Sanjaya • AI Co-Founder',
          message: spokenText,
          action: isTaskExecuted ? intentName : null,
          targetTab: result.targetTab || result.result?.data?.tab,
          summary: summaryData,
          recommendedActions: result.recommendedActions || [],
          authorizationCard: result.authorizationCard || result.result?.authorizationCard,
          actionId: result.actionId || result.result?.actionId || (result.authorizationCard?.actionId),
          idempotencyKey: result.idempotencyKey || result.result?.idempotencyKey,
          executedTask,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        setResponseLog((prev) => [...prev, sanjayaMsg]);
        const voiceToSpeak = result.spokenText || (sanjayaMsg.message.length > 250 ? sanjayaMsg.message.slice(0, 240) + '...' : sanjayaMsg.message);
        speakResponse(voiceToSpeak);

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
          action: 'ERROR',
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
        action: 'ERROR',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setResponseLog((prev) => [...prev, errMsg]);
    } finally {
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
          action: 'ERROR',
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
        action: 'ERROR',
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
      if (onNavigateTab) onNavigateTab('messaging');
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
      if (onNavigateTab) onNavigateTab('evolution');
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
    ? proactiveTasks.map((t) => ({ label: `⚡ ${t}`, cmd: t }))
    : baseCommands;

  if (!isOpen) return null;

  const isCoPilot = viewMode === 'copilot';

  const contentCard = (
    <div
      style={{
        width: '100%',
        maxWidth: isCoPilot ? '480px' : '780px',
        height: isCoPilot ? '100%' : '85vh',
        maxHeight: isCoPilot ? 'none' : '740px',
        background: 'linear-gradient(180deg, #0b1329 0%, #060a17 100%)',
        borderRadius: '20px',
        border: '1px solid rgba(245, 158, 11, 0.35)',
        boxShadow: isCoPilot
          ? '0 20px 60px rgba(0, 0, 0, 0.8), 0 0 35px rgba(245, 158, 11, 0.25)'
          : '0 25px 60px -15px rgba(245, 158, 11, 0.25), 0 0 40px rgba(6, 182, 212, 0.15)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        position: 'relative',
        pointerEvents: 'auto',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '14px 20px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: 'rgba(15, 23, 42, 0.65)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 50%, #06B6D4 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 15px rgba(245, 158, 11, 0.4)',
              flexShrink: 0,
            }}
          >
            <Sparkles size={20} color="#FFFFFF" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h3
                style={{
                  margin: 0,
                  fontSize: '1.05rem',
                  fontWeight: '800',
                  color: '#FFFFFF',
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
            <p
              style={{
                margin: '2px 0 0 0',
                fontSize: '0.72rem',
                color: '#94A3B8',
              }}
            >
              Autonomous Co-Founder & Multi-Agent Commander
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Mode Toggle: Co-Pilot vs War Room */}
          <div
            style={{
              display: 'flex',
              background: 'rgba(255, 255, 255, 0.08)',
              borderRadius: '8px',
              padding: '2px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <button
              onClick={() => setViewMode('copilot')}
              style={{
                background: isCoPilot ? '#06B6D4' : 'transparent',
                color: isCoPilot ? '#0F172A' : '#94A3B8',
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
                background: !isCoPilot ? '#F59E0B' : 'transparent',
                color: !isCoPilot ? '#0F172A' : '#94A3B8',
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
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: '#94A3B8',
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

      {/* Governance & Multi-Agent Tactical Control Strip */}
      <div
        style={{
          padding: '8px 18px',
          background: 'rgba(11, 19, 43, 0.85)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          fontSize: '0.72rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Autonomy Level Badge */}
          <button
            onClick={() => setIsGovModalOpen(!isGovModalOpen)}
            style={{
              background: 'rgba(6, 182, 212, 0.15)',
              border: '1px solid rgba(6, 182, 212, 0.35)',
              color: '#38BDF8',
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
            <span>L{governance?.autonomyLevel || 2} • {governance?.autonomyDetails?.name || 'Recommend & Stage'}</span>
            <ChevronDown size={10} />
          </button>

          {/* Spend Usage Meter */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
              borderRadius: '6px',
              padding: '3px 8px',
              color: '#94A3B8',
            }}
            title={`Today Spend: $${governance?.todaySpendUSD || 0} USD / Daily Cap: $${governance?.maxDailySpendUSD || 100} USD`}
          >
            <DollarSign size={11} color="#10B981" />
            <span style={{ color: '#E2E8F0', fontWeight: '600' }}>
              ${governance?.todaySpendUSD || 0}
            </span>
            <span>/</span>
            <span>${governance?.maxDailySpendUSD || 100} cap</span>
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
              background: isTimelineOpen ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${isTimelineOpen ? 'rgba(16, 185, 129, 0.4)' : 'rgba(255, 255, 255, 0.1)'}`,
              color: isTimelineOpen ? '#34D399' : '#CBD5E1',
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
            background: 'rgba(15, 23, 42, 0.98)',
            borderBottom: '1px solid rgba(6, 182, 212, 0.3)',
            padding: '12px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            animation: 'fadeIn 0.15s ease',
            fontSize: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ color: '#F1F5F9', fontWeight: '700' }}>Select Workspace Autonomy Level (1-5):</span>
            <button
              onClick={() => setIsGovModalOpen(false)}
              style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer' }}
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
                  background: (governance?.autonomyLevel === opt.lvl) ? 'rgba(6, 182, 212, 0.25)' : 'rgba(255, 255, 255, 0.04)',
                  border: `1px solid ${(governance?.autonomyLevel === opt.lvl) ? '#06B6D4' : 'rgba(255, 255, 255, 0.08)'}`,
                  color: (governance?.autonomyLevel === opt.lvl) ? '#38BDF8' : '#CBD5E1',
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
                <span style={{ fontSize: '0.65rem', color: '#94A3B8' }}>{opt.desc}</span>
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
            background: 'rgba(8, 14, 30, 0.95)',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            padding: '10px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            fontSize: '0.72rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: '#94A3B8', fontSize: '0.68rem', fontWeight: '700', textTransform: 'uppercase' }}>
            <span>Live Specialist Agent Activity Feed</span>
            <span>{agentTimeline.length} Recent Tasks</span>
          </div>
          {agentTimeline.length === 0 ? (
            <div style={{ color: '#64748B', fontStyle: 'italic', padding: '6px 0' }}>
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
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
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
                      background: 'rgba(6, 182, 212, 0.15)',
                      color: '#38BDF8',
                      flexShrink: 0,
                    }}
                  >
                    {item.agentRole || 'SPECIALIST'}
                  </span>
                  <span style={{ color: '#F1F5F9', fontWeight: '600', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {item.actionTitle}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                  <span style={{ color: '#10B981', fontSize: '0.65rem' }}>✓ {item.status || 'COMPLETED'}</span>
                  <span style={{ color: '#64748B', fontSize: '0.62rem' }}>
                    {item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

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
                background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.18) 0%, rgba(16, 185, 129, 0.12) 100%)',
                border: '1px solid rgba(6, 182, 212, 0.45)',
                boxShadow: '0 0 25px rgba(6, 182, 212, 0.3)',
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
                    background: 'linear-gradient(135deg, #06B6D4 0%, #10B981 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 0 15px rgba(6, 182, 212, 0.8)',
                  }}
                >
                  <Bot size={20} color="#04101A" />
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
                    <span style={{ fontSize: '0.85rem', fontWeight: '800', color: '#F8FAFC' }}>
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
                  <div style={{ fontSize: '0.72rem', color: '#38BDF8', marginTop: '2px' }}>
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
                      background: i % 2 === 0 ? '#06B6D4' : '#10B981',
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
                    color: item.role === 'user' ? '#38BDF8' : '#F59E0B',
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                  }}
                >
                  {item.role === 'user' ? 'You (Voice Command)' : 'Sanjaya AI'}
                </span>
                <span style={{ fontSize: '0.65rem', color: '#64748B' }}>{item.timestamp}</span>
              </div>

              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: item.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background:
                    item.role === 'user'
                      ? 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)'
                      : 'rgba(15, 23, 42, 0.85)',
                  border:
                    item.role === 'user'
                      ? '1px solid rgba(56, 189, 248, 0.4)'
                      : '1px solid rgba(245, 158, 11, 0.25)',
                  color: '#F8FAFC',
                  fontSize: '0.88rem',
                  lineHeight: '1.55',
                  boxShadow:
                    item.role === 'user'
                      ? '0 4px 15px rgba(2, 132, 199, 0.2)'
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
                      borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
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
                    {item.action && (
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
                <div style={{ whiteSpace: 'pre-line' }}>{item.message}</div>

                {/* Structured metrics summary card if available */}
                
                {item.authorizationCard && (
                  <div
                    style={{
                      marginTop: '12px',
                      background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.15) 0%, rgba(15, 23, 42, 0.95) 100%)',
                      border: '1px solid rgba(245, 158, 11, 0.4)',
                      borderRadius: '12px',
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: '800', color: '#FBBF24' }}>
                        💳 FINANCIAL AUTHORIZATION REQUIRED
                      </span>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#38BDF8' }}>
                        Cost: ${item.authorizationCard.costUSD.toFixed(2)} USD
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#F8FAFC', fontWeight: '700', marginBottom: '4px' }}>
                      {item.authorizationCard.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#94A3B8', marginBottom: '10px' }}>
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
                        color: '#CBD5E1',
                        marginBottom: '12px',
                      }}
                    >
                      <span>Wallet Balance: <strong>${item.authorizationCard.currentBalanceUSD.toFixed(2)}</strong></span>
                      <span>➔</span>
                      <span>After Debit: <strong style={{ color: '#10B981' }}>${item.authorizationCard.balanceAfterUSD.toFixed(2)}</strong></span>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <button
                        onClick={() => handleAuthorizeAction(item.actionId || item.authorizationCard?.actionId, item.idempotencyKey)}
                        disabled={processing}
                        style={{
                          flex: 1,
                          padding: '9px',
                          borderRadius: '8px',
                          background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
                          border: 'none',
                          color: '#0F172A',
                          fontWeight: '800',
                          fontSize: '0.78rem',
                          cursor: processing ? 'not-allowed' : 'pointer',
                          opacity: processing ? 0.7 : 1,
                        }}
                      >
                        ✅ Authorize ${item.authorizationCard.costUSD.toFixed(2)} & Launch
                      </button>
                      <button
                        onClick={() => {
                          setResponseLog(prev => prev.filter(msg => msg.id !== item.id));
                        }}
                        style={{
                          padding: '9px 14px',
                          borderRadius: '8px',
                          background: 'rgba(255, 255, 255, 0.08)',
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          color: '#94A3B8',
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
                      background: 'linear-gradient(135deg, rgba(6, 182, 212, 0.12) 0%, rgba(16, 185, 129, 0.08) 100%)',
                      border: '1px solid rgba(6, 182, 212, 0.35)',
                      borderRadius: '12px',
                      padding: '14px 16px',
                      boxShadow: '0 4px 20px rgba(6, 182, 212, 0.15)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: '800', color: '#06B6D4', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10B981', display: 'inline-block', boxShadow: '0 0 8px #10B981' }} />
                        ⚡ JARVIS EXECUTION RECEIPT
                      </span>
                      <span style={{ fontSize: '0.72rem', fontWeight: '700', padding: '2px 8px', borderRadius: '6px', background: 'rgba(6, 182, 212, 0.2)', color: '#38BDF8' }}>
                        {item.executedTask.agentName} • {item.executedTask.agentRole}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.85rem', color: '#F8FAFC', fontWeight: '800', marginBottom: '4px' }}>
                      {item.executedTask.title}
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#94A3B8', marginBottom: '10px', lineHeight: 1.4 }}>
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
                          <div key={key} style={{ fontSize: '0.7rem', color: '#CBD5E1' }}>
                            <span style={{ color: '#64748B' }}>{key}: </span>
                            <strong style={{ color: typeof val === 'boolean' && val ? '#10B981' : '#F8FAFC' }}>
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
                          background: 'linear-gradient(135deg, #06B6D4 0%, #10B981 100%)',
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

                {item.summary && (() => {
                  const debugBlacklist = ['rawtext', 'costusd', 'openwalletmodal', 'needsrecharge', 'companyname', 'category', 'status', 'sessionid', 'actionid', 'idempotencykey', 'totalcostusd', 'walletbal'];
                  const cleanEntries = Object.entries(item.summary).filter(([k]) => !debugBlacklist.includes(k.toLowerCase()));
                  if (cleanEntries.length === 0) return null;
                  return (
                    <div
                      style={{
                        marginTop: '12px',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: 'rgba(0, 0, 0, 0.35)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                        gap: '10px',
                      }}
                    >
                      {cleanEntries.map(([key, val]) => (
                        <div key={key}>
                          <div style={{ fontSize: '0.65rem', color: '#94A3B8', textTransform: 'uppercase' }}>
                            {key.replace(/([A-Z])/g, ' $1')}
                          </div>
                          <div style={{ fontSize: '0.95rem', fontWeight: '700', color: '#38BDF8' }}>
                            {String(val)}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {/* Interactive Clickable Recommended Action Pills */}
                {item.recommendedActions && item.recommendedActions.length > 0 && (
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: '800', color: '#94A3B8', letterSpacing: '0.04em' }}>
                      RECOMMENDED ACTIONS:
                    </span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {item.recommendedActions.map((act, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleExecuteCommand(act.command)}
                          style={{
                            background: 'rgba(6, 182, 212, 0.15)',
                            border: '1px solid rgba(6, 182, 212, 0.4)',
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
                            e.currentTarget.style.background = 'rgba(6, 182, 212, 0.3)';
                            e.currentTarget.style.transform = 'translateY(-1px)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'rgba(6, 182, 212, 0.15)';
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
              <span>Sanjaya is parsing your battlefield command & orchestrating autonomous agents...</span>
            </div>
          )}

          <div ref={logEndRef} />
        </div>

        {/* Suggestion Chips */}
        <div
          style={{
            padding: '8px 20px',
            background: 'rgba(6, 10, 23, 0.95)',
            borderTop: '1px solid rgba(255, 255, 255, 0.06)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ fontSize: '0.7rem', color: '#94A3B8', fontWeight: '700' }}>Try saying:</span>
          {quickCommands.map((item, idx) => (
            <button
              key={idx}
              onClick={() => handleExecuteCommand(item.cmd)}
              disabled={processing}
              style={{
                padding: '4px 10px',
                borderRadius: '20px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                color: '#CBD5E1',
                fontSize: '0.72rem',
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = '#F59E0B';
                e.currentTarget.style.color = '#FBBF24';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.12)';
                e.currentTarget.style.color = '#CBD5E1';
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Voice Control & Input Bar */}
        <div
          style={{
            padding: '16px 24px',
            background: 'rgba(11, 19, 41, 0.95)',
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
                    background: i % 2 === 0 ? '#F59E0B' : '#06B6D4',
                    transition: 'height 0.1s ease',
                  }}
                />
              ))}
              <span
                style={{
                  fontSize: '0.75rem',
                  color: '#94A3B8',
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
                color: '#FFFFFF',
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
                background: 'rgba(2, 6, 23, 0.6)',
                borderRadius: '12px',
                border: '1px solid rgba(255, 255, 255, 0.12)',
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
                  color: '#FFFFFF',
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
                  color: transcript.trim() ? '#F59E0B' : '#64748B',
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
