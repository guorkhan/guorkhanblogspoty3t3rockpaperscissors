import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  LayoutGrid,
  Pause,
  Play,
  Presentation,
  RotateCcw,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ATATURK_LEARN_CARDS,
  FlashcardAudioController,
  buildLearnDeck,
  type LearnCard,
} from '../game/flashcards';
import { soundEngine } from '../game/soundEngine';
import type { VocabItem } from '../game/types';
import { ClothingIllustration } from './ClothingIllustration';

type DeckFilter = 'all' | 'vocab' | 'ataturk';
type ViewMode = 'stage' | 'grid';

interface LetsLearnModalProps {
  folderName: string;
  vocabItems: VocabItem[];
  imageStatusMap: Record<string, 'loading' | 'loaded' | 'error'>;
  onImageError: (url: string) => void;
  onSwitchToGrammar?: () => void;
  onClose: () => void;
}

function renderHighlightedSentence(text: string, phrase?: string) {
  if (!phrase) return text;
  const idx = text.toLowerCase().indexOf(phrase.toLowerCase());
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + phrase.length);
  const after = text.slice(idx + phrase.length);
  return (
    <>
      {before}
      <span className="text-sky-700 underline decoration-amber-400 decoration-[4px] underline-offset-8">
        {match}
      </span>
      {after}
    </>
  );
}

interface CardVisualProps {
  card: LearnCard;
  imageStatusMap: Record<string, 'loading' | 'loaded' | 'error'>;
  onImageError: (url: string) => void;
  size: 'stage' | 'thumb';
}

const CardVisual: React.FC<CardVisualProps> = ({
  card,
  imageStatusMap,
  onImageError,
  size,
}) => {
  const isAtaturk = card.kind === 'ataturk';
  const isDataUrl = card.imageUrl.startsWith('data:');
  const primaryFailed = !isDataUrl && imageStatusMap[card.imageUrl] === 'error';
  const secondaryUrl = card.fallbackImageUrl;
  const secondaryFailed = !secondaryUrl || imageStatusMap[secondaryUrl] === 'error';
  const activeUrl = !primaryFailed
    ? card.imageUrl
    : secondaryUrl && !secondaryFailed
    ? secondaryUrl
    : null;

  if (isAtaturk) {
    return (
      <div
        className={`relative overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 ${
          size === 'stage'
            ? 'rounded-2xl shadow-sm'
            : 'w-16 h-20 rounded-xl'
        }`}
        style={
          size === 'stage'
            ? {
                width: 'clamp(175px, min(46vh, 31vw), 460px)',
                height: 'clamp(210px, min(56vh, 38vw), 560px)',
              }
            : undefined
        }
      >
        {activeUrl ? (
          <img
            src={activeUrl}
            alt="Mustafa Kemal Atatürk"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => onImageError(activeUrl)}
            className="w-full h-full object-cover object-top select-none"
          />
        ) : (
          <ClothingIllustration
            illustration={card.fallbackIllustration}
            className="w-full h-full"
          />
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center bg-slate-50 border border-slate-200/80 shrink-0 ${
        size === 'stage'
          ? 'rounded-2xl p-2 sm:p-3'
          : 'w-20 h-20 rounded-xl p-2'
      }`}
      style={
        size === 'stage'
          ? {
              width: 'clamp(210px, min(56vh, 38vw), 560px)',
              height: 'clamp(210px, min(56vh, 38vw), 560px)',
            }
          : undefined
      }
    >
      {activeUrl ? (
        <img
          src={activeUrl}
          alt={card.text}
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => onImageError(activeUrl)}
          className="w-full h-full object-contain select-none"
        />
      ) : (
        <ClothingIllustration
          itemKey={card.fallbackItemKey}
          color={card.fallbackColor}
          className="w-full h-full"
        />
      )}
    </div>
  );
};

export const LetsLearnModal: React.FC<LetsLearnModalProps> = ({
  folderName,
  vocabItems,
  imageStatusMap,
  onImageError,
  onSwitchToGrammar,
  onClose,
}) => {
  const fullDeck = useMemo(() => buildLearnDeck(vocabItems), [vocabItems]);
  const vocabOnlyDeck = useMemo(
    () => fullDeck.filter((c) => c.kind === 'vocab'),
    [fullDeck]
  );

  const [filter, setFilter] = useState<DeckFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('stage');
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [quizHideMode, setQuizHideMode] = useState(false);
  const [cardRevealed, setCardRevealed] = useState(true);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [autoPlay, setAutoPlay] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const audioCtrlRef = useRef<FlashcardAudioController | null>(null);
  if (!audioCtrlRef.current) {
    audioCtrlRef.current = new FlashcardAudioController();
  }

  const activeDeck = useMemo<LearnCard[]>(() => {
    const orderedVocab = shuffledOrder
      ? shuffledOrder
          .map((id) => vocabOnlyDeck.find((c) => c.id === id))
          .filter((c): c is LearnCard => Boolean(c))
      : vocabOnlyDeck;

    if (filter === 'vocab') return orderedVocab;
    if (filter === 'ataturk') return ATATURK_LEARN_CARDS;
    return [...orderedVocab, ...ATATURK_LEARN_CARDS];
  }, [filter, shuffledOrder, vocabOnlyDeck]);

  const safeIndex = Math.min(currentIndex, Math.max(0, activeDeck.length - 1));
  const currentCard = activeDeck[safeIndex] ?? fullDeck[0];

  const speakCard = useCallback((card: LearnCard) => {
    const ctrl = audioCtrlRef.current;
    if (!ctrl) return;
    soundEngine.setBgmDucked(true);
    setIsSpeaking(true);
    ctrl.play(card, {
      onStart: () => {
        setIsSpeaking(true);
      },
      onEnd: () => {
        setIsSpeaking(false);
        soundEngine.setBgmDucked(false);
      },
    });
  }, []);

  useEffect(() => {
    const ctrl = audioCtrlRef.current;
    return () => {
      ctrl?.stop();
      soundEngine.setBgmDucked(false);
    };
  }, []);

  useEffect(() => {
    if (viewMode !== 'stage' || !currentCard) return;
    if (autoSpeak && !quizHideMode) {
      const id = window.setTimeout(() => {
        speakCard(currentCard);
      }, 140);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [currentCard?.id, viewMode, autoSpeak, quizHideMode, speakCard]);

  useEffect(() => {
    setCardRevealed(!quizHideMode);
  }, [safeIndex, filter, quizHideMode]);

  const goToIndex = useCallback(
    (nextIdx: number) => {
      if (activeDeck.length === 0) return;
      const wrapped = (nextIdx + activeDeck.length) % activeDeck.length;
      setCurrentIndex(wrapped);
    },
    [activeDeck.length]
  );

  const handleNext = useCallback(() => {
    goToIndex(safeIndex + 1);
  }, [goToIndex, safeIndex]);

  const handlePrev = useCallback(() => {
    goToIndex(safeIndex - 1);
  }, [goToIndex, safeIndex]);

  useEffect(() => {
    if (!autoPlay || viewMode !== 'stage' || activeDeck.length <= 1) return;
    const delayMs = currentCard?.kind === 'ataturk' ? 4200 : 3100;
    const timer = window.setTimeout(() => {
      if (safeIndex + 1 >= activeDeck.length) {
        setAutoPlay(false);
      } else {
        setCurrentIndex((prev) => prev + 1);
      }
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [autoPlay, viewMode, safeIndex, activeDeck.length, currentCard?.kind]);

  const handleToggleReveal = useCallback(() => {
    const next = !cardRevealed;
    setCardRevealed(next);
    if (next && currentCard && autoSpeak) {
      speakCard(currentCard);
    }
  }, [cardRevealed, currentCard, autoSpeak, speakCard]);

  const handleToggleQuizHideMode = useCallback(() => {
    const next = !quizHideMode;
    setQuizHideMode(next);
    setCardRevealed(!next);
  }, [quizHideMode]);

  const handleToggleShuffle = useCallback(() => {
    soundEngine.playTap();
    setShuffledOrder((prev) => {
      if (prev) return null;
      const ids = vocabOnlyDeck.map((c) => c.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      return ids;
    });
    setCurrentIndex(0);
  }, [vocabOnlyDeck]);

  const handleFilterChange = useCallback((nextFilter: DeckFilter) => {
    soundEngine.playTap();
    setAutoPlay(false);
    setFilter(nextFilter);
    setCurrentIndex(0);
    setViewMode('stage');
  }, []);

  const handleJumpFromGrid = useCallback(
    (cardId: string) => {
      soundEngine.playTap();
      const idx = activeDeck.findIndex((c) => c.id === cardId);
      if (idx >= 0) {
        setCurrentIndex(idx);
      } else {
        setFilter('all');
        const allIdx = fullDeck.findIndex((c) => c.id === cardId);
        setCurrentIndex(Math.max(0, allIdx));
      }
      setViewMode('stage');
    },
    [activeDeck, fullDeck]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        audioCtrlRef.current?.stop();
        onClose();
        return;
      }
      if (viewMode !== 'stage') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setAutoPlay(false);
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setAutoPlay(false);
        handlePrev();
      } else if (e.key === ' ') {
        e.preventDefault();
        if (currentCard) speakCard(currentCard);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleToggleReveal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, handleNext, handlePrev, currentCard, speakCard, handleToggleReveal, onClose]);

  const progressPct =
    activeDeck.length > 0 ? ((safeIndex + 1) / activeDeck.length) * 100 : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lets-learn-title"
      data-testid="lets-learn-modal"
      className="fixed top-0 left-0 right-0 z-50 flex flex-col bg-[#F4F6FA] text-slate-900 select-none overflow-hidden"
      style={{ height: 'var(--app-h, 100dvh)' }}
    >
      {/* Top Smartboard Studio Header */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Back Button & Title */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            data-testid="learn-close-btn"
            onClick={() => {
              audioCtrlRef.current?.stop();
              soundEngine.playTap();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>

          <div className="min-w-0">
            <h2
              id="lets-learn-title"
              className="font-display font-bold text-base sm:text-xl text-slate-900 leading-tight truncate"
            >
              Let&apos;s Learn
            </h2>
            <p className="hidden md:block text-xs font-semibold text-slate-500 truncate">
              {folderName} · Classroom Flashcards
            </p>
          </div>
        </div>

        {/* Center: Clean Segmented Deck Switcher */}
        <div
          role="tablist"
          aria-label="Flashcard deck section"
          className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80"
        >
          {(
            [
              { id: 'all', label: `All (${fullDeck.length})` },
              { id: 'vocab', label: `Vocabulary (${vocabOnlyDeck.length})` },
              { id: 'ataturk', label: `Atatürk (${ATATURK_LEARN_CARDS.length})` },
            ] as { id: DeckFilter; label: string }[]
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`learn-tab-${tab.id}`}
                onClick={() => handleFilterChange(tab.id)}
                className={`px-2.5 sm:px-4 h-7 sm:h-8 rounded-lg font-bold text-xs sm:text-sm transition-all cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Right: Teacher Presentation Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {onSwitchToGrammar && (
            <button
              type="button"
              data-testid="learn-switch-grammar"
              onClick={() => {
                soundEngine.playTap();
                audioCtrlRef.current?.stop();
                soundEngine.setBgmDucked(false);
                onSwitchToGrammar();
              }}
              className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              <span className="hidden lg:inline">Grammar</span>
            </button>
          )}

          {filter !== 'ataturk' && (
            <button
              type="button"
              data-testid="learn-shuffle-btn"
              onClick={handleToggleShuffle}
              title={shuffledOrder ? 'Reset original order' : 'Shuffle vocabulary cards'}
              className={`inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
                shuffledOrder
                  ? 'bg-sky-50 border-sky-300 text-sky-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {shuffledOrder ? <RotateCcw className="w-4 h-4" /> : <Shuffle className="w-4 h-4" />}
              <span className="hidden lg:inline">{shuffledOrder ? 'Order' : 'Shuffle'}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="learn-autoplay-btn"
            onClick={() => {
              soundEngine.playTap();
              if (viewMode === 'grid') setViewMode('stage');
              setAutoPlay((prev) => !prev);
            }}
            className={`inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
              autoPlay
                ? 'bg-emerald-600 border-emerald-700 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {autoPlay ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span className="hidden lg:inline">{autoPlay ? 'Stop' : 'Auto-Play'}</span>
          </button>

          <button
            type="button"
            data-testid="learn-view-toggle"
            onClick={() => {
              soundEngine.playTap();
              setAutoPlay(false);
              setViewMode((prev) => (prev === 'stage' ? 'grid' : 'stage'));
            }}
            className={`inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl border font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {viewMode === 'grid' ? (
              <>
                <Presentation className="w-4 h-4" />
                <span className="hidden sm:inline">Card View</span>
              </>
            ) : (
              <>
                <LayoutGrid className="w-4 h-4" />
                <span className="hidden sm:inline">All Cards</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Content Area: Stage View vs. Grid Overview */}
      {viewMode === 'stage' && currentCard ? (
        <main className="flex-1 min-h-0 flex flex-col justify-center px-2.5 sm:px-5 py-2 sm:py-3 overflow-hidden">
          {/* Center Stage: Left Arrow | Maximum-Clarity Classroom Flashcard | Right Arrow */}
          <div className="flex-1 min-h-0 flex items-center justify-center gap-2 sm:gap-4 max-w-[1520px] w-full mx-auto">
            {/* Previous Button */}
            <button
              type="button"
              data-testid="learn-prev-btn"
              aria-label="Previous card"
              onClick={() => {
                setAutoPlay(false);
                handlePrev();
              }}
              className="shrink-0 w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-white hover:bg-slate-50 active:scale-95 border-2 border-slate-200 shadow-sm flex items-center justify-center text-slate-700 hover:text-slate-950 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6 sm:w-8 sm:h-8" />
            </button>

            {/* Focal Classroom Flashcard — Viewport-filling for back-row visibility */}
            <article
              data-testid="learn-stage-card"
              data-card-kind={currentCard.kind}
              data-card-id={currentCard.id}
              className={`flex-1 max-w-[1360px] h-full max-h-[calc(100vh-88px)] bg-white rounded-3xl border-2 shadow-[0_12px_36px_rgba(15,23,42,0.08)] flex flex-col justify-between px-4 py-3 sm:px-8 sm:py-5 overflow-hidden transition-colors ${
                currentCard.kind === 'ataturk'
                  ? 'border-amber-300'
                  : 'border-slate-200'
              }`}
            >
              {/* Card Top Meta Row: Counter + Section + Hide/Show Word Drill Toggle */}
              <div className="shrink-0 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <span
                    data-testid="learn-counter"
                    className="font-mono font-bold text-xs sm:text-sm text-slate-500 tabular-nums"
                  >
                    {String(safeIndex + 1).padStart(2, '0')} /{' '}
                    {String(activeDeck.length).padStart(2, '0')}
                  </span>
                  <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
                  <span
                    className={`font-display font-bold text-xs sm:text-sm ${
                      currentCard.kind === 'ataturk'
                        ? 'text-amber-700'
                        : 'text-sky-700'
                    }`}
                  >
                    {currentCard.kind === 'ataturk'
                      ? `Atatürk · Sentence ${currentCard.sequenceStep} of 3`
                      : 'Vocabulary'}
                  </span>
                </div>

                {/* Classroom Recall Drill Mode Toggle */}
                <div className="flex items-center gap-2">
                  {quizHideMode && cardRevealed && (
                    <button
                      type="button"
                      onClick={() => setCardRevealed(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide Again</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="learn-hide-mode-btn"
                    onClick={handleToggleQuizHideMode}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold text-xs sm:text-sm transition-colors cursor-pointer ${
                      quizHideMode
                        ? 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {quizHideMode ? (
                      <>
                        <EyeOff className="w-4 h-4" />
                        <span>Drill Mode: Hidden</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        <span>Word Visible</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Card Body: Fluid Responsive Artwork + Clean Word / English Sentence / Turkish Meaning */}
              <div className="flex-1 min-h-0 flex flex-col sm:flex-row items-center justify-center gap-5 sm:gap-10 py-1 sm:py-2 overflow-hidden">
                {/* Clickable Artwork — tapping replays pronunciation directly on smartboard */}
                <button
                  type="button"
                  aria-label={`Play pronunciation for ${currentCard.text}`}
                  onClick={() => speakCard(currentCard)}
                  className="group relative rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-sky-300 transition-transform active:scale-[0.98] cursor-pointer shrink-0"
                >
                  <CardVisual
                    card={currentCard}
                    imageStatusMap={imageStatusMap}
                    onImageError={onImageError}
                    size="stage"
                  />
                  <span className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-white/95 border border-slate-200 shadow-sm flex items-center justify-center text-sky-600 group-hover:scale-105 transition-transform">
                    <Volume2 className="w-5 h-5" />
                  </span>
                </button>

                {/* Word + Example Sentence + Smaller Turkish Translation Column */}
                <div className="flex-1 min-w-0 flex flex-col items-center sm:items-start text-center sm:text-left justify-center gap-2 sm:gap-3.5">
                  {cardRevealed ? (
                    <div className="w-full flex flex-col items-center sm:items-start gap-2 sm:gap-3">
                      <h3
                        data-testid="learn-card-text"
                        className={`font-display font-bold text-slate-900 leading-tight ${
                          currentCard.kind === 'vocab' ? 'tracking-wide' : 'leading-snug'
                        }`}
                        style={{
                          fontSize:
                            currentCard.kind === 'vocab'
                              ? 'clamp(2.75rem, 6.4vw, 5.4rem)'
                              : 'clamp(1.9rem, 3.8vw, 3.4rem)',
                        }}
                      >
                        {currentCard.kind === 'ataturk'
                          ? renderHighlightedSentence(
                              currentCard.text,
                              currentCard.highlightPhrase
                            )
                          : currentCard.text}
                      </h3>

                      {/* Classroom Example Sentence under Vocabulary Word */}
                      {currentCard.kind === 'vocab' && currentCard.exampleSentence && (
                        <p
                          data-testid="learn-card-sentence"
                          className="font-display font-semibold text-sky-700 leading-snug"
                          style={{ fontSize: 'clamp(1.4rem, 2.8vw, 2.4rem)' }}
                        >
                          {currentCard.exampleSentence}
                        </p>
                      )}

                      {/* Smaller Turkish Translation beneath English Sentence */}
                      <p
                        data-testid="learn-card-turkish"
                        className="font-semibold text-slate-500 leading-snug"
                        style={{ fontSize: 'clamp(1.05rem, 1.75vw, 1.48rem)' }}
                      >
                        {currentCard.turkishText}
                      </p>

                      {/* 3-Step Sentence Sequence Selector on Atatürk Cards */}
                      {currentCard.kind === 'ataturk' && (
                        <div className="mt-2 flex items-center justify-center sm:justify-start gap-2">
                          {ATATURK_LEARN_CARDS.map((ac, idx) => {
                            const isCurrent = ac.id === currentCard.id;
                            return (
                              <button
                                key={ac.id}
                                type="button"
                                onClick={() => {
                                  const targetIdx = activeDeck.findIndex(
                                    (c) => c.id === ac.id
                                  );
                                  if (targetIdx >= 0) {
                                    setAutoPlay(false);
                                    setCurrentIndex(targetIdx);
                                  }
                                }}
                                className={`h-8 px-3 rounded-lg font-bold text-xs sm:text-sm border transition-all cursor-pointer ${
                                  isCurrent
                                    ? 'bg-amber-500 border-amber-600 text-white shadow-xs'
                                    : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
                                }`}
                              >
                                Sentence {idx + 1}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="learn-reveal-btn"
                      onClick={handleToggleReveal}
                      className="w-full min-h-[112px] px-6 py-5 rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/70 hover:bg-sky-50 flex flex-col items-center justify-center gap-1.5 text-sky-900 transition-colors cursor-pointer"
                    >
                      <Eye className="w-7 h-7 text-sky-600" />
                      <span className="font-display font-bold text-xl sm:text-2xl">
                        Tap to Reveal Answer
                      </span>
                      <span className="text-xs sm:text-sm font-semibold text-sky-700/80">
                        Ask students to say it aloud first
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Card Bottom Utility Footer: Compact Listen + Auto-Speak Controls & Progress Bar */}
              <div className="shrink-0 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                {/* Compact Relocated Audio Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid="learn-speak-btn"
                    onClick={() => speakCard(currentCard)}
                    className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl font-display font-bold text-xs sm:text-sm border transition-all active:translate-y-0.5 cursor-pointer ${
                      isSpeaking
                        ? 'bg-sky-600 border-sky-700 text-white'
                        : 'bg-sky-500 hover:bg-sky-400 border-sky-600 text-white shadow-xs'
                    }`}
                  >
                    <Volume2
                      className={`w-4 h-4 ${isSpeaking ? 'animate-pulse' : ''}`}
                    />
                    <span>{isSpeaking ? 'Listening...' : 'Listen'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="learn-autospeak-btn"
                    onClick={() => setAutoSpeak((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border font-bold text-xs transition-colors cursor-pointer ${
                      autoSpeak
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {autoSpeak ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                    <span>{autoSpeak ? 'Auto-Speak On' : 'Auto-Speak Off'}</span>
                  </button>
                </div>

                {/* Progress Track & Compact Keyboard Hint */}
                <div className="flex-1 min-w-[120px] flex items-center gap-3">
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        currentCard.kind === 'ataturk' ? 'bg-amber-500' : 'bg-sky-500'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <span className="hidden md:inline text-[11px] font-semibold text-slate-400 shrink-0">
                    ← / → Next · Space Listen
                  </span>
                </div>
              </div>
            </article>

            {/* Next Button */}
            <button
              type="button"
              data-testid="learn-next-btn"
              aria-label="Next card"
              onClick={() => {
                setAutoPlay(false);
                handleNext();
              }}
              className="shrink-0 w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-white hover:bg-slate-50 active:scale-95 border-2 border-slate-200 shadow-sm flex items-center justify-center text-slate-700 hover:text-slate-950 transition-all cursor-pointer"
            >
              <ChevronRight className="w-6 h-6 sm:w-8 sm:h-8" />
            </button>
          </div>
        </main>
      ) : (
        /* Grid Overview Mode: Fast Teacher Jump & Direct Smartboard Pronunciation */
        <main
          data-testid="learn-grid-view"
          className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-5"
        >
          <div className="max-w-6xl mx-auto flex flex-col gap-7 pb-6">
            {filter !== 'ataturk' && (
              <section>
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="font-display font-bold text-lg sm:text-xl text-slate-900">
                    Vocabulary ({vocabOnlyDeck.length})
                  </h3>
                  <span className="text-xs sm:text-sm font-semibold text-slate-500">
                    Tap any card to present full-screen
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {vocabOnlyDeck.map((card) => (
                    <div
                      key={card.id}
                      className="group bg-white rounded-2xl border border-slate-200 hover:border-sky-400 hover:shadow-md transition-all p-3 flex flex-col items-center gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => handleJumpFromGrid(card.id)}
                        className="w-full flex flex-col items-center gap-1.5 cursor-pointer text-center"
                      >
                        <CardVisual
                          card={card}
                          imageStatusMap={imageStatusMap}
                          onImageError={onImageError}
                          size="thumb"
                        />
                        <span className="font-display font-bold text-base sm:text-lg text-slate-900 leading-tight">
                          {card.text}
                        </span>
                        {card.exampleSentence && (
                          <span className="text-xs font-semibold text-sky-700 leading-tight">
                            {card.exampleSentence}
                          </span>
                        )}
                        <span className="text-[11px] font-medium text-slate-500 leading-tight">
                          {card.turkishText}
                        </span>
                      </button>

                      <button
                        type="button"
                        aria-label={`Listen to ${card.text}`}
                        onClick={() => speakCard(card)}
                        className="w-full h-8 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors mt-auto"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Listen</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {filter !== 'vocab' && (
              <section>
                <div className="flex items-baseline justify-between mb-3">
                  <h3 className="font-display font-bold text-lg sm:text-xl text-amber-800">
                    Atatürk Sentences (3)
                  </h3>
                  <span className="text-xs sm:text-sm font-semibold text-slate-500">
                    Shown in order after Vocabulary
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {ATATURK_LEARN_CARDS.map((card) => (
                    <div
                      key={card.id}
                      className="bg-white rounded-2xl border-2 border-amber-200 hover:border-amber-400 hover:shadow-md transition-all p-4 flex items-center gap-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleJumpFromGrid(card.id)}
                        className="flex items-center gap-3.5 flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <CardVisual
                          card={card}
                          imageStatusMap={imageStatusMap}
                          onImageError={onImageError}
                          size="thumb"
                        />
                        <div className="min-w-0">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
                            Sentence {card.sequenceStep}
                          </span>
                          <p className="font-display font-bold text-base text-slate-900 leading-snug mt-0.5">
                            {card.text}
                          </p>
                          <p className="text-xs font-medium text-slate-500 leading-snug mt-0.5">
                            {card.turkishText}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Listen to ${card.text}`}
                        onClick={() => speakCard(card)}
                        className="shrink-0 w-10 h-10 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 flex items-center justify-center cursor-pointer transition-colors"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>
      )}
    </div>
  );
};
