import type {
  ActiveQuestion,
  CardFolder,
  ClothingColor,
  ClothingItemKey,
  CustomLibraryData,
  EyeColorType,
  FillBlankQuestion,
  GameMode,
  HairColorType,
  HairLengthType,
  HairStyleType,
  RpsMove,
  SentenceEntry,
  SentenceTopic,
  SubjectType,
  VocabItem,
  VocabQuestion,
  WordOrderQuestion,
  WordToken,
} from './types';

export const VOCAB_ITEMS: VocabItem[] = [
  { id: 'v-bag', itemKey: 'bag', filename: 'bag.png', label: 'bag', defaultColor: 'red' },
  { id: 'v-boots', itemKey: 'boots', filename: 'boots.png', label: 'boots', defaultColor: 'yellow' },
  { id: 'v-coat', itemKey: 'coat', filename: 'coat.png', label: 'coat', defaultColor: 'orange' },
  { id: 'v-dress', itemKey: 'dress', filename: 'dress.png', label: 'dress', defaultColor: 'red' },
  { id: 'v-earrings', itemKey: 'earrings', filename: 'earrings.png', label: 'earrings', defaultColor: 'red' },
  { id: 'v-gloves', itemKey: 'gloves', filename: 'gloves.png', label: 'gloves', defaultColor: 'red' },
  { id: 'v-hat', itemKey: 'hat', filename: 'hat.png', label: 'hat', defaultColor: 'brown' },
  { id: 'v-jacket', itemKey: 'jacket', filename: 'jacket.png', label: 'jacket', defaultColor: 'grey' },
  { id: 'v-jeans', itemKey: 'jeans', filename: 'jeans.png', label: 'jeans', defaultColor: 'blue' },
  { id: 'v-jumper', itemKey: 'jumper', filename: 'jumper.png', label: 'jumper', defaultColor: 'yellow' },
  { id: 'v-necklace', itemKey: 'necklace', filename: 'necklace.png', label: 'necklace', defaultColor: 'red' },
  { id: 'v-scarf', itemKey: 'scarf', filename: 'scarf.png', label: 'scarf', defaultColor: 'red' },
  { id: 'v-shirt', itemKey: 'shirt', filename: 'shirt.png', label: 'shirt', defaultColor: 'green' },
  { id: 'v-shoes', itemKey: 'shoes', filename: 'shoes.png', label: 'shoes', defaultColor: 'brown' },
  { id: 'v-skirt', itemKey: 'skirt', filename: 'skirt.png', label: 'skirt', defaultColor: 'pink' },
  { id: 'v-socks', itemKey: 'socks', filename: 'socks.png', label: 'socks', defaultColor: 'red' },
  { id: 'v-sunglasses', itemKey: 'sunglasses', filename: 'sunglasses.png', label: 'sunglasses', defaultColor: 'yellow' },
  { id: 'v-sweatshirt', itemKey: 'sweatshirt', filename: 'sweatshirt.png', label: 'sweatshirt', defaultColor: 'yellow' },
  { id: 'v-trousers', itemKey: 'trousers', filename: 'trousers.png', label: 'trousers', defaultColor: 'brown' },
  { id: 'v-t-shirt', itemKey: 't-shirt', filename: 't-shirt.png', label: 't-shirt', defaultColor: 'blue' },
  { id: 'v-uniform', itemKey: 'uniform', filename: 'uniform.png', label: 'uniform', defaultColor: 'blue' },
];

export const TOPIC_LABELS: Record<SentenceTopic, string> = {
  all: 'All Mixed (94)',
  clothes_have: 'Clothes (Have/Has got)',
  clothes_wearing: 'Clothes (Wearing)',
  appearance: 'Appearance (Hair & Eyes)',
};

function makeClothesEntry(
  id: string,
  topic: 'clothes_have' | 'clothes_wearing',
  sentence: string,
  subject: SubjectType,
  color: ClothingColor,
  itemKey: ClothingItemKey,
  beforeBlank: string,
  afterBlank: string,
  blankAnswer: string,
  blankDistractors: [string, string, string],
  bigAccessory?: boolean,
  imageUrl?: string
): SentenceEntry {
  return {
    id,
    topic,
    sentence,
    subject,
    illustration: {
      subject,
      category: 'clothes',
      itemKey,
      color,
      ...(bigAccessory ? { bigAccessory: true } : {}),
    },
    ...(imageUrl ? { imageUrl } : {}),
    beforeBlank,
    afterBlank,
    blankAnswer,
    blankDistractors,
  };
}

function makeHairEntry(
  id: string,
  sentence: string,
  subject: SubjectType,
  hairStyle: HairStyleType,
  hairLength: HairLengthType,
  hairColor: HairColorType,
  beforeBlank: string,
  afterBlank: string,
  blankAnswer: string,
  blankDistractors: [string, string, string],
  imageUrl?: string
): SentenceEntry {
  return {
    id,
    topic: 'appearance',
    sentence,
    subject,
    illustration: {
      subject,
      category: 'hair',
      hairStyle,
      hairLength,
      hairColor,
    },
    ...(imageUrl ? { imageUrl } : {}),
    beforeBlank,
    afterBlank,
    blankAnswer,
    blankDistractors,
  };
}

function makeEyesEntry(
  id: string,
  sentence: string,
  subject: SubjectType,
  eyeColor: EyeColorType,
  beforeBlank: string,
  afterBlank: string,
  blankAnswer: string,
  blankDistractors: [string, string, string],
  imageUrl?: string
): SentenceEntry {
  return {
    id,
    topic: 'appearance',
    sentence,
    subject,
    illustration: {
      subject,
      category: 'eyes',
      eyeColor,
    },
    ...(imageUrl ? { imageUrl } : {}),
    beforeBlank,
    afterBlank,
    blankAnswer,
    blankDistractors,
  };
}

function makeSchoolBagEntry(
  id: string,
  sentence: string,
  subject: SubjectType,
  color: ClothingColor,
  beforeBlank: string,
  afterBlank: string,
  blankAnswer: string,
  blankDistractors: [string, string, string]
): SentenceEntry {
  return {
    id,
    topic: 'appearance',
    sentence,
    subject,
    illustration: {
      subject,
      category: 'school_bag',
      color,
    },
    beforeBlank,
    afterBlank,
    blankAnswer,
    blankDistractors,
  };
}

export const SENTENCE_BANK: SentenceEntry[] = [
  // =========================================================================
  // SET 1 — Clothes (Have / Has got) — 30 sentences + 1 Atatürk sentence
  // =========================================================================
  makeClothesEntry('s-01', 'clothes_have', 'She has got a pink hat.', 'She', 'pink', 'hat', 'She has got a ', ' hat.', 'pink', ['blue', 'green', 'yellow']),
  makeClothesEntry('s-02', 'clothes_have', 'He has got a blue shirt.', 'He', 'blue', 'shirt', 'He ', ' got a blue shirt.', 'has', ['have', 'is', 'are']),
  makeClothesEntry('s-03', 'clothes_have', 'I have got sunglasses.', 'I', 'black', 'sunglasses', 'I ', ' got sunglasses.', 'have', ['has', 'am', 'is']),
  makeClothesEntry('s-04', 'clothes_have', 'She has got a red dress.', 'She', 'red', 'dress', 'She has got a red ', '.', 'dress', ['skirt', 'coat', 'shirt']),
  makeClothesEntry('s-05', 'clothes_have', 'He has got brown boots.', 'He', 'brown', 'boots', 'He has got ', ' boots.', 'brown', ['pink', 'white', 'green']),
  makeClothesEntry('s-06', 'clothes_have', 'She has got a purple coat.', 'She', 'purple', 'coat', 'She has got a ', ' coat.', 'purple', ['orange', 'red', 'grey']),
  makeClothesEntry('s-07', 'clothes_have', 'I have got a black bag.', 'I', 'black', 'bag', 'I have got a black ', '.', 'bag', ['hat', 'scarf', 'jacket']),
  makeClothesEntry('s-08', 'clothes_have', 'He has got green socks.', 'He', 'green', 'socks', 'He has got green ', '.', 'socks', ['gloves', 'shoes', 'jeans']),
  makeClothesEntry('s-09', 'clothes_have', 'She has got yellow earrings.', 'She', 'yellow', 'earrings', 'She has got yellow ', '.', 'earrings', ['boots', 'socks', 'gloves']),
  makeClothesEntry('s-10', 'clothes_have', 'He has got a grey jumper.', 'He', 'grey', 'jumper', 'He has got a ', ' jumper.', 'grey', ['yellow', 'pink', 'red']),
  makeClothesEntry('s-11', 'clothes_have', 'She has got a blue skirt.', 'She', 'blue', 'skirt', 'She has got a blue ', '.', 'skirt', ['dress', 'hat', 'bag']),
  makeClothesEntry('s-12', 'clothes_have', 'I have got blue jeans.', 'I', 'blue', 'jeans', 'I ', ' got blue jeans.', 'have', ['has', 'am', 'are']),
  makeClothesEntry('s-13', 'clothes_have', 'He has got a red scarf.', 'He', 'red', 'scarf', 'He has got a red ', '.', 'scarf', ['coat', 'shirt', 'hat']),
  makeClothesEntry('s-14', 'clothes_have', 'She has got a green jacket.', 'She', 'green', 'jacket', 'She ', ' got a green jacket.', 'has', ['have', 'is', 'am']),
  makeClothesEntry('s-15', 'clothes_have', 'He has got black shoes.', 'He', 'black', 'shoes', 'He has got black ', '.', 'shoes', ['socks', 'gloves', 'earrings']),
  makeClothesEntry('s-16', 'clothes_have', 'I have got a yellow t-shirt.', 'I', 'yellow', 't-shirt', 'I have got a ', ' t-shirt.', 'yellow', ['black', 'purple', 'blue']),
  makeClothesEntry('s-17', 'clothes_have', 'She has got a blue uniform.', 'She', 'blue', 'uniform', 'She has got a blue ', '.', 'uniform', ['jumper', 'scarf', 'necklace']),
  makeClothesEntry('s-18', 'clothes_have', 'He has got orange gloves.', 'He', 'orange', 'gloves', 'He has got ', ' gloves.', 'orange', ['blue', 'black', 'purple']),
  makeClothesEntry('s-19', 'clothes_have', 'She has got a pink sweatshirt.', 'She', 'pink', 'sweatshirt', 'She has got a pink ', '.', 'sweatshirt', ['skirt', 'bag', 'hat']),
  makeClothesEntry('s-20', 'clothes_have', 'He has got black trousers.', 'He', 'black', 'trousers', 'He has got black ', '.', 'trousers', ['gloves', 'earrings', 'sunglasses']),
  makeClothesEntry('s-21', 'clothes_have', 'She has got a purple necklace.', 'She', 'purple', 'necklace', 'She has got a purple ', '.', 'necklace', ['dress', 'jacket', 'bag']),
  makeClothesEntry('s-22', 'clothes_have', 'I have got a red hat.', 'I', 'red', 'hat', 'I have got a ', ' hat.', 'red', ['green', 'grey', 'white']),
  makeClothesEntry('s-23', 'clothes_have', 'He has got a green coat.', 'He', 'green', 'coat', 'He ', ' got a green coat.', 'has', ['have', 'are', 'is']),
  makeClothesEntry('s-24', 'clothes_have', 'She has got white shoes.', 'She', 'white', 'shoes', 'She has got ', ' shoes.', 'white', ['black', 'red', 'brown']),
  makeClothesEntry('s-25', 'clothes_have', 'I have got brown gloves.', 'I', 'brown', 'gloves', 'I have got brown ', '.', 'gloves', ['jeans', 'shoes', 'sunglasses']),
  makeClothesEntry('s-26', 'clothes_have', 'He has got a yellow jumper.', 'He', 'yellow', 'jumper', 'He has got a yellow ', '.', 'jumper', ['scarf', 'hat', 'bag']),
  makeClothesEntry('s-27', 'clothes_have', 'She has got black sunglasses.', 'She', 'black', 'sunglasses', 'She has got black ', '.', 'sunglasses', ['boots', 'socks', 'trousers']),
  makeClothesEntry('s-28', 'clothes_have', 'I have got a blue jacket.', 'I', 'blue', 'jacket', '', ' have got a blue jacket.', 'I', ['He', 'She', 'It']),
  makeClothesEntry('s-29', 'clothes_have', 'He has got a pink t-shirt.', 'He', 'pink', 't-shirt', 'He has got a ', ' t-shirt.', 'pink', ['brown', 'green', 'black']),
  makeClothesEntry('s-30', 'clothes_have', 'She has got red boots.', 'She', 'red', 'boots', 'She has got ', ' boots.', 'red', ['blue', 'yellow', 'grey']),

  // =========================================================================
  // SET 2 — Clothes (Wearing) — 30 sentences + 1 Atatürk sentence
  // =========================================================================
  makeClothesEntry('w-01', 'clothes_wearing', 'I am wearing big earrings.', 'I', 'yellow', 'earrings', 'I am wearing big ', '.', 'earrings', ['boots', 'gloves', 'socks'], true),
  makeClothesEntry('w-02', 'clothes_wearing', 'He is wearing a white shirt.', 'He', 'white', 'shirt', 'He ', ' wearing a white shirt.', 'is', ['am', 'are', 'has']),
  makeClothesEntry('w-03', 'clothes_wearing', 'She is wearing a yellow dress.', 'She', 'yellow', 'dress', 'She is wearing a ', ' dress.', 'yellow', ['blue', 'pink', 'black']),
  makeClothesEntry('w-04', 'clothes_wearing', 'I am wearing a red hat.', 'I', 'red', 'hat', 'I ', ' wearing a red hat.', 'am', ['is', 'are', 'have']),
  makeClothesEntry('w-05', 'clothes_wearing', 'He is wearing blue jeans.', 'He', 'blue', 'jeans', 'He is wearing blue ', '.', 'jeans', ['socks', 'gloves', 'boots']),
  makeClothesEntry('w-06', 'clothes_wearing', 'She is wearing a pink skirt.', 'She', 'pink', 'skirt', 'She is wearing a pink ', '.', 'skirt', ['coat', 'hat', 'shirt']),
  makeClothesEntry('w-07', 'clothes_wearing', 'I am wearing brown boots.', 'I', 'brown', 'boots', 'I am wearing ', ' boots.', 'brown', ['pink', 'yellow', 'green']),
  makeClothesEntry('w-08', 'clothes_wearing', 'He is wearing a black jacket.', 'He', 'black', 'jacket', 'He is ', ' a black jacket.', 'wearing', ['got', 'have', 'has']),
  makeClothesEntry('w-09', 'clothes_wearing', 'She is wearing purple gloves.', 'She', 'purple', 'gloves', 'She is wearing purple ', '.', 'gloves', ['shoes', 'jeans', 'earrings']),
  makeClothesEntry('w-10', 'clothes_wearing', 'I am wearing a green t-shirt.', 'I', 'green', 't-shirt', 'I am wearing a ', ' t-shirt.', 'green', ['red', 'purple', 'white']),
  makeClothesEntry('w-11', 'clothes_wearing', 'He is wearing a grey jumper.', 'He', 'grey', 'jumper', 'He is wearing a grey ', '.', 'jumper', ['scarf', 'hat', 'coat']),
  makeClothesEntry('w-12', 'clothes_wearing', 'She is wearing a blue coat.', 'She', 'blue', 'coat', 'She ', ' wearing a blue coat.', 'is', ['am', 'are', 'has']),
  makeClothesEntry('w-13', 'clothes_wearing', 'I am wearing white socks.', 'I', 'white', 'socks', 'I am wearing white ', '.', 'socks', ['gloves', 'boots', 'sunglasses']),
  makeClothesEntry('w-14', 'clothes_wearing', 'He is wearing black shoes.', 'He', 'black', 'shoes', 'He is wearing ', ' shoes.', 'black', ['yellow', 'pink', 'orange']),
  makeClothesEntry('w-15', 'clothes_wearing', 'She is wearing a red scarf.', 'She', 'red', 'scarf', 'She is wearing a red ', '.', 'scarf', ['dress', 'skirt', 'jacket']),
  makeClothesEntry('w-16', 'clothes_wearing', 'I am wearing a blue uniform.', 'I', 'blue', 'uniform', 'I am wearing a blue ', '.', 'uniform', ['jumper', 'necklace', 'hat']),
  makeClothesEntry('w-17', 'clothes_wearing', 'He is wearing orange trousers.', 'He', 'orange', 'trousers', 'He is wearing ', ' trousers.', 'orange', ['green', 'black', 'white']),
  makeClothesEntry('w-18', 'clothes_wearing', 'She is wearing a green sweatshirt.', 'She', 'green', 'sweatshirt', 'She is wearing a green ', '.', 'sweatshirt', ['skirt', 'coat', 'scarf']),
  makeClothesEntry('w-19', 'clothes_wearing', 'I am wearing black sunglasses.', 'I', 'black', 'sunglasses', 'I am wearing black ', '.', 'sunglasses', ['socks', 'gloves', 'trousers']),
  makeClothesEntry('w-20', 'clothes_wearing', 'He is wearing a yellow scarf.', 'He', 'yellow', 'scarf', 'He is wearing a ', ' scarf.', 'yellow', ['blue', 'brown', 'grey']),
  makeClothesEntry('w-21', 'clothes_wearing', 'She is wearing a purple necklace.', 'She', 'purple', 'necklace', 'She is wearing a purple ', '.', 'necklace', ['dress', 'hat', 'jacket']),
  makeClothesEntry('w-22', 'clothes_wearing', 'I am wearing a pink jacket.', 'I', 'pink', 'jacket', 'I ', ' wearing a pink jacket.', 'am', ['is', 'are', 'has']),
  makeClothesEntry('w-23', 'clothes_wearing', 'He is wearing brown shoes.', 'He', 'brown', 'shoes', 'He is wearing brown ', '.', 'shoes', ['gloves', 'socks', 'jeans']),
  makeClothesEntry('w-24', 'clothes_wearing', 'She is wearing white boots.', 'She', 'white', 'boots', 'She is wearing ', ' boots.', 'white', ['red', 'black', 'green']),
  makeClothesEntry('w-25', 'clothes_wearing', 'I am wearing blue trousers.', 'I', 'blue', 'trousers', 'I am wearing blue ', '.', 'trousers', ['earrings', 'sunglasses', 'gloves']),
  makeClothesEntry('w-26', 'clothes_wearing', 'He is wearing a red t-shirt.', 'He', 'red', 't-shirt', 'He is wearing a ', ' t-shirt.', 'red', ['blue', 'yellow', 'grey']),
  makeClothesEntry('w-27', 'clothes_wearing', 'She is wearing a black hat.', 'She', 'black', 'hat', 'She is wearing a black ', '.', 'hat', ['dress', 'shirt', 'scarf']),
  makeClothesEntry('w-28', 'clothes_wearing', 'I am wearing yellow socks.', 'I', 'yellow', 'socks', 'I am wearing ', ' socks.', 'yellow', ['black', 'purple', 'brown']),
  makeClothesEntry('w-29', 'clothes_wearing', 'He is wearing green gloves.', 'He', 'green', 'gloves', 'He is ', ' green gloves.', 'wearing', ['has', 'have', 'got']),
  makeClothesEntry('w-30', 'clothes_wearing', 'She is wearing a grey jumper.', 'She', 'grey', 'jumper', 'She is wearing a ', ' jumper.', 'grey', ['red', 'orange', 'pink']),

  // =========================================================================
  // SET 3 — Appearance & School Bag (Have / Has got) — 30 sentences + 2 Atatürk sentences
  // =========================================================================
  makeHairEntry('a-01', 'I have got straight hair.', 'I', 'straight', 'short', 'brown', 'I have got ', ' hair.', 'straight', ['curly', 'blue', 'green']),
  makeHairEntry('a-02', 'She has got curly hair.', 'She', 'curly', 'long', 'brown', 'She has got ', ' hair.', 'curly', ['straight', 'green', 'blue']),
  makeHairEntry('a-03', 'He has got blonde hair.', 'He', 'straight', 'short', 'blonde', 'He has got ', ' hair.', 'blonde', ['black', 'red', 'brown']),
  makeEyesEntry('a-04', 'I have got green eyes.', 'I', 'green', 'I have got ', ' eyes.', 'green', ['blue', 'brown', 'blonde']),
  makeSchoolBagEntry('a-05', 'He has got a school bag.', 'He', 'red', 'He has got a ', '.', 'school bag', ['hat', 'scarf', 'coat']),
  makeHairEntry('a-06', 'She has got long black hair.', 'She', 'straight', 'long', 'black', 'She has got ', ' black hair.', 'long', ['short', 'green', 'blue']),
  makeHairEntry('a-07', 'He has got short brown hair.', 'He', 'straight', 'short', 'brown', 'He has got ', ' brown hair.', 'short', ['long', 'curly', 'blonde']),
  makeEyesEntry('a-08', 'I have got blue eyes.', 'I', 'blue', 'I have got ', ' eyes.', 'blue', ['green', 'brown', 'red']),
  makeEyesEntry('a-09', 'She has got brown eyes.', 'She', 'brown', 'She ', ' got brown eyes.', 'has', ['have', 'is', 'am']),
  makeHairEntry('a-10', 'He has got short blonde hair.', 'He', 'straight', 'short', 'blonde', 'He has got short ', ' hair.', 'blonde', ['black', 'brown', 'red']),
  makeHairEntry('a-11', 'She has got long brown hair.', 'She', 'straight', 'long', 'brown', 'She has got long ', ' hair.', 'brown', ['blonde', 'black', 'red']),
  makeHairEntry('a-12', 'I have got long black hair.', 'I', 'straight', 'long', 'black', 'I ', ' got long black hair.', 'have', ['has', 'am', 'is']),
  makeEyesEntry('a-13', 'He has got green eyes.', 'He', 'green', 'He has got green ', '.', 'eyes', ['hair', 'boots', 'gloves']),
  makeHairEntry('a-14', 'She has got straight blonde hair.', 'She', 'straight', 'long', 'blonde', 'She has got ', ' blonde hair.', 'straight', ['curly', 'short', 'red']),
  makeHairEntry('a-15', 'I have got short black hair.', 'I', 'straight', 'short', 'black', 'I have got ', ' black hair.', 'short', ['long', 'curly', 'blonde']),
  makeHairEntry('a-16', 'He has got curly brown hair.', 'He', 'curly', 'short', 'brown', 'He has got ', ' brown hair.', 'curly', ['straight', 'long', 'blonde']),
  makeEyesEntry('a-17', 'She has got blue eyes.', 'She', 'blue', 'She has got ', ' eyes.', 'blue', ['green', 'brown', 'black']),
  makeSchoolBagEntry('a-18', 'I have got a blue school bag.', 'I', 'blue', 'I have got a ', ' school bag.', 'blue', ['pink', 'yellow', 'green']),
  makeHairEntry('a-19', 'He has got straight black hair.', 'He', 'straight', 'short', 'black', 'He has got straight ', ' hair.', 'black', ['blonde', 'red', 'brown']),
  makeHairEntry('a-20', 'She has got long blonde hair.', 'She', 'straight', 'long', 'blonde', 'She has got ', ' blonde hair.', 'long', ['short', 'curly', 'black']),
  makeEyesEntry('a-21', 'I have got brown eyes.', 'I', 'brown', 'I have got ', ' eyes.', 'brown', ['blue', 'green', 'red']),
  makeHairEntry('a-22', 'He has got short red hair.', 'He', 'straight', 'short', 'red', 'He has got short ', ' hair.', 'red', ['black', 'blonde', 'brown']),
  makeHairEntry('a-23', 'She has got curly black hair.', 'She', 'curly', 'long', 'black', 'She has got ', ' black hair.', 'curly', ['straight', 'short', 'blonde']),
  makeSchoolBagEntry('a-24', 'She has got a yellow school bag.', 'She', 'yellow', 'She has got a ', ' school bag.', 'yellow', ['blue', 'pink', 'black']),
  makeEyesEntry('a-25', 'He has got blue eyes.', 'He', 'blue', 'He ', ' got blue eyes.', 'has', ['have', 'is', 'are']),
  makeSchoolBagEntry('a-26', 'She has got a pink school bag.', 'She', 'pink', 'She has got a ', ' school bag.', 'pink', ['blue', 'yellow', 'green']),
  makeHairEntry('a-27', 'I have got curly brown hair.', 'I', 'curly', 'short', 'brown', 'I ', ' got curly brown hair.', 'have', ['has', 'am', 'are']),
  makeHairEntry('a-28', 'He has got curly black hair.', 'He', 'curly', 'short', 'black', 'He has got curly ', ' hair.', 'black', ['blonde', 'brown', 'red']),
  makeHairEntry('a-29', 'She has got straight red hair.', 'She', 'straight', 'long', 'red', 'She has got straight ', ' hair.', 'red', ['black', 'blonde', 'brown']),
  makeHairEntry('a-30', 'I have got short blonde hair.', 'I', 'straight', 'short', 'blonde', 'I have got ', ' blonde hair.', 'short', ['long', 'curly', 'red']),

  // =========================================================================
  // ATATÜRK SENTENCES — 4 Sentences (Fill in the Blanks & Word Order ONLY!)
  // Uses ./images/ataturk.png from the Netlify images/ directory
  // =========================================================================
  makeHairEntry(
    'at-01',
    'Atatürk has got blonde hair.',
    'Atatürk',
    'straight',
    'short',
    'blonde',
    'Atatürk has got ',
    ' hair.',
    'blonde',
    ['black', 'brown', 'red'],
    './images/ataturk.png'
  ),
  makeEyesEntry(
    'at-02',
    'Atatürk has got blue eyes.',
    'Atatürk',
    'blue',
    'Atatürk has got ',
    ' eyes.',
    'blue',
    ['green', 'brown', 'black'],
    './images/ataturk.png'
  ),
  makeClothesEntry(
    'at-03',
    'clothes_wearing',
    'Atatürk is wearing a jacket.',
    'Atatürk',
    'black',
    'jacket',
    'Atatürk is wearing a ',
    '.',
    'jacket',
    ['hat', 'scarf', 't-shirt'],
    false,
    './images/ataturk.png'
  ),
  makeClothesEntry(
    'at-04',
    'clothes_have',
    'Atatürk has got a shirt.',
    'Atatürk',
    'white',
    'shirt',
    'Atatürk has got a ',
    '.',
    'shirt',
    ['coat', 'skirt', 'hat'],
    false,
    './images/ataturk.png'
  ),
];

// =========================================================================
// Netlify-Ready Custom Folders & Cards Persistence (localStorage)
// =========================================================================
const LIBRARY_STORAGE_KEY = 'hulahoop_rps_custom_library_v2';

export function createDefaultLibrary(): CustomLibraryData {
  return {
    activeFolderId: 'default-clothes',
    folders: [
      {
        id: 'default-clothes',
        name: 'Clothes & Appearance',
        vocabItems: VOCAB_ITEMS.map((v) => ({ ...v })),
        sentences: SENTENCE_BANK.map((s) => ({
          ...s,
          illustration: { ...s.illustration },
          blankDistractors: [...s.blankDistractors] as [string, string, string],
        })),
      },
    ],
  };
}

const VALID_TOPICS = new Set<string>(['clothes_have', 'clothes_wearing', 'appearance']);
const VALID_ILLUSTRATION_CATEGORIES = new Set<string>(['clothes', 'hair', 'eyes', 'school_bag']);

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function sanitizeVocabItem(raw: unknown): VocabItem | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    !raw.id.trim() ||
    typeof raw.itemKey !== 'string' ||
    !raw.itemKey.trim() ||
    typeof raw.label !== 'string' ||
    !raw.label.trim() ||
    typeof raw.filename !== 'string' ||
    typeof raw.defaultColor !== 'string'
  ) {
    return null;
  }
  const color = raw.defaultColor as ClothingColor;
  const safeColor: ClothingColor = COLOR_PALETTE[color] ? color : 'blue';
  return {
    id: raw.id,
    itemKey: raw.itemKey as ClothingItemKey,
    label: raw.label,
    filename: raw.filename,
    defaultColor: safeColor,
    ...(typeof raw.imageUrl === 'string' ? { imageUrl: raw.imageUrl } : {}),
  };
}

function sanitizeSentenceEntry(raw: unknown): SentenceEntry | null {
  if (!isPlainObject(raw)) return null;
  if (
    typeof raw.id !== 'string' ||
    !raw.id.trim() ||
    typeof raw.topic !== 'string' ||
    !VALID_TOPICS.has(raw.topic) ||
    typeof raw.subject !== 'string' ||
    !raw.subject.trim() ||
    typeof raw.sentence !== 'string' ||
    !raw.sentence.trim() ||
    typeof raw.beforeBlank !== 'string' ||
    typeof raw.blankAnswer !== 'string' ||
    typeof raw.afterBlank !== 'string' ||
    !Array.isArray(raw.blankDistractors) ||
    raw.blankDistractors.length !== 3 ||
    !raw.blankDistractors.every((d) => typeof d === 'string') ||
    !isPlainObject(raw.illustration)
  ) {
    return null;
  }
  const ill = raw.illustration;
  if (
    typeof ill.category !== 'string' ||
    !VALID_ILLUSTRATION_CATEGORIES.has(ill.category) ||
    typeof ill.subject !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    topic: raw.topic as Exclude<SentenceTopic, 'all'>,
    subject: raw.subject as SentenceEntry['subject'],
    sentence: raw.sentence,
    beforeBlank: raw.beforeBlank,
    blankAnswer: raw.blankAnswer,
    afterBlank: raw.afterBlank,
    blankDistractors: [
      raw.blankDistractors[0],
      raw.blankDistractors[1],
      raw.blankDistractors[2],
    ],
    illustration: { ...(ill as unknown as SentenceEntry['illustration']) },
    ...(typeof raw.imageUrl === 'string' ? { imageUrl: raw.imageUrl } : {}),
  };
}

export function sanitizeCustomLibrary(raw: unknown): CustomLibraryData {
  if (!isPlainObject(raw) || !Array.isArray(raw.folders) || raw.folders.length === 0) {
    return createDefaultLibrary();
  }

  const sanitizedFolders: CardFolder[] = [];
  for (const folderRaw of raw.folders) {
    if (!isPlainObject(folderRaw)) continue;
    if (
      typeof folderRaw.id !== 'string' ||
      !folderRaw.id.trim() ||
      typeof folderRaw.name !== 'string' ||
      !folderRaw.name.trim()
    ) {
      continue;
    }

    const rawVocab = Array.isArray(folderRaw.vocabItems) ? folderRaw.vocabItems : [];
    const cleanVocab = rawVocab
      .map(sanitizeVocabItem)
      .filter((v): v is VocabItem => v !== null);

    const rawSentences = Array.isArray(folderRaw.sentences) ? folderRaw.sentences : [];
    const cleanSentences = rawSentences
      .map(sanitizeSentenceEntry)
      .filter((s): s is SentenceEntry => s !== null);

    sanitizedFolders.push({
      id: folderRaw.id,
      name: folderRaw.name,
      vocabItems:
        cleanVocab.length >= 4 ? cleanVocab : VOCAB_ITEMS.map((v) => ({ ...v })),
      sentences:
        cleanSentences.length >= 2
          ? cleanSentences
          : SENTENCE_BANK.map((s) => ({
              ...s,
              illustration: { ...s.illustration },
              blankDistractors: [...s.blankDistractors] as [string, string, string],
            })),
    });
  }

  if (sanitizedFolders.length === 0) {
    return createDefaultLibrary();
  }

  const requestedActive =
    typeof raw.activeFolderId === 'string' ? raw.activeFolderId : '';
  const validActive = sanitizedFolders.some((f) => f.id === requestedActive)
    ? requestedActive
    : sanitizedFolders[0].id;

  return {
    activeFolderId: validActive,
    folders: sanitizedFolders,
  };
}

let cachedLibrary: CustomLibraryData | null = null;

export function loadCustomLibrary(): CustomLibraryData {
  if (cachedLibrary) return cachedLibrary;
  if (typeof window === 'undefined') {
    cachedLibrary = createDefaultLibrary();
    return cachedLibrary;
  }
  try {
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      cachedLibrary = sanitizeCustomLibrary(parsed);
      return cachedLibrary;
    }
  } catch {
    try {
      window.localStorage.removeItem(LIBRARY_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup restrictions
    }
  }
  cachedLibrary = createDefaultLibrary();
  return cachedLibrary;
}

function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; code?: number };
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

export function saveCustomLibrary(data: CustomLibraryData): { ok: boolean; error?: string } {
  const normalized = sanitizeCustomLibrary(data);
  if (typeof window === 'undefined') {
    cachedLibrary = normalized;
    return { ok: true };
  }
  try {
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(normalized));
    cachedLibrary = normalized;
    return { ok: true };
  } catch (err) {
    if (isQuotaExceededError(err)) {
      return {
        ok: false,
        error:
          'Browser storage is full (QuotaExceededError). Remove large custom images or extra cards and try saving again.',
      };
    }
    return {
      ok: false,
      error:
        'Could not save changes to browser storage. Check browser storage permissions or remove large images and try again.',
    };
  }
}

export function resetCustomLibrary(): CustomLibraryData {
  const fresh = createDefaultLibrary();
  cachedLibrary = fresh;
  saveCustomLibrary(fresh);
  return fresh;
}

export function getActiveFolder(): CardFolder {
  const lib = loadCustomLibrary();
  return lib.folders.find((f) => f.id === lib.activeFolderId) ?? lib.folders[0];
}

export function getActiveVocabItems(): VocabItem[] {
  const folder = getActiveFolder();
  return folder.vocabItems.length > 0 ? folder.vocabItems : VOCAB_ITEMS;
}

export function getActiveSentenceBank(): SentenceEntry[] {
  const folder = getActiveFolder();
  return folder.sentences.length > 0 ? folder.sentences : SENTENCE_BANK;
}

export function splitSentenceForBlank(
  sentence: string,
  blankWord: string
): { beforeBlank: string; afterBlank: string; blankAnswer: string } {
  const trimmed = sentence.trim();
  const target = blankWord.trim();
  if (!target) {
    const parts = trimmed.split(' ');
    const last = parts.pop() ?? '';
    const cleanLast = last.replace(/\.+$/, '');
    const trailingDot = last.endsWith('.') ? '.' : '';
    return {
      beforeBlank: parts.length > 0 ? `${parts.join(' ')} ` : '',
      afterBlank: trailingDot,
      blankAnswer: cleanLast || trimmed,
    };
  }
  const idx = trimmed.toLowerCase().indexOf(target.toLowerCase());
  if (idx === -1) {
    return {
      beforeBlank: trimmed.endsWith('.') ? `${trimmed.slice(0, -1)} ` : `${trimmed} `,
      afterBlank: '.',
      blankAnswer: target,
    };
  }
  return {
    beforeBlank: trimmed.slice(0, idx),
    afterBlank: trimmed.slice(idx + target.length),
    blankAnswer: trimmed.slice(idx, idx + target.length),
  };
}

export function compressImageFile(file: File, maxDim = 360): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image data'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || maxDim) * scale));
        const h = Math.max(1, Math.round((img.height || maxDim) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/webp', 0.82));
        } catch {
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        }
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

// =========================================================================
// RPS Decorative Endless-Loop Hand Animation Helpers
// =========================================================================
const ALL_RPS_MOVES: readonly RpsMove[] = ['rock', 'paper', 'scissors'];

export function nextRpsPair(
  prev: { left: RpsMove; right: RpsMove } | null,
  rng: RandomFn = Math.random
): { left: RpsMove; right: RpsMove } {
  const pick = () => ALL_RPS_MOVES[Math.floor(rng() * ALL_RPS_MOVES.length)];
  let left = pick();
  let right = pick();
  let tries = 0;
  while (prev && left === prev.left && right === prev.right && tries < 8) {
    left = pick();
    right = pick();
    tries++;
  }
  if (prev && left === prev.left && right === prev.right) {
    right = ALL_RPS_MOVES[(ALL_RPS_MOVES.indexOf(right) + 1) % 3];
  }
  return { left, right };
}

export function evaluateRpsOutcome(left: RpsMove, right: RpsMove): 'left' | 'right' | 'tie' {
  if (left === right) return 'tie';
  if (
    (left === 'rock' && right === 'scissors') ||
    (left === 'paper' && right === 'rock') ||
    (left === 'scissors' && right === 'paper')
  ) {
    return 'left';
  }
  return 'right';
}

export type RandomFn = () => number;

export function shuffleArray<T>(items: readonly T[], rng: RandomFn = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Strips trailing period and lowercases words for Mode 3's anti-cheat word bank,
 * keeping standalone English pronoun 'I' and proper noun 'Atatürk' capitalized.
 */
export function normalizeWordForBank(rawWord: string): string {
  const stripped = rawWord.replace(/\.+$/g, '');
  if (stripped === 'I') return 'I';
  if (stripped === 'Atatürk' || stripped.toLowerCase() === 'atatürk') return 'Atatürk';
  return stripped.toLowerCase();
}

/**
 * Formats a Mode 3 word tile inside the answer row:
 * Position 0 (Slot 1) automatically capitalizes its first letter.
 */
export function formatWordForSlot(bankWord: string, isFirstSlot: boolean): string {
  if (!bankWord) return '';
  if (isFirstSlot) {
    return bankWord.charAt(0).toUpperCase() + bankWord.slice(1);
  }
  return bankWord;
}

export function getSentenceEntriesForTopic(topic: SentenceTopic): SentenceEntry[] {
  const bank = getActiveSentenceBank();
  if (topic === 'all') return bank;
  const filtered = bank.filter((entry) => entry.topic === topic);
  return filtered.length > 0 ? filtered : bank;
}

/**
 * Builds a freshly shuffled list of question IDs, ensuring the first ID never
 * repeats `avoidFirstId` when reshuffling after a deck runs out.
 */
export function buildShuffledDeck(
  mode: GameMode,
  topic: SentenceTopic = 'all',
  avoidFirstId?: string,
  rng: RandomFn = Math.random
): string[] {
  const ids =
    mode === 'vocabulary'
      ? getActiveVocabItems().map((item) => item.id)
      : getSentenceEntriesForTopic(topic).map((entry) => entry.id);

  const shuffled = shuffleArray(ids, rng);
  if (avoidFirstId && shuffled.length > 1 && shuffled[0] === avoidFirstId) {
    const swapIdx = 1 + Math.floor(rng() * (shuffled.length - 1));
    [shuffled[0], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[0]];
  }
  return shuffled;
}

export function buildQuestionById(
  mode: GameMode,
  id: string,
  rng: RandomFn = Math.random
): ActiveQuestion {
  if (mode === 'vocabulary') {
    const vocabList = getActiveVocabItems();
    const item = vocabList.find((v) => v.id === id) ?? vocabList[0];
    const pool = vocabList.length >= 4 ? vocabList : VOCAB_ITEMS;
    const distractors = shuffleArray(
      pool.filter((v) => v.id !== item.id && v.label !== item.label),
      rng
    )
      .slice(0, 3)
      .map((v) => v.label);

    const options = shuffleArray([item.label, ...distractors], rng);
    const resolvedImageUrl = item.imageUrl?.trim()
      ? item.imageUrl.trim()
      : `./images/${item.filename}`;

    const q: VocabQuestion = {
      kind: 'vocabulary',
      id: item.id,
      itemKey: item.itemKey,
      imageUrl: resolvedImageUrl,
      correctAnswer: item.label,
      options,
      fallbackColor: item.defaultColor,
    };
    return q;
  }

  const bank = getActiveSentenceBank();
  const entry = bank.find((s) => s.id === id) ?? bank[0];

  if (mode === 'fill_blanks') {
    const options = shuffleArray([entry.blankAnswer, ...entry.blankDistractors], rng);
    const q: FillBlankQuestion = {
      kind: 'fill_blanks',
      id: entry.id,
      subject: entry.subject,
      illustration: entry.illustration,
      ...(entry.imageUrl ? { imageUrl: entry.imageUrl } : {}),
      beforeBlank: entry.beforeBlank,
      afterBlank: entry.afterBlank,
      correctAnswer: entry.blankAnswer,
      options,
    };
    return q;
  }

  // Mode 3: Word Order — anti-cheat bank: no periods, all lowercase except 'I' and 'Atatürk'
  const expectedWords = entry.sentence.trim().split(/\s+/).map(normalizeWordForBank);
  const tokens: WordToken[] = expectedWords.map((word, idx) => ({
    id: `${entry.id}-w${idx}`,
    text: word,
  }));

  let shuffledTokens = shuffleArray(tokens, rng);
  const isAlreadySolved = (arr: WordToken[]) =>
    arr.every((tok, idx) => tok.text === expectedWords[idx]);

  let attempts = 0;
  while (isAlreadySolved(shuffledTokens) && attempts < 8) {
    shuffledTokens = shuffleArray(tokens, rng);
    attempts++;
  }
  if (isAlreadySolved(shuffledTokens) && shuffledTokens.length > 1) {
    [shuffledTokens[0], shuffledTokens[1]] = [shuffledTokens[1], shuffledTokens[0]];
  }

  const q: WordOrderQuestion = {
    kind: 'word_order',
    id: entry.id,
    subject: entry.subject,
    illustration: entry.illustration,
    ...(entry.imageUrl ? { imageUrl: entry.imageUrl } : {}),
    expectedSentence: entry.sentence,
    expectedWords,
    shuffledTokens,
  };
  return q;
}

export const COLOR_PALETTE: Record<
  ClothingColor,
  { main: string; shade: string; light: string; stroke: string }
> = {
  pink: { main: '#F472B6', shade: '#DB2777', light: '#FBCFE8', stroke: '#9D174D' },
  blue: { main: '#38BDF8', shade: '#0284C7', light: '#BAE6FD', stroke: '#075985' },
  red: { main: '#EF4444', shade: '#B91C1C', light: '#FCA5A5', stroke: '#7F1D1D' },
  brown: { main: '#A16207', shade: '#713F12', light: '#D97706', stroke: '#451A03' },
  purple: { main: '#A855F7', shade: '#7E22CE', light: '#E9D5FF', stroke: '#581C87' },
  black: { main: '#334155', shade: '#0F172A', light: '#64748B', stroke: '#020617' },
  green: { main: '#22C55E', shade: '#15803D', light: '#BBF7D0', stroke: '#14532D' },
  yellow: { main: '#FACC15', shade: '#CA8A04', light: '#FEF08A', stroke: '#854D0E' },
  grey: { main: '#94A3B8', shade: '#64748B', light: '#E2E8F0', stroke: '#334155' },
  orange: { main: '#FB923C', shade: '#EA580C', light: '#FED7AA', stroke: '#9A3412' },
  white: { main: '#FFFFFF', shade: '#E2E8F0', light: '#F8FAFC', stroke: '#475569' },
};
