import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CORRECT_FEEDBACK_MS,
  EXIT_ANIM_MS,
  JUMP_DURATION_MS,
  LEFT_START_POS,
  LEFT_WIN_POS,
  PENALTY_MS,
  RIGHT_START_POS,
  RIGHT_WIN_POS,
  TEAM_ROSTER_SIZE,
  TOTAL_HOOPS,
  createInitialGameState,
  getLeftWinPos,
  getRightStartPos,
  resolveRpsWinner,
  returnWordTile,
  selectWordTile,
  submitMultipleChoice,
  tickGame,
} from './engine';
import {
  DEFAULT_HOOP_COUNT,
  buildTrackGeometry,
  normalizeHoopCount,
} from './trackConfig';
import {
  ATATURK_LEARN_CARDS,
  buildLearnDeck,
} from './flashcards';
import {
  createTeammateMotionState,
  stepTeammateMotion,
  triggerTeammateSuccess,
} from './crowdMotion';
import {
  SENTENCE_BANK,
  VOCAB_ITEMS,
  buildQuestionById,
  buildShuffledDeck,
  evaluateRpsOutcome,
  formatWordForSlot,
  getSentenceEntriesForTopic,
  nextRpsPair,
  resetCustomLibrary,
} from './questions';
import { computeViewportLayoutFlags } from './viewportLayout';

function makeSeededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('contains 21 vocab items (no Atatürk), 94 sentences (90 original + 4 Atatürk), and valid fill-blank splits', () => {
  resetCustomLibrary();
  assert.equal(TOTAL_HOOPS, 11);
  assert.equal(LEFT_START_POS, 0);
  assert.equal(RIGHT_START_POS, 12);
  assert.equal(LEFT_WIN_POS, 11);
  assert.equal(RIGHT_WIN_POS, 1);

  assert.equal(VOCAB_ITEMS.length, 21);
  assert.ok(
    !VOCAB_ITEMS.some((v) => v.label.toLowerCase().includes('atatürk') || v.filename.includes('ataturk')),
    'Atatürk must NOT appear in Vocabulary mode'
  );

  assert.equal(SENTENCE_BANK.length, 94);
  assert.equal(getSentenceEntriesForTopic('clothes_have').length, 31);
  assert.equal(getSentenceEntriesForTopic('clothes_wearing').length, 31);
  assert.equal(getSentenceEntriesForTopic('appearance').length, 32);

  const ataturkSentences = SENTENCE_BANK.filter((s) => s.subject === 'Atatürk');
  assert.equal(ataturkSentences.length, 4);
  assert.deepEqual(
    ataturkSentences.map((s) => s.sentence),
    [
      'Atatürk has got blonde hair.',
      'Atatürk has got blue eyes.',
      'Atatürk is wearing a jacket.',
      'Atatürk has got a shirt.',
    ]
  );
  for (const s of ataturkSentences) {
    assert.equal(s.imageUrl, './images/ataturk.png');
    const fb = buildQuestionById('fill_blanks', s.id, makeSeededRng(1));
    assert.equal(fb.kind, 'fill_blanks');
    assert.equal(fb.imageUrl, './images/ataturk.png');
    const wo = buildQuestionById('word_order', s.id, makeSeededRng(2));
    assert.equal(wo.kind, 'word_order');
    assert.equal(wo.imageUrl, './images/ataturk.png');
    assert.equal(wo.expectedWords[0], 'Atatürk');
  }

  for (const entry of SENTENCE_BANK) {
    assert.equal(
      `${entry.beforeBlank}${entry.blankAnswer}${entry.afterBlank}`,
      entry.sentence,
      `Fill-blank mismatch for ${entry.id}: ${entry.sentence}`
    );
    assert.equal(entry.blankDistractors.length, 3);
    assert.ok(!entry.blankDistractors.includes(entry.blankAnswer));
  }
});

test('topic deck builder returns 94 for all and topic totals without repeating avoidFirstId', () => {
  const rng = makeSeededRng(7);
  assert.equal(buildShuffledDeck('fill_blanks', 'all', undefined, rng).length, 94);
  assert.equal(buildShuffledDeck('fill_blanks', 'clothes_have', undefined, rng).length, 31);
  assert.equal(buildShuffledDeck('fill_blanks', 'clothes_wearing', undefined, rng).length, 31);
  assert.equal(buildShuffledDeck('fill_blanks', 'appearance', undefined, rng).length, 32);

  for (let i = 0; i < 20; i++) {
    const deck = buildShuffledDeck('vocabulary', 'all', 'v-bag', rng);
    assert.equal(deck.length, 21);
    assert.notEqual(deck[0], 'v-bag');
  }
});

test('correct answer waits 1.5s feedback, jumps 1.0s, advances hoop, and assigns a new question', () => {
  const rng = makeSeededRng(10);
  let state = createInitialGameState('vocabulary', 'playing', rng, 'all', 11);
  assert.equal(state.hoopCount, 11);
  assert.equal(state.left.pos, 0);
  assert.equal(state.right.pos, 12);

  const q = state.left.question;
  assert.equal(q.kind, 'vocabulary');
  const firstId = q.id;

  state = submitMultipleChoice(state, 'left', q.correctAnswer);
  assert.equal(state.left.status, 'correct_feedback');
  assert.equal(state.left.targetPos, 1);

  state = tickGame(state, CORRECT_FEEDBACK_MS - 100, rng);
  assert.equal(state.left.status, 'correct_feedback');
  assert.equal(state.left.pos, 0);

  state = tickGame(state, 100, rng);
  assert.equal(state.left.status, 'jumping');
  assert.ok(state.events.some((e) => e.type === 'jump_start' && e.side === 'left'));

  state = tickGame(state, JUMP_DURATION_MS / 2, rng);
  assert.equal(state.left.status, 'jumping');
  assert.ok(state.left.jumpProgress > 0.4 && state.left.jumpProgress < 0.6);

  state = tickGame(state, JUMP_DURATION_MS / 2, rng);
  assert.equal(state.left.pos, 1);
  assert.equal(state.left.status, 'active');
  assert.notEqual(state.left.question.id, firstId);
});

test('wrong answer imposes 5-second penalty only on the wrong side while opponent stays active', () => {
  const rng = makeSeededRng(22);
  let state = createInitialGameState('fill_blanks', 'playing', rng, 'clothes_wearing');
  const q = state.left.question;
  assert.equal(q.kind, 'fill_blanks');
  const wrongOption = q.options.find((opt) => opt !== q.correctAnswer)!;

  state = submitMultipleChoice(state, 'left', wrongOption);
  assert.equal(state.left.status, 'penalty');
  assert.equal(state.left.phaseRemainingMs, PENALTY_MS);
  assert.equal(state.right.status, 'active');

  const blocked = submitMultipleChoice(state, 'left', q.correctAnswer);
  assert.equal(blocked.left.status, 'penalty');

  state = tickGame(state, PENALTY_MS, rng);
  assert.equal(state.left.status, 'active');
  assert.notEqual(state.left.question.id, q.id);
});

test('collision lock activates immediately with 1 empty hoop and RPS cycles loser student avatar', () => {
  const rng = makeSeededRng(99);
  let state = createInitialGameState('vocabulary', 'playing', rng, 'all', 11);

  // Place Left at Hoop 5 and Right at Hoop 7 (Hoop 6 is the 1 empty hoop between them)
  state = {
    ...state,
    left: { ...state.left, pos: 5, activeAvatarIdx: 0 },
    right: {
      ...state.right,
      pos: 7,
      status: 'penalty',
      phaseRemainingMs: 3200,
      phaseTotalMs: PENALTY_MS,
      activeAvatarIdx: 0,
    },
  };

  assert.equal(state.left.question.kind, 'vocabulary');
  state = submitMultipleChoice(state, 'left', state.left.question.correctAnswer);

  assert.equal(state.collisionLock, true);
  assert.equal(state.left.status, 'correct_feedback');
  assert.equal(state.left.targetPos, 6);
  assert.equal(state.right.status, 'collision_locked');
  assert.equal(state.right.phaseRemainingMs, 0);

  state = tickGame(state, CORRECT_FEEDBACK_MS, rng);
  assert.equal(state.left.status, 'jumping');
  state = tickGame(state, JUMP_DURATION_MS, rng);

  assert.equal(state.phase, 'rps');
  assert.equal(state.left.pos, 6);
  assert.equal(state.right.pos, 7);
  assert.ok(state.events.some((e) => e.type === 'rps_open'));

  // Resolve RPS in favor of Left Team -> Right student #0 exits, student #1 steps onto Start Pad 12
  state = resolveRpsWinner(state, 'left', rng);
  assert.equal(state.phase, 'playing');
  assert.equal(state.collisionLock, false);
  assert.equal(state.left.pos, 6);
  assert.equal(state.left.activeAvatarIdx, 0);
  assert.equal(state.right.pos, RIGHT_START_POS);
  assert.equal(state.right.activeAvatarIdx, 1 % TEAM_ROSTER_SIZE);
  assert.equal(state.right.exitingAvatarIdx, 0);
  assert.equal(state.right.exitingFromPos, 7);
  assert.equal(state.right.exitRemainingMs, EXIT_ANIM_MS);
  assert.equal(state.left.status, 'active');
  assert.equal(state.right.status, 'active');

  // After exit timer finishes, exitingAvatarIdx clears cleanly and the 5-athlete roster forms an endless loop
  assert.equal(TEAM_ROSTER_SIZE, 5);
  assert.equal((state.right.activeAvatarIdx + 4) % TEAM_ROSTER_SIZE, 0);
  state = tickGame(state, EXIT_ANIM_MS, rng);
  assert.equal(state.right.exitingAvatarIdx, null);
  assert.equal(state.right.exitingFromPos, null);
});

test('Mode 3 anti-cheat strips periods, lowercases bank except I and Atatürk, auto-capitalizes slot 1', () => {
  const rng = makeSeededRng(123);

  for (const entry of SENTENCE_BANK) {
    const q = buildQuestionById('word_order', entry.id, rng);
    assert.equal(q.kind, 'word_order');
    for (const tok of q.shuffledTokens) {
      assert.ok(!tok.text.includes('.'), `Token should not contain period: ${tok.text}`);
      if (tok.text !== 'I' && tok.text !== 'Atatürk') {
        assert.equal(tok.text, tok.text.toLowerCase(), `Non-proper token must be lowercase: ${tok.text}`);
      }
    }
  }

  assert.equal(formatWordForSlot('she', true), 'She');
  assert.equal(formatWordForSlot('she', false), 'she');
  assert.equal(formatWordForSlot('I', true), 'I');
  assert.equal(formatWordForSlot('Atatürk', false), 'Atatürk');
  assert.equal(formatWordForSlot('wearing', true), 'Wearing');

  let state = createInitialGameState('word_order', 'playing', rng, 'appearance');
  const q = state.left.question;
  assert.equal(q.kind, 'word_order');

  const firstTok = q.shuffledTokens[0];
  state = selectWordTile(state, 'left', firstTok.id);
  assert.deepEqual(state.left.placedTokenIds, [firstTok.id]);
  state = returnWordTile(state, 'left', firstTok.id);
  assert.deepEqual(state.left.placedTokenIds, []);

  const usedIds = new Set<string>();
  for (const expectedWord of q.expectedWords) {
    const tok = q.shuffledTokens.find((t) => t.text === expectedWord && !usedIds.has(t.id))!;
    usedIds.add(tok.id);
    state = selectWordTile(state, 'left', tok.id);
  }
  assert.equal(state.left.status, 'correct_feedback');
  assert.equal(state.left.wordOrderResult, 'correct');
});

test('reaching Hoop 11 triggers Left Team victory and Hoop 1 triggers Right Team victory', () => {
  const rng = makeSeededRng(77);
  let state = createInitialGameState('vocabulary', 'playing', rng, 'all', 11);

  state = {
    ...state,
    left: { ...state.left, pos: 10 },
    right: { ...state.right, pos: 12 },
  };
  assert.equal(state.left.question.kind, 'vocabulary');
  state = submitMultipleChoice(state, 'left', state.left.question.correctAnswer);
  assert.equal(state.collisionLock, true);
  assert.equal(state.right.status, 'collision_locked');

  state = tickGame(state, CORRECT_FEEDBACK_MS, rng);
  state = tickGame(state, JUMP_DURATION_MS, rng);

  assert.equal(state.phase, 'victory');
  assert.equal(state.winner, 'left');
  assert.equal(state.left.pos, LEFT_WIN_POS);
});

test('RPS endless loop generator varies moves cleanly and evaluates winners accurately', () => {
  const rng = makeSeededRng(303);
  let prev = nextRpsPair(null, rng);
  for (let i = 0; i < 25; i++) {
    const next = nextRpsPair(prev, rng);
    assert.ok(next.left !== prev.left || next.right !== prev.right);
    prev = next;
  }
  assert.equal(evaluateRpsOutcome('rock', 'scissors'), 'left');
  assert.equal(evaluateRpsOutcome('paper', 'rock'), 'left');
  assert.equal(evaluateRpsOutcome('scissors', 'paper'), 'left');
  assert.equal(evaluateRpsOutcome('rock', 'paper'), 'right');
  assert.equal(evaluateRpsOutcome('scissors', 'scissors'), 'tie');
});

test("Let's Learn deck builds all 21 vocabulary cards with red bag, sentences, Turkish translations, and exact 3 Atatürk sentences", () => {
  const deck = buildLearnDeck(VOCAB_ITEMS);
  assert.equal(deck.length, VOCAB_ITEMS.length + 3);
  assert.equal(deck.length, 24);

  // First 21 cards are all Vocabulary words mapped to public/<word>.mp3
  const vocabSlice = deck.slice(0, 21);
  assert.ok(vocabSlice.every((c) => c.kind === 'vocab'));
  assert.ok(vocabSlice.every((c) => Boolean(c.exampleSentence) && Boolean(c.turkishText)));

  const bagCard = vocabSlice.find((c) => c.text === 'bag')!;
  const bootsCard = vocabSlice.find((c) => c.text === 'boots')!;
  const glovesCard = vocabSlice.find((c) => c.text === 'gloves')!;
  const jumperCard = vocabSlice.find((c) => c.text === 'jumper')!;
  const shirtCard = vocabSlice.find((c) => c.text === 'shirt')!;
  const coatCard = vocabSlice.find((c) => c.text === 'coat')!;
  const uniformCard = vocabSlice.find((c) => c.text === 'uniform')!;

  assert.equal(bagCard.fallbackColor, 'red');
  assert.equal(bagCard.exampleSentence, 'It is a red bag.');
  assert.equal(bagCard.turkishText, 'O kırmızı bir çanta.');
  assert.equal(bootsCard.fallbackColor, 'yellow');
  assert.equal(bootsCard.exampleSentence, 'They are yellow boots.');
  assert.equal(bootsCard.turkishText, 'Onlar sarı botlar.');
  assert.equal(coatCard.fallbackColor, 'orange');
  assert.equal(coatCard.exampleSentence, 'It is an orange coat.');
  assert.equal(glovesCard.exampleSentence, 'They are red and white gloves.');
  assert.equal(jumperCard.exampleSentence, 'It is a colourful jumper.');
  assert.equal(shirtCard.fallbackColor, 'green');
  assert.equal(shirtCard.exampleSentence, 'It is a green shirt.');
  assert.equal(uniformCard.exampleSentence, 'It is a blue school uniform.');
  assert.equal(shirtCard.audioCandidates[0], './shirt.mp3');
  assert.equal(coatCard.audioCandidates[0], './coat.mp3');

  // Final 3 cards are the exact Atatürk sentences with ataturk.png, Turkish translations & exact MP3 filenames
  const ataturkSlice = deck.slice(21);
  assert.equal(ataturkSlice.length, ATATURK_LEARN_CARDS.length);
  assert.ok(ataturkSlice.every((c) => Boolean(c.turkishText)));
  assert.deepEqual(
    ataturkSlice.map((c) => ({
      text: c.text,
      mp3: c.audioCandidates[0],
      img: c.imageUrl,
    })),
    [
      {
        text: 'Atatürk has got blonde hair.',
        mp3: './ataturkblonde.mp3',
        img: './images/ataturk.png',
      },
      {
        text: 'Atatürk is wearing a black jacket.',
        mp3: './ataturkjacket.mp3',
        img: './images/ataturk.png',
      },
      {
        text: 'Atatürk has got a white shirt.',
        mp3: './ataturkshirt.mp3',
        img: './images/ataturk.png',
      },
    ]
  );
});

test('Grammar Studio machines and 12-question mini quiz produce exact sentences and valid scoring', async () => {
  const {
    GRAMMAR_QUIZ_QUESTIONS,
    buildHaveGotMachineSentence,
    buildWearingMachineSentence,
    computeQuizStars,
    formatQuizFilledSentence,
  } = await import('./grammar');

  // Tab 1: Cümle Makinesi (+ Var / - Yok)
  const iPos = buildHaveGotMachineSentence('I', 'positive', 'green_eyes');
  assert.equal(iPos.english, 'I have got green eyes.');
  assert.equal(iPos.verbPart, 'have got');
  assert.equal(iPos.turkish, 'Benim yeşil gözlerim var.');
  assert.equal(iPos.subjectTone, 'blue');

  const iNeg = buildHaveGotMachineSentence('I', 'negative', 'pink_hat');
  assert.equal(iNeg.english, "I haven't got a pink hat.");
  assert.equal(iNeg.verbPart, "haven't got");
  assert.equal(iNeg.isNegative, true);

  const shePos = buildHaveGotMachineSentence('She', 'positive', 'curly_hair');
  assert.equal(shePos.english, 'She has got curly hair.');
  assert.equal(shePos.verbPart, 'has got');
  assert.equal(shePos.subjectTone, 'orange');

  const heNeg = buildHaveGotMachineSentence('He', 'negative', 'school_bag');
  assert.equal(heNeg.english, "He hasn't got a school bag.");
  assert.equal(heNeg.turkish, 'Onun bir okul çantası yok.');

  // Tab 3: Kıyafet Giydirme Makinesi
  const iEar = buildWearingMachineSentence('I', 'big_earrings');
  assert.equal(iEar.english, 'I am wearing big earrings.');
  assert.equal(iEar.turkish, 'Ben büyük küpeler takıyorum.');
  assert.equal(iEar.illustration.bigAccessory, true);

  const heShirt = buildWearingMachineSentence('He', 'white_shirt');
  assert.equal(heShirt.english, 'He is wearing a white shirt.');
  assert.equal(heShirt.turkish, 'O beyaz bir gömlek giyiyor.');

  const sheScarf = buildWearingMachineSentence('She', 'red_scarf');
  assert.equal(sheScarf.english, 'She is wearing a red scarf.');
  assert.equal(sheScarf.turkish, 'O kırmızı bir atkı takıyor.');

  // Tab 4: 12-question mini quiz
  assert.equal(GRAMMAR_QUIZ_QUESTIONS.length, 12);
  for (const q of GRAMMAR_QUIZ_QUESTIONS) {
    assert.equal(q.options.length, 4);
    assert.ok(q.options.includes(q.correctAnswer), `Missing answer in ${q.id}`);
    assert.equal(formatQuizFilledSentence(q, q.correctAnswer), q.fullSentence);
    assert.ok(q.correctFeedbackTr.length > 5);
    assert.ok(q.wrongHintTr.length > 5);
  }

  assert.equal(computeQuizStars(12, 12), 3);
  assert.equal(computeQuizStars(11, 12), 3);
  assert.equal(computeQuizStars(7, 12), 2);
  assert.equal(computeQuizStars(3, 12), 1);
});

test('crowdMotion stays strictly grounded during idle cheering and triggers randomized success jump/clap', () => {
  const rng = makeSeededRng(2026);
  const st = createTeammateMotionState(0, rng);
  const observedIdleModes = new Set<string>();

  // Simulate 20 seconds of waiting in queue: feet must NEVER bob off the ground (jumpY === 0)
  for (let i = 0; i < 400; i++) {
    const sample = stepTeammateMotion(st, 0.05, rng);
    assert.equal(sample.jumpY, 0, `Idle mode ${sample.mode} must stay grounded with jumpY=0`);
    observedIdleModes.add(sample.mode);
  }
  assert.ok(observedIdleModes.has('watch'), 'Should include calm watching');
  assert.ok(observedIdleModes.size >= 3, 'Should vary across organic cheering gestures');

  // Verify randomized success reactions cover both joyful jump and joyful applause
  const observedSuccessModes = new Set<string>();
  let sawNonZeroJumpArc = false;
  for (let trial = 0; trial < 30; trial++) {
    const tState = createTeammateMotionState(trial, rng);
    triggerTeammateSuccess(tState, rng);
    assert.ok(tState.successAction !== null);
    observedSuccessModes.add(tState.successAction);

    // Advance until celebration finishes
    for (let step = 0; step < 80; step++) {
      const s = stepTeammateMotion(tState, 0.05, rng);
      if (s.mode === 'joy_jump' && s.jumpY > 0.15) {
        sawNonZeroJumpArc = true;
      }
      if (s.mode === 'joy_clap') {
        assert.equal(s.jumpY, 0, 'Clapping success reaction stays grounded');
      }
    }
    // After celebration expires, character returns cleanly to grounded idle state
    const after = stepTeammateMotion(tState, 0.05, rng);
    assert.equal(after.jumpY, 0);
  }
  assert.ok(observedSuccessModes.has('joy_jump'), 'Success triggers joyful jump');
  assert.ok(observedSuccessModes.has('joy_clap'), 'Success triggers joyful applause');
  assert.ok(sawNonZeroJumpArc, 'Joyful jump reaches visible parabolic peak');
});

test('computeViewportLayoutFlags classifies short landscape, tiny landscape, portrait phones, and desktop accurately', () => {
  // Mobile landscape with browser address bar open (844x360)
  const phoneLand = computeViewportLayoutFlags(844, 360);
  assert.equal(phoneLand.orient, 'landscape');
  assert.equal(phoneLand.density, 'tiny');
  assert.equal(phoneLand.shortLandscape, true);
  assert.equal(phoneLand.tinyLandscape, true);

  // Ultra-short landscape (667x320)
  const ultraShort = computeViewportLayoutFlags(667, 320);
  assert.equal(ultraShort.orient, 'landscape');
  assert.equal(ultraShort.density, 'tiny');
  assert.equal(ultraShort.shortLandscape, true);
  assert.equal(ultraShort.tinyLandscape, true);

  // Short landscape boundary (800x540 -> 2-col home active, density compact; 800x541 -> standard home)
  const boundary540 = computeViewportLayoutFlags(800, 540);
  assert.equal(boundary540.shortLandscape, true);
  assert.equal(boundary540.tinyLandscape, false);
  assert.equal(boundary540.density, 'compact');

  const boundary541 = computeViewportLayoutFlags(800, 541);
  assert.equal(boundary541.shortLandscape, false);
  assert.equal(boundary541.tinyLandscape, false);

  // Portrait phone (390x844)
  const portraitPhone = computeViewportLayoutFlags(390, 844);
  assert.equal(portraitPhone.orient, 'portrait');
  assert.equal(portraitPhone.narrow, true);
  assert.equal(portraitPhone.shortLandscape, false);
  assert.equal(portraitPhone.tinyLandscape, false);

  // Desktop / Smartboard (1440x900)
  const desktop = computeViewportLayoutFlags(1440, 900);
  assert.equal(desktop.orient, 'landscape');
  assert.equal(desktop.density, 'normal');
  assert.equal(desktop.shortLandscape, false);
  assert.equal(desktop.tinyLandscape, false);
  assert.equal(desktop.narrow, false);
});

test('qualityProfile selects LITE (MOBILE-ECO) for iPhone 8 Plus and HIGH for desktop/smartboard, with FPS downgrade governor', async () => {
  const {
    detectInitialQualityTier,
    getQualitySettings,
    shouldDowngradeQualityTier,
  } = await import('./qualityProfile');

  // iPhone 8 Plus (414x736, dpr 3, iPhone UA) -> LITE with dpr <= 1.25, no dynamic shadows, no 3D celebration particles
  const iphoneTier = detectInitialQualityTier({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1',
    screenWidth: 414,
    screenHeight: 736,
    devicePixelRatio: 3,
    hardwareConcurrency: 6,
    maxTouchPoints: 5,
    isSoftwareGl: false,
  });
  assert.equal(iphoneTier, 'lite');
  const iphoneSettings = getQualitySettings(iphoneTier, 3, false);
  assert.equal(iphoneSettings.tier, 'lite');
  assert.equal(iphoneSettings.maxDpr, 1.25);
  assert.equal(iphoneSettings.antialias, false);
  assert.equal(iphoneSettings.dynamicShadows, false);
  assert.equal(iphoneSettings.use3dCelebrationParticles, false);
  assert.equal(iphoneSettings.useCelebrationSpotlights, false);
  assert.equal(iphoneSettings.use2dConfettiOverlay, true);
  assert.equal(iphoneSettings.ambientMotesCount, 0);

  // Desktop / Classroom Smartboard (1440x900, 8 cores) -> HIGH with dynamic shadows & dpr <= 2
  const desktopTier = detectInitialQualityTier({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0.0.0 Safari/537.36',
    screenWidth: 1440,
    screenHeight: 900,
    devicePixelRatio: 2,
    hardwareConcurrency: 8,
    deviceMemory: 8,
    maxTouchPoints: 0,
    isSoftwareGl: false,
  });
  assert.equal(desktopTier, 'high');
  const desktopSettings = getQualitySettings(desktopTier, 2, false);
  assert.equal(desktopSettings.tier, 'high');
  assert.equal(desktopSettings.maxDpr, 2);
  assert.equal(desktopSettings.antialias, true);
  assert.equal(desktopSettings.dynamicShadows, true);
  assert.equal(desktopSettings.use3dCelebrationParticles, true);

  // Runtime FPS governor downgrades HIGH -> LITE when avg frame > 36ms (~28 FPS)
  assert.equal(shouldDowngradeQualityTier('high', 0.045), true);
  assert.equal(shouldDowngradeQualityTier('high', 0.016), false);
  assert.equal(shouldDowngradeQualityTier('lite', 0.055), false);
});

test('10-level Play vs Robots Adventure defines exact progression, star rules, unlocking, and Digital RPS', async () => {
  const {
    ADVENTURE_LEVELS,
    computeAdventureStars,
    createDefaultAdventureProgress,
    getTotalAdventureStars,
    recordLevelVictory,
    resolveDigitalRpsRound,
    rollRobotAnswerIsCorrect,
    rollThinkDurationMs,
  } = await import('./adventure');

  assert.equal(ADVENTURE_LEVELS.length, 10);
  assert.deepEqual(
    ADVENTURE_LEVELS.map((l) => [l.id, l.botName, l.mode, l.topic]),
    [
      [1, 'Rusty Bot', 'vocabulary', 'all'],
      [2, 'Sparky Bot', 'vocabulary', 'all'],
      [3, 'Stitch Bot', 'fill_blanks', 'clothes_have'],
      [4, 'Fashion Bot', 'fill_blanks', 'clothes_wearing'],
      [5, 'Mirror Bot', 'fill_blanks', 'appearance'],
      [6, 'Shuffle Bot', 'word_order', 'clothes_have'],
      [7, 'Turbo Tailor', 'vocabulary', 'all'],
      [8, 'Cyber Stylist', 'word_order', 'clothes_wearing'],
      [9, 'Cortex Bot', 'fill_blanks', 'all'],
      [10, 'OMEGA-BOT 👑', 'word_order', 'all'],
    ]
  );
  assert.equal(ADVENTURE_LEVELS[9].isBoss, true);

  // Star criteria: 0 on loss, 3 on <=1 wrong & fast, 2 on <=2 wrong (or slow with 1 wrong), 1 on >=3 wrong
  const lvl1 = ADVENTURE_LEVELS[0];
  assert.equal(computeAdventureStars(false, 0, 20000, lvl1), 0);
  assert.equal(computeAdventureStars(true, 1, 45000, lvl1), 3);
  assert.equal(computeAdventureStars(true, 1, lvl1.threeStarMaxMs + 5000, lvl1), 2);
  assert.equal(computeAdventureStars(true, 2, 30000, lvl1), 2);
  assert.equal(computeAdventureStars(true, 3, 30000, lvl1), 1);

  // Unlocking & star preservation on replay
  let prog = createDefaultAdventureProgress();
  assert.equal(prog.highestUnlockedLevel, 1);
  assert.equal(getTotalAdventureStars(prog), 0);

  const win1 = recordLevelVictory(prog, 1, 3);
  prog = win1.nextProgress;
  assert.equal(win1.newlyUnlockedLevel, 2);
  assert.equal(prog.highestUnlockedLevel, 2);
  assert.equal(prog.starsByLevel[1], 3);
  assert.equal(getTotalAdventureStars(prog), 3);

  // Replaying Level 1 with 1 star must preserve the 3-star personal best and not re-trigger unlock
  const replay1 = recordLevelVictory(prog, 1, 1);
  assert.equal(replay1.newlyUnlockedLevel, null);
  assert.equal(replay1.nextProgress.starsByLevel[1], 3);
  assert.equal(replay1.nextProgress.highestUnlockedLevel, 2);

  // Robot think duration stays strictly within level bounds and errorRate behaves deterministically
  const rng = makeSeededRng(777);
  for (let i = 0; i < 30; i++) {
    const ms = rollThinkDurationMs(lvl1, rng);
    assert.ok(ms >= lvl1.minThinkMs && ms <= lvl1.maxThinkMs);
  }
  assert.equal(rollRobotAnswerIsCorrect(lvl1, () => 0.1), false);
  assert.equal(rollRobotAnswerIsCorrect(lvl1, () => 0.9), true);

  // Digital RPS resolves accurately
  const rRockVsRock = resolveDigitalRpsRound('rock', () => 0.0); // robot picks rock
  assert.equal(rRockVsRock.outcome, 'tie');
  const rRockVsScissors = resolveDigitalRpsRound('rock', () => 0.99); // robot picks scissors
  assert.equal(rRockVsScissors.outcome, 'left');
  const rRockVsPaper = resolveDigitalRpsRound('rock', () => 0.5); // robot picks paper
  assert.equal(rRockVsPaper.outcome, 'right');

  // Verify wrongCount increments accurately in engine
  let st = createInitialGameState('vocabulary', 'playing', rng);
  assert.equal(st.left.wrongCount, 0);
  const q = st.left.question;
  assert.equal(q.kind, 'vocabulary');
  const wrongOpt = q.options.find((o) => o !== q.correctAnswer)!;
  st = submitMultipleChoice(st, 'left', wrongOpt);
  assert.equal(st.left.wrongCount, 1);
});

test('dynamic Hoop Count (7, 9 default, 11) builds non-overlapping S-tracks and enforces exact start/collision/RPS/win rules', () => {
  assert.equal(DEFAULT_HOOP_COUNT, 9);
  assert.equal(normalizeHoopCount(null), 9);
  assert.equal(normalizeHoopCount('7'), 7);
  assert.equal(normalizeHoopCount(9), 9);
  assert.equal(normalizeHoopCount('11'), 11);
  assert.equal(normalizeHoopCount('99'), 9);

  // Default state uses 9 hoops (start positions 0 and 10)
  const defaultState = createInitialGameState('vocabulary', 'title', makeSeededRng(1));
  assert.equal(defaultState.hoopCount, 9);
  assert.equal(defaultState.left.pos, 0);
  assert.equal(defaultState.right.pos, 10);

  for (const n of [7, 9, 11] as const) {
    const geom = buildTrackGeometry(n);
    assert.equal(geom.hoopCount, n);
    assert.equal(geom.leftStartPos, 0);
    assert.equal(geom.rightStartPos, n + 1);
    assert.equal(geom.leftWinPos, n);
    assert.equal(geom.rightWinPos, 1);
    assert.equal(geom.padPos.length, n + 2);
    assert.equal(geom.palette.length, n);
    assert.equal(geom.palette[0].sub, 'RED');
    assert.equal(geom.palette[n - 1].sub, 'WHITE');
    assert.equal(geom.leftQueueSlots.length, 4);
    assert.equal(geom.rightQueueSlots.length, 4);

    // Every pair of adjacent hoops must stay strictly non-overlapping (outer diameter = 1.91 -> distance >= 2.0)
    for (let i = 1; i < n; i++) {
      const a = geom.padPos[i];
      const b = geom.padPos[i + 1];
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      assert.ok(
        dist >= 2.0,
        `Track N=${n} hoops ${i} & ${i + 1} too close (${dist.toFixed(2)} < 2.0)`
      );
    }

    // Engine start positions, collision lock (gap === 2), RPS (gap === 1), loser reset (0 or N+1)
    const rng = makeSeededRng(100 + n);
    let st = createInitialGameState('vocabulary', 'playing', rng, 'all', n);
    assert.equal(st.left.pos, 0);
    assert.equal(st.right.pos, getRightStartPos(n));
    assert.equal(getLeftWinPos(n), n);

    const midLeft = Math.floor(n / 2);
    st = {
      ...st,
      left: { ...st.left, pos: midLeft },
      right: { ...st.right, pos: midLeft + 2 },
    };
    assert.equal(st.left.question.kind, 'vocabulary');
    st = submitMultipleChoice(st, 'left', st.left.question.correctAnswer);
    assert.equal(st.collisionLock, true);
    assert.equal(st.right.status, 'collision_locked');

    st = tickGame(st, CORRECT_FEEDBACK_MS, rng);
    st = tickGame(st, JUMP_DURATION_MS, rng);
    assert.equal(st.phase, 'rps');
    assert.equal(st.right.pos - st.left.pos, 1);

    // Left wins RPS -> Right resets to N + 1
    const afterLeftRps = resolveRpsWinner(st, 'left', rng);
    assert.equal(afterLeftRps.right.pos, n + 1);
    assert.equal(afterLeftRps.left.pos, midLeft + 1);

    // Right wins RPS -> Left resets to 0
    const afterRightRps = resolveRpsWinner(st, 'right', rng);
    assert.equal(afterRightRps.left.pos, 0);
    assert.equal(afterRightRps.right.pos, midLeft + 2);

    // Left wins at Hoop N
    let leftWinState = {
      ...createInitialGameState('vocabulary', 'playing', rng, 'all', n),
    };
    leftWinState = {
      ...leftWinState,
      left: { ...leftWinState.left, pos: n - 1 },
      right: { ...leftWinState.right, pos: n + 1 },
    };
    assert.equal(leftWinState.left.question.kind, 'vocabulary');
    leftWinState = submitMultipleChoice(
      leftWinState,
      'left',
      leftWinState.left.question.correctAnswer
    );
    leftWinState = tickGame(leftWinState, CORRECT_FEEDBACK_MS, rng);
    leftWinState = tickGame(leftWinState, JUMP_DURATION_MS, rng);
    assert.equal(leftWinState.phase, 'victory');
    assert.equal(leftWinState.winner, 'left');
    assert.equal(leftWinState.left.pos, n);

    // Right wins at Hoop 1
    let rightWinState = createInitialGameState('vocabulary', 'playing', rng, 'all', n);
    rightWinState = {
      ...rightWinState,
      left: { ...rightWinState.left, pos: 0 },
      right: { ...rightWinState.right, pos: 2 },
    };
    assert.equal(rightWinState.right.question.kind, 'vocabulary');
    rightWinState = submitMultipleChoice(
      rightWinState,
      'right',
      rightWinState.right.question.correctAnswer
    );
    rightWinState = tickGame(rightWinState, CORRECT_FEEDBACK_MS, rng);
    rightWinState = tickGame(rightWinState, JUMP_DURATION_MS, rng);
    assert.equal(rightWinState.phase, 'victory');
    assert.equal(rightWinState.winner, 'right');
    assert.equal(rightWinState.right.pos, 1);
  }
});

test('secret 2-player RPS randomizes left/right button orders independently, keeps them distinct from opponent, and resolves clashes accurately', async () => {
  const { createSecretRpsButtonOrders, resolveSecretRpsClash } = await import('./rpsSecret');
  const rng = makeSeededRng(202612);
  const seenLeftOrders = new Set<string>();
  const seenRightOrders = new Set<string>();

  for (let i = 0; i < 60; i++) {
    const { leftOrder, rightOrder } = createSecretRpsButtonOrders(rng);
    // Both orders must contain all 3 unique moves
    assert.deepEqual([...leftOrder].sort(), ['paper', 'rock', 'scissors']);
    assert.deepEqual([...rightOrder].sort(), ['paper', 'rock', 'scissors']);
    // Opponent layout must always differ from player layout
    assert.notDeepEqual(leftOrder, rightOrder);
    seenLeftOrders.add(leftOrder.join(','));
    seenRightOrders.add(rightOrder.join(','));
  }

  // Must randomize broadly across permutations (no fixed order)
  assert.ok(seenLeftOrders.size >= 5, `Expected varied left orders, got ${seenLeftOrders.size}`);
  assert.ok(seenRightOrders.size >= 5, `Expected varied right orders, got ${seenRightOrders.size}`);

  // Clash outcomes
  assert.equal(resolveSecretRpsClash('rock', 'scissors').outcome, 'left');
  assert.equal(resolveSecretRpsClash('paper', 'rock').outcome, 'left');
  assert.equal(resolveSecretRpsClash('scissors', 'paper').outcome, 'left');
  assert.equal(resolveSecretRpsClash('rock', 'paper').outcome, 'right');
  assert.equal(resolveSecretRpsClash('paper', 'scissors').outcome, 'right');
  assert.equal(resolveSecretRpsClash('scissors', 'rock').outcome, 'right');
  assert.equal(resolveSecretRpsClash('rock', 'rock').outcome, 'tie');
  assert.equal(resolveSecretRpsClash('paper', 'paper').outcome, 'tie');
  assert.equal(resolveSecretRpsClash('scissors', 'scissors').outcome, 'tie');
});

test('kioskGuards enforces primary pointer clicks, blocks browser/DevTools/zoom shortcuts, and whitelists editable inputs', async () => {
  const { isEditableElement, isPrimaryPointerEvent, shouldBlockKioskKeydown } = await import(
    './kioskGuards'
  );

  // Primary pointer filter: allow touch, pen, and left mouse; block right/middle mouse
  assert.equal(isPrimaryPointerEvent({ pointerType: 'mouse', button: 0 }), true);
  assert.equal(isPrimaryPointerEvent({ pointerType: 'mouse', button: 1 }), false);
  assert.equal(isPrimaryPointerEvent({ pointerType: 'mouse', button: 2 }), false);
  assert.equal(isPrimaryPointerEvent({ pointerType: 'touch', button: 0 }), true);
  assert.equal(isPrimaryPointerEvent({ pointerType: 'pen', button: 0 }), true);

  // Editable element whitelist
  assert.equal(isEditableElement({ tagName: 'INPUT' }), true);
  assert.equal(isEditableElement({ tagName: 'textarea' }), true);
  assert.equal(isEditableElement({ tagName: 'SELECT' }), true);
  assert.equal(isEditableElement({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableElement({ tagName: 'BUTTON' }), false);
  assert.equal(isEditableElement({ tagName: 'DIV', isContentEditable: false }), false);
  assert.equal(isEditableElement(null), false);

  // Blocked browser / DevTools / zoom shortcuts on game elements
  assert.equal(shouldBlockKioskKeydown({ key: 'F12' }, false), true);
  assert.equal(shouldBlockKioskKeydown({ key: 'u', ctrlKey: true }, false), true);
  assert.equal(shouldBlockKioskKeydown({ key: 's', ctrlKey: true }, false), true);
  assert.equal(shouldBlockKioskKeydown({ key: 'p', metaKey: true }, false), true);
  assert.equal(
    shouldBlockKioskKeydown({ key: 'I', ctrlKey: true, shiftKey: true }, false),
    true
  );
  assert.equal(
    shouldBlockKioskKeydown({ key: 'J', ctrlKey: true, shiftKey: true }, false),
    true
  );
  assert.equal(shouldBlockKioskKeydown({ key: '+', ctrlKey: true }, false), true);
  assert.equal(shouldBlockKioskKeydown({ key: '-', ctrlKey: true }, false), true);
  assert.equal(shouldBlockKioskKeydown({ key: '0', ctrlKey: true }, false), true);
  assert.equal(shouldBlockKioskKeydown({ key: 'a', ctrlKey: true }, false), true);
  assert.equal(shouldBlockKioskKeydown({ key: 'Escape' }, false), false);
  assert.equal(shouldBlockKioskKeydown({ key: 'a' }, false), false);

  // Editable inputs allow typing, select-all, and copy/paste, while still blocking F12 / Ctrl+Shift+I / zoom
  assert.equal(shouldBlockKioskKeydown({ key: 'c', ctrlKey: true }, true), false);
  assert.equal(shouldBlockKioskKeydown({ key: 'v', ctrlKey: true }, true), false);
  assert.equal(shouldBlockKioskKeydown({ key: 'a', ctrlKey: true }, true), false);
  assert.equal(shouldBlockKioskKeydown({ key: 'F12' }, true), true);
  assert.equal(shouldBlockKioskKeydown({ key: '+', ctrlKey: true }, true), true);
});

test('localStorage schema sanitizers safely recover from malformed/corrupt data while preserving valid records', async () => {
  const { sanitizeCustomLibrary } = await import('./questions');
  const { sanitizeAdventureProgress } = await import('./adventure');

  // Corrupt library payloads safely fall back to defaults
  for (const corrupt of [null, undefined, 'bad', 42, [], { folders: [] }, { folders: [null, {}] }]) {
    const clean = sanitizeCustomLibrary(corrupt);
    assert.ok(clean.folders.length >= 1);
    assert.ok(clean.folders[0].vocabItems.length >= 4);
    assert.ok(clean.folders[0].sentences.length >= 2);
  }

  // Folder with too few valid vocab items falls back to default vocab while preserving folder metadata
  const partialLib = sanitizeCustomLibrary({
    activeFolderId: 'non-existent',
    folders: [
      {
        id: 'my-folder',
        name: 'Custom Class',
        vocabItems: [{ id: 'v1', itemKey: 'hat', label: 'hat', filename: 'hat.png', defaultColor: 'blue' }],
        sentences: [{ broken: true }],
      },
    ],
  });
  assert.equal(partialLib.activeFolderId, 'my-folder');
  assert.equal(partialLib.folders[0].name, 'Custom Class');
  assert.ok(partialLib.folders[0].vocabItems.length >= 4);
  assert.ok(partialLib.folders[0].sentences.length >= 2);

  // Adventure progress sanitizer clamps out-of-range levels and strips invalid star values
  assert.deepEqual(sanitizeAdventureProgress(null), { highestUnlockedLevel: 1, starsByLevel: {} });
  assert.deepEqual(sanitizeAdventureProgress('corrupt'), {
    highestUnlockedLevel: 1,
    starsByLevel: {},
  });
  const cleanedAdv = sanitizeAdventureProgress({
    highestUnlockedLevel: 999,
    starsByLevel: {
      1: 3,
      2: 5,
      99: 2,
      bad: 1,
      3: 2,
    },
  });
  assert.equal(cleanedAdv.highestUnlockedLevel, 10);
  assert.deepEqual(cleanedAdv.starsByLevel, { 1: 3, 3: 2 });
});

test('pre-selected Robot RPS compares human pick against robot pre-committed move accurately', async () => {
  const { pickRobotRpsMove, resolvePreselectedRobotRps } = await import('./adventure');

  // Robot pre-picks rock before player taps
  const preselected = pickRobotRpsMove(() => 0.0);
  assert.equal(preselected, 'rock');

  const win = resolvePreselectedRobotRps('paper', preselected);
  assert.deepEqual(win, { humanMove: 'paper', robotMove: 'rock', outcome: 'left' });

  const lose = resolvePreselectedRobotRps('scissors', preselected);
  assert.deepEqual(lose, { humanMove: 'scissors', robotMove: 'rock', outcome: 'right' });

  const tie = resolvePreselectedRobotRps('rock', preselected);
  assert.deepEqual(tie, { humanMove: 'rock', robotMove: 'rock', outcome: 'tie' });
});





