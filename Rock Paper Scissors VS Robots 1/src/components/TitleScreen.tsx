import React from 'react';
import {
  BookOpen,
  Layers,
  Maximize2,
  Minimize2,
  Music,
  PenLine,
  Pencil,
  Play,
} from 'lucide-react';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import type { GameMode, GameState, HoopCount, SentenceTopic } from '../game/types';
import { HOOP_COUNT_OPTIONS } from '../game/trackConfig';
import { IsometricTrack } from './IsometricTrack';
import { RpsHandsAnimation } from './RpsHandsAnimation';

interface TitleScreenProps {
  previewState: GameState;
  selectedMode: GameMode;
  selectedTopic: SentenceTopic;
  selectedHoopCount: HoopCount;
  vocabCount: number;
  sentenceCount: number;
  bgmMuted: boolean;
  isFullscreen: boolean;
  onSelectMode: (mode: GameMode) => void;
  onSelectTopic: (topic: SentenceTopic) => void;
  onSelectHoopCount: (count: HoopCount) => void;
  onStartMode: (mode: GameMode) => void;
  onOpenPlayModal: () => void;
  onOpenAdventure: () => void;
  onOpenLearn: () => void;
  onOpenGrammar: () => void;
  onOpenEditor: () => void;
  onToggleFullscreen: () => void;
  onToggleBgmMute: () => void;
}

const COMPACT_MODES: {
  id: GameMode;
  title: string;
  shortTitle: string;
  icon: 'vocab' | 'blanks' | 'order';
  activeClass: string;
  idleClass: string;
}[] = [
  {
    id: 'vocabulary',
    title: 'Vocabulary',
    shortTitle: 'Vocabulary',
    icon: 'vocab',
    activeClass:
      'bg-sky-500 text-white border-white shadow-[0_0_0_2px_rgba(56,189,248,0.65)]',
    idleClass: 'bg-white/95 text-slate-800 border-sky-300 hover:bg-sky-50',
  },
  {
    id: 'fill_blanks',
    title: 'Fill in the Blanks',
    shortTitle: 'Fill Blanks',
    icon: 'blanks',
    activeClass:
      'bg-emerald-500 text-white border-white shadow-[0_0_0_2px_rgba(52,211,153,0.65)]',
    idleClass: 'bg-white/95 text-slate-800 border-emerald-300 hover:bg-emerald-50',
  },
  {
    id: 'word_order',
    title: 'Word Order',
    shortTitle: 'Word Order',
    icon: 'order',
    activeClass:
      'bg-orange-500 text-white border-white shadow-[0_0_0_2px_rgba(251,146,60,0.65)]',
    idleClass: 'bg-white/95 text-slate-800 border-orange-300 hover:bg-orange-50',
  },
];

const COMPACT_TOPICS: { id: SentenceTopic; label: string }[] = [
  { id: 'all', label: 'All Mixed' },
  { id: 'clothes_have', label: 'Have/Has got' },
  { id: 'clothes_wearing', label: 'Wearing' },
  { id: 'appearance', label: 'Hair & Eyes' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  previewState,
  selectedMode,
  selectedTopic,
  selectedHoopCount,
  vocabCount,
  sentenceCount,
  bgmMuted,
  isFullscreen,
  onSelectMode,
  onSelectTopic,
  onSelectHoopCount,
  onStartMode,
  onOpenPlayModal,
  onOpenAdventure,
  onOpenLearn,
  onOpenGrammar,
  onOpenEditor,
  onToggleFullscreen,
  onToggleBgmMute,
}) => {
  const activeModeMeta =
    COMPACT_MODES.find((m) => m.id === selectedMode) ?? COMPACT_MODES[0];

  return (
    <div className="app-shell relative">
      {/* Full-Screen Continuous 3D Sports Arena & Honey-Maple Wooden Parquet Floor */}
      <div className="absolute inset-0 z-0">
        <IsometricTrack
          left={previewState.left}
          right={previewState.right}
          phase="title"
          winner={null}
          hoopCount={selectedHoopCount}
          hideHud
        />
      </div>

      {/* Top-Right Clean Utility Controls: Edit Cards, Fullscreen & Music On/Off */}
      <div className="title-top-utils absolute top-3 right-3 sm:top-4 sm:right-5 z-20 flex items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          data-testid="open-editor-btn"
          aria-label="Edit Cards and Folders"
          onClick={onOpenEditor}
          className="title-util-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-slate-900/90 hover:bg-slate-800 text-amber-300 border-2 border-amber-400/80 border-b-4 border-b-slate-950 font-display font-bold text-xs sm:text-base shadow-lg active:translate-y-0.5 transition-all cursor-pointer"
        >
          <Pencil className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          data-testid="title-fullscreen-btn"
          aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          onClick={onToggleFullscreen}
          className="title-util-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl bg-slate-900/90 hover:bg-slate-800 text-white border-2 border-white/80 border-b-4 border-b-slate-950 font-display font-bold text-xs sm:text-base shadow-lg active:translate-y-0.5 transition-all cursor-pointer"
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          ) : (
            <Maximize2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          )}
          <span className="hidden sm:inline">{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
        </button>

        <button
          type="button"
          data-testid="title-music-btn"
          aria-label={bgmMuted ? 'Turn background music on' : 'Turn background music off'}
          onClick={onToggleBgmMute}
          className={`title-util-btn inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl border-2 border-b-4 font-display font-bold text-xs sm:text-base shadow-lg active:translate-y-0.5 transition-all cursor-pointer ${
            bgmMuted
              ? 'bg-slate-900/85 hover:bg-slate-800 text-slate-300 border-slate-500 border-b-slate-950'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-300 border-b-emerald-800'
          }`}
        >
          <Music className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
          <span className="hidden xs:inline sm:inline">{bgmMuted ? 'Music Off' : 'Music On'}</span>
        </button>
      </div>

      {/* STANDARD HERO LAYOUT (Desktop, Smartboard, Tablet & Portrait Mobile > 540px height) */}
      <div className="title-standard-layout relative z-10 flex-1 min-h-0 flex-col justify-center items-center px-3 sm:px-5 pb-3 sm:pb-5 pt-[29vh] sm:pt-[35vh] overflow-hidden pointer-events-none">
        <div className="pointer-events-auto flex flex-col items-center text-center max-w-6xl w-full gap-1 sm:gap-1.5 my-auto">
          {/* Endless Looping Two-Hand Rock-Paper-Scissors Clash Animation */}
          <RpsHandsAnimation variant="hero" />

          {/* Main Outlined Game Title: Rock Paper Scissors */}
          <h1
            data-testid="game-main-title"
            className="font-display font-bold tracking-wide text-white leading-none select-none title-stroke-main"
            style={{ fontSize: 'clamp(2.05rem, 5.8vw, 4.85rem)' }}
          >
            Rock Paper Scissors
          </h1>

          {/* Harmonious Blog Credit directly underneath the title */}
          <div className="mt-0.5 inline-flex items-center px-4 py-0.5 sm:py-1 rounded-full bg-amber-950/80 border-2 border-amber-300/85 shadow-[0_4px_12px_rgba(45,20,4,0.42)]">
            <span
              className="font-display font-semibold tracking-wider text-amber-100"
              style={{ fontSize: 'clamp(0.84rem, 1.55vw, 1.2rem)' }}
            >
              guorkhan.blogspot.com
            </span>
          </div>

          {/* Compact 3-Way Segmented Hoop Count Selector: 7 (Fast), 9 (Normal), 11 (Long) */}
          <div
            data-testid="hoop-selector"
            role="group"
            aria-label="Hoop Count"
            className="mt-1.5 inline-flex items-center gap-1 p-1 rounded-full bg-slate-950/80 border-2 border-amber-300/80 shadow-[0_6px_18px_rgba(15,23,42,0.38)]"
          >
            <span className="hidden sm:inline pl-2.5 pr-1 font-display font-bold text-[11px] uppercase tracking-wider text-amber-200/90 select-none">
              Hoops
            </span>
            {HOOP_COUNT_OPTIONS.map((opt) => {
              const active = selectedHoopCount === opt.count;
              return (
                <button
                  key={opt.count}
                  type="button"
                  data-testid={`hoop-opt-${opt.count}`}
                  aria-pressed={active}
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    onSelectHoopCount(opt.count);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectHoopCount(opt.count);
                    }
                  }}
                  className={`px-2.5 sm:px-3.5 py-1 rounded-full font-display font-bold text-xs sm:text-sm leading-tight transition-all cursor-pointer select-none whitespace-nowrap ${
                    active
                      ? 'bg-gradient-to-b from-amber-300 to-amber-400 text-slate-950 shadow-[0_2px_8px_rgba(251,191,36,0.45)]'
                      : 'text-amber-50/90 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`ml-1 text-[10px] sm:text-xs font-extrabold ${
                      active ? 'text-amber-950/85' : 'text-amber-200/75'
                    }`}
                  >
                    ({opt.tag})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Primary Actions: Single Horizontal Row on sm+/Desktop, Balanced 2x2 Grid on Narrow Portrait Phones */}
          <div
            data-testid="home-primary-actions"
            className="mt-2.5 sm:mt-3.5 grid grid-cols-2 sm:flex sm:flex-nowrap items-center justify-center gap-2 sm:gap-2.5 lg:gap-3.5 w-full max-w-[440px] sm:max-w-none"
          >
            <button
              type="button"
              data-testid="lets-learn-button"
              aria-label="Let's Learn Vocabulary Flashcards"
              onPointerDown={(e) => {
                if (!isPrimaryPointerEvent(e)) return;
                e.preventDefault();
                onOpenLearn();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenLearn();
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 md:px-5 lg:px-7 py-2.5 sm:py-3 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-sky-400 via-sky-500 to-blue-600 hover:from-sky-300 hover:to-blue-500 active:translate-y-1 text-white border-[3px] border-white border-b-[5px] sm:border-b-[6px] border-b-blue-800 shadow-[0_10px_24px_rgba(15,23,42,0.38)] font-display font-bold tracking-wide whitespace-nowrap transition-all cursor-pointer"
              style={{ fontSize: 'clamp(0.88rem, 1.6vw, 1.48rem)' }}
            >
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 shrink-0" />
              <span>Let&apos;s Learn</span>
            </button>

            <button
              type="button"
              data-testid="title-grammar-btn"
              aria-label="GRAMMAR"
              onPointerDown={(e) => {
                if (!isPrimaryPointerEvent(e)) return;
                e.preventDefault();
                onOpenGrammar();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenGrammar();
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 md:px-5 lg:px-7 py-2.5 sm:py-3 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 hover:from-amber-200 hover:to-orange-400 active:translate-y-1 text-slate-950 border-[3px] border-white border-b-[5px] sm:border-b-[6px] border-b-orange-700 shadow-[0_10px_24px_rgba(15,23,42,0.38)] font-display font-bold tracking-wide whitespace-nowrap transition-all cursor-pointer"
              style={{ fontSize: 'clamp(0.88rem, 1.6vw, 1.48rem)' }}
            >
              <span aria-hidden="true" className="text-base sm:text-xl leading-none">
                📖
              </span>
              <span>GRAMMAR</span>
            </button>

            <button
              type="button"
              data-start="true"
              data-testid="play-button"
              aria-label="Play 2-Player game"
              onPointerDown={(e) => {
                if (!isPrimaryPointerEvent(e)) return;
                e.preventDefault();
                onOpenPlayModal();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenPlayModal();
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 sm:px-6 md:px-7 lg:px-9 py-2.5 sm:py-3 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 active:translate-y-1 text-white border-[3px] border-white border-b-[5px] sm:border-b-[6px] border-b-emerald-800 shadow-[0_10px_24px_rgba(15,23,42,0.38)] font-display font-bold tracking-wider whitespace-nowrap transition-all cursor-pointer"
              style={{ fontSize: 'clamp(0.92rem, 1.68vw, 1.56rem)' }}
            >
              <Play className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6 fill-current shrink-0" />
              <span>PLAY</span>
            </button>

            <button
              type="button"
              data-testid="play-vs-robots-btn"
              aria-label="VS Robots Adventure Mode"
              onPointerDown={(e) => {
                if (!isPrimaryPointerEvent(e)) return;
                e.preventDefault();
                onOpenAdventure();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenAdventure();
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 md:px-5 lg:px-7 py-2.5 sm:py-3 rounded-2xl sm:rounded-3xl bg-gradient-to-b from-orange-400 via-orange-500 to-red-600 hover:from-orange-300 hover:to-red-500 active:translate-y-1 text-white border-[3px] border-amber-200 border-b-[5px] sm:border-b-[6px] border-b-red-800 shadow-[0_10px_24px_rgba(15,23,42,0.42)] font-display font-bold tracking-wide whitespace-nowrap transition-all cursor-pointer"
              style={{ fontSize: 'clamp(0.84rem, 1.55vw, 1.44rem)' }}
            >
              <span aria-hidden="true" className="text-base sm:text-xl leading-none">
                🤖
              </span>
              <span>VS ROBOTS</span>
            </button>
          </div>
        </div>
      </div>

      {/* COMPACT 2-COLUMN SHORT-LANDSCAPE LAYOUT (max-height: 540px — Phone Landscape & Address-Bar-Compressed Screens) */}
      <div
        data-testid="compact-home-layout"
        className="title-compact-2col relative z-10 flex-1 min-h-0 w-full items-end px-2.5 pb-2 pt-11 gap-2 pointer-events-none"
        style={{
          gridTemplateColumns: 'minmax(0, 1.32fr) minmax(215px, 0.92fr)',
        }}
      >
        {/* LEFT COLUMN: Compact Title + Mode Cards + Topic Filter (Scroll-Safe if ultra-short) */}
        <div className="home-scroll-safe pointer-events-auto max-h-full min-h-0 flex flex-col gap-1.5 rounded-2xl bg-slate-950/78 border border-amber-200/40 p-2 shadow-xl">
          <div className="flex items-center justify-between gap-2 shrink-0">
            <h2
              data-testid="compact-game-title"
              className="font-display font-bold text-white leading-none tracking-wide truncate title-stroke-sub"
              style={{ fontSize: 'clamp(1.05rem, 2.6vw, 1.45rem)' }}
            >
              Rock Paper Scissors
            </h2>
            <span className="shrink-0 px-2 py-0.5 rounded-full bg-amber-950/90 border border-amber-300/80 text-amber-100 font-display font-semibold text-[10px] tracking-wide">
              guorkhan.blogspot.com
            </span>
          </div>

          {/* Compact Mode Selector Cards */}
          <div className="grid grid-cols-3 gap-1.5 shrink-0" role="group" aria-label="Game Modes">
            {COMPACT_MODES.map((m) => {
              const isSelected = selectedMode === m.id;
              const countLabel =
                m.id === 'vocabulary' ? `${vocabCount} words` : `${sentenceCount} items`;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`compact-mode-${m.id}`}
                  aria-pressed={isSelected}
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    onSelectMode(m.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectMode(m.id);
                    }
                  }}
                  className={`flex flex-col items-center justify-center text-center rounded-xl border-2 px-1.5 py-1.5 transition-all cursor-pointer active:scale-[0.98] ${
                    isSelected ? m.activeClass : m.idleClass
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 font-display font-bold text-xs leading-tight">
                    {m.icon === 'vocab' && <BookOpen className="w-3.5 h-3.5 shrink-0" />}
                    {m.icon === 'blanks' && <PenLine className="w-3.5 h-3.5 shrink-0" />}
                    {m.icon === 'order' && <Layers className="w-3.5 h-3.5 shrink-0" />}
                    <span className="truncate">{m.shortTitle}</span>
                  </div>
                  <span
                    className={`text-[10px] font-bold leading-tight mt-0.5 ${
                      isSelected ? 'text-white/90' : 'text-slate-500'
                    }`}
                  >
                    {countLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Compact Topic Filter Pills + Compact 3-Way Hoop Count Segmented Selector */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 shrink-0">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Sentence Topic">
              {COMPACT_TOPICS.map((t) => {
                const active = selectedTopic === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`compact-topic-${t.id}`}
                    aria-pressed={active}
                    onPointerDown={(e) => {
                      if (!isPrimaryPointerEvent(e)) return;
                      e.preventDefault();
                      onSelectTopic(t.id);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectTopic(t.id);
                      }
                    }}
                    className={`px-1.5 py-0.5 rounded-lg border text-[10px] font-extrabold transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-xs'
                        : 'bg-slate-900/80 text-slate-200 border-slate-600 hover:bg-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            <div
              data-testid="compact-hoop-selector"
              role="group"
              aria-label="Hoop Count"
              className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-slate-900/95 border border-amber-300/75 shrink-0"
            >
              {HOOP_COUNT_OPTIONS.map((opt) => {
                const active = selectedHoopCount === opt.count;
                return (
                  <button
                    key={opt.count}
                    type="button"
                    data-testid={`compact-hoop-opt-${opt.count}`}
                    aria-pressed={active}
                    onPointerDown={(e) => {
                      if (!isPrimaryPointerEvent(e)) return;
                      e.preventDefault();
                      onSelectHoopCount(opt.count);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectHoopCount(opt.count);
                      }
                    }}
                    className={`px-1.5 py-0.5 rounded-full font-display font-bold text-[10px] leading-tight transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-400 text-slate-950 shadow-xs'
                        : 'text-amber-100/85 hover:text-white'
                    }`}
                  >
                    {opt.fullLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (PINNED & ALWAYS 100% VISIBLE): PLAY + PLAY VS ROBOTS + GRAMMAR + Let's Learn */}
        <div className="pointer-events-auto shrink-0 flex flex-col justify-center gap-1.5 rounded-2xl bg-slate-950/78 border border-amber-200/40 p-2 shadow-xl">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-start="true"
              data-testid="compact-play-btn"
              aria-label={`Play ${activeModeMeta.title}`}
              onPointerDown={(e) => {
                if (!isPrimaryPointerEvent(e)) return;
                e.preventDefault();
                onStartMode(selectedMode);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onStartMode(selectedMode);
                }
              }}
              className="min-h-[44px] px-2 py-1 rounded-xl bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 active:translate-y-0.5 text-white border-2 border-white border-b-4 border-b-emerald-800 shadow-lg font-display font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <div className="flex flex-col items-start leading-none min-w-0">
                <span className="text-sm tracking-wide">PLAY</span>
                <span className="text-[9px] font-semibold text-emerald-50/95 truncate max-w-full">
                  {activeModeMeta.shortTitle}
                </span>
              </div>
            </button>

            <button
              type="button"
              data-testid="compact-robots-btn"
              aria-label="Play vs Robots Adventure Mode"
              onPointerDown={(e) => {
                if (!isPrimaryPointerEvent(e)) return;
                e.preventDefault();
                onOpenAdventure();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenAdventure();
                }
              }}
              className="min-h-[44px] px-2 py-1 rounded-xl bg-gradient-to-b from-orange-400 via-orange-500 to-red-600 hover:from-orange-300 hover:to-red-500 active:translate-y-0.5 text-white border-2 border-amber-200 border-b-4 border-b-red-800 shadow-lg font-display font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <span aria-hidden="true" className="text-base leading-none shrink-0">
                🤖
              </span>
              <span className="text-xs leading-tight text-left">VS ROBOTS</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="compact-grammar-btn"
              aria-label="GRAMMAR"
              onPointerDown={(e) => {
                if (!isPrimaryPointerEvent(e)) return;
                e.preventDefault();
                onOpenGrammar();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenGrammar();
                }
              }}
              className="min-h-[36px] px-2 py-1 rounded-xl bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 hover:from-amber-200 hover:to-orange-400 active:translate-y-0.5 text-slate-950 border-2 border-white border-b-4 border-b-orange-700 shadow-md font-display font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <span aria-hidden="true" className="text-sm leading-none">
                📖
              </span>
              <span className="truncate">GRAMMAR</span>
            </button>

            <button
              type="button"
              data-testid="compact-learn-btn"
              aria-label="Let's Learn Vocabulary Flashcards"
              onPointerDown={(e) => {
                if (!isPrimaryPointerEvent(e)) return;
                e.preventDefault();
                onOpenLearn();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenLearn();
                }
              }}
              className="min-h-[36px] px-2 py-1 rounded-xl bg-gradient-to-b from-sky-400 via-sky-500 to-blue-600 hover:from-sky-300 hover:to-blue-500 active:translate-y-0.5 text-white border-2 border-white border-b-4 border-b-blue-800 shadow-md font-display font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Let&apos;s Learn</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
