export type GameMode = 'vocabulary' | 'fill_blanks' | 'word_order';

export type SentenceTopic = 'all' | 'clothes_have' | 'clothes_wearing' | 'appearance';

export type HoopCount = 7 | 9 | 11;

export type TeamSide = 'left' | 'right';

export type GamePhase = 'title' | 'playing' | 'paused' | 'rps' | 'victory';

export type RpsMove = 'rock' | 'paper' | 'scissors';

export type ClothingItemKey =
  | 'bag'
  | 'boots'
  | 'coat'
  | 'dress'
  | 'earrings'
  | 'gloves'
  | 'hat'
  | 'jacket'
  | 'jeans'
  | 'jumper'
  | 'necklace'
  | 'scarf'
  | 'shirt'
  | 'shoes'
  | 'skirt'
  | 'socks'
  | 'sunglasses'
  | 'sweatshirt'
  | 'trousers'
  | 't-shirt'
  | 'uniform';

export type ClothingColor =
  | 'pink'
  | 'blue'
  | 'red'
  | 'brown'
  | 'purple'
  | 'black'
  | 'green'
  | 'yellow'
  | 'grey'
  | 'orange'
  | 'white';

export type SubjectType = 'She' | 'He' | 'I' | 'Atatürk';

export type HairStyleType = 'straight' | 'curly';
export type HairLengthType = 'long' | 'short';
export type HairColorType = 'blonde' | 'black' | 'brown' | 'red';
export type EyeColorType = 'green' | 'blue' | 'brown';

export interface IllustrationSpec {
  subject: SubjectType;
  category: 'clothes' | 'hair' | 'eyes' | 'school_bag';
  itemKey?: ClothingItemKey;
  color?: ClothingColor;
  hairStyle?: HairStyleType;
  hairLength?: HairLengthType;
  hairColor?: HairColorType;
  eyeColor?: EyeColorType;
  bigAccessory?: boolean;
}

export interface VocabItem {
  id: string;
  itemKey: ClothingItemKey;
  filename: string;
  /** Optional full data URL or custom path override from Edit Cards & Folders */
  imageUrl?: string;
  label: string;
  defaultColor: ClothingColor;
}

export interface SentenceEntry {
  id: string;
  topic: Exclude<SentenceTopic, 'all'>;
  sentence: string;
  subject: SubjectType;
  illustration: IllustrationSpec;
  /** Optional external/uploaded image URL (e.g., './images/ataturk.png' or data URL) */
  imageUrl?: string;
  beforeBlank: string;
  afterBlank: string;
  blankAnswer: string;
  blankDistractors: [string, string, string];
}

export interface WordToken {
  id: string;
  /** Lowercase word without period (except standalone pronoun 'I' and proper noun 'Atatürk') */
  text: string;
}

export interface VocabQuestion {
  kind: 'vocabulary';
  id: string;
  itemKey: ClothingItemKey;
  imageUrl: string;
  correctAnswer: string;
  options: string[];
  fallbackColor: ClothingColor;
}

export interface FillBlankQuestion {
  kind: 'fill_blanks';
  id: string;
  subject: SubjectType;
  illustration: IllustrationSpec;
  imageUrl?: string;
  beforeBlank: string;
  afterBlank: string;
  correctAnswer: string;
  options: string[];
}

export interface WordOrderQuestion {
  kind: 'word_order';
  id: string;
  subject: SubjectType;
  illustration: IllustrationSpec;
  imageUrl?: string;
  expectedSentence: string;
  /** Expected words in normalized bank form (without trailing period, 'I' and 'Atatürk' kept capitalized) */
  expectedWords: string[];
  shuffledTokens: WordToken[];
}

export type ActiveQuestion = VocabQuestion | FillBlankQuestion | WordOrderQuestion;

export type PlayerStatus =
  | 'active'
  | 'correct_feedback'
  | 'jumping'
  | 'penalty'
  | 'collision_locked';

export interface PlayerState {
  side: TeamSide;
  /** 0 = Left Start Pad, 1..11 = Hoops 1..11, 12 = Right Start Pad */
  pos: number;
  /** Destination hoop while in correct_feedback or jumping */
  targetPos: number | null;
  status: PlayerStatus;
  /** Remaining ms in current phase (feedback, jump, or penalty) */
  phaseRemainingMs: number;
  /** Total duration of current phase for progress calculation */
  phaseTotalMs: number;
  /** Jump progress from 0 to 1 while status === 'jumping' */
  jumpProgress: number;
  /** Selected option text for Modes 1 & 2 */
  selectedOption: string | null;
  /** Ordered token IDs placed into the answer row for Mode 3 */
  placedTokenIds: string[];
  /** Visual feedback flag for Mode 3 answer row */
  wordOrderResult: 'idle' | 'correct' | 'wrong';
  /** Shake animation counter to re-trigger CSS shake cleanly */
  shakeNonce: number;
  /** Sparkle burst counter */
  sparkleNonce: number;
  /** Index (0..5) of the currently active 3D student avatar on track */
  activeAvatarIdx: number;
  /** Index (0..5) of the eliminated student currently running off track */
  exitingAvatarIdx: number | null;
  /** Hoop position where the eliminated student starts walking/running out */
  exitingFromPos: number | null;
  exitRemainingMs: number;
  /** Duration remaining while the front waiting teammate steps onto Start Pad and queue shifts */
  spawnRemainingMs: number;
  /** Current active question */
  question: ActiveQuestion;
  /** Remaining shuffled deck IDs for this player */
  deck: string[];
  /** Stats for end-of-match celebration */
  correctCount: number;
  wrongCount: number;
  rpsWins: number;
}

export type GameEvent =
  | { type: 'correct'; side: TeamSide }
  | { type: 'wrong'; side: TeamSide }
  | { type: 'jump_start'; side: TeamSide }
  | { type: 'rps_open' }
  | { type: 'rps_resolved'; winner: TeamSide; loser: TeamSide }
  | { type: 'victory'; winner: TeamSide };

export interface GameState {
  mode: GameMode;
  topic: SentenceTopic;
  hoopCount: HoopCount;
  phase: GamePhase;
  collisionLock: boolean;
  winner: TeamSide | null;
  left: PlayerState;
  right: PlayerState;
  rpsRounds: number;
  elapsedMs: number;
  events: GameEvent[];
}

export interface CardFolder {
  id: string;
  name: string;
  vocabItems: VocabItem[];
  sentences: SentenceEntry[];
}

export interface CustomLibraryData {
  activeFolderId: string;
  folders: CardFolder[];
}
