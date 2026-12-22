import React, { useEffect } from 'react';
import { ArrowRight, BookOpen, GraduationCap, X } from 'lucide-react';
import { ClothingIllustration } from './ClothingIllustration';

interface LearnHubModalProps {
  folderName: string;
  vocabCount: number;
  imageStatusMap: Record<string, 'loading' | 'loaded' | 'error'>;
  onImageError: (url: string) => void;
  onSelectFlashcards: () => void;
  onSelectGrammar: () => void;
  onClose: () => void;
}

export const LearnHubModal: React.FC<LearnHubModalProps> = ({
  folderName,
  vocabCount,
  imageStatusMap,
  onImageError,
  onSelectFlashcards,
  onSelectGrammar,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const bagUrl = './images/bag.png';
  const showBagImg = imageStatusMap[bagUrl] !== 'error';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="learn-hub-title"
      data-testid="learn-hub-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-6 overflow-y-auto"
    >
      <div className="animate-pop-in relative w-full max-w-4xl rounded-[28px] bg-white border-4 border-sky-400 shadow-2xl p-5 sm:p-7 flex flex-col gap-5">
        {/* Close Button */}
        <button
          type="button"
          data-testid="learn-hub-close"
          onClick={onClose}
          aria-label="Close Let's Learn menu"
          className="absolute top-4 right-4 w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Clean Header */}
        <div className="text-center pr-8 sm:pr-0">
          <h2
            id="learn-hub-title"
            className="font-display font-bold text-slate-900 leading-tight"
            style={{ fontSize: 'clamp(1.65rem, 3vw, 2.35rem)' }}
          >
            Let&apos;s Learn
          </h2>
          <p className="text-slate-500 font-semibold text-sm sm:text-base mt-1">
            {folderName} · Choose a classroom lesson to present on the board
          </p>
        </div>

        {/* Two Clear Classroom Options: Flashcards vs Grammar */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {/* Option 1: Flashcards */}
          <button
            type="button"
            data-testid="learn-choose-flashcards"
            onClick={onSelectFlashcards}
            className="group text-left rounded-3xl border-2 border-sky-300 border-b-[5px] border-b-sky-500 bg-sky-50/75 hover:bg-sky-50 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all active:translate-y-0.5 cursor-pointer"
          >
            {/* Real Miniature Flashcard Preview */}
            <div className="w-full rounded-2xl bg-white border border-sky-200/90 p-3.5 sm:p-4 shadow-xs flex items-center gap-4 min-h-[152px]">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl bg-slate-50 border border-slate-200/80 p-2 flex items-center justify-center shrink-0">
                {showBagImg ? (
                  <img
                    src={bagUrl}
                    alt="bag"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    onError={() => onImageError(bagUrl)}
                    className="w-full h-full object-contain select-none"
                  />
                ) : (
                  <ClothingIllustration
                    itemKey="bag"
                    color="red"
                    className="w-full h-full"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1 flex flex-col gap-1">
                <span className="font-display font-bold text-2xl sm:text-3xl text-slate-900 leading-none">
                  bag
                </span>
                <span className="font-display font-semibold text-sm sm:text-base text-sky-700 leading-snug">
                  It is a red bag.
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-500">
                  O kırmızı bir çanta.
                </span>
              </div>
            </div>

            {/* Bottom Title Row */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <BookOpen className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xl sm:text-2xl text-slate-900 leading-tight">
                    Flashcards
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-600">
                    {vocabCount} Vocabulary · 3 Atatürk · Audio
                  </div>
                </div>
              </div>
              <span className="w-9 h-9 rounded-xl bg-white border border-sky-200 text-sky-600 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                <ArrowRight className="w-5 h-5" />
              </span>
            </div>
          </button>

          {/* Option 2: Grammar Studio */}
          <button
            type="button"
            data-testid="learn-choose-grammar"
            onClick={onSelectGrammar}
            className="group text-left rounded-3xl border-2 border-emerald-300 border-b-[5px] border-b-emerald-500 bg-emerald-50/75 hover:bg-emerald-50 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all active:translate-y-0.5 cursor-pointer"
          >
            {/* Real Miniature Grammar Formula Preview */}
            <div className="w-full rounded-2xl bg-white border border-emerald-200/90 p-3.5 sm:p-4 shadow-xs flex flex-col justify-center gap-2.5 min-h-[152px]">
              <div className="rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-display font-bold text-sm sm:text-base text-slate-800">
                  I / You / We / They
                </span>
                <span className="font-display font-bold text-sm sm:text-base text-sky-700">
                  have got
                </span>
              </div>
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-display font-bold text-sm sm:text-base text-slate-800">
                  He / She / It / Atatürk
                </span>
                <span className="font-display font-bold text-sm sm:text-base text-rose-700">
                  has got
                </span>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-display font-bold text-sm sm:text-base text-slate-800">
                  I am / He is wearing
                </span>
                <span className="font-display font-bold text-xs sm:text-sm text-emerald-700">
                  giyiyorum · giyiyor
                </span>
              </div>
            </div>

            {/* Bottom Title Row */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <GraduationCap className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xl sm:text-2xl text-slate-900 leading-tight">
                    Grammar
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-600">
                    Have / Has got · Am / Is / Are wearing
                  </div>
                </div>
              </div>
              <span className="w-9 h-9 rounded-xl bg-white border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform">
                <ArrowRight className="w-5 h-5" />
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
