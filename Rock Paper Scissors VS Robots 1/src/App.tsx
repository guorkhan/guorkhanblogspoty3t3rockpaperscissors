import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home, Map as MapIcon, Play, RotateCcw } from 'lucide-react';
import { AdventureMapScreen } from './components/AdventureMapScreen';
import { EditLibraryModal } from './components/EditLibraryModal';
import { GrammarStudioModal } from './components/GrammarStudioModal';
import { IsometricTrack } from './components/IsometricTrack';
import { LetsLearnModal } from './components/LetsLearnModal';
import { ModeSelectModal } from './components/ModeSelectModal';
import { PlayerPanel } from './components/PlayerPanel';
import { RobotRpsModal } from './components/RobotRpsModal';
import { RobotStatusCard } from './components/RobotStatusCard';
import { RpsModal } from './components/RpsModal';
import { TitleScreen } from './components/TitleScreen';
import { TopControlBar } from './components/TopControlBar';
import { VictoryOverlay } from './components/VictoryOverlay';
import { useViewportSizing } from './useViewportSizing';
import {
  ADVENTURE_LEVELS,
  computeAdventureStars,
  createRobotAiState,
  getAdventureLevel,
  loadAdventureProgress,
  pickRobotMessage,
  recordLevelVictory,
  rollRobotAnswerIsCorrect,
  rollThinkDurationMs,
  saveAdventureProgress,
  type AdventureLevelConfig,
  type AdventureProgress,
  type RobotAiState,
} from './game/adventure';
import {
  VICTORY_CELEBRATION_MS,
  RIGHT_WIN_POS,
  createInitialGameState,
  resolveRpsWinner,
  returnWordTile,
  selectWordTile,
  submitMultipleChoice,
  tickGame,
  togglePauseState,
} from './game/engine';
import {
  installKioskGuards,
  isPrimaryPointerEvent,
} from './game/kioskGuards';
import {
  loadCustomLibrary,
  saveCustomLibrary,
} from './game/questions';
import { soundEngine } from './game/soundEngine';
import { DEFAULT_HOOP_COUNT, normalizeHoopCount } from './game/trackConfig';
import type {
  CustomLibraryData,
  GameEvent,
  GameMode,
  GameState,
  HoopCount,
  SentenceTopic,
  TeamSide,
} from './game/types';

type LearnView = 'closed' | 'flashcards' | 'grammar';

function readInitialUrlConfig(): {
  autostart: boolean;
  mode: GameMode;
  topic: SentenceTopic;
  hoopCount: HoopCount;
  previewWinner: TeamSide | null;
  previewRps: boolean;
  previewLearnView: LearnView;
  adventureMap: boolean;
  adventureLevel: AdventureLevelConfig | null;
} {
  if (typeof window === 'undefined') {
    return {
      autostart: false,
      mode: 'vocabulary',
      topic: 'all',
      hoopCount: DEFAULT_HOOP_COUNT,
      previewWinner: null,
      previewRps: false,
      previewLearnView: 'closed',
      adventureMap: false,
      adventureLevel: null,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const adventureMap = params.get('adventureMap') === '1';
  const advLevelNum = Number(params.get('adventureLevel'));
  const adventureLevel =
    Number.isInteger(advLevelNum) && advLevelNum >= 1 && advLevelNum <= ADVENTURE_LEVELS.length
      ? getAdventureLevel(advLevelNum)
      : null;

  const autostart = params.get('autostart') === '1' || adventureLevel !== null;
  const modeParam = params.get('mode');
  const mode: GameMode = adventureLevel
    ? adventureLevel.mode
    : modeParam === 'fill_blanks' || modeParam === 'word_order'
    ? modeParam
    : 'vocabulary';
  const topicParam = params.get('topic');
  const topic: SentenceTopic = adventureLevel
    ? adventureLevel.topic
    : topicParam === 'clothes_have' ||
      topicParam === 'clothes_wearing' ||
      topicParam === 'appearance'
    ? topicParam
    : 'all';
  const preview = params.get('preview');
  const previewWinner: TeamSide | null =
    preview === 'victory'
      ? params.get('winner') === 'right'
        ? 'right'
        : 'left'
      : null;
  const previewRps = preview === 'rps';
  const previewLearnView: LearnView =
    preview === 'learn'
      ? 'flashcards'
      : preview === 'grammar'
      ? 'grammar'
      : 'closed';
  const hoopCount = normalizeHoopCount(params.get('hoops'));
  return {
    autostart: autostart || previewWinner !== null || previewRps,
    mode,
    topic,
    hoopCount,
    previewWinner,
    previewRps,
    previewLearnView,
    adventureMap: adventureMap && !adventureLevel,
    adventureLevel,
  };
}

function submitRobotTurn(prev: GameState, isCorrect: boolean): GameState {
  if (prev.phase !== 'playing' || prev.right.status !== 'active') return prev;
  const q = prev.right.question;

  if (q.kind === 'vocabulary' || q.kind === 'fill_blanks') {
    const chosen = isCorrect
      ? q.correctAnswer
      : q.options.find((opt) => opt !== q.correctAnswer) ?? q.options[0];
    return submitMultipleChoice(prev, 'right', chosen);
  }

  // Word Order mode: place tokens through the real engine so feedback, jump, collision & penalty stay identical
  let next = prev;
  if (isCorrect) {
    const usedIds = new Set<string>();
    for (const expectedWord of q.expectedWords) {
      const tok = q.shuffledTokens.find(
        (t) => t.text === expectedWord && !usedIds.has(t.id)
      );
      if (tok) {
        usedIds.add(tok.id);
        next = selectWordTile(next, 'right', tok.id);
      }
    }
    return next;
  }

  // Wrong word order: ensure the placed sequence differs from expectedWords
  const wrongTokens = [...q.shuffledTokens];
  const matchesCorrect =
    wrongTokens.length === q.expectedWords.length &&
    wrongTokens.every((t, i) => t.text === q.expectedWords[i]);
  if (matchesCorrect && wrongTokens.length >= 2) {
    const swapIdx = wrongTokens.findIndex((t, i) => i > 0 && t.text !== wrongTokens[0].text);
    const targetIdx = swapIdx > 0 ? swapIdx : 1;
    const tmp = wrongTokens[0];
    wrongTokens[0] = wrongTokens[targetIdx];
    wrongTokens[targetIdx] = tmp;
  }
  for (const tok of wrongTokens) {
    next = selectWordTile(next, 'right', tok.id);
  }
  return next;
}

function buildPreviewVictoryState(base: GameState, winner: TeamSide): GameState {
  const midLeft = Math.floor(base.hoopCount / 2);
  const left = {
    ...base.left,
    pos: winner === 'left' ? base.hoopCount : midLeft,
    status: 'jumping' as const,
    correctCount: base.hoopCount - 1,
    rpsWins: winner === 'left' ? 2 : 1,
  };
  const right = {
    ...base.right,
    pos: winner === 'right' ? RIGHT_WIN_POS : midLeft + 1,
    status: 'jumping' as const,
    correctCount: Math.max(1, base.hoopCount - 2),
    rpsWins: winner === 'right' ? 2 : 1,
  };
  return {
    ...base,
    phase: 'victory',
    winner,
    collisionLock: true,
    rpsRounds: 3,
    left,
    right,
    events: [],
  };
}

function buildPreviewRpsState(base: GameState): GameState {
  const midLeft = Math.floor(base.hoopCount / 2);
  return {
    ...base,
    phase: 'rps',
    collisionLock: true,
    left: {
      ...base.left,
      pos: midLeft,
      status: 'collision_locked',
    },
    right: {
      ...base.right,
      pos: midLeft + 1,
      status: 'collision_locked',
    },
    events: [],
  };
}

function dispatchAudioEvents(events: GameEvent[]) {
  for (const ev of events) {
    switch (ev.type) {
      case 'correct':
        soundEngine.playCorrect();
        break;
      case 'wrong':
        soundEngine.playWrong();
        break;
      case 'jump_start':
        soundEngine.playJump();
        break;
      case 'rps_open':
        soundEngine.playRpsGong();
        break;
      case 'rps_resolved':
        soundEngine.playEliminate();
        break;
      case 'victory':
        soundEngine.playVictory();
        break;
    }
  }
}

export default function App() {
  useViewportSizing();
  const initialConfig = useMemo(() => readInitialUrlConfig(), []);

  const [library, setLibrary] = useState<CustomLibraryData>(() => loadCustomLibrary());
  const [selectedMode, setSelectedMode] = useState<GameMode>(initialConfig.mode);
  const [selectedTopic, setSelectedTopic] = useState<SentenceTopic>(initialConfig.topic);
  const [selectedHoopCount, setSelectedHoopCount] = useState<HoopCount>(initialConfig.hoopCount);
  const [showModeModal, setShowModeModal] = useState(false);
  const [learnView, setLearnView] = useState<LearnView>(initialConfig.previewLearnView);
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [grammarInGameOpen, setGrammarInGameOpen] = useState(false);
  const resumeAfterGrammarRef = useRef(false);

  // 10-Level Play vs Robots Adventure state (completely isolated from 2-Player Smartboard mode)
  const [showAdventureMap, setShowAdventureMap] = useState<boolean>(initialConfig.adventureMap);
  const [adventureProgress, setAdventureProgress] = useState<AdventureProgress>(() =>
    loadAdventureProgress()
  );
  const adventureProgressRef = useRef(adventureProgress);
  adventureProgressRef.current = adventureProgress;
  const [activeAdventureLevel, setActiveAdventureLevel] = useState<AdventureLevelConfig | null>(
    initialConfig.adventureLevel
  );
  const [newlyUnlockedLevel, setNewlyUnlockedLevel] = useState<number | null>(null);
  const [lastEarnedStars, setLastEarnedStars] = useState<0 | 1 | 2 | 3>(0);
  const robotAiRef = useRef<RobotAiState>(
    createRobotAiState(initialConfig.adventureLevel ?? ADVENTURE_LEVELS[0])
  );
  const [robotAi, setRobotAi] = useState<RobotAiState>(() => robotAiRef.current);
  const matchElapsedMsRef = useRef<number>(0);
  const victoryRecordedRef = useRef<boolean>(false);
  const prevRobotStatusRef = useRef<string>('active');

  const [gameState, setGameState] = useState<GameState>(() => {
    const base = createInitialGameState(
      initialConfig.mode,
      initialConfig.autostart ? 'playing' : 'title',
      Math.random,
      initialConfig.topic,
      initialConfig.hoopCount
    );
    if (initialConfig.previewWinner) {
      return buildPreviewVictoryState(base, initialConfig.previewWinner);
    }
    if (initialConfig.previewRps) {
      return buildPreviewRpsState(base);
    }
    return base;
  });

  // Refs synced with latest state so event handlers & the 30fps loop stay pure
  // (zero side effects inside React setState updaters) and remain atomic under simultaneous multi-touch.
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const commitGameState = useCallback((next: GameState) => {
    gameStateRef.current = next;
    setGameState(next);
  }, []);

  const libraryRef = useRef<CustomLibraryData>(library);
  libraryRef.current = library;

  // The results pop-up waits for the 5-second 3D trophy celebration to finish.
  const [showResults, setShowResults] = useState(false);
  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const [bgmMuted, setBgmMuted] = useState(() => soundEngine.isBgmMuted());
  const bgmMutedRef = useRef(bgmMuted);
  bgmMutedRef.current = bgmMuted;
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(
      document.fullscreenEnabled ||
        (document as Document & { webkitFullscreenEnabled?: boolean }).webkitFullscreenEnabled
    );

  // Preload status for ./images/*.png (clothing vocab + ./images/ataturk.png)
  const [imageStatusMap, setImageStatusMap] = useState<
    Record<string, 'loading' | 'loaded' | 'error'>
  >({});

  const lastTickRef = useRef<number>(performance.now());

  const activeFolder = useMemo(() => {
    return (
      library.folders.find((f) => f.id === library.activeFolderId) ?? library.folders[0]
    );
  }, [library]);

  // 1. Preload active folder vocab images + ./images/ataturk.png + custom sentence images
  useEffect(() => {
    let cancelled = false;
    const urls = new Set<string>();

    activeFolder.vocabItems.forEach((item) => {
      const url = item.imageUrl?.trim() || `./images/${item.filename}`;
      if (url && !url.startsWith('data:')) {
        urls.add(url);
      }
    });
    activeFolder.sentences.forEach((s) => {
      if (s.imageUrl && !s.imageUrl.startsWith('data:')) {
        urls.add(s.imageUrl);
      }
    });
    urls.add('./images/ataturk.png');

    urls.forEach((url) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      const finish = (status: 'loaded' | 'error') => {
        if (cancelled) return;
        setImageStatusMap((prev) =>
          prev[url] === status ? prev : { ...prev, [url]: status }
        );
      };
      img.onload = () => finish('loaded');
      img.onerror = () => finish('error');
      img.src = url;
    });

    return () => {
      cancelled = true;
    };
  }, [activeFolder]);

  // 1b. Unlock audio & start cheerful BGM seamlessly on first user gesture anywhere
  useEffect(() => {
    const unlockOnce = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // 2. Global Kiosk & Smartboard Protections (active on EVERY screen; editable inputs whitelisted)
  useEffect(() => installKioskGuards(), []);

  // 2b. Fullscreen status sync across all screens
  useEffect(() => {
    const onFsChange = () => {
      try {
        const doc = document as Document & { webkitFullscreenElement?: Element | null };
        setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
      } catch {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  // 3. Mirror game state machine to document.body.dataset.state
  useEffect(() => {
    const bodyState =
      gameState.phase === 'victory'
        ? 'gameover'
        : gameState.phase === 'rps'
        ? 'playing'
        : gameState.phase;
    document.body.dataset.state = bodyState;
  }, [gameState.phase]);

  // 3b. Let the team celebrate on the 3D court first; open the results pop-up afterwards.
  useEffect(() => {
    if (gameState.phase !== 'victory') {
      setShowResults(false);
      return;
    }
    if (new URLSearchParams(window.location.search).has('vt')) return;
    const id = window.setTimeout(() => setShowResults(true), VICTORY_CELEBRATION_MS);
    return () => window.clearTimeout(id);
  }, [gameState.phase]);

  // 3c. Persist Adventure stars & unlock next level once upon victory
  useEffect(() => {
    if (gameState.phase !== 'victory' || !activeAdventureLevel) return;
    if (victoryRecordedRef.current) return;
    victoryRecordedRef.current = true;

    const humanWon = gameState.winner === 'left';
    const stars = computeAdventureStars(
      humanWon,
      gameState.left.wrongCount,
      matchElapsedMsRef.current,
      activeAdventureLevel
    );
    setLastEarnedStars(stars);

    if (humanWon && stars > 0) {
      const { nextProgress, newlyUnlockedLevel: unlocked } = recordLevelVictory(
        adventureProgressRef.current,
        activeAdventureLevel.id,
        stars as 1 | 2 | 3
      );
      saveAdventureProgress(nextProgress);
      setAdventureProgress(nextProgress);
      setNewlyUnlockedLevel(unlocked);
    }
  }, [gameState.phase, gameState.winner, gameState.left.wrongCount, activeAdventureLevel]);

  // 4. High-precision 30fps timer tick loop for smooth parabolic hops, exact countdowns, & Robot AI
  useEffect(() => {
    if (gameState.phase !== 'playing') return;
    lastTickRef.current = performance.now();

    const intervalId = window.setInterval(() => {
      const prev = gameStateRef.current;
      if (prev.phase !== 'playing') return;

      const now = performance.now();
      const rawDt = now - lastTickRef.current;
      lastTickRef.current = now;
      const dt = Math.min(Math.max(rawDt, 0), 100);

      let next = tickGame(prev, dt);
      const allEvents: GameEvent[] = [...next.events];

      if (activeAdventureLevel && next.phase === 'playing') {
        matchElapsedMsRef.current += dt;
        const botStatus = next.right.status;
        const prevBotStatus = prevRobotStatusRef.current;
        prevRobotStatusRef.current = botStatus;
        const ai = robotAiRef.current;

        if (botStatus === 'active') {
          if (prevBotStatus !== 'active') {
            robotAiRef.current = createRobotAiState(activeAdventureLevel);
          } else {
            const nextElapsed = ai.thinkElapsedMs + dt;
            if (nextElapsed >= ai.thinkTotalMs) {
              const willBeCorrect = rollRobotAnswerIsCorrect(activeAdventureLevel);
              next = submitRobotTurn(next, willBeCorrect);
              allEvents.push(...next.events);
              prevRobotStatusRef.current = next.right.status;
              robotAiRef.current = {
                thinkTotalMs: rollThinkDurationMs(activeAdventureLevel),
                thinkElapsedMs: 0,
                mood: willBeCorrect ? 'correct' : 'penalty',
                message: pickRobotMessage(willBeCorrect ? 'correct' : 'penalty'),
              };
            } else {
              robotAiRef.current = {
                ...ai,
                thinkElapsedMs: nextElapsed,
                mood: 'thinking',
              };
            }
          }
        } else if (botStatus === 'penalty' && ai.mood !== 'penalty') {
          robotAiRef.current = {
            ...ai,
            mood: 'penalty',
            message: pickRobotMessage('penalty'),
          };
        } else if (botStatus === 'collision_locked' && ai.mood !== 'rps') {
          robotAiRef.current = {
            ...ai,
            mood: 'rps',
            message: 'RPS Clash! Ready!',
          };
        }
      }

      commitGameState(next);

      if (allEvents.length > 0) {
        dispatchAudioEvents(allEvents);
      }

      if (activeAdventureLevel) {
        setRobotAi((cur) => (cur === robotAiRef.current ? cur : robotAiRef.current));
      }
    }, 33);

    return () => window.clearInterval(intervalId);
  }, [gameState.phase, activeAdventureLevel, commitGameState]);

  // 5. Mode & Game Launch Handlers
  const handleStartWithMode = useCallback(
    (mode: GameMode) => {
      soundEngine.unlock();
      soundEngine.playTap();
      setActiveAdventureLevel(null);
      setShowAdventureMap(false);
      setSelectedMode(mode);
      setShowModeModal(false);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      commitGameState(
        createInitialGameState(mode, 'playing', Math.random, selectedTopic, selectedHoopCount)
      );
    },
    [selectedTopic, selectedHoopCount, commitGameState]
  );

  const handleOpenAdventureMap = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playTap();
    setShowModeModal(false);
    setGrammarInGameOpen(false);
    resumeAfterGrammarRef.current = false;
    setActiveAdventureLevel(null);
    setShowAdventureMap(true);
    commitGameState(
      createInitialGameState(selectedMode, 'title', Math.random, selectedTopic, selectedHoopCount)
    );
  }, [selectedMode, selectedTopic, selectedHoopCount, commitGameState]);

  const handleStartAdventureLevel = useCallback(
    (level: AdventureLevelConfig) => {
      soundEngine.unlock();
      soundEngine.playTap();
      setShowAdventureMap(false);
      setShowModeModal(false);
      setGrammarInGameOpen(false);
      resumeAfterGrammarRef.current = false;
      setActiveAdventureLevel(level);
      setNewlyUnlockedLevel(null);
      setLastEarnedStars(0);
      matchElapsedMsRef.current = 0;
      victoryRecordedRef.current = false;
      prevRobotStatusRef.current = 'active';
      const freshAi = createRobotAiState(level);
      robotAiRef.current = freshAi;
      setRobotAi(freshAi);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      commitGameState(
        createInitialGameState(
          level.mode,
          'playing',
          Math.random,
          level.topic,
          selectedHoopCount
        )
      );
    },
    [selectedHoopCount, commitGameState]
  );

  const handleNextAdventureLevel = useCallback(() => {
    if (!activeAdventureLevel || activeAdventureLevel.id >= ADVENTURE_LEVELS.length) return;
    handleStartAdventureLevel(getAdventureLevel(activeAdventureLevel.id + 1));
  }, [activeAdventureLevel, handleStartAdventureLevel]);

  const handleOpenPlayModal = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playTap();
    setShowModeModal(true);
  }, []);

  const handleOpenLearn = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playTap();
    setShowModeModal(false);
    setLearnView('flashcards');
  }, []);

  const handleOpenTitleGrammar = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playTap();
    setShowModeModal(false);
    setLearnView('grammar');
  }, []);

  const handleOpenInGameGrammar = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playTap();
    const cur = gameStateRef.current;
    if (cur.phase === 'playing') {
      resumeAfterGrammarRef.current = true;
      commitGameState(togglePauseState(cur));
    } else {
      resumeAfterGrammarRef.current = false;
    }
    setGrammarInGameOpen(true);
  }, [commitGameState]);

  const handleCloseInGameGrammar = useCallback(() => {
    setGrammarInGameOpen(false);
    if (resumeAfterGrammarRef.current) {
      resumeAfterGrammarRef.current = false;
      const cur = gameStateRef.current;
      if (cur.phase === 'paused') {
        commitGameState(togglePauseState(cur));
      }
    }
  }, [commitGameState]);

  const handleOpenEditor = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playTap();
    setShowModeModal(false);
    setLearnView('closed');
    setShowEditorModal(true);
  }, []);

  const handleSelectFolder = useCallback((folderId: string) => {
    soundEngine.playTap();
    const next = { ...libraryRef.current, activeFolderId: folderId };
    libraryRef.current = next;
    saveCustomLibrary(next);
    setLibrary(next);
  }, []);

  const handleSaveEditor = useCallback(
    (updated: CustomLibraryData) => {
      soundEngine.playTap();
      libraryRef.current = updated;
      setLibrary(updated);
      setShowEditorModal(false);
      commitGameState(
        createInitialGameState(
          selectedMode,
          'title',
          Math.random,
          selectedTopic,
          selectedHoopCount
        )
      );
    },
    [selectedMode, selectedTopic, selectedHoopCount, commitGameState]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showEditorModal || learnView !== 'closed' || grammarInGameOpen || showAdventureMap) return;
      if (gameState.phase === 'title') {
        if (e.key === 'Escape' && showModeModal) {
          e.preventDefault();
          setShowModeModal(false);
        } else if (!showModeModal && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          handleOpenPlayModal();
        }
      } else if (
        (gameState.phase === 'playing' || gameState.phase === 'paused') &&
        (e.key === 'Escape' || e.key.toLowerCase() === 'p')
      ) {
        e.preventDefault();
        commitGameState(togglePauseState(gameStateRef.current));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    gameState.phase,
    showModeModal,
    showEditorModal,
    learnView,
    grammarInGameOpen,
    showAdventureMap,
    handleOpenPlayModal,
    commitGameState,
  ]);

  const handleSelectTopic = useCallback((topic: SentenceTopic) => {
    soundEngine.unlock();
    soundEngine.playTap();
    setSelectedTopic(topic);
  }, []);

  const handleSelectHoopCount = useCallback(
    (count: HoopCount) => {
      soundEngine.unlock();
      soundEngine.playTap();
      setSelectedHoopCount(count);
      if (gameStateRef.current.phase === 'title') {
        commitGameState(
          createInitialGameState(selectedMode, 'title', Math.random, selectedTopic, count)
        );
      }
    },
    [selectedMode, selectedTopic, commitGameState]
  );

  const handleHome = useCallback(() => {
    soundEngine.playTap();
    setShowModeModal(false);
    setShowAdventureMap(false);
    setActiveAdventureLevel(null);
    setNewlyUnlockedLevel(null);
    setGrammarInGameOpen(false);
    resumeAfterGrammarRef.current = false;
    commitGameState(
      createInitialGameState(selectedMode, 'title', Math.random, selectedTopic, selectedHoopCount)
    );
  }, [selectedMode, selectedTopic, selectedHoopCount, commitGameState]);

  const handleTogglePause = useCallback(() => {
    soundEngine.playTap();
    commitGameState(togglePauseState(gameStateRef.current));
  }, [commitGameState]);

  const handleReset = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playTap();
    if (activeAdventureLevel) {
      handleStartAdventureLevel(activeAdventureLevel);
      return;
    }
    const cur = gameStateRef.current;
    commitGameState(
      createInitialGameState(cur.mode, 'playing', Math.random, cur.topic, cur.hoopCount)
    );
  }, [activeAdventureLevel, handleStartAdventureLevel, commitGameState]);

  const handleToggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) {
      soundEngine.unlock();
      soundEngine.playTap();
    }
  }, []);

  const handleToggleBgmMute = useCallback(() => {
    const next = !bgmMutedRef.current;
    bgmMutedRef.current = next;
    setBgmMuted(next);
    soundEngine.unlock();
    soundEngine.setBgmMuted(next);
    soundEngine.playTap();
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    soundEngine.playTap();
    try {
      const fsDoc = document as Document & { webkitFullscreenElement?: Element | null };
      if (!document.fullscreenElement && !fsDoc.webkitFullscreenElement) {
        const el = document.documentElement as HTMLElement & {
          webkitRequestFullscreen?: () => Promise<void> | void;
        };
        const req = el.requestFullscreen
          ? el.requestFullscreen()
          : el.webkitRequestFullscreen?.();
        Promise.resolve(req).catch(() => undefined);
      } else {
        const doc = document as Document & {
          webkitExitFullscreen?: () => Promise<void> | void;
        };
        const exit = document.exitFullscreen
          ? document.exitFullscreen()
          : doc.webkitExitFullscreen?.();
        Promise.resolve(exit).catch(() => undefined);
      }
    } catch {
      // Safe no-op inside restricted iframes
    }
  }, []);

  const handleImageError = useCallback((url: string) => {
    setImageStatusMap((prev) =>
      prev[url] === 'error' ? prev : { ...prev, [url]: 'error' }
    );
  }, []);

  const handleSelectChoice = useCallback(
    (side: TeamSide, option: string) => {
      soundEngine.unlock();
      const next = submitMultipleChoice(gameStateRef.current, side, option);
      commitGameState(next);
      if (next.events.length > 0) {
        dispatchAudioEvents(next.events);
      }
    },
    [commitGameState]
  );

  const handleSelectWordTile = useCallback(
    (side: TeamSide, tokenId: string) => {
      soundEngine.unlock();
      const next = selectWordTile(gameStateRef.current, side, tokenId);
      commitGameState(next);
      if (next.events.length > 0) {
        dispatchAudioEvents(next.events);
      }
    },
    [commitGameState]
  );

  const handleReturnWordTile = useCallback(
    (side: TeamSide, tokenId: string) => {
      soundEngine.unlock();
      commitGameState(returnWordTile(gameStateRef.current, side, tokenId));
    },
    [commitGameState]
  );

  const handleWordTapSound = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playTap();
  }, []);

  const handleResolveRps = useCallback(
    (winner: TeamSide) => {
      soundEngine.unlock();
      const next = resolveRpsWinner(gameStateRef.current, winner);
      commitGameState(next);
      if (next.events.length > 0) {
        dispatchAudioEvents(next.events);
      }
    },
    [commitGameState]
  );

  if (gameState.phase === 'title') {
    if (showAdventureMap) {
      return (
        <AdventureMapScreen
          progress={adventureProgress}
          newlyUnlockedLevel={newlyUnlockedLevel}
          onStartLevel={handleStartAdventureLevel}
          onBackHome={handleHome}
        />
      );
    }

    return (
      <>
        <TitleScreen
          previewState={gameState}
          selectedMode={selectedMode}
          selectedTopic={selectedTopic}
          selectedHoopCount={selectedHoopCount}
          vocabCount={activeFolder.vocabItems.length}
          sentenceCount={activeFolder.sentences.length}
          bgmMuted={bgmMuted}
          isFullscreen={isFullscreen}
          onSelectMode={(m) => {
            soundEngine.unlock();
            soundEngine.playTap();
            setSelectedMode(m);
          }}
          onSelectTopic={handleSelectTopic}
          onSelectHoopCount={handleSelectHoopCount}
          onStartMode={handleStartWithMode}
          onOpenPlayModal={handleOpenPlayModal}
          onOpenAdventure={handleOpenAdventureMap}
          onOpenLearn={handleOpenLearn}
          onOpenGrammar={handleOpenTitleGrammar}
          onOpenEditor={handleOpenEditor}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleBgmMute={handleToggleBgmMute}
        />

        {showModeModal && (
          <ModeSelectModal
            selectedTopic={selectedTopic}
            folders={library.folders}
            activeFolderId={activeFolder.id}
            vocabCount={activeFolder.vocabItems.length}
            sentenceCount={activeFolder.sentences.length}
            imageStatusMap={imageStatusMap}
            onImageError={handleImageError}
            onSelectTopic={handleSelectTopic}
            onSelectFolder={handleSelectFolder}
            onStartMode={handleStartWithMode}
            onClose={() => setShowModeModal(false)}
          />
        )}

        {learnView === 'flashcards' && (
          <LetsLearnModal
            folderName={activeFolder.name}
            vocabItems={activeFolder.vocabItems}
            imageStatusMap={imageStatusMap}
            onImageError={handleImageError}
            onClose={() => setLearnView('closed')}
          />
        )}

        {learnView === 'grammar' && (
          <GrammarStudioModal
            onClose={() => setLearnView('closed')}
          />
        )}

        {showEditorModal && (
          <EditLibraryModal
            library={library}
            onSaveAndClose={handleSaveEditor}
            onCloseWithoutSaving={() => setShowEditorModal(false)}
          />
        )}
      </>
    );
  }

  const robotVisorHexNum = activeAdventureLevel
    ? Number.parseInt(activeAdventureLevel.visorHex.replace('#', ''), 16)
    : undefined;

  return (
    <div className="app-shell">
      {/* Slim Non-Overflowing Top Control Bar */}
      <TopControlBar
        mode={gameState.mode}
        phase={gameState.phase}
        muted={muted}
        bgmMuted={bgmMuted}
        isFullscreen={isFullscreen}
        canFullscreen={canFullscreen}
        adventureLabel={
          activeAdventureLevel
            ? `Level ${activeAdventureLevel.id} — ${activeAdventureLevel.botName}`
            : null
        }
        onHome={handleHome}
        onOpenGrammar={handleOpenInGameGrammar}
        onTogglePause={handleTogglePause}
        onReset={handleReset}
        onToggleMute={handleToggleMute}
        onToggleBgmMute={handleToggleBgmMute}
        onToggleFullscreen={handleToggleFullscreen}
      />

      <div className="shell-main">
        {/* FULL-SCREEN CONTINUOUS 3D SPORTS ARENA & HONEY-MAPLE PARQUET FLOOR */}
        <div className="arena-slot">
          <IsometricTrack
            left={gameState.left}
            right={gameState.right}
            phase={gameState.phase}
            winner={gameState.winner}
            hoopCount={gameState.hoopCount}
            adventureMode={Boolean(activeAdventureLevel)}
            robotName={activeAdventureLevel?.botName}
            robotVisorHex={robotVisorHexNum}
          />
        </div>

        {/* LOWER TRANSPARENT QUESTION SECTION (Seamless Parquet Floor Continues Behind Questions!) */}
        {gameState.phase !== 'victory' && (
          <main className={`panels-slot ${activeAdventureLevel ? 'is-adventure' : ''}`}>
            {/* Left Player Panel (Blue Team in Adventure Mode, White Team in 2P Smartboard Mode) */}
            <div className="human-slot h-full min-h-0 min-w-0 overflow-hidden">
              <PlayerPanel
                player={gameState.left}
                blueTheme={Boolean(activeAdventureLevel)}
                imageStatusMap={imageStatusMap}
                onImageError={handleImageError}
                onSelectChoice={handleSelectChoice}
                onSelectWordTile={handleSelectWordTile}
                onReturnWordTile={handleReturnWordTile}
                onWordTapSound={handleWordTapSound}
              />
            </div>

            {/* Right Slot: Compact Robot AI Status Card in Adventure Mode, or Full Right Player Panel in 2P Mode */}
            {activeAdventureLevel ? (
              <div className="robot-slot h-full min-h-0 min-w-0 overflow-hidden">
                <RobotStatusCard
                  level={activeAdventureLevel}
                  robotPlayer={gameState.right}
                  robotAi={robotAi}
                  hoopCount={gameState.hoopCount}
                />
              </div>
            ) : (
              <div className="h-full min-h-0 min-w-0 overflow-hidden">
                <PlayerPanel
                  player={gameState.right}
                  imageStatusMap={imageStatusMap}
                  onImageError={handleImageError}
                  onSelectChoice={handleSelectChoice}
                  onSelectWordTile={handleSelectWordTile}
                  onReturnWordTile={handleReturnWordTile}
                  onWordTapSound={handleWordTapSound}
                />
              </div>
            )}
          </main>
        )}
      </div>

      {/* ROCK-PAPER-SCISSORS FACE-OFF MODAL (Interactive Digital vs Robot, or Manual Smartboard 2P) */}
      {gameState.phase === 'rps' &&
        (activeAdventureLevel ? (
          <RobotRpsModal
            level={activeAdventureLevel}
            onSelectWinner={handleResolveRps}
          />
        ) : (
          <RpsModal onSelectWinner={handleResolveRps} />
        ))}

      {/* IN-GAME GRAMMAR STUDIO OVERLAY (Auto-pauses game & resumes on close) */}
      {grammarInGameOpen && (
        <GrammarStudioModal
          isInGame
          onClose={handleCloseInGameGrammar}
        />
      )}

      {/* PAUSE MODAL */}
      {gameState.phase === 'paused' && !grammarInGameOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
          data-testid="pause-modal"
          className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center bg-slate-950/65 p-2.5 sm:p-4"
          style={{ height: 'var(--app-h, 100dvh)' }}
        >
          <div className="animate-pop-in w-full max-w-sm max-h-full bg-white rounded-2xl sm:rounded-3xl border-[3px] sm:border-4 border-slate-200 shadow-2xl p-3.5 sm:p-6 text-center flex flex-col gap-2.5 sm:gap-3.5 overflow-hidden">
            <div>
              <h2
                id="pause-title"
                className="font-display font-bold text-2xl sm:text-3xl text-slate-900 leading-tight"
              >
                GAME PAUSED
              </h2>
              <p className="modal-sub text-xs sm:text-sm font-semibold text-slate-500 mt-0.5">
                All timers and animations are paused.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  if (!isPrimaryPointerEvent(e)) return;
                  e.preventDefault();
                  handleTogglePause();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleTogglePause();
                  }
                }}
                className="flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[52px] rounded-xl sm:rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-emerald-600 border-b-4 border-b-emerald-700 font-display font-bold text-base sm:text-lg cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Resume Race</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    handleReset();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleReset();
                    }
                  }}
                  className="flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[48px] px-2 rounded-xl sm:rounded-2xl bg-amber-100 hover:bg-amber-200 text-amber-950 border-2 border-amber-300 font-display font-bold text-sm sm:text-base cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span>Restart</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    handleHome();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleHome();
                    }
                  }}
                  className="flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[48px] px-2 rounded-xl sm:rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-300 font-display font-bold text-sm sm:text-base cursor-pointer"
                >
                  <Home className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span>Main Menu</span>
                </button>
              </div>

              {activeAdventureLevel && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    handleOpenAdventureMap();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenAdventureMap();
                    }
                  }}
                  className="flex items-center justify-center gap-2 min-h-[42px] sm:min-h-[48px] rounded-xl sm:rounded-2xl bg-blue-100 hover:bg-blue-200 text-blue-950 border-2 border-blue-300 font-display font-bold text-sm sm:text-base cursor-pointer"
                >
                  <MapIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span>Adventure Map</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VICTORY CELEBRATION OVERLAY */}
      {gameState.phase === 'victory' && showResults && (
        <VictoryOverlay
          state={gameState}
          adventureLevel={activeAdventureLevel}
          earnedStars={lastEarnedStars}
          onNextLevel={handleNextAdventureLevel}
          onAdventureMap={handleOpenAdventureMap}
          onPlayAgain={handleReset}
          onMainMenu={handleHome}
        />
      )}
    </div>
  );
}
