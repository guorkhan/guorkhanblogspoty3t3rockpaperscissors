import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { isPrimaryPointerEvent } from '../game/kioskGuards';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  RotateCcw,
  Shirt,
  Sparkles,
  Star,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import {
  GRAMMAR_QUIZ_QUESTIONS,
  HAVE_GOT_MACHINE_OBJECTS,
  HAVE_GOT_MACHINE_SUBJECTS,
  WEARING_MACHINE_OBJECTS,
  buildHaveGotMachineSentence,
  buildWearingMachineSentence,
  computeQuizStars,
  type GrammarTabId,
  type HaveGotMachineObject,
  type MachineSubjectId,
  type Polarity,
  type WearingMachineObject,
} from '../game/grammar';
import { soundEngine } from '../game/soundEngine';
import type { IllustrationSpec } from '../game/types';
import { ClothingIllustration } from './ClothingIllustration';

interface GrammarStudioModalProps {
  /** True when opened from active gameplay (shows "Oyuna Dön" and resumes game on close) */
  isInGame?: boolean;
  onClose: () => void;
  onBackToHub?: () => void;
  onSwitchToFlashcards?: () => void;
}

/** Smartboard-instant pointerDown + keyboard Enter/Space trigger */
function pressProps(handler: () => void, disabled = false) {
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (disabled) return;
      if (!isPrimaryPointerEvent(e)) return;
      e.preventDefault();
      handler();
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (disabled) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handler();
      }
    },
  };
}

/* Consistent Color-Coded Inline Grammar Chips */
const BlueSubj: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-block px-2 py-0.5 rounded-lg bg-blue-100 border border-blue-300 text-blue-900 font-display font-bold">
    {children}
  </span>
);

const OrangeSubj: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-block px-2 py-0.5 rounded-lg bg-orange-100 border border-orange-300 text-orange-900 font-display font-bold">
    {children}
  </span>
);

const GreenVerb: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-block px-2 py-0.5 rounded-lg bg-emerald-100 border border-emerald-400 text-emerald-900 font-display font-bold">
    {children}
  </span>
);

const RedVerb: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-block px-2 py-0.5 rounded-lg bg-rose-100 border border-rose-400 text-rose-900 font-display font-bold">
    {children}
  </span>
);

const PurpleItem: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="inline-block px-2 py-0.5 rounded-lg bg-purple-100 border border-purple-300 text-purple-900 font-display font-bold">
    {children}
  </span>
);

const MiniSvgCard: React.FC<{ spec: IllustrationSpec; sizeClass?: string }> = ({
  spec,
  sizeClass = 'w-20 h-20 sm:w-24 sm:h-24',
}) => (
  <div
    className={`${sizeClass} rounded-2xl bg-slate-50 border-2 border-slate-200/90 p-1.5 flex items-center justify-center shrink-0 overflow-hidden`}
  >
    <ClothingIllustration illustration={spec} className="w-full h-full" />
  </div>
);

export const GrammarStudioModal: React.FC<GrammarStudioModalProps> = ({
  isInGame = false,
  onClose,
  onBackToHub,
  onSwitchToFlashcards,
}) => {
  const [activeTab, setActiveTab] = useState<GrammarTabId>('have_got');

  // Tab 1: Cümle Makinesi state
  const [haveSubject, setHaveSubject] = useState<MachineSubjectId>('She');
  const [havePolarity, setHavePolarity] = useState<Polarity>('positive');
  const [haveObjectId, setHaveObjectId] =
    useState<HaveGotMachineObject['id']>('pink_hat');

  // Tab 2: Interactive swap step toggle (lets teacher toggle statement <-> question live!)
  const [swapHighlight, setSwapHighlight] = useState(true);

  // Tab 3: Kıyafet Giydirme Makinesi state
  const [wearSubject, setWearSubject] = useState<MachineSubjectId>('She');
  const [wearObjectId, setWearObjectId] =
    useState<WearingMachineObject['id']>('yellow_dress');

  // Tab 4: 12-question Mini Quiz state
  const [quizIndex, setQuizIndex] = useState(0);
  const [pickedOption, setPickedOption] = useState<string | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const [isSpeaking, setIsSpeaking] = useState(false);

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore TTS cancel error
      }
    }
    setIsSpeaking(false);
  }, []);

  const speakEnglish = useCallback(
    (text: string) => {
      stopSpeech();
      soundEngine.unlock();
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'en-US';
        utter.rate = 0.88;
        utter.onstart = () => setIsSpeaking(true);
        utter.onend = () => setIsSpeaking(false);
        utter.onerror = () => setIsSpeaking(false);
        setIsSpeaking(true);
        window.speechSynthesis.speak(utter);
      } catch {
        setIsSpeaking(false);
      }
    },
    [stopSpeech]
  );

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopSpeech();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stopSpeech]);

  const builtHave = useMemo(
    () => buildHaveGotMachineSentence(haveSubject, havePolarity, haveObjectId),
    [haveSubject, havePolarity, haveObjectId]
  );

  const builtWear = useMemo(
    () => buildWearingMachineSentence(wearSubject, wearObjectId),
    [wearSubject, wearObjectId]
  );

  const currentQuiz = GRAMMAR_QUIZ_QUESTIONS[quizIndex];
  const isQuizAnswered = pickedOption !== null;
  const isQuizCorrect = pickedOption === currentQuiz.correctAnswer;
  const earnedStars = computeQuizStars(quizScore, GRAMMAR_QUIZ_QUESTIONS.length);

  const handleSelectQuizOption = (option: string) => {
    if (pickedOption !== null) return;
    soundEngine.unlock();
    setPickedOption(option);
    if (option === currentQuiz.correctAnswer) {
      soundEngine.playCorrect();
      setQuizScore((prev) => prev + 1);
      speakEnglish(currentQuiz.fullSentence);
    } else {
      soundEngine.playWrong();
    }
  };

  const handleNextQuiz = () => {
    soundEngine.playTap();
    stopSpeech();
    if (quizIndex >= GRAMMAR_QUIZ_QUESTIONS.length - 1) {
      setQuizFinished(true);
      soundEngine.playVictory();
    } else {
      setQuizIndex((prev) => prev + 1);
      setPickedOption(null);
    }
  };

  const handleRestartQuiz = () => {
    soundEngine.playTap();
    stopSpeech();
    setQuizIndex(0);
    setPickedOption(null);
    setQuizScore(0);
    setQuizFinished(false);
  };

  const tabs: { id: GrammarTabId; label: string; shortLabel: string }[] = [
    { id: 'have_got', label: '1. have / has got', shortLabel: '1. have/has' },
    { id: 'questions', label: '2. Soru & Kısa Cevap', shortLabel: '2. Soru' },
    { id: 'wearing', label: '3. am / is / are wearing', shortLabel: '3. wearing' },
    { id: 'quiz', label: '4. Hızlı Alıştırma (12)', shortLabel: '4. Quiz (12)' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="grammar-studio-title"
      data-testid="grammar-studio-modal"
      className="fixed top-0 left-0 right-0 z-50 w-full bg-[#F3F6FB] flex flex-col overflow-hidden select-none"
      style={{ height: 'var(--app-h, 100dvh)' }}
    >
      {/* TOP BAR: Title, Color Legend & Exit / Return to Game */}
      <header className="shrink-0 bg-white border-b-2 border-slate-200 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          {onBackToHub && !isInGame && (
            <button
              type="button"
              data-testid="grammar-back-btn"
              {...pressProps(() => {
                soundEngine.playTap();
                stopSpeech();
                onBackToHub();
              })}
              className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 font-bold text-xs sm:text-sm cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Geri</span>
            </button>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="grammar-studio-title"
                className="font-display font-bold text-base sm:text-xl text-slate-900 leading-tight truncate"
              >
                GRAMMAR · GRAMER ÖĞREN
              </h2>
              {isInGame && (
                <p className="text-[11px] font-bold text-amber-700 leading-none">
                  Oyun duraklatıldı — kapatınca kaldığın yerden devam eder
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Consistent Color-Code Legend (visible on md+) */}
        <div className="hidden xl:flex items-center gap-1.5 text-xs font-bold">
          <span className="px-2 py-0.5 rounded-md bg-blue-100 border border-blue-300 text-blue-900">
            I / You / We / They
          </span>
          <span className="px-2 py-0.5 rounded-md bg-orange-100 border border-orange-300 text-orange-900">
            He / She / It
          </span>
          <span className="px-2 py-0.5 rounded-md bg-emerald-100 border border-emerald-400 text-emerald-900">
            Doğru Kalıp
          </span>
          <span className="px-2 py-0.5 rounded-md bg-rose-100 border border-rose-400 text-rose-900">
            Olumsuz
          </span>
          <span className="px-2 py-0.5 rounded-md bg-purple-100 border border-purple-300 text-purple-900">
            Kıyafet / Özellik
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onSwitchToFlashcards && !isInGame && (
            <button
              type="button"
              data-testid="grammar-switch-flashcards"
              {...pressProps(() => {
                soundEngine.playTap();
                stopSpeech();
                onSwitchToFlashcards();
              })}
              className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-300 text-sky-800 font-display font-bold text-xs sm:text-sm cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Flashcards</span>
            </button>
          )}

          <button
            type="button"
            data-testid="grammar-close-btn"
            {...pressProps(() => {
              soundEngine.playTap();
              stopSpeech();
              onClose();
            })}
            className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-3.5 sm:px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs sm:text-sm shadow-xs cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{isInGame ? 'Oyuna Dön' : 'Kapat'}</span>
          </button>
        </div>
      </header>

      {/* 4-TAB SMARTBOARD NAVIGATION BAR */}
      <nav
        role="tablist"
        aria-label="Gramer sekmeleri"
        className="shrink-0 bg-white/90 border-b border-slate-200 px-3 sm:px-5 py-2"
      >
        <div className="max-w-6xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-2">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`grammar-tab-${tab.id}`}
                {...pressProps(() => {
                  soundEngine.playTap();
                  stopSpeech();
                  setActiveTab(tab.id);
                })}
                className={`min-h-[42px] sm:min-h-[46px] px-2.5 sm:px-3 rounded-2xl border-2 border-b-4 font-display font-bold text-xs sm:text-sm md:text-base transition-all cursor-pointer flex items-center justify-center text-center ${
                  active
                    ? 'bg-emerald-600 border-emerald-700 border-b-emerald-800 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-200 border-b-slate-300 text-slate-700'
                }`}
              >
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* SCROLLABLE CONTENT STAGE (Strictly inside 100dvh!) */}
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 sm:px-5 py-3 sm:py-4">
        <div className="max-w-6xl mx-auto flex flex-col gap-4 pb-6">
          {/* ============================================================== */}
          {/* SEKME 1: have got / has got (Sahip Olmak — "Var")              */}
          {/* ============================================================== */}
          {activeTab === 'have_got' && (
            <div data-testid="grammar-panel-have_got" className="flex flex-col gap-4">
              {/* 1. Altın Kural Kartı (Yan Yana 2 Büyük Kutu) */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {/* Mavi Kutu */}
                <div className="rounded-3xl bg-white border-2 border-blue-400 shadow-xs p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-3.5 py-1.5 rounded-xl bg-blue-600 text-white font-display font-bold text-lg sm:text-xl">
                      I / You / We / They
                    </span>
                    <ArrowRight className="w-6 h-6 text-blue-500 shrink-0" />
                    <span className="px-3.5 py-1.5 rounded-xl bg-emerald-100 border-2 border-emerald-500 text-emerald-900 font-display font-bold text-xl sm:text-2xl">
                      have got
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-blue-100 text-sm sm:text-base font-bold">
                    <span className="text-slate-600">
                      Kısaltma: <strong className="text-emerald-700">&apos;ve got</strong>{' '}
                      <span className="text-slate-400">(var)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-slate-600">Olumsuz:</span>
                      <RedVerb>haven&apos;t got</RedVerb>
                      <span className="text-rose-700">(yok)</span>
                    </span>
                  </div>
                </div>

                {/* Turuncu Kutu */}
                <div className="rounded-3xl bg-white border-2 border-orange-400 shadow-xs p-4 sm:p-5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-3.5 py-1.5 rounded-xl bg-orange-500 text-white font-display font-bold text-lg sm:text-xl">
                      He / She / It
                    </span>
                    <ArrowRight className="w-6 h-6 text-orange-500 shrink-0" />
                    <span className="px-3.5 py-1.5 rounded-xl bg-emerald-100 border-2 border-emerald-500 text-emerald-900 font-display font-bold text-xl sm:text-2xl">
                      has got
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-orange-100 text-sm sm:text-base font-bold">
                    <span className="text-slate-600">
                      Kısaltma: <strong className="text-emerald-700">&apos;s got</strong>{' '}
                      <span className="text-slate-400">(var)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="text-slate-600">Olumsuz:</span>
                      <RedVerb>hasn&apos;t got</RedVerb>
                      <span className="text-rose-700">(yok)</span>
                    </span>
                  </div>
                </div>
              </section>

              {/* 2. Görselli Örnek Kartları (4 Kart, Mevcut SVG Karakter/Kıyafet Görselleriyle) */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Örnek 1 */}
                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 sm:p-4 flex items-center gap-3.5 shadow-xs">
                  <MiniSvgCard
                    spec={{ subject: 'I', category: 'eyes', eyeColor: 'green' }}
                  />
                  <div className="min-w-0 flex-1 flex flex-col gap-1.5 text-sm sm:text-base font-semibold">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <BlueSubj>I</BlueSubj>
                      <GreenVerb>have got</GreenVerb>
                      <PurpleItem>green eyes</PurpleItem>
                      <span>.</span>
                      <span className="text-xs sm:text-sm text-slate-500">
                        (Benim yeşil gözlerim var.)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                      <BlueSubj>I</BlueSubj>
                      <RedVerb>haven&apos;t got</RedVerb>
                      <PurpleItem>blue eyes</PurpleItem>
                      <span>.</span>
                      <span className="text-xs sm:text-sm text-slate-500">
                        (Mavi gözlerim yok.)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Örnek 2 */}
                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 sm:p-4 flex items-center gap-3.5 shadow-xs">
                  <MiniSvgCard
                    spec={{
                      subject: 'She',
                      category: 'clothes',
                      itemKey: 'hat',
                      color: 'pink',
                    }}
                  />
                  <div className="min-w-0 flex-1 flex flex-col gap-1.5 text-sm sm:text-base font-semibold">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <OrangeSubj>She</OrangeSubj>
                      <GreenVerb>has got</GreenVerb>
                      <PurpleItem>a pink hat</PurpleItem>
                      <span>.</span>
                      <span className="text-xs sm:text-sm text-slate-500">
                        (Onun pembe bir şapkası var.)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                      <OrangeSubj>She</OrangeSubj>
                      <RedVerb>hasn&apos;t got</RedVerb>
                      <PurpleItem>a red hat</PurpleItem>
                      <span>.</span>
                      <span className="text-xs sm:text-sm text-slate-500">
                        (Kırmızı şapkası yok.)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Örnek 3 */}
                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 sm:p-4 flex items-center gap-3.5 shadow-xs">
                  <MiniSvgCard
                    spec={{
                      subject: 'He',
                      category: 'school_bag',
                      itemKey: 'bag',
                      color: 'blue',
                    }}
                  />
                  <div className="min-w-0 flex-1 flex flex-col gap-1.5 text-sm sm:text-base font-semibold">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <OrangeSubj>He</OrangeSubj>
                      <GreenVerb>has got</GreenVerb>
                      <PurpleItem>a school bag</PurpleItem>
                      <span>.</span>
                      <span className="text-xs sm:text-sm text-slate-500">
                        (Onun bir okul çantası var.)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                      <OrangeSubj>He</OrangeSubj>
                      <RedVerb>hasn&apos;t got</RedVerb>
                      <PurpleItem>sunglasses</PurpleItem>
                      <span>.</span>
                      <span className="text-xs sm:text-sm text-slate-500">
                        (Güneş gözlüğü yok.)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Örnek 4 */}
                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 sm:p-4 flex items-center gap-3.5 shadow-xs">
                  <MiniSvgCard
                    spec={{
                      subject: 'He',
                      category: 'clothes',
                      itemKey: 'jeans',
                      color: 'blue',
                    }}
                  />
                  <div className="min-w-0 flex-1 flex flex-col gap-1.5 text-sm sm:text-base font-semibold">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      <BlueSubj>They</BlueSubj>
                      <GreenVerb>have got</GreenVerb>
                      <PurpleItem>blue jeans</PurpleItem>
                      <span>.</span>
                    </div>
                    <span className="text-xs sm:text-sm text-slate-500">
                      (Onların mavi kot pantolonu var.)
                    </span>
                  </div>
                </div>
              </section>

              {/* 3. Dikkat Kutusu ("a" Tuzağı!) */}
              <section className="rounded-3xl bg-amber-50 border-2 border-amber-400 p-4 grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-display font-bold text-base sm:text-lg text-amber-950">
                      Dikkat: &quot;a&quot; Tuzağı! — Tek kıyafetlerde <span className="text-emerald-700 underline">a</span> kullanılır:
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5 text-sm sm:text-base">
                      <PurpleItem>a scarf</PurpleItem>
                      <PurpleItem>a shirt</PurpleItem>
                      <PurpleItem>a dress</PurpleItem>
                      <PurpleItem>a coat</PurpleItem>
                    </div>
                  </div>
                </div>

                <div className="border-t md:border-t-0 md:border-l border-amber-300 pt-2.5 md:pt-0 md:pl-4">
                  <div className="font-display font-bold text-base sm:text-lg text-rose-900">
                    Çift / çoğul kıyafetlerde ve saç / gözde <span className="text-rose-700 underline">a KULLANILMAZ:</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-sm sm:text-base">
                    <PurpleItem>boots</PurpleItem>
                    <PurpleItem>socks</PurpleItem>
                    <PurpleItem>sunglasses</PurpleItem>
                    <PurpleItem>jeans</PurpleItem>
                    <PurpleItem>curly hair</PurpleItem>
                    <PurpleItem>green eyes</PurpleItem>
                  </div>
                </div>
              </section>

              {/* 4. Etkileşimli "Cümle Makinesi" */}
              <section
                data-testid="have-got-machine"
                className="rounded-3xl bg-white border-2 border-emerald-400 shadow-sm p-4 sm:p-5 flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-emerald-600" />
                    <h3 className="font-display font-bold text-lg sm:text-2xl text-slate-900">
                      Etkileşimli Cümle Makinesi
                    </h3>
                  </div>
                  <button
                    type="button"
                    data-testid="have-machine-listen"
                    {...pressProps(() => speakEnglish(builtHave.english))}
                    className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-xl font-display font-bold text-sm border-2 cursor-pointer ${
                      isSpeaking
                        ? 'bg-sky-600 border-sky-700 text-white'
                        : 'bg-sky-500 hover:bg-sky-400 border-sky-600 text-white'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Dinle</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  {/* Controls */}
                  <div className="lg:col-span-7 flex flex-col gap-3">
                    {/* Özne + Olumlu/Olumsuz */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 w-full sm:w-auto">
                        1. Özne:
                      </span>
                      {HAVE_GOT_MACHINE_SUBJECTS.map((s) => {
                        const selected = haveSubject === s.id;
                        const activeCls =
                          s.tone === 'blue'
                            ? 'bg-blue-600 border-blue-700 text-white'
                            : 'bg-orange-500 border-orange-600 text-white';
                        const idleCls =
                          s.tone === 'blue'
                            ? 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                            : 'bg-orange-50 border-orange-300 text-orange-900 hover:bg-orange-100';
                        return (
                          <button
                            key={s.id}
                            type="button"
                            data-testid={`have-machine-subj-${s.id}`}
                            {...pressProps(() => {
                              soundEngine.playTap();
                              setHaveSubject(s.id);
                            })}
                            className={`h-11 px-4 rounded-xl border-2 border-b-4 font-display font-bold text-base sm:text-lg cursor-pointer ${
                              selected ? activeCls : idleCls
                            }`}
                          >
                            {s.label}
                          </button>
                        );
                      })}

                      <span className="hidden sm:inline text-slate-300 mx-1">|</span>

                      <button
                        type="button"
                        data-testid="have-machine-pos"
                        {...pressProps(() => {
                          soundEngine.playTap();
                          setHavePolarity('positive');
                        })}
                        className={`h-11 px-4 rounded-xl border-2 border-b-4 font-display font-bold text-sm sm:text-base cursor-pointer ${
                          havePolarity === 'positive'
                            ? 'bg-emerald-600 border-emerald-700 text-white'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                        }`}
                      >
                        + Var
                      </button>

                      <button
                        type="button"
                        data-testid="have-machine-neg"
                        {...pressProps(() => {
                          soundEngine.playTap();
                          setHavePolarity('negative');
                        })}
                        className={`h-11 px-4 rounded-xl border-2 border-b-4 font-display font-bold text-sm sm:text-base cursor-pointer ${
                          havePolarity === 'negative'
                            ? 'bg-rose-600 border-rose-700 text-white'
                            : 'bg-rose-50 border-rose-300 text-rose-900 hover:bg-rose-100'
                        }`}
                      >
                        - Yok
                      </button>
                    </div>

                    {/* Nesne */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 w-full">
                        2. Kıyafet / Özellik:
                      </span>
                      {HAVE_GOT_MACHINE_OBJECTS.map((obj) => {
                        const selected = haveObjectId === obj.id;
                        return (
                          <button
                            key={obj.id}
                            type="button"
                            data-testid={`have-machine-obj-${obj.id}`}
                            {...pressProps(() => {
                              soundEngine.playTap();
                              setHaveObjectId(obj.id);
                            })}
                            className={`h-10 px-3.5 rounded-xl border-2 border-b-4 font-display font-bold text-sm sm:text-base cursor-pointer ${
                              selected
                                ? 'bg-purple-600 border-purple-700 text-white'
                                : 'bg-purple-50 border-purple-300 text-purple-900 hover:bg-purple-100'
                            }`}
                          >
                            {obj.phrase}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Result Card with SVG */}
                  <div className="lg:col-span-5 rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex items-center gap-4">
                    <MiniSvgCard
                      spec={builtHave.illustration}
                      sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-2">
                      <div
                        data-testid="have-machine-output"
                        className="flex flex-wrap items-center gap-1.5 font-display font-bold text-lg sm:text-2xl leading-snug"
                      >
                        {builtHave.subjectTone === 'blue' ? (
                          <BlueSubj>{builtHave.subjectPart}</BlueSubj>
                        ) : (
                          <OrangeSubj>{builtHave.subjectPart}</OrangeSubj>
                        )}
                        {builtHave.isNegative ? (
                          <RedVerb>{builtHave.verbPart}</RedVerb>
                        ) : (
                          <GreenVerb>{builtHave.verbPart}</GreenVerb>
                        )}
                        <PurpleItem>{builtHave.objectPart}</PurpleItem>
                        <span className="text-slate-900">.</span>
                      </div>
                      <p
                        data-testid="have-machine-turkish"
                        className="font-bold text-slate-600 text-sm sm:text-base"
                      >
                        {builtHave.turkish}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* SEKME 2: Soru & Kısa Cevap (Have / Has ... got?)               */}
          {/* ============================================================== */}
          {activeTab === 'questions' && (
            <div data-testid="grammar-panel-questions" className="flex flex-col gap-4">
              {/* 1. Sihirli Yer Değiştirme Kuralı */}
              <section className="rounded-3xl bg-white border-2 border-sky-400 shadow-xs p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
                      <HelpCircle className="w-6 h-6" />
                    </span>
                    <div>
                      <h3 className="font-display font-bold text-lg sm:text-2xl text-slate-900">
                        Sihirli Yer Değiştirme Kuralı
                      </h3>
                      <p className="font-bold text-sm sm:text-base text-sky-800">
                        Soru sorarken <GreenVerb>Have</GreenVerb> veya{' '}
                        <GreenVerb>Has</GreenVerb> cümlenin en başına geçer!
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="swap-demo-btn"
                    {...pressProps(() => {
                      soundEngine.playTap();
                      setSwapHighlight((prev) => !prev);
                    })}
                    className="h-10 px-4 rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-300 text-sky-900 font-display font-bold text-xs sm:text-sm cursor-pointer"
                  >
                    {swapHighlight ? 'Yer Değişimini Vurgula ✨' : 'Tekrar Göster ✨'}
                  </button>
                </div>

                {/* 2 Visual Arrow Swap Rows */}
                <div className="flex flex-col gap-3">
                  {/* Swap Example 1 */}
                  <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3.5 flex flex-col lg:flex-row items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center justify-center gap-1.5 text-base sm:text-xl font-display font-bold">
                      <OrangeSubj>She</OrangeSubj>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-lg bg-emerald-500 text-white transition-transform duration-300 ${
                          swapHighlight ? 'scale-110 shadow-sm' : 'scale-100'
                        }`}
                      >
                        has
                      </span>
                      <span className="text-slate-800">got</span>
                      <PurpleItem>a red dress</PurpleItem>
                      <span>.</span>
                    </div>

                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 font-display font-bold text-xs sm:text-sm shrink-0">
                      <span>Has başa geçer</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>

                    <div className="flex flex-col items-center lg:items-end gap-0.5">
                      <div className="flex flex-wrap items-center justify-center gap-1.5 text-base sm:text-xl font-display font-bold">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white transition-transform duration-300 ${
                            swapHighlight ? 'scale-110 shadow-sm' : 'scale-100'
                          }`}
                        >
                          Has
                        </span>
                        <OrangeSubj>she</OrangeSubj>
                        <span className="text-slate-800">got</span>
                        <PurpleItem>a red dress</PurpleItem>
                        <span className="text-sky-700 font-extrabold">?</span>
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-slate-500">
                        (Kırmızı elbisesi var mı?)
                      </span>
                    </div>
                  </div>

                  {/* Swap Example 2 */}
                  <div className="rounded-2xl bg-slate-50 border-2 border-slate-200 p-3.5 flex flex-col lg:flex-row items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center justify-center gap-1.5 text-base sm:text-xl font-display font-bold">
                      <BlueSubj>You</BlueSubj>
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-lg bg-emerald-500 text-white transition-transform duration-300 ${
                          swapHighlight ? 'scale-110 shadow-sm' : 'scale-100'
                        }`}
                      >
                        have
                      </span>
                      <span className="text-slate-800">got</span>
                      <PurpleItem>sunglasses</PurpleItem>
                      <span>.</span>
                    </div>

                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 font-display font-bold text-xs sm:text-sm shrink-0">
                      <span>Have başa geçer</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>

                    <div className="flex flex-col items-center lg:items-end gap-0.5">
                      <div className="flex flex-wrap items-center justify-center gap-1.5 text-base sm:text-xl font-display font-bold">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white transition-transform duration-300 ${
                            swapHighlight ? 'scale-110 shadow-sm' : 'scale-100'
                          }`}
                        >
                          Have
                        </span>
                        <BlueSubj>you</BlueSubj>
                        <span className="text-slate-800">got</span>
                        <PurpleItem>sunglasses</PurpleItem>
                        <span className="text-sky-700 font-extrabold">?</span>
                      </div>
                      <span className="text-xs sm:text-sm font-bold text-slate-500">
                        (Güneş gözlüğün var mı?)
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* 2. Soru ve Kısa Cevap Kartları (SVG Görselli) */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {/* Card 1 */}
                <div className="rounded-3xl bg-white border-2 border-slate-200 p-4 flex flex-col gap-3 shadow-xs">
                  <div className="flex items-center gap-3">
                    <MiniSvgCard
                      spec={{
                        subject: 'She',
                        category: 'hair',
                        hairStyle: 'curly',
                        hairColor: 'brown',
                        hairLength: 'long',
                      }}
                    />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base sm:text-lg text-slate-900 leading-snug">
                        ❓ <GreenVerb>Has</GreenVerb> <OrangeSubj>she</OrangeSubj> got{' '}
                        <PurpleItem>curly hair</PurpleItem>?
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-500 mt-1">
                        (Kıvırcık saçı var mı?)
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100 text-sm sm:text-base font-bold">
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-emerald-900">✅ Yes, she has.</span>
                      <span className="text-xs text-emerald-700">Evet, var.</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200">
                      <span className="text-rose-900">❌ No, she hasn&apos;t.</span>
                      <span className="text-xs text-rose-700">Hayır, yok.</span>
                    </div>
                  </div>
                </div>

                {/* Card 2 */}
                <div className="rounded-3xl bg-white border-2 border-slate-200 p-4 flex flex-col gap-3 shadow-xs">
                  <div className="flex items-center gap-3">
                    <MiniSvgCard
                      spec={{
                        subject: 'He',
                        category: 'clothes',
                        itemKey: 'shirt',
                        color: 'blue',
                      }}
                    />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base sm:text-lg text-slate-900 leading-snug">
                        ❓ <GreenVerb>Has</GreenVerb> <OrangeSubj>he</OrangeSubj> got{' '}
                        <PurpleItem>a blue shirt</PurpleItem>?
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-500 mt-1">
                        (Mavi gömleği var mı?)
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100 text-sm sm:text-base font-bold">
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-emerald-900">✅ Yes, he has.</span>
                      <span className="text-xs text-emerald-700">Evet, var.</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200">
                      <span className="text-rose-900">❌ No, he hasn&apos;t.</span>
                      <span className="text-xs text-rose-700">Hayır, yok.</span>
                    </div>
                  </div>
                </div>

                {/* Card 3 */}
                <div className="rounded-3xl bg-white border-2 border-blue-300 p-4 flex flex-col gap-3 shadow-xs">
                  <div className="flex items-center gap-3">
                    <MiniSvgCard
                      spec={{
                        subject: 'I',
                        category: 'clothes',
                        itemKey: 'jumper',
                        color: 'yellow',
                      }}
                    />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-base sm:text-lg text-slate-900 leading-snug">
                        ❓ <GreenVerb>Have</GreenVerb> <BlueSubj>you</BlueSubj> got{' '}
                        <PurpleItem>a yellow jumper</PurpleItem>?
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-slate-500 mt-1">
                        (Sarı kazağın var mı?)
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100 text-sm sm:text-base font-bold">
                    <div className="flex flex-col px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-emerald-900">✅ Yes, I have.</span>
                      <span className="text-[11px] text-blue-800">
                        Dikkat: &quot;you&quot; diye sorulunca &quot;I&quot; diye cevap verilir!
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200">
                      <span className="text-rose-900">❌ No, I haven&apos;t.</span>
                      <span className="text-xs text-rose-700">Hayır, yok.</span>
                    </div>
                  </div>
                </div>
              </section>

              {/* 3. Altın İpucu Kutusu */}
              <section className="rounded-3xl bg-amber-50 border-2 border-amber-400 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="w-7 h-7 text-amber-600 shrink-0" />
                  <span className="font-display font-bold text-lg sm:text-xl text-amber-950">
                    Altın İpucu: Kısa cevaplarda <span className="underline text-rose-700">got</span> yazılmaz!
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 font-display font-bold text-base sm:text-xl">
                  <span className="px-4 py-1.5 rounded-2xl bg-emerald-100 border-2 border-emerald-500 text-emerald-900">
                    ✔️ Yes, she has.
                  </span>
                  <span className="px-4 py-1.5 rounded-2xl bg-rose-100 border-2 border-rose-400 text-rose-900 line-through decoration-2">
                    ❌ Yes, she has got.
                  </span>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* SEKME 3: am / is / are wearing (Şu An Ne Giyiyor?)             */}
          {/* ============================================================== */}
          {activeTab === 'wearing' && (
            <div data-testid="grammar-panel-wearing" className="flex flex-col gap-4">
              {/* 1. Üçlü Eşleşme Kuralı (3 Renkli Kart) */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* I -> am wearing */}
                <div className="rounded-3xl bg-white border-2 border-blue-400 p-4 flex flex-col gap-2.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3.5 py-1 rounded-xl bg-blue-600 text-white font-display font-bold text-xl">
                      I
                    </span>
                    <ArrowRight className="w-5 h-5 text-blue-500" />
                    <GreenVerb>am wearing</GreenVerb>
                  </div>
                  <div className="text-sm font-bold text-slate-600">
                    <span className="text-emerald-700">(I&apos;m wearing)</span> — Ben giyiyorum
                  </div>
                  <div className="pt-1.5 border-t border-slate-100 text-xs sm:text-sm font-bold flex items-center gap-1.5">
                    <span className="text-slate-500">Olumsuz:</span>
                    <RedVerb>am not wearing</RedVerb>
                  </div>
                </div>

                {/* He / She / It -> is wearing */}
                <div className="rounded-3xl bg-white border-2 border-orange-400 p-4 flex flex-col gap-2.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-xl bg-orange-500 text-white font-display font-bold text-lg">
                      He / She / It
                    </span>
                    <ArrowRight className="w-5 h-5 text-orange-500" />
                    <GreenVerb>is wearing</GreenVerb>
                  </div>
                  <div className="text-sm font-bold text-slate-600">
                    <span className="text-emerald-700">(He&apos;s / She&apos;s wearing)</span> — O giyiyor
                  </div>
                  <div className="pt-1.5 border-t border-slate-100 text-xs sm:text-sm font-bold flex items-center gap-1.5">
                    <span className="text-slate-500">Olumsuz:</span>
                    <RedVerb>isn&apos;t wearing</RedVerb>
                  </div>
                </div>

                {/* You / We / They -> are wearing */}
                <div className="rounded-3xl bg-white border-2 border-blue-400 p-4 flex flex-col gap-2.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-xl bg-blue-600 text-white font-display font-bold text-base sm:text-lg">
                      You / We / They
                    </span>
                    <ArrowRight className="w-5 h-5 text-blue-500" />
                    <GreenVerb>are wearing</GreenVerb>
                  </div>
                  <div className="text-sm font-bold text-slate-600">
                    <span className="text-emerald-700">(You&apos;re / We&apos;re / They&apos;re)</span> — Sen / Biz / Onlar
                  </div>
                  <div className="pt-1.5 border-t border-slate-100 text-xs sm:text-sm font-bold flex items-center gap-1.5">
                    <span className="text-slate-500">Olumsuz:</span>
                    <RedVerb>aren&apos;t wearing</RedVerb>
                  </div>
                </div>
              </section>

              {/* 2. have got ile wearing Arasındaki Fark */}
              <section className="rounded-3xl bg-amber-50 border-2 border-amber-400 p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <div className="font-display font-bold text-base sm:text-lg text-slate-900">
                    <GreenVerb>have got / has got</GreenVerb> — Sahip olduklarımız ve dış görünüşümüz:
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-sm">
                    <PurpleItem>green eyes</PurpleItem>
                    <PurpleItem>straight hair</PurpleItem>
                    <PurpleItem>a school bag</PurpleItem>
                  </div>
                </div>

                <div className="border-t md:border-t-0 md:border-l border-amber-300 pt-2.5 md:pt-0 md:pl-4 flex flex-col gap-1.5">
                  <div className="font-display font-bold text-base sm:text-lg text-slate-900">
                    <GreenVerb>am / is / are wearing</GreenVerb> — Şu an <u>üzerimizde giydiğimiz / taktığımız</u>:
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-sm">
                    <PurpleItem>a white shirt</PurpleItem>
                    <PurpleItem>a yellow dress</PurpleItem>
                    <PurpleItem>big earrings</PurpleItem>
                    <PurpleItem>brown boots</PurpleItem>
                  </div>
                </div>
              </section>

              {/* 3. Olumlu, Olumsuz & Soru Örnekleri (SVG Görselli) */}
              <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 flex items-center gap-3 shadow-xs">
                  <MiniSvgCard
                    spec={{
                      subject: 'I',
                      category: 'clothes',
                      itemKey: 'earrings',
                      color: 'yellow',
                      bigAccessory: true,
                    }}
                  />
                  <div className="min-w-0 text-sm sm:text-base font-bold flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span>✅</span>
                      <BlueSubj>I</BlueSubj>
                      <GreenVerb>am wearing</GreenVerb>
                      <PurpleItem>big earrings</PurpleItem>.
                    </div>
                    <span className="text-xs sm:text-sm text-slate-500">
                      (Büyük küpeler takıyorum.)
                    </span>
                  </div>
                </div>

                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 flex items-center gap-3 shadow-xs">
                  <MiniSvgCard
                    spec={{
                      subject: 'He',
                      category: 'clothes',
                      itemKey: 'shirt',
                      color: 'white',
                    }}
                  />
                  <div className="min-w-0 text-sm sm:text-base font-bold flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span>✅</span>
                      <OrangeSubj>He</OrangeSubj>
                      <GreenVerb>is wearing</GreenVerb>
                      <PurpleItem>a white shirt</PurpleItem>.
                    </div>
                    <span className="text-xs sm:text-sm text-slate-500">
                      (O beyaz bir gömlek giyiyor.)
                    </span>
                  </div>
                </div>

                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 flex items-center gap-3 shadow-xs">
                  <MiniSvgCard
                    spec={{
                      subject: 'She',
                      category: 'clothes',
                      itemKey: 'coat',
                      color: 'orange',
                    }}
                  />
                  <div className="min-w-0 text-sm sm:text-base font-bold flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span>❌</span>
                      <OrangeSubj>She</OrangeSubj>
                      <RedVerb>isn&apos;t wearing</RedVerb>
                      <PurpleItem>a coat</PurpleItem>.
                    </div>
                    <span className="text-xs sm:text-sm text-slate-500">
                      (O palto giymiyor.)
                    </span>
                  </div>
                </div>

                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 flex items-center gap-3 shadow-xs lg:col-span-2">
                  <MiniSvgCard
                    spec={{
                      subject: 'She',
                      category: 'clothes',
                      itemKey: 'dress',
                      color: 'yellow',
                    }}
                  />
                  <div className="min-w-0 text-sm sm:text-base font-bold flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>❓ What <GreenVerb>is</GreenVerb> <OrangeSubj>she</OrangeSubj> wearing?</span>
                      <span className="text-xs text-slate-500">(O ne giyiyor?)</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ArrowRight className="w-4 h-4 text-emerald-600" />
                      <OrangeSubj>She</OrangeSubj>
                      <GreenVerb>is wearing</GreenVerb>
                      <PurpleItem>a yellow dress</PurpleItem>.
                      <span className="text-xs text-slate-500">(Sarı bir elbise giyiyor.)</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl bg-white border-2 border-slate-200 p-3.5 flex items-center gap-3 shadow-xs">
                  <MiniSvgCard
                    spec={{
                      subject: 'He',
                      category: 'clothes',
                      itemKey: 'jeans',
                      color: 'blue',
                    }}
                  />
                  <div className="min-w-0 text-sm font-bold flex flex-col gap-1">
                    <div>
                      ❓ <GreenVerb>Is</GreenVerb> <OrangeSubj>he</OrangeSubj> wearing{' '}
                      <PurpleItem>blue jeans</PurpleItem>?
                    </div>
                    <div className="text-xs text-slate-500">(Mavi kot pantolon mu giyiyor?)</div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900">
                        ✅ Yes, he is.
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-900">
                        ❌ No, he isn&apos;t.
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* 4. Etkileşimli "Kıyafet Giydirme Makinesi" */}
              <section
                data-testid="wearing-machine"
                className="rounded-3xl bg-white border-2 border-purple-400 shadow-sm p-4 sm:p-5 flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shirt className="w-6 h-6 text-purple-600" />
                    <h3 className="font-display font-bold text-lg sm:text-2xl text-slate-900">
                      Etkileşimli Kıyafet Giydirme Makinesi
                    </h3>
                  </div>
                  <button
                    type="button"
                    data-testid="wear-machine-listen"
                    {...pressProps(() => speakEnglish(builtWear.english))}
                    className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-xl font-display font-bold text-sm border-2 cursor-pointer ${
                      isSpeaking
                        ? 'bg-sky-600 border-sky-700 text-white'
                        : 'bg-sky-500 hover:bg-sky-400 border-sky-600 text-white'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Dinle</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-7 flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 w-full sm:w-auto">
                        1. Özne:
                      </span>
                      {HAVE_GOT_MACHINE_SUBJECTS.map((s) => {
                        const selected = wearSubject === s.id;
                        const activeCls =
                          s.tone === 'blue'
                            ? 'bg-blue-600 border-blue-700 text-white'
                            : 'bg-orange-500 border-orange-600 text-white';
                        const idleCls =
                          s.tone === 'blue'
                            ? 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                            : 'bg-orange-50 border-orange-300 text-orange-900 hover:bg-orange-100';
                        return (
                          <button
                            key={s.id}
                            type="button"
                            data-testid={`wear-machine-subj-${s.id}`}
                            {...pressProps(() => {
                              soundEngine.playTap();
                              setWearSubject(s.id);
                            })}
                            className={`h-11 px-4 rounded-xl border-2 border-b-4 font-display font-bold text-base sm:text-lg cursor-pointer ${
                              selected ? activeCls : idleCls
                            }`}
                          >
                            {s.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 w-full">
                        2. Kıyafet / Aksesuar:
                      </span>
                      {WEARING_MACHINE_OBJECTS.map((obj) => {
                        const selected = wearObjectId === obj.id;
                        return (
                          <button
                            key={obj.id}
                            type="button"
                            data-testid={`wear-machine-obj-${obj.id}`}
                            {...pressProps(() => {
                              soundEngine.playTap();
                              setWearObjectId(obj.id);
                            })}
                            className={`h-10 px-3.5 rounded-xl border-2 border-b-4 font-display font-bold text-sm sm:text-base cursor-pointer ${
                              selected
                                ? 'bg-purple-600 border-purple-700 text-white'
                                : 'bg-purple-50 border-purple-300 text-purple-900 hover:bg-purple-100'
                            }`}
                          >
                            {obj.phrase}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Dressed Character SVG & Sentence */}
                  <div className="lg:col-span-5 rounded-2xl bg-slate-50 border-2 border-slate-200 p-4 flex items-center gap-4">
                    <MiniSvgCard
                      spec={builtWear.illustration}
                      sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-2">
                      <div
                        data-testid="wear-machine-output"
                        className="flex flex-wrap items-center gap-1.5 font-display font-bold text-lg sm:text-2xl leading-snug"
                      >
                        {builtWear.subjectTone === 'blue' ? (
                          <BlueSubj>{builtWear.subjectPart}</BlueSubj>
                        ) : (
                          <OrangeSubj>{builtWear.subjectPart}</OrangeSubj>
                        )}
                        <GreenVerb>{builtWear.verbPart}</GreenVerb>
                        <PurpleItem>{builtWear.objectPart}</PurpleItem>
                        <span className="text-slate-900">.</span>
                      </div>
                      <p
                        data-testid="wear-machine-turkish"
                        className="font-bold text-slate-600 text-sm sm:text-base"
                      >
                        {builtWear.turkish}
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ============================================================== */}
          {/* SEKME 4: Hızlı Alıştırma (12 Soruluk İnteraktif Mini Quiz)     */}
          {/* ============================================================== */}
          {activeTab === 'quiz' && (
            <section
              data-testid="grammar-panel-quiz"
              className="w-full max-w-4xl mx-auto bg-white rounded-3xl border-2 border-slate-200 shadow-sm p-4 sm:p-6 flex flex-col gap-5"
            >
              {!quizFinished ? (
                <>
                  {/* Quiz Header with Star Score */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <span className="px-3 py-1 rounded-xl bg-slate-900 text-white font-display font-bold text-sm sm:text-base">
                        Soru {currentQuiz.number} / {GRAMMAR_QUIZ_QUESTIONS.length}
                      </span>
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 font-display font-bold text-sm sm:text-base">
                        <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                        <span>Doğru: {quizScore}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      data-testid="quiz-reset-btn"
                      {...pressProps(handleRestartQuiz)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Baştan Başla</span>
                    </button>
                  </div>

                  {/* Question Body */}
                  <div className="flex flex-col md:flex-row items-center gap-5 sm:gap-7 py-1">
                    <MiniSvgCard
                      spec={currentQuiz.illustration}
                      sizeClass="w-32 h-32 sm:w-44 sm:h-44"
                    />

                    <div className="flex-1 min-w-0 w-full flex flex-col gap-4">
                      {/* Big Fill-in-the-blank Prompt */}
                      <p
                        data-testid="quiz-question-prompt"
                        className="font-display font-bold text-slate-900 leading-snug text-center md:text-left"
                        style={{ fontSize: 'clamp(1.35rem, 2.7vw, 2.25rem)' }}
                      >
                        {currentQuiz.parts.map((part, idx) => {
                          const answerPieces = currentQuiz.correctAnswer.split(' / ');
                          const piece = answerPieces[idx] ?? currentQuiz.correctAnswer;
                          return (
                            <React.Fragment key={idx}>
                              <span>{part}</span>
                              {idx < currentQuiz.parts.length - 1 && (
                                <span
                                  className={`inline-block min-w-[74px] text-center px-3 py-0.5 mx-1 rounded-xl border-2 ${
                                    !isQuizAnswered
                                      ? 'bg-sky-50 border-dashed border-sky-400 text-sky-600'
                                      : isQuizCorrect
                                      ? 'bg-emerald-100 border-emerald-500 text-emerald-800'
                                      : 'bg-rose-100 border-rose-500 text-rose-800'
                                  }`}
                                >
                                  {isQuizAnswered ? piece : '_____'}
                                </span>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </p>

                      {/* 4 Big Tactile Options */}
                      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                        {currentQuiz.options.map((opt) => {
                          const isPicked = pickedOption === opt;
                          const isRight = opt === currentQuiz.correctAnswer;
                          let cls =
                            'bg-white hover:bg-sky-50 border-slate-300 border-b-slate-400 text-slate-900';
                          if (isQuizAnswered) {
                            if (isRight) {
                              cls =
                                'bg-emerald-500 border-emerald-600 border-b-emerald-700 text-white';
                            } else if (isPicked) {
                              cls =
                                'bg-rose-500 border-rose-600 border-b-rose-700 text-white';
                            } else {
                              cls =
                                'bg-slate-100 border-slate-200 border-b-slate-200 text-slate-400';
                            }
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              data-testid={`quiz-opt-${opt}`}
                              disabled={isQuizAnswered}
                              {...pressProps(
                                () => handleSelectQuizOption(opt),
                                isQuizAnswered
                              )}
                              className={`min-h-[54px] px-3 rounded-2xl border-2 border-b-4 font-display font-bold text-lg sm:text-xl transition-all cursor-pointer disabled:cursor-default ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>

                      {/* Instant Encouraging Turkish Feedback + Next Button */}
                      {isQuizAnswered && (
                        <div
                          data-testid="quiz-feedback-box"
                          className={`rounded-2xl border-2 p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                            isQuizCorrect
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                              : 'bg-rose-50 border-rose-300 text-rose-950'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            {isQuizCorrect ? (
                              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="font-display font-bold text-sm sm:text-base">
                                {isQuizCorrect
                                  ? currentQuiz.correctFeedbackTr
                                  : currentQuiz.wrongHintTr}
                              </div>
                              <div className="text-xs sm:text-sm font-semibold opacity-80 mt-0.5">
                                {currentQuiz.fullSentence} — ({currentQuiz.turkishSentence})
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            data-testid="quiz-next-btn"
                            {...pressProps(handleNextQuiz)}
                            className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-sm sm:text-base cursor-pointer shrink-0"
                          >
                            <span>
                              {quizIndex === GRAMMAR_QUIZ_QUESTIONS.length - 1
                                ? 'Sonucu Gör'
                                : 'Sonraki Soru'}
                            </span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{
                        width: `${
                          ((quizIndex + (isQuizAnswered ? 1 : 0)) /
                            GRAMMAR_QUIZ_QUESTIONS.length) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </>
              ) : (
                /* 12-Question Completion Celebration Card */
                <div
                  data-testid="quiz-summary-card"
                  className="py-6 flex flex-col items-center text-center gap-4"
                >
                  <div className="flex items-center justify-center gap-3">
                    {[1, 2, 3].map((starNum) => (
                      <Star
                        key={starNum}
                        className={`w-14 h-14 sm:w-16 sm:h-16 transition-transform ${
                          starNum <= earnedStars
                            ? 'fill-amber-400 text-amber-500 scale-110 drop-shadow-sm'
                            : 'fill-slate-200 text-slate-300'
                        }`}
                      />
                    ))}
                  </div>

                  <h3 className="font-display font-bold text-2xl sm:text-4xl text-slate-900">
                    {earnedStars === 3
                      ? 'Harikasın! Tam Bir Gramer Yıldızısın!'
                      : earnedStars === 2
                      ? 'Çok İyi İş Çıkardın!'
                      : 'Güzel Deneme! Bir Kez Daha Deneyelim!'}
                  </h3>

                  <p className="font-display font-bold text-lg sm:text-2xl text-emerald-700">
                    {GRAMMAR_QUIZ_QUESTIONS.length} Soruda {quizScore} Doğru · {earnedStars} Yıldız
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
                    <button
                      type="button"
                      data-testid="quiz-replay-btn"
                      {...pressProps(handleRestartQuiz)}
                      className="inline-flex items-center gap-2 h-12 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-emerald-600 border-b-4 border-b-emerald-700 font-display font-bold text-base sm:text-lg cursor-pointer"
                    >
                      <RotateCcw className="w-5 h-5" />
                      <span>Tekrar Çöz</span>
                    </button>

                    <button
                      type="button"
                      data-testid="quiz-return-game-btn"
                      {...pressProps(() => {
                        soundEngine.playTap();
                        stopSpeech();
                        onClose();
                      })}
                      className="inline-flex items-center gap-2 h-12 px-6 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white border-2 border-slate-700 border-b-4 border-b-slate-950 font-display font-bold text-base sm:text-lg cursor-pointer"
                    >
                      <span>Oyuna Dön</span>
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
