import type { IllustrationSpec, SubjectType } from './types';

export type GrammarTabId = 'have_got' | 'questions' | 'wearing' | 'quiz';

export type MachineSubjectId = 'I' | 'He' | 'She';
export type Polarity = 'positive' | 'negative';

export interface HaveGotMachineObject {
  id: 'pink_hat' | 'curly_hair' | 'green_eyes' | 'brown_boots' | 'school_bag';
  phrase: string;
  trOwned: Record<MachineSubjectId, string>;
  buildIllustration: (subject: MachineSubjectId) => IllustrationSpec;
}

export interface WearingMachineObject {
  id: 'white_shirt' | 'yellow_dress' | 'big_earrings' | 'blue_jeans' | 'red_scarf';
  phrase: string;
  trObject: string;
  trVerbRoot: 'giy' | 'tak';
  buildIllustration: (subject: MachineSubjectId) => IllustrationSpec;
}

export interface BuiltMachineSentence {
  subjectPart: MachineSubjectId;
  verbPart: string;
  objectPart: string;
  english: string;
  turkish: string;
  isNegative: boolean;
  subjectTone: 'blue' | 'orange';
  illustration: IllustrationSpec;
}

export interface GrammarQuizQuestion {
  id: string;
  number: number;
  prompt: string;
  /** Split prompt parts around blanks (1 blank -> 2 parts, 2 blanks -> 3 parts) */
  parts: string[];
  options: [string, string, string, string];
  correctAnswer: string;
  fullSentence: string;
  turkishSentence: string;
  correctFeedbackTr: string;
  wrongHintTr: string;
  illustration: IllustrationSpec;
}

/* -------------------------------------------------------------------------- */
/* SEKME 1: Cümle Makinesi (have got / has got / haven't got / hasn't got)    */
/* -------------------------------------------------------------------------- */

export const HAVE_GOT_MACHINE_SUBJECTS: readonly {
  id: MachineSubjectId;
  label: string;
  trLabel: string;
  tone: 'blue' | 'orange';
}[] = [
  { id: 'I', label: 'I', trLabel: 'Ben', tone: 'blue' },
  { id: 'He', label: 'He', trLabel: 'O (erkek)', tone: 'orange' },
  { id: 'She', label: 'She', trLabel: 'O (kız)', tone: 'orange' },
];

export const HAVE_GOT_MACHINE_OBJECTS: readonly HaveGotMachineObject[] = [
  {
    id: 'pink_hat',
    phrase: 'a pink hat',
    trOwned: {
      I: 'pembe bir şapkam',
      He: 'pembe bir şapkası',
      She: 'pembe bir şapkası',
    },
    buildIllustration: (subject) => ({
      subject,
      category: 'clothes',
      itemKey: 'hat',
      color: 'pink',
    }),
  },
  {
    id: 'curly_hair',
    phrase: 'curly hair',
    trOwned: {
      I: 'kıvırcık saçım',
      He: 'kıvırcık saçı',
      She: 'kıvırcık saçı',
    },
    buildIllustration: (subject) => ({
      subject,
      category: 'hair',
      hairStyle: 'curly',
      hairColor: 'brown',
      hairLength: subject === 'He' ? 'short' : 'long',
    }),
  },
  {
    id: 'green_eyes',
    phrase: 'green eyes',
    trOwned: {
      I: 'yeşil gözlerim',
      He: 'yeşil gözleri',
      She: 'yeşil gözleri',
    },
    buildIllustration: (subject) => ({
      subject,
      category: 'eyes',
      eyeColor: 'green',
    }),
  },
  {
    id: 'brown_boots',
    phrase: 'brown boots',
    trOwned: {
      I: 'kahverengi botlarım',
      He: 'kahverengi botları',
      She: 'kahverengi botları',
    },
    buildIllustration: (subject) => ({
      subject,
      category: 'clothes',
      itemKey: 'boots',
      color: 'brown',
    }),
  },
  {
    id: 'school_bag',
    phrase: 'a school bag',
    trOwned: {
      I: 'bir okul çantam',
      He: 'bir okul çantası',
      She: 'bir okul çantası',
    },
    buildIllustration: (subject) => ({
      subject,
      category: 'school_bag',
      itemKey: 'bag',
      color: 'blue',
    }),
  },
];

export function buildHaveGotMachineSentence(
  subject: MachineSubjectId,
  polarity: Polarity,
  objectId: HaveGotMachineObject['id']
): BuiltMachineSentence {
  const obj =
    HAVE_GOT_MACHINE_OBJECTS.find((o) => o.id === objectId) ??
    HAVE_GOT_MACHINE_OBJECTS[0];
  const isThird = subject === 'He' || subject === 'She';
  const isNegative = polarity === 'negative';
  const verbPart = isThird
    ? isNegative
      ? "hasn't got"
      : 'has got'
    : isNegative
    ? "haven't got"
    : 'have got';

  const trOwner = subject === 'I' ? 'Benim' : 'Onun';
  const trEnd = isNegative ? 'yok.' : 'var.';

  return {
    subjectPart: subject,
    verbPart,
    objectPart: obj.phrase,
    english: `${subject} ${verbPart} ${obj.phrase}.`,
    turkish: `${trOwner} ${obj.trOwned[subject]} ${trEnd}`,
    isNegative,
    subjectTone: isThird ? 'orange' : 'blue',
    illustration: obj.buildIllustration(subject),
  };
}

/* -------------------------------------------------------------------------- */
/* SEKME 3: Kıyafet Giydirme Makinesi (am / is wearing)                       */
/* -------------------------------------------------------------------------- */

export const WEARING_MACHINE_OBJECTS: readonly WearingMachineObject[] = [
  {
    id: 'white_shirt',
    phrase: 'a white shirt',
    trObject: 'beyaz bir gömlek',
    trVerbRoot: 'giy',
    buildIllustration: (subject) => ({
      subject,
      category: 'clothes',
      itemKey: 'shirt',
      color: 'white',
    }),
  },
  {
    id: 'yellow_dress',
    phrase: 'a yellow dress',
    trObject: 'sarı bir elbise',
    trVerbRoot: 'giy',
    buildIllustration: (subject) => ({
      subject,
      category: 'clothes',
      itemKey: 'dress',
      color: 'yellow',
    }),
  },
  {
    id: 'big_earrings',
    phrase: 'big earrings',
    trObject: 'büyük küpeler',
    trVerbRoot: 'tak',
    buildIllustration: (subject) => ({
      subject,
      category: 'clothes',
      itemKey: 'earrings',
      color: 'yellow',
      bigAccessory: true,
    }),
  },
  {
    id: 'blue_jeans',
    phrase: 'blue jeans',
    trObject: 'mavi kot pantolon',
    trVerbRoot: 'giy',
    buildIllustration: (subject) => ({
      subject,
      category: 'clothes',
      itemKey: 'jeans',
      color: 'blue',
    }),
  },
  {
    id: 'red_scarf',
    phrase: 'a red scarf',
    trObject: 'kırmızı bir atkı',
    trVerbRoot: 'tak',
    buildIllustration: (subject) => ({
      subject,
      category: 'clothes',
      itemKey: 'scarf',
      color: 'red',
    }),
  },
];

export function buildWearingMachineSentence(
  subject: MachineSubjectId,
  objectId: WearingMachineObject['id']
): BuiltMachineSentence {
  const obj =
    WEARING_MACHINE_OBJECTS.find((o) => o.id === objectId) ??
    WEARING_MACHINE_OBJECTS[0];
  const isThird = subject === 'He' || subject === 'She';
  const verbPart = isThird ? 'is wearing' : 'am wearing';
  const trPronoun = subject === 'I' ? 'Ben' : 'O';
  const trAction =
    obj.trVerbRoot === 'tak'
      ? subject === 'I'
        ? 'takıyorum.'
        : 'takıyor.'
      : subject === 'I'
      ? 'giyiyorum.'
      : 'giyiyor.';

  return {
    subjectPart: subject,
    verbPart,
    objectPart: obj.phrase,
    english: `${subject} ${verbPart} ${obj.phrase}.`,
    turkish: `${trPronoun} ${obj.trObject} ${trAction}`,
    isNegative: false,
    subjectTone: isThird ? 'orange' : 'blue',
    illustration: obj.buildIllustration(subject),
  };
}

/* -------------------------------------------------------------------------- */
/* SEKME 4: Hızlı Alıştırma (12 Soruluk İnteraktif Mini Quiz)                 */
/* -------------------------------------------------------------------------- */

export const GRAMMAR_QUIZ_QUESTIONS: readonly GrammarQuizQuestion[] = [
  {
    id: 'gq-1',
    number: 1,
    prompt: 'She _____ got a pink hat.',
    parts: ['She ', ' got a pink hat.'],
    options: ['have', 'has', 'is', 'are'],
    correctAnswer: 'has',
    fullSentence: 'She has got a pink hat.',
    turkishSentence: 'Onun pembe bir şapkası var.',
    correctFeedbackTr: "Harika! 'She' öznesiyle 'has got' kullanılır.",
    wrongHintTr: "İpucu: 'She' öznesiyle 'has got' kullanılır!",
    illustration: { subject: 'She', category: 'clothes', itemKey: 'hat', color: 'pink' },
  },
  {
    id: 'gq-2',
    number: 2,
    prompt: 'I _____ got green eyes.',
    parts: ['I ', ' got green eyes.'],
    options: ['has', 'am', 'have', 'is'],
    correctAnswer: 'have',
    fullSentence: 'I have got green eyes.',
    turkishSentence: 'Benim yeşil gözlerim var.',
    correctFeedbackTr: "Süper! 'I' öznesiyle 'have got' kullanılır.",
    wrongHintTr: "İpucu: 'I / You / We / They' ile 'have got' kullanılır!",
    illustration: { subject: 'I', category: 'eyes', eyeColor: 'green' },
  },
  {
    id: 'gq-3',
    number: 3,
    prompt: 'He has got _____ blue shirt.',
    parts: ['He has got ', ' blue shirt.'],
    options: ['a', 'an', 'are', 'is'],
    correctAnswer: 'a',
    fullSentence: 'He has got a blue shirt.',
    turkishSentence: 'Onun mavi bir gömleği var.',
    correctFeedbackTr: "Harika! Tekil kıyafetlerde 'a' kullanılır (a blue shirt).",
    wrongHintTr: "İpucu: Tek bir gömlek olduğu için önüne 'a' gelir!",
    illustration: { subject: 'He', category: 'clothes', itemKey: 'shirt', color: 'blue' },
  },
  {
    id: 'gq-4',
    number: 4,
    prompt: '_____ she got curly hair?',
    parts: ['', ' she got curly hair?'],
    options: ['Have', 'Has', 'Is', 'Are'],
    correctAnswer: 'Has',
    fullSentence: 'Has she got curly hair?',
    turkishSentence: 'Onun kıvırcık saçı var mı?',
    correctFeedbackTr: "Bravo! 'she' ile soru sorarken 'Has' başa geçer.",
    wrongHintTr: "İpucu: 'she' ile 'got' sorusunda 'Has' cümlenin başına gelir!",
    illustration: {
      subject: 'She',
      category: 'hair',
      hairStyle: 'curly',
      hairColor: 'brown',
      hairLength: 'long',
    },
  },
  {
    id: 'gq-5',
    number: 5,
    prompt: 'Has he got a school bag? — Yes, he _____.',
    parts: ['Has he got a school bag? — Yes, he ', '.'],
    options: ['have', 'has', 'has got', 'is'],
    correctAnswer: 'has',
    fullSentence: 'Has he got a school bag? — Yes, he has.',
    turkishSentence: 'Onun okul çantası var mı? — Evet, var.',
    correctFeedbackTr: "Mükemmel! Kısa cevapta 'got' yazılmaz: Yes, he has.",
    wrongHintTr: "İpucu: Kısa cevaplarda 'got' yazılmaz! Doğrusu: Yes, he has.",
    illustration: { subject: 'He', category: 'school_bag', itemKey: 'bag', color: 'blue' },
  },
  {
    id: 'gq-6',
    number: 6,
    prompt: 'Have you got sunglasses? — No, I _____.',
    parts: ['Have you got sunglasses? — No, I ', '.'],
    options: ["hasn't", "isn't", "haven't", 'am not'],
    correctAnswer: "haven't",
    fullSentence: "Have you got sunglasses? — No, I haven't.",
    turkishSentence: 'Güneş gözlüğün var mı? — Hayır, yok.',
    correctFeedbackTr: "Harika! 'I' ile olumsuz kısa cevap: No, I haven't.",
    wrongHintTr: "İpucu: 'Have you got?' sorusuna olumsuz kısa cevap: No, I haven't!",
    illustration: {
      subject: 'I',
      category: 'clothes',
      itemKey: 'sunglasses',
      color: 'black',
    },
  },
  {
    id: 'gq-7',
    number: 7,
    prompt: 'I _____ wearing big earrings.',
    parts: ['I ', ' wearing big earrings.'],
    options: ['am', 'is', 'are', 'have'],
    correctAnswer: 'am',
    fullSentence: 'I am wearing big earrings.',
    turkishSentence: 'Büyük küpeler takıyorum.',
    correctFeedbackTr: "Süper! 'I' öznesiyle 'am wearing' kullanılır.",
    wrongHintTr: "İpucu: 'I' öznesiyle her zaman 'am wearing' kullanılır!",
    illustration: {
      subject: 'I',
      category: 'clothes',
      itemKey: 'earrings',
      color: 'yellow',
      bigAccessory: true,
    },
  },
  {
    id: 'gq-8',
    number: 8,
    prompt: 'He _____ wearing a white shirt.',
    parts: ['He ', ' wearing a white shirt.'],
    options: ['am', 'are', 'is', 'has'],
    correctAnswer: 'is',
    fullSentence: 'He is wearing a white shirt.',
    turkishSentence: 'O beyaz bir gömlek giyiyor.',
    correctFeedbackTr: "Harika! 'He' ile 'is wearing' kullanılır.",
    wrongHintTr: "İpucu: 'He / She / It' ile 'is wearing' kullanılır!",
    illustration: { subject: 'He', category: 'clothes', itemKey: 'shirt', color: 'white' },
  },
  {
    id: 'gq-9',
    number: 9,
    prompt: 'They _____ wearing blue uniforms.',
    parts: ['They ', ' wearing blue uniforms.'],
    options: ['am', 'is', 'are', 'has'],
    correctAnswer: 'are',
    fullSentence: 'They are wearing blue uniforms.',
    turkishSentence: 'Onlar mavi üniformalar giyiyorlar.',
    correctFeedbackTr: "Bravo! 'They' ile 'are wearing' kullanılır.",
    wrongHintTr: "İpucu: 'You / We / They' ile 'are wearing' kullanılır!",
    illustration: { subject: 'She', category: 'clothes', itemKey: 'uniform', color: 'blue' },
  },
  {
    id: 'gq-10',
    number: 10,
    prompt: '_____ she wearing a yellow dress?',
    parts: ['', ' she wearing a yellow dress?'],
    options: ['Am', 'Is', 'Are', 'Has'],
    correctAnswer: 'Is',
    fullSentence: 'Is she wearing a yellow dress?',
    turkishSentence: 'O sarı bir elbise mi giyiyor?',
    correctFeedbackTr: "Harika! 'she wearing' sorusunda 'Is' başa gelir.",
    wrongHintTr: "İpucu: 'she' ile 'wearing' sorusunda 'Is' başa geçer!",
    illustration: { subject: 'She', category: 'clothes', itemKey: 'dress', color: 'yellow' },
  },
  {
    id: 'gq-11',
    number: 11,
    prompt: 'Is he wearing brown boots? — Yes, he _____.',
    parts: ['Is he wearing brown boots? — Yes, he ', '.'],
    options: ['has', 'are', 'is', 'am'],
    correctAnswer: 'is',
    fullSentence: 'Is he wearing brown boots? — Yes, he is.',
    turkishSentence: 'O kahverengi botlar mı giyiyor? — Evet, giyiyor.',
    correctFeedbackTr: "Süper! 'Is he wearing...?' sorusunun kısa cevabı: Yes, he is.",
    wrongHintTr: "İpucu: 'Is he...?' ile sorulan soruya 'Yes, he is.' diye cevap verilir!",
    illustration: { subject: 'He', category: 'clothes', itemKey: 'boots', color: 'brown' },
  },
  {
    id: 'gq-12',
    number: 12,
    prompt: 'She _____ got long black hair and she _____ wearing a red scarf.',
    parts: ['She ', ' got long black hair and she ', ' wearing a red scarf.'],
    options: ['has / is', 'have / is', 'is / has', 'has / are'],
    correctAnswer: 'has / is',
    fullSentence: 'She has got long black hair and she is wearing a red scarf.',
    turkishSentence: 'Onun uzun siyah saçı var ve kırmızı bir atkı takıyor.',
    correctFeedbackTr: "Muhteşem! Saç için 'has got', atkı için 'is wearing' kullanılır.",
    wrongHintTr: "İpucu: 'She' ile sahip olmak için 'has got', giyinmek için 'is wearing' kullanılır!",
    illustration: { subject: 'She', category: 'clothes', itemKey: 'scarf', color: 'red' },
  },
];

export function computeQuizStars(correctCount: number, total: number): 1 | 2 | 3 {
  if (total <= 0) return 1;
  const ratio = correctCount / total;
  if (ratio >= 0.85) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}

export function formatQuizFilledSentence(
  q: GrammarQuizQuestion,
  pickedAnswer: string
): string {
  if (q.parts.length === 3) {
    const [first, second] = pickedAnswer.split(' / ');
    return `${q.parts[0]}${first ?? pickedAnswer}${q.parts[1]}${second ?? ''}${q.parts[2]}`;
  }
  return `${q.parts[0]}${pickedAnswer}${q.parts[1] ?? ''}`;
}

export function isSubjectOrange(subject: SubjectType | string): boolean {
  return subject === 'He' || subject === 'She' || subject === 'It';
}
