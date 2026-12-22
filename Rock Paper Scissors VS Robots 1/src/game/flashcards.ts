import type {
  ClothingColor,
  ClothingItemKey,
  IllustrationSpec,
  VocabItem,
} from './types';

export interface LearnCard {
  id: string;
  kind: 'vocab' | 'ataturk';
  /** Display word or full English sentence */
  text: string;
  /** Classroom example sentence shown under Vocabulary words (e.g. "It is a red bag.") */
  exampleSentence?: string;
  /** Smaller Turkish translation shown beneath the sentence */
  turkishText: string;
  /** Text read aloud by Web Speech API if custom MP3 is unavailable */
  speechText: string;
  /** Ordered list of MP3 paths to try (root public/*.mp3 first, then public/audio/*.mp3) */
  audioCandidates: string[];
  /** Primary image path (e.g., './images/shirt.png' or './images/ataturk.png') */
  imageUrl: string;
  /** Optional secondary image path (e.g., './ataturk.png' if placed directly in public/) */
  fallbackImageUrl?: string;
  /** Fallback SVG illustration metadata when image file isn't present */
  fallbackItemKey?: ClothingItemKey;
  fallbackColor?: ClothingColor;
  fallbackIllustration?: IllustrationSpec;
  /** Key target phrase highlighted on sentence cards */
  highlightPhrase?: string;
  /** 1-based step index inside the Atatürk 3-sentence sequence */
  sequenceStep?: 1 | 2 | 3;
}

/**
 * Detailed classroom example sentences & natural Turkish translations for all 21 vocabulary cards,
 * matched directly to the real card colors and patterns in the teacher's image deck.
 */
export const VOCAB_SENTENCE_COPY: Record<
  ClothingItemKey,
  { en: string; tr: string }
> = {
  bag: { en: 'It is a red bag.', tr: 'O kırmızı bir çanta.' },
  boots: { en: 'They are yellow boots.', tr: 'Onlar sarı botlar.' },
  coat: { en: 'It is an orange coat.', tr: 'O turuncu bir kaban.' },
  dress: { en: 'It is a red dress.', tr: 'O kırmızı bir elbise.' },
  earrings: { en: 'They are red and gold earrings.', tr: 'Onlar kırmızı ve altın küpeler.' },
  gloves: { en: 'They are red and white gloves.', tr: 'Onlar kırmızı ve beyaz eldivenler.' },
  hat: { en: 'It is a brown hat.', tr: 'O kahverengi bir şapka.' },
  jacket: { en: 'It is a grey jacket.', tr: 'O gri bir ceket.' },
  jeans: { en: 'They are blue jeans.', tr: 'Onlar mavi kot pantolon.' },
  jumper: { en: 'It is a colourful jumper.', tr: 'O renkli bir kazak.' },
  necklace: { en: 'It is a red and gold necklace.', tr: 'O kırmızı ve altın bir kolye.' },
  scarf: { en: 'It is a colourful scarf.', tr: 'O renkli bir atkı.' },
  shirt: { en: 'It is a green shirt.', tr: 'O yeşil bir gömlek.' },
  shoes: { en: 'They are brown shoes.', tr: 'Onlar kahverengi ayakkabılar.' },
  skirt: { en: 'It is a colourful skirt.', tr: 'O renkli bir etek.' },
  socks: { en: 'They are colourful socks.', tr: 'Onlar renkli çoraplar.' },
  sunglasses: { en: 'They are yellow sunglasses.', tr: 'Onlar sarı güneş gözlüğü.' },
  sweatshirt: { en: 'It is a yellow sweatshirt.', tr: 'O sarı bir sweatshirt.' },
  trousers: { en: 'They are brown trousers.', tr: 'Onlar kahverengi pantolon.' },
  't-shirt': { en: 'It is a blue t-shirt.', tr: 'O mavi bir tişört.' },
  uniform: { en: 'It is a blue school uniform.', tr: 'O mavi bir okul üniforması.' },
};

/**
 * Exact 3 Atatürk sentences & MP3 filenames shown after the Vocabulary deck in Let's Learn.
 */
export const ATATURK_LEARN_CARDS: LearnCard[] = [
  {
    id: 'learn-ataturk-1',
    kind: 'ataturk',
    text: 'Atatürk has got blonde hair.',
    turkishText: "Atatürk'ün sarı saçları vardır.",
    speechText: 'Atatürk has got blonde hair.',
    audioCandidates: [
      './ataturkblonde.mp3',
      './audio/ataturkblonde.mp3',
      './sounds/ataturkblonde.mp3',
    ],
    imageUrl: './images/ataturk.png',
    fallbackImageUrl: './ataturk.png',
    fallbackIllustration: {
      subject: 'Atatürk',
      category: 'hair',
      hairStyle: 'straight',
      hairLength: 'short',
      hairColor: 'blonde',
    },
    highlightPhrase: 'blonde hair',
    sequenceStep: 1,
  },
  {
    id: 'learn-ataturk-2',
    kind: 'ataturk',
    text: 'Atatürk is wearing a black jacket.',
    turkishText: 'Atatürk siyah bir ceket giyiyor.',
    speechText: 'Atatürk is wearing a black jacket.',
    audioCandidates: [
      './ataturkjacket.mp3',
      './audio/ataturkjacket.mp3',
      './sounds/ataturkjacket.mp3',
    ],
    imageUrl: './images/ataturk.png',
    fallbackImageUrl: './ataturk.png',
    fallbackIllustration: {
      subject: 'Atatürk',
      category: 'clothes',
      itemKey: 'jacket',
      color: 'black',
    },
    highlightPhrase: 'black jacket',
    sequenceStep: 2,
  },
  {
    id: 'learn-ataturk-3',
    kind: 'ataturk',
    text: 'Atatürk has got a white shirt.',
    turkishText: "Atatürk'ün beyaz bir gömleği vardır.",
    speechText: 'Atatürk has got a white shirt.',
    audioCandidates: [
      './ataturkshirt.mp3',
      './audio/ataturkshirt.mp3',
      './sounds/ataturkshirt.mp3',
    ],
    imageUrl: './images/ataturk.png',
    fallbackImageUrl: './ataturk.png',
    fallbackIllustration: {
      subject: 'Atatürk',
      category: 'clothes',
      itemKey: 'shirt',
      color: 'white',
    },
    highlightPhrase: 'white shirt',
    sequenceStep: 3,
  },
];

/**
 * Derive ordered MP3 filename candidates in public/ for a vocabulary item.
 * Examples:
 * - shirt.png -> ['./shirt.mp3', './audio/shirt.mp3', './sounds/shirt.mp3']
 * - t-shirt.png -> ['./t-shirt.mp3', './tshirt.mp3', './audio/t-shirt.mp3', './sounds/t-shirt.mp3']
 */
export function getVocabAudioCandidates(item: VocabItem): string[] {
  const stemFromFilename = item.filename
    .trim()
    .replace(/^.*\//, '')
    .replace(/\.[^.]+$/, '')
    .toLowerCase();

  const normalizedLabel = item.label
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');

  const primarySlug = stemFromFilename || item.itemKey || normalizedLabel;
  const slugs = new Set<string>();
  if (primarySlug) slugs.add(primarySlug);
  if (primarySlug.includes('-')) slugs.add(primarySlug.replace(/-/g, ''));
  if (normalizedLabel) slugs.add(normalizedLabel);
  if (normalizedLabel.includes('-')) slugs.add(normalizedLabel.replace(/-/g, ''));

  const urls: string[] = [];
  for (const slug of slugs) {
    urls.push(`./${slug}.mp3`);
  }
  for (const slug of slugs) {
    urls.push(`./audio/${slug}.mp3`);
  }
  for (const slug of slugs) {
    urls.push(`./sounds/${slug}.mp3`);
  }
  return urls;
}

function getFallbackSentenceForCustomWord(label: string): { en: string; tr: string } {
  const clean = label.trim();
  const lower = clean.toLowerCase();
  if (lower.endsWith('s') && !lower.endsWith('ss')) {
    return { en: `They are ${clean}.`, tr: `Onlar ${clean}.` };
  }
  const article = /^[aeiou]/i.test(lower) && !/^uni/i.test(lower) ? 'an' : 'a';
  return { en: `It is ${article} ${clean}.`, tr: `O bir ${clean}.` };
}

/**
 * Build the complete Let's Learn flashcard deck:
 * 1) Every Vocabulary word in the active folder (all 21 default words or custom teacher folder)
 * 2) Followed seamlessly by the 3 Atatürk portrait sentences in exact teaching order
 */
export function buildLearnDeck(vocabItems: VocabItem[]): LearnCard[] {
  const vocabCards: LearnCard[] = vocabItems.map((item) => {
    const labelKey = item.label.trim().toLowerCase() as ClothingItemKey;
    const copy =
      VOCAB_SENTENCE_COPY[labelKey] ??
      (item.label.trim().toLowerCase() === item.itemKey
        ? VOCAB_SENTENCE_COPY[item.itemKey]
        : undefined) ??
      getFallbackSentenceForCustomWord(item.label);

    return {
      id: `learn-${item.id}`,
      kind: 'vocab',
      text: item.label,
      exampleSentence: copy.en,
      turkishText: copy.tr,
      speechText: item.label,
      audioCandidates: getVocabAudioCandidates(item),
      imageUrl: item.imageUrl?.trim() || `./images/${item.filename}`,
      fallbackItemKey: item.itemKey,
      fallbackColor: item.defaultColor,
    };
  });

  return [...vocabCards, ...ATATURK_LEARN_CARDS];
}

/**
 * Audio playback controller for classroom flashcards:
 * - Tries each MP3 file placed in public/ (e.g., ./shirt.mp3, ./ataturkblonde.mp3)
 * - Gracefully falls back to clear Web Speech API pronunciation if no MP3 exists yet
 * - Cancels previous playback cleanly so rapid smartboard taps never overlap
 */
export class FlashcardAudioController {
  private currentAudio: HTMLAudioElement | null = null;
  private token = 0;

  public stop(): void {
    this.token += 1;
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
        this.currentAudio.onended = null;
        this.currentAudio.onerror = null;
        this.currentAudio.onplaying = null;
      } catch {
        // Safe cleanup
      }
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore restricted speech API environments
      }
    }
  }

  public play(
    card: LearnCard,
    callbacks?: {
      onStart?: (source: 'mp3' | 'speech') => void;
      onEnd?: () => void;
    }
  ): void {
    this.stop();
    const myToken = this.token;

    if (typeof window === 'undefined') {
      callbacks?.onEnd?.();
      return;
    }

    const candidates = card.audioCandidates;

    const tryCandidate = (idx: number) => {
      if (myToken !== this.token) return;
      if (idx >= candidates.length) {
        this.speakFallback(card.speechText, myToken, callbacks);
        return;
      }

      const url = candidates[idx];
      const audio = new Audio();
      audio.preload = 'auto';
      let settled = false;

      const failAndNext = () => {
        if (settled || myToken !== this.token) return;
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        tryCandidate(idx + 1);
      };

      audio.onerror = failAndNext;
      audio.onplaying = () => {
        if (myToken !== this.token) {
          audio.pause();
          return;
        }
        callbacks?.onStart?.('mp3');
      };
      audio.onended = () => {
        if (myToken !== this.token) return;
        if (this.currentAudio === audio) {
          this.currentAudio = null;
        }
        callbacks?.onEnd?.();
      };

      this.currentAudio = audio;
      audio.src = url;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          failAndNext();
        });
      }
    };

    tryCandidate(0);
  }

  private speakFallback(
    text: string,
    myToken: number,
    callbacks?: {
      onStart?: (source: 'mp3' | 'speech') => void;
      onEnd?: () => void;
    }
  ): void {
    if (myToken !== this.token) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      callbacks?.onEnd?.();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 0.88;
      utterance.pitch = 1.02;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find(
          (v) =>
            /^en[-_](US|GB)/i.test(v.lang) &&
            /natural|google|samantha|aria/i.test(v.name)
        ) || voices.find((v) => /^en[-_](US|GB)/i.test(v.lang));
      if (preferred) {
        utterance.voice = preferred;
      }

      utterance.onstart = () => {
        if (myToken !== this.token) return;
        callbacks?.onStart?.('speech');
      };
      utterance.onend = () => {
        if (myToken !== this.token) return;
        callbacks?.onEnd?.();
      };
      utterance.onerror = () => {
        if (myToken !== this.token) return;
        callbacks?.onEnd?.();
      };

      window.speechSynthesis.speak(utterance);
      window.setTimeout(() => {
        if (myToken === this.token && !window.speechSynthesis.speaking) {
          callbacks?.onEnd?.();
        }
      }, 2600);
    } catch {
      callbacks?.onEnd?.();
    }
  }
}
