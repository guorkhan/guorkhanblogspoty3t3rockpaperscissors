import React from 'react';
import { Check, FolderOpen, X } from 'lucide-react';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import type { CardFolder, GameMode, SentenceTopic } from '../game/types';
import { ClothingIllustration } from './ClothingIllustration';

interface ModeSelectModalProps {
  selectedTopic: SentenceTopic;
  folders: CardFolder[];
  activeFolderId: string;
  vocabCount: number;
  sentenceCount: number;
  imageStatusMap: Record<string, 'loading' | 'loaded' | 'error'>;
  onImageError: (url: string) => void;
  onSelectTopic: (topic: SentenceTopic) => void;
  onSelectFolder: (folderId: string) => void;
  onStartMode: (mode: GameMode) => void;
  onClose: () => void;
}

const TOPICS: { id: SentenceTopic; label: string }[] = [
  { id: 'all', label: 'All Mixed' },
  { id: 'clothes_have', label: 'Clothes (Have/Has got)' },
  { id: 'clothes_wearing', label: 'Clothes (Wearing)' },
  { id: 'appearance', label: 'Appearance (Hair & Eyes)' },
];

export const ModeSelectModal: React.FC<ModeSelectModalProps> = ({
  selectedTopic,
  folders,
  activeFolderId,
  vocabCount,
  sentenceCount,
  imageStatusMap,
  onImageError,
  onSelectTopic,
  onSelectFolder,
  onStartMode,
  onClose,
}) => {
  const activeFolder = folders.find((f) => f.id === activeFolderId) ?? folders[0];
  const sampleVocab = activeFolder?.vocabItems[0];
  const sampleVocabImg = sampleVocab?.imageUrl?.trim() || `./images/${sampleVocab?.filename ?? 'bag.png'}`;
  const sampleVocabLabel = sampleVocab?.label ?? 'bag';
  const sampleVocabDistractors = (activeFolder?.vocabItems ?? [])
    .filter((v) => v.label !== sampleVocabLabel)
    .slice(0, 3)
    .map((v) => v.label);
  const vocabPreviewOptions = [
    { letter: 'A', label: sampleVocabDistractors[0] ?? 'hat', correct: false },
    { letter: 'B', label: sampleVocabLabel, correct: true },
    { letter: 'C', label: sampleVocabDistractors[1] ?? 'coat', correct: false },
    { letter: 'D', label: sampleVocabDistractors[2] ?? 'shoes', correct: false },
  ];

  const fillBlankOptions = [
    { letter: 'A', label: 'red', correct: true },
    { letter: 'B', label: 'blue', correct: false },
    { letter: 'C', label: 'pink', correct: false },
    { letter: 'D', label: 'green', correct: false },
  ];

  const wordOrderBank = [
    { text: 'shirt', placed: false },
    { text: 'he', placed: true },
    { text: 'green', placed: false },
    { text: 'got', placed: false },
    { text: 'has', placed: true },
    { text: 'a', placed: false },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mode-select-title"
      data-testid="mode-select-modal"
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center bg-slate-950/70 p-2 sm:p-4"
      style={{ height: 'var(--app-h, 100dvh)' }}
    >
      <div className="modal-mode-card animate-pop-in relative w-full max-w-4xl max-h-full bg-white rounded-2xl sm:rounded-3xl border-[3px] sm:border-4 border-amber-400 shadow-2xl p-2.5 sm:p-5 flex flex-col gap-2 sm:gap-3.5 overflow-hidden">
        {/* Close Button */}
        <button
          type="button"
          aria-label="Close mode selection"
          onPointerDown={(e) => {
            if (!isPrimaryPointerEvent(e)) return;
            e.preventDefault();
            onClose();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClose();
            }
          }}
          className="modal-close-btn absolute top-2 right-2 sm:top-3.5 sm:right-3.5 w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center border border-slate-300 transition-colors cursor-pointer z-10"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        {/* Modal Heading */}
        <div className="modal-mode-head text-center pr-8 sm:pr-0 shrink-0">
          <h2
            id="mode-select-title"
            className="font-display font-bold text-slate-900 leading-tight"
            style={{ fontSize: 'clamp(1.15rem, 2.8vw, 1.9rem)' }}
          >
            Choose Game Mode
          </h2>
          <p className="modal-sub text-[11px] sm:text-sm font-semibold text-slate-500 mt-0.5">
            Tap a mode below to start the Rock Paper Scissors Race immediately!
          </p>
        </div>

        {/* Folder Picker (when custom folders exist) */}
        {folders.length > 1 && (
          <div className="shrink-0 flex flex-wrap items-center justify-center gap-1.5 bg-amber-50/90 border border-amber-200 rounded-xl px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-900 mr-0.5">
              <FolderOpen className="w-3.5 h-3.5 text-amber-600" />
              Folder:
            </span>
            {folders.map((folder) => {
              const active = folder.id === activeFolderId;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onPointerDown={(e) => {
                    if (!isPrimaryPointerEvent(e)) return;
                    e.preventDefault();
                    onSelectFolder(folder.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectFolder(folder.id);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-extrabold border transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-600 shadow-xs'
                      : 'bg-white text-slate-700 border-amber-200 hover:border-amber-400'
                  }`}
                >
                  {folder.name} ({folder.vocabItems.length})
                </button>
              );
            })}
          </div>
        )}

        {/* 3 Game Mode Cards: Authentic Real Question + Options Preview above the Bottom Mode Title */}
        <div className="modal-mode-grid grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3.5 items-stretch min-h-0 flex-1">
          {/* MODE 1: VOCABULARY */}
          <button
            type="button"
            data-testid="mode-btn-vocabulary"
            onPointerDown={(e) => {
              if (!isPrimaryPointerEvent(e)) return;
              e.preventDefault();
              onStartMode('vocabulary');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStartMode('vocabulary');
              }
            }}
            className="modal-mode-btn group flex flex-col justify-between text-left gap-1.5 sm:gap-2.5 p-2 sm:p-3.5 rounded-2xl bg-gradient-to-b from-sky-50 to-sky-100/90 hover:from-sky-100 hover:to-sky-200/90 border-2 border-sky-400 border-b-[4px] sm:border-b-[6px] border-b-sky-600 active:translate-y-0.5 transition-all shadow-md cursor-pointer min-h-0"
          >
            {/* Authentic Miniature Vocabulary Question Preview */}
            <div
              aria-hidden="true"
              className="modal-mode-preview w-full flex-1 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-2 rounded-xl bg-white/95 border border-sky-200 p-1.5 sm:p-2 shadow-xs group-hover:border-sky-300 transition-colors min-h-0"
            >
              {/* Centered real clothing card illustration */}
              <div className="modal-preview-img w-[52px] h-[52px] sm:w-full sm:h-[72px] shrink-0 rounded-lg sm:rounded-xl bg-sky-50/60 border border-sky-200/80 flex items-center justify-center overflow-hidden p-1">
                {imageStatusMap[sampleVocabImg] === 'error' ? (
                  <div className="w-[44px] h-[44px] sm:w-[64px] sm:h-[64px] flex items-center justify-center">
                    <ClothingIllustration
                      itemKey={sampleVocab?.itemKey ?? 'bag'}
                      color={sampleVocab?.defaultColor ?? 'red'}
                    />
                  </div>
                ) : (
                  <img
                    src={sampleVocabImg}
                    alt=""
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => onImageError(sampleVocabImg)}
                    className="max-h-full max-w-full object-contain"
                  />
                )}
              </div>

              {/* Real 2x2 A/B/C/D options */}
              <div className="flex-1 sm:flex-none grid grid-cols-2 gap-1 sm:gap-1.5 min-w-0">
                {vocabPreviewOptions.map((opt) => (
                  <div
                    key={opt.letter}
                    className={`modal-preview-opt flex items-center gap-1 px-1.5 py-1 sm:px-2 sm:py-1.5 rounded-lg border font-display font-bold text-[10px] sm:text-xs leading-none ${
                      opt.correct
                        ? 'bg-emerald-500 border-emerald-600 border-b-2 sm:border-b-[3px] border-b-emerald-700 text-white shadow-xs'
                        : 'bg-white border-sky-200 border-b-2 sm:border-b-[3px] border-b-sky-300 text-slate-800'
                    }`}
                  >
                    {opt.correct ? (
                      <Check className="w-3 h-3 shrink-0 stroke-[3.2]" />
                    ) : (
                      <span className="w-3.5 h-3.5 rounded bg-sky-100 text-sky-700 border border-sky-200 text-[8px] font-extrabold flex items-center justify-center shrink-0">
                        {opt.letter}
                      </span>
                    )}
                    <span className="truncate">{opt.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mode Title on the Bottom Row */}
            <div className="w-full flex items-baseline justify-between gap-2 shrink-0">
              <span className="modal-mode-title font-display font-bold text-base sm:text-xl text-sky-950 leading-none">
                Vocabulary
              </span>
              <span className="text-[10px] sm:text-[11px] font-extrabold text-sky-700/80 whitespace-nowrap tabular-nums">
                {vocabCount} words
              </span>
            </div>
          </button>

          {/* MODE 2: FILL IN THE BLANKS */}
          <button
            type="button"
            data-testid="mode-btn-fill_blanks"
            onPointerDown={(e) => {
              if (!isPrimaryPointerEvent(e)) return;
              e.preventDefault();
              onStartMode('fill_blanks');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStartMode('fill_blanks');
              }
            }}
            className="modal-mode-btn group flex flex-col justify-between text-left gap-1.5 sm:gap-2.5 p-2 sm:p-3.5 rounded-2xl bg-gradient-to-b from-emerald-50 to-emerald-100/90 hover:from-emerald-100 hover:to-emerald-200/90 border-2 border-emerald-400 border-b-[4px] sm:border-b-[6px] border-b-emerald-600 active:translate-y-0.5 transition-all shadow-md cursor-pointer min-h-0"
          >
            {/* Authentic Miniature Fill-in-the-Blanks Question Preview */}
            <div
              aria-hidden="true"
              className="modal-mode-preview w-full flex-1 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-2 rounded-xl bg-white/95 border border-emerald-200 p-1.5 sm:p-2 shadow-xs group-hover:border-emerald-300 transition-colors min-h-0"
            >
              {/* Top/Left: Real character illustration + sentence with dashed blank */}
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 sm:flex-none">
                <div className="modal-preview-char w-[44px] h-[50px] sm:w-[58px] sm:h-[64px] shrink-0 rounded-lg sm:rounded-xl bg-emerald-50/70 border border-emerald-200 overflow-hidden flex items-center justify-center">
                  <ClothingIllustration
                    illustration={{
                      subject: 'She',
                      category: 'clothes',
                      itemKey: 'dress',
                      color: 'red',
                    }}
                  />
                </div>
                <div className="flex-1 min-w-0 rounded-lg sm:rounded-xl bg-slate-50 border border-slate-200 border-b-2 px-1.5 py-1 sm:px-2 sm:py-1.5 text-[10px] sm:text-[11px] font-extrabold text-slate-900 leading-snug">
                  <span>She has got a </span>
                  <span className="inline-block px-1 py-0.5 mx-0.5 rounded bg-amber-50 border border-dashed border-amber-400 text-amber-800 font-display font-bold">
                    ___
                  </span>
                  <span> dress.</span>
                </div>
              </div>

              {/* Real 2x2 A/B/C/D options */}
              <div className="w-[126px] sm:w-full shrink-0 grid grid-cols-2 gap-1 sm:gap-1.5">
                {fillBlankOptions.map((opt) => (
                  <div
                    key={opt.letter}
                    className={`modal-preview-opt flex items-center gap-1 px-1.5 py-1 sm:px-2 sm:py-1.5 rounded-lg border font-display font-bold text-[10px] sm:text-xs leading-none ${
                      opt.correct
                        ? 'bg-emerald-500 border-emerald-600 border-b-2 sm:border-b-[3px] border-b-emerald-700 text-white shadow-xs'
                        : 'bg-white border-emerald-200 border-b-2 sm:border-b-[3px] border-b-emerald-300 text-slate-800'
                    }`}
                  >
                    {opt.correct ? (
                      <Check className="w-3 h-3 shrink-0 stroke-[3.2]" />
                    ) : (
                      <span className="w-3.5 h-3.5 rounded bg-emerald-100 text-emerald-700 border border-emerald-200 text-[8px] font-extrabold flex items-center justify-center shrink-0">
                        {opt.letter}
                      </span>
                    )}
                    <span className="truncate">{opt.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mode Title on the Bottom Row */}
            <div className="w-full flex items-baseline justify-between gap-2 shrink-0">
              <span className="modal-mode-title font-display font-bold text-base sm:text-xl text-emerald-950 leading-none">
                Fill in the Blanks
              </span>
              <span className="text-[10px] sm:text-[11px] font-extrabold text-emerald-700/80 whitespace-nowrap tabular-nums">
                {sentenceCount}
              </span>
            </div>
          </button>

          {/* MODE 3: WORD ORDER */}
          <button
            type="button"
            data-testid="mode-btn-word_order"
            onPointerDown={(e) => {
              if (!isPrimaryPointerEvent(e)) return;
              e.preventDefault();
              onStartMode('word_order');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onStartMode('word_order');
              }
            }}
            className="modal-mode-btn group flex flex-col justify-between text-left gap-1.5 sm:gap-2.5 p-2 sm:p-3.5 rounded-2xl bg-gradient-to-b from-amber-50 to-orange-100/90 hover:from-amber-100 hover:to-orange-200/90 border-2 border-orange-400 border-b-[4px] sm:border-b-[6px] border-b-orange-600 active:translate-y-0.5 transition-all shadow-md cursor-pointer min-h-0"
          >
            {/* Authentic Miniature Word Order Question Preview (Natural Sentence Line) */}
            <div
              aria-hidden="true"
              className="modal-mode-preview w-full flex-1 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-2 rounded-xl bg-white/95 border border-orange-200 p-1.5 sm:p-2 shadow-xs group-hover:border-orange-300 transition-colors min-h-0"
            >
              {/* Top/Left: Real character illustration + natural sentence line */}
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 sm:flex-none">
                <div className="modal-preview-char w-[44px] h-[50px] sm:w-[58px] sm:h-[64px] shrink-0 rounded-lg sm:rounded-xl bg-orange-50/70 border border-orange-200 overflow-hidden flex items-center justify-center">
                  <ClothingIllustration
                    illustration={{
                      subject: 'He',
                      category: 'clothes',
                      itemKey: 'shirt',
                      color: 'green',
                    }}
                  />
                </div>
                <div className="flex-1 min-w-0 rounded-lg sm:rounded-xl bg-orange-50/50 border border-orange-300 px-2 py-1.5 flex flex-wrap items-baseline gap-x-1 gap-y-0.5 font-display font-bold text-[11px] text-slate-900">
                  <span className="border-b-2 border-orange-400">He</span>
                  <span className="border-b-2 border-orange-400">has</span>
                  <span className="inline-block w-4 border-b-2 border-dashed border-slate-300" />
                  <span className="inline-block w-3 border-b-2 border-dashed border-slate-300" />
                  <span className="inline-block w-5 border-b-2 border-dashed border-slate-300" />
                  <span className="text-slate-400">.</span>
                </div>
              </div>

              {/* Bottom/Right: Real shuffled lowercase word bank tiles */}
              <div className="w-[126px] sm:w-full shrink-0 flex flex-wrap items-center gap-1">
                {wordOrderBank.map((tile) => (
                  <span
                    key={tile.text}
                    className={`px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md sm:rounded-lg border font-display font-bold text-[10px] sm:text-[11px] leading-none ${
                      tile.placed
                        ? 'opacity-35 bg-slate-100 border-slate-300 text-slate-400'
                        : 'bg-white border-orange-300 border-b-2 sm:border-b-[3px] border-b-orange-400 text-slate-800 shadow-2xs'
                    }`}
                  >
                    {tile.text}
                  </span>
                ))}
              </div>
            </div>

            {/* Mode Title on the Bottom Row */}
            <div className="w-full flex items-baseline justify-between gap-2 shrink-0">
              <span className="modal-mode-title font-display font-bold text-base sm:text-xl text-orange-950 leading-none">
                Word Order
              </span>
              <span className="text-[10px] sm:text-[11px] font-extrabold text-orange-700/80 whitespace-nowrap tabular-nums">
                {sentenceCount}
              </span>
            </div>
          </button>
        </div>

        {/* Topic Selector for Fill in the Blanks & Word Order */}
        <div className="modal-mode-topics shrink-0 bg-slate-50 border-2 border-slate-200 rounded-xl sm:rounded-2xl p-2 sm:p-2.5 flex flex-col gap-1.5">
          <span className="modal-topic-label text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-slate-500 text-center">
            Sentence Topic (Fill in the Blanks &amp; Word Order)
          </span>
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {TOPICS.map((t) => {
              const active = selectedTopic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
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
                  className={`px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-extrabold border-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-amber-300 border-slate-900 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                  }`}
                >
                  {t.id === 'all' ? `${t.label} (${sentenceCount})` : t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
