import React, { useId } from 'react';
import { COLOR_PALETTE } from '../game/questions';
import type {
  ClothingColor,
  ClothingItemKey,
  EyeColorType,
  HairColorType,
  HairLengthType,
  HairStyleType,
  IllustrationSpec,
  SubjectType,
} from '../game/types';

interface ClothingIllustrationProps {
  /** Mode 2 & 3 rich illustration specification (clothes, hair, eyes, or school bag) */
  illustration?: IllustrationSpec;
  /** Mode 1 standalone fallback garment props */
  itemKey?: ClothingItemKey;
  color?: ClothingColor;
  subject?: SubjectType;
  className?: string;
}

const HAIR_PALETTES: Record<
  HairColorType,
  { main: string; dark: string; light: string }
> = {
  blonde: { main: '#FACC15', dark: '#A16207', light: '#FEF08A' },
  black: { main: '#1E293B', dark: '#020617', light: '#64748B' },
  brown: { main: '#8B4513', dark: '#4A2006', light: '#C87A40' },
  red: { main: '#EA580C', dark: '#9A3412', light: '#FB923C' },
};

const EYE_PALETTES: Record<
  EyeColorType,
  { outer: string; main: string; glow: string }
> = {
  green: { outer: '#14532D', main: '#22C55E', glow: '#86EFAC' },
  blue: { outer: '#1E3A8A', main: '#38BDF8', glow: '#BAE6FD' },
  brown: { outer: '#451A03', main: '#A16207', glow: '#F59E0B' },
};

function getStudioBackdrop(spec: IllustrationSpec): {
  inner: string;
  outer: string;
  sparkle: string;
} {
  if (spec.category === 'hair') {
    if (spec.hairColor === 'blonde') {
      return { inner: '#E0F2FE', outer: '#BAE6FD', sparkle: '#FACC15' };
    }
    if (spec.hairColor === 'red') {
      return { inner: '#ECFDF5', outer: '#A7F3D0', sparkle: '#FB923C' };
    }
    return { inner: '#FEF3C7', outer: '#FDE68A', sparkle: '#38BDF8' };
  }
  if (spec.category === 'eyes') {
    if (spec.eyeColor === 'green') {
      return { inner: '#FEF9C3', outer: '#FDE68A', sparkle: '#22C55E' };
    }
    if (spec.eyeColor === 'blue') {
      return { inner: '#FFF7ED', outer: '#FED7AA', sparkle: '#38BDF8' };
    }
    return { inner: '#E0F2FE', outer: '#BAE6FD', sparkle: '#D97706' };
  }

  const color = spec.color ?? 'blue';
  switch (color) {
    case 'white':
      return { inner: '#DBEAFE', outer: '#93C5FD', sparkle: '#FFFFFF' };
    case 'yellow':
      return { inner: '#E0F2FE', outer: '#BAE6FD', sparkle: '#FDE047' };
    case 'pink':
    case 'red':
    case 'orange':
      return { inner: '#ECFDF5', outer: '#A7F3D0', sparkle: '#FBBF24' };
    case 'green':
      return { inner: '#FEF9C3', outer: '#FDE68A', sparkle: '#34D399' };
    case 'blue':
    case 'purple':
      return { inner: '#FFF7ED', outer: '#FED7AA', sparkle: '#38BDF8' };
    case 'brown':
    case 'black':
    case 'grey':
    default:
      return { inner: '#FEF3C7', outer: '#FDE68A', sparkle: '#60A5FA' };
  }
}

function SparkleStar({
  x,
  y,
  size = 10,
  fill = '#FACC15',
}: {
  x: number;
  y: number;
  size?: number;
  fill?: string;
}) {
  return (
    <path
      d={`M${x} ${y - size} Q${x} ${y} ${x + size} ${y} Q${x} ${y} ${x} ${y + size} Q${x} ${y} ${x - size} ${y} Q${x} ${y} ${x} ${y - size} Z`}
      fill={fill}
      stroke="#FFFFFF"
      strokeWidth="1.2"
    />
  );
}

/**
 * Floating unmistakable "I" badge + pointing speech tail for first-person sentences.
 */
function SelfSubjectBadge() {
  return (
    <g transform="translate(14, 14)">
      <rect
        x="0"
        y="0"
        width="54"
        height="46"
        rx="15"
        fill="#FFFBEB"
        stroke="#F59E0B"
        strokeWidth="3.6"
      />
      <polygon
        points="48,28 65,39 44,40"
        fill="#FFFBEB"
        stroke="#F59E0B"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <rect x="38" y="24" width="12" height="16" fill="#FFFBEB" />
      <text
        x="27"
        y="33"
        textAnchor="middle"
        fontFamily="Fredoka, sans-serif"
        fontSize="32"
        fontWeight="700"
        fill="#D97706"
      >
        I
      </text>
    </g>
  );
}

/**
 * Expressive modern cartoon head (She / He / I) with customizable hair style/length/color
 * and large luminous colored eyes when highlighting appearance traits!
 */
function CharacterHead({
  subject,
  hideEyes = false,
  hasHat = false,
  hairOverride,
  eyeColorOverride,
}: {
  subject: SubjectType;
  hideEyes?: boolean;
  hasHat?: boolean;
  hairOverride?: {
    style: HairStyleType;
    length: HairLengthType;
    color: HairColorType;
  };
  eyeColorOverride?: EyeColorType;
}) {
  const isGirl = subject === 'She';
  const isBoy = subject === 'He';

  const defaultHair = isGirl
    ? { main: '#7C3AED', dark: '#5B21B6', light: '#A78BFA' }
    : isBoy
      ? { main: '#334155', dark: '#1E293B', light: '#64748B' }
      : { main: '#92400E', dark: '#78350F', light: '#D97706' };

  const hair = hairOverride ? HAIR_PALETTES[hairOverride.color] : defaultHair;
  const eyePalette = eyeColorOverride ? EYE_PALETTES[eyeColorOverride] : null;
  const bigEyeMode = Boolean(eyeColorOverride);

  return (
    <g>
      {/* 1. Back Hair Volume (custom hair mode OR default She pigtails) */}
      {hairOverride ? (
        hairOverride.length === 'long' ? (
          hairOverride.style === 'straight' ? (
            // LONG STRAIGHT HAIR: sleek smooth curtain flowing past shoulders with shine lines
            <g>
              <path
                d="M-47 -8 C-56 18, -56 66, -48 96 C-34 102, -18 98, -14 90 L-14 40 H14 L14 90 C18 98, 34 102, 48 96 C56 66, 56 18, 47 -8 Z"
                fill={hair.main}
                stroke={hair.dark}
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              {/* Straight vertical silky shine lines */}
              <line x1="-43" y1="20" x2="-41" y2="82" stroke={hair.light} strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
              <line x1="-32" y1="42" x2="-31" y2="86" stroke={hair.dark} strokeWidth="2" strokeLinecap="round" opacity="0.4" />
              <line x1="43" y1="20" x2="41" y2="82" stroke={hair.light} strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
              <line x1="32" y1="42" x2="31" y2="86" stroke={hair.dark} strokeWidth="2" strokeLinecap="round" opacity="0.4" />
            </g>
          ) : (
            // LONG CURLY HAIR: lush cascading spiral ringlets past the shoulders!
            <g>
              {[
                [-46, 8, 17],
                [-52, 32, 18],
                [-48, 58, 18],
                [-36, 80, 17],
                [-18, 86, 15],
                [46, 8, 17],
                [52, 32, 18],
                [48, 58, 18],
                [36, 80, 17],
                [18, 86, 15],
              ].map(([cx, cy, r], idx) => (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill={hair.main}
                  stroke={hair.dark}
                  strokeWidth="3"
                />
              ))}
              {/* Curly spiral accent strokes */}
              <path
                d="M-53 26 C-46 22, -45 36, -53 38 M-49 54 C-42 50, -41 64, -49 66 M53 26 C46 22, 45 36, 53 38 M49 54 C42 50, 41 64, 49 66"
                fill="none"
                stroke={hair.light}
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.75"
              />
            </g>
          )
        ) : hairOverride.style === 'curly' ? (
          // SHORT CURLY HAIR: fluffy tight curly crown puffs above ears
          <g>
            {[
              [-40, -14, 15],
              [-32, -32, 16],
              [-12, -42, 17],
              [12, -42, 17],
              [32, -32, 16],
              [40, -14, 15],
            ].map(([cx, cy, r], idx) => (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={r}
                fill={hair.main}
                stroke={hair.dark}
                strokeWidth="3"
              />
            ))}
          </g>
        ) : null
      ) : (
        isGirl && (
          <g>
            <circle cx="-46" cy="-4" r="21" fill={hair.main} stroke={hair.dark} strokeWidth="3.2" />
            <circle cx="46" cy="-4" r="21" fill={hair.main} stroke={hair.dark} strokeWidth="3.2" />
            <ellipse
              cx="-35"
              cy="-16"
              rx="7"
              ry="10"
              fill="#FB7185"
              stroke="#BE123C"
              strokeWidth="2.4"
              transform="rotate(-25 -35 -16)"
            />
            <ellipse
              cx="35"
              cy="-16"
              rx="7"
              ry="10"
              fill="#FB7185"
              stroke="#BE123C"
              strokeWidth="2.4"
              transform="rotate(25 35 -16)"
            />
          </g>
        )
      )}

      {/* Ears */}
      <circle cx="-42" cy="6" r="10.5" fill="#FCD5B5" stroke="#9A5B36" strokeWidth="2.8" />
      <circle cx="42" cy="6" r="10.5" fill="#FCD5B5" stroke="#9A5B36" strokeWidth="2.8" />
      <path d="M-44 4 Q-40 6 -43 10" fill="none" stroke="#C2815A" strokeWidth="2" strokeLinecap="round" />
      <path d="M44 4 Q40 6 43 10" fill="none" stroke="#C2815A" strokeWidth="2" strokeLinecap="round" />

      {/* Neck */}
      <rect x="-12" y="34" width="24" height="24" rx="10" fill="#F7C59F" stroke="#9A5B36" strokeWidth="2.6" />
      <path d="M-12 42 Q0 49 12 42" fill="none" stroke="#D99B72" strokeWidth="3.5" opacity="0.6" />

      {/* Plump Pixar-style Face */}
      <ellipse cx="0" cy="2" rx="43" ry="41" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="3.2" />
      <ellipse cx="0" cy="-12" rx="28" ry="16" fill="#FFF2E6" opacity="0.45" />

      {/* 2. Front Hair Crown & Bangs (generous dome arch covering skull top cleanly) */}
      {hairOverride ? (
        hairOverride.style === 'curly' ? (
          // Unmistakably CURLY scalloped bouncy curls across top & bangs
          <g>
            <path
              d="M-45 -2 C-52 -28, -36 -54, -16 -52 C-6 -62, 12 -62, 20 -51 C38 -54, 52 -28, 45 -2 C34 -18, 22 -14, 12 -22 C4 -14, -8 -14, -16 -22 C-26 -14, -36 -18, -45 -2 Z"
              fill={hair.main}
              stroke={hair.dark}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M-28 -32 Q-20 -40 -12 -32" fill="none" stroke={hair.light} strokeWidth="3.4" strokeLinecap="round" />
            <path d="M-6 -39 Q2 -47 10 -39" fill="none" stroke={hair.light} strokeWidth="3.4" strokeLinecap="round" />
            <path d="M16 -32 Q24 -40 32 -32" fill="none" stroke={hair.light} strokeWidth="3.4" strokeLinecap="round" />
          </g>
        ) : (
          // Unmistakably STRAIGHT sleek smooth hair crown with clean straight bangs
          <g>
            <path
              d={
                hairOverride.length === 'long'
                  ? 'M-47 -2 C-48 -58, 48 -58, 47 -2 L45 16 L38 16 L36 -14 L-36 -14 L-38 16 L-45 16 Z'
                  : 'M-45 -2 C-47 -57, 47 -57, 45 -2 L38 -15 L-38 -15 Z'
              }
              fill={hair.main}
              stroke={hair.dark}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {/* Crisp sleek straight fringe dividers + glossy halo band */}
            <line x1="-18" y1="-32" x2="-18" y2="-15" stroke={hair.dark} strokeWidth="2" opacity="0.45" />
            <line x1="0" y1="-35" x2="0" y2="-15" stroke={hair.dark} strokeWidth="2" opacity="0.45" />
            <line x1="18" y1="-32" x2="18" y2="-15" stroke={hair.dark} strokeWidth="2" opacity="0.45" />
            <path d="M-24 -32 Q0 -39 24 -32" fill="none" stroke={hair.light} strokeWidth="4.5" strokeLinecap="round" opacity="0.72" />
          </g>
        )
      ) : !hasHat ? (
        isGirl ? (
          <g>
            <path
              d="M-45 -2 C-47 -57, 47 -57, 45 -2 C30 -20, 14 -12, 0 -22 C-14 -12, -30 -20, -45 -2 Z"
              fill={hair.main}
              stroke={hair.dark}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M-24 -32 Q0 -41 22 -31" fill="none" stroke={hair.light} strokeWidth="4.5" strokeLinecap="round" opacity="0.65" />
          </g>
        ) : isBoy ? (
          <g>
            <path
              d="M-44 -2 C-47 -40, -24 -56, -4 -48 L8 -60 L16 -47 L30 -52 C45 -42, 47 -22, 44 -2 C28 -18, 12 -14, -2 -20 C-18 -14, -32 -16, -44 -2 Z"
              fill={hair.main}
              stroke={hair.dark}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M-22 -34 Q-4 -42 14 -35" fill="none" stroke={hair.light} strokeWidth="4" strokeLinecap="round" opacity="0.55" />
          </g>
        ) : (
          <g>
            <path
              d="M-45 -2 C-47 -54, -14 -58, 4 -54 C26 -56, 47 -40, 45 -2 C28 -18, 8 -14, -6 -20 C-22 -14, -34 -16, -45 -2 Z"
              fill={hair.main}
              stroke={hair.dark}
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <path d="M-18 -36 Q6 -43 24 -32" fill="none" stroke={hair.light} strokeWidth="4" strokeLinecap="round" opacity="0.55" />
          </g>
        )
      ) : (
        <path
          d="M-42 -4 Q-32 -14 -20 -6 M42 -4 Q32 -14 20 -6"
          fill="none"
          stroke={hair.main}
          strokeWidth="8"
          strokeLinecap="round"
        />
      )}

      {/* 3. Expressive Glossy Eyes (Extra-Large Colored Irises for Eyes topic!) */}
      {!hideEyes && (
        <g>
          <path
            d={bigEyeMode ? 'M-28 -16 Q-17 -22 -7 -16' : 'M-24 -11 Q-16 -16 -9 -11'}
            fill="none"
            stroke={hair.dark}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d={bigEyeMode ? 'M7 -16 Q17 -22 28 -16' : 'M9 -11 Q16 -16 24 -11'}
            fill="none"
            stroke={hair.dark}
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {bigEyeMode && eyePalette ? (
            // Extra-large, vivid, classroom-readable colored eyes!
            <g>
              {[-17, 17].map((ex, i) => (
                <g key={i} transform={`translate(${ex}, 1)`}>
                  {/* White sclera */}
                  <ellipse cx="0" cy="0" rx="12.5" ry="13.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
                  {/* Big vibrant colored iris */}
                  <circle cx="0" cy="1" r="9.4" fill={eyePalette.main} stroke={eyePalette.outer} strokeWidth="2.2" />
                  {/* Lower luminous iris crescent */}
                  <path d="M-5.5 4.5 Q0 9.5 5.5 4.5" fill="none" stroke={eyePalette.glow} strokeWidth="3" strokeLinecap="round" />
                  {/* Deep pupil */}
                  <circle cx="0" cy="0.5" r="4.2" fill="#0F172A" />
                  {/* Dual specular catchlights */}
                  <circle cx="3.2" cy="-3.2" r="2.9" fill="#FFFFFF" />
                  <circle cx="-3" cy="3.5" r="1.4" fill="#FFFFFF" opacity="0.9" />
                  {isGirl && (
                    <path
                      d={ex < 0 ? 'M-11 -6 L-16 -10 M-9 -10 L-13 -14' : 'M11 -6 L16 -10 M9 -10 L13 -14'}
                      stroke="#1E293B"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  )}
                </g>
              ))}
            </g>
          ) : (
            <g>
              <ellipse cx="-16" cy="2" rx="6.5" ry="7.8" fill="#1E293B" />
              <circle cx="-13.8" cy="-1" r="2.7" fill="#FFFFFF" />
              <circle cx="-18" cy="5" r="1.2" fill="#FFFFFF" opacity="0.8" />
              {isGirl && (
                <path d="M-23 -2 L-27 -5 M-21 -5 L-24 -9" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
              )}

              <ellipse cx="16" cy="2" rx="6.5" ry="7.8" fill="#1E293B" />
              <circle cx="18.2" cy="-1" r="2.7" fill="#FFFFFF" />
              <circle cx="14" cy="5" r="1.2" fill="#FFFFFF" opacity="0.8" />
              {isGirl && (
                <path d="M23 -2 L27 -5 M21 -5 L24 -9" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
              )}
            </g>
          )}
        </g>
      )}

      {/* Rosy Blush Cheeks */}
      <ellipse cx="-27" cy={bigEyeMode ? 17 : 14} rx="7" ry="4" fill="#FB7185" opacity="0.45" />
      <ellipse cx="27" cy={bigEyeMode ? 17 : 14} rx="7" ry="4" fill="#FB7185" opacity="0.45" />

      {/* Tiny cute nose */}
      <path d="M-2 12 Q0 15 3 12" fill="none" stroke="#C2815A" strokeWidth="2.2" strokeLinecap="round" />

      {/* Cheerful smile */}
      <path
        d="M-12 21 Q0 32 12 21 Z"
        fill="#E11D48"
        stroke="#881337"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M-8 22 Q0 25 8 22" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
    </g>
  );
}

/**
 * Renders Appearance scenes: Hair (straight/curly, long/short, 4 colors),
 * Eyes (green/blue/brown big luminous irises), and School Bag (colorful backpack on shoulders).
 */
function AppearanceScene({ spec }: { spec: IllustrationSpec }) {
  const { subject } = spec;

  if (spec.category === 'hair') {
    const hairStyle = spec.hairStyle ?? 'straight';
    const hairLength = spec.hairLength ?? 'short';
    const hairColor = spec.hairColor ?? 'brown';
    return (
      <g>
        {subject === 'I' && <SelfSubjectBadge />}
        <g transform="translate(130, 110) scale(1.36)">
          {/* Soft neutral shoulders so the hair color, length & curl style are 100% hero */}
          <path
            d="M-54 88 C-52 52, -30 46, -12 46 H12 C30 46, 52 52, 54 88 Z"
            fill="#E2E8F0"
            stroke="#64748B"
            strokeWidth="2.8"
          />
          <g transform="translate(0, -10)">
            <CharacterHead
              subject={subject}
              hairOverride={{ style: hairStyle, length: hairLength, color: hairColor }}
            />
          </g>
          <SparkleStar x={-58} y={-36} size={9} fill="#FACC15" />
          <SparkleStar x={58} y={-24} size={9} fill="#FACC15" />
        </g>
      </g>
    );
  }

  if (spec.category === 'eyes') {
    const eyeColor = spec.eyeColor ?? 'blue';
    const ep = EYE_PALETTES[eyeColor];
    return (
      <g>
        {subject === 'I' && <SelfSubjectBadge />}
        <g transform="translate(130, 122) scale(1.52)">
          <path
            d="M-50 86 C-48 54, -28 46, -12 46 H12 C28 46, 48 54, 50 86 Z"
            fill="#E2E8F0"
            stroke="#64748B"
            strokeWidth="2.6"
          />
          <g transform="translate(0, -10)">
            <CharacterHead subject={subject} eyeColorOverride={eyeColor} />
          </g>
          <SparkleStar x={-48} y={-14} size={8} fill={ep.main} />
          <SparkleStar x={48} y={-14} size={8} fill={ep.main} />
        </g>
      </g>
    );
  }

  // School Bag scene: Friendly character wearing a big colorful backpack with straps + clear side view!
  const bagColor = spec.color ?? 'blue';
  const c = COLOR_PALETTE[bagColor];
  return (
    <g>
      {subject === 'I' && <SelfSubjectBadge />}
      <g transform="translate(112, 114) scale(1.08)">
        {/* Big vivid School Backpack peeking prominently behind shoulders */}
        <g transform="translate(36, 20)">
          {/* Top carrying loop */}
          <path d="M-12 -14 C-12 -30, 12 -30, 12 -14" fill="none" stroke={c.stroke} strokeWidth="6" strokeLinecap="round" />
          {/* Main rounded school bag body */}
          <rect x="-36" y="-14" width="76" height="94" rx="22" fill={c.main} stroke={c.stroke} strokeWidth="3.6" />
          {/* Top curved zipper flap */}
          <path d="M-34 10 Q2 24 38 10" fill="none" stroke={c.light} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M-34 10 Q2 24 38 10" fill="none" stroke={c.stroke} strokeWidth="2.2" strokeDasharray="5 4" />
          {/* Front zippered pocket */}
          <rect x="-24" y="34" width="52" height="36" rx="11" fill={c.shade} stroke={c.stroke} strokeWidth="3" />
          <line x1="-18" y1="45" x2="22" y2="45" stroke={c.light} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="14" cy="45" r="4" fill="#FACC15" stroke={c.stroke} strokeWidth="2" />
          {/* Side pencil/bottle mesh pouch */}
          <rect x="34" y="34" width="14" height="34" rx="6" fill={c.light} stroke={c.stroke} strokeWidth="2.6" />
          <SparkleStar x={48} y={-14} size={10} fill="#FACC15" />
        </g>

        {/* Character neutral t-shirt torso */}
        <path
          d="M-42 36 L-64 72 L-48 82 L-38 64 L-38 108 H38 V64 L48 82 L64 72 L42 36 Q0 48 -42 36 Z"
          fill="#F1F5F9"
          stroke="#64748B"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* Matching backpack shoulder straps over shoulders! */}
        <path d="M-28 40 C-30 62, -32 82, -26 106" fill="none" stroke={c.stroke} strokeWidth="14" strokeLinecap="round" />
        <path d="M-28 40 C-30 62, -32 82, -26 106" fill="none" stroke={c.main} strokeWidth="8.5" strokeLinecap="round" />
        <path d="M28 40 C30 62, 32 82, 26 106" fill="none" stroke={c.stroke} strokeWidth="14" strokeLinecap="round" />
        <path d="M28 40 C30 62, 32 82, 26 106" fill="none" stroke={c.main} strokeWidth="8.5" strokeLinecap="round" />

        {/* Head */}
        <g transform="translate(0, -14) scale(0.95)">
          <CharacterHead subject={subject} />
        </g>
      </g>
    </g>
  );
}

/**
 * Renders the full close-up character WEARING the featured garment/accessory (21 items)!
 * Centered neatly in the 260x240 portrait-square studio canvas.
 */
function CharacterWearingScene({
  subject,
  itemKey,
  color,
  bigAccessory = false,
}: {
  subject: SubjectType;
  itemKey: ClothingItemKey;
  color: ClothingColor;
  bigAccessory?: boolean;
}) {
  const c = COLOR_PALETTE[color];
  const sw = 3.2;

  // CATEGORY A: HEAD & FACE CLOSE-UP PORTRAITS
  if (
    itemKey === 'hat' ||
    itemKey === 'sunglasses' ||
    itemKey === 'earrings' ||
    itemKey === 'necklace' ||
    itemKey === 'scarf'
  ) {
    const earScale = bigAccessory ? 1.55 : 1.0;
    return (
      <g>
        {subject === 'I' && <SelfSubjectBadge />}

        <g transform="translate(130, 126) scale(1.24)">
          <path
            d="M-56 90 C-54 52, -32 46, -12 46 H12 C32 46, 54 52, 56 90 Z"
            fill="#E2E8F0"
            stroke="#64748B"
            strokeWidth="2.8"
          />
          <path d="M-16 46 Q0 58 16 46" fill="none" stroke="#94A3B8" strokeWidth="2.6" />

          <g transform="translate(0, -6)">
            <CharacterHead
              subject={subject}
              hideEyes={itemKey === 'sunglasses'}
              hasHat={itemKey === 'hat'}
            />

            {itemKey === 'hat' && (
              <g transform="translate(0, -26)">
                <ellipse cx="0" cy="8" rx="60" ry="14" fill={c.shade} stroke={c.stroke} strokeWidth={sw} />
                <path
                  d="M-39 4 C-39 -36, -22 -50, 0 -50 C22 -50, 39 -36, 39 4 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth={sw}
                  strokeLinejoin="round"
                />
                <path
                  d="M-38 -6 Q0 4 38 -6 L39 4 Q0 14 -39 4 Z"
                  fill={c.light}
                  stroke={c.stroke}
                  strokeWidth="2.4"
                />
                <ellipse cx="-16" cy="-29" rx="10" ry="5" fill="rgba(255,255,255,0.4)" transform="rotate(-18 -16 -29)" />
              </g>
            )}

            {itemKey === 'sunglasses' && (
              <g transform="translate(0, 1)">
                <line x1="-43" y1="-2" x2="-36" y2="-2" stroke={c.stroke} strokeWidth="4.5" strokeLinecap="round" />
                <line x1="36" y1="-2" x2="43" y2="-2" stroke={c.stroke} strokeWidth="4.5" strokeLinecap="round" />
                <rect x="-39" y="-12" width="34" height="25" rx="9" fill={c.main} stroke={c.stroke} strokeWidth="3.2" />
                <rect x="5" y="-12" width="34" height="25" rx="9" fill={c.main} stroke={c.stroke} strokeWidth="3.2" />
                <path d="M-5 -2 Q0 -7 5 -2" fill="none" stroke={c.stroke} strokeWidth="4.2" strokeLinecap="round" />
                <rect x="-34" y="-7.5" width="24" height="16" rx="5.5" fill="#0F172A" />
                <rect x="10" y="-7.5" width="24" height="16" rx="5.5" fill="#0F172A" />
                <path d="M-30 5 L-18 -5" stroke="rgba(255,255,255,0.7)" strokeWidth="3.2" strokeLinecap="round" />
                <path d="M14 5 L26 -5" stroke="rgba(255,255,255,0.7)" strokeWidth="3.2" strokeLinecap="round" />
              </g>
            )}

            {itemKey === 'earrings' && (
              <g>
                <g transform={`translate(-45, 14) scale(${earScale})`}>
                  <circle cx="0" cy="0" r="3.5" fill="#F8FAFC" stroke={c.stroke} strokeWidth="1.8" />
                  <polygon points="0,4 11,20 0,38 -11,20" fill={c.main} stroke={c.stroke} strokeWidth="2.6" strokeLinejoin="round" />
                  <polygon points="0,11 5.5,20 0,30 -5.5,20" fill={c.light} />
                </g>
                <g transform={`translate(45, 14) scale(${earScale})`}>
                  <circle cx="0" cy="0" r="3.5" fill="#F8FAFC" stroke={c.stroke} strokeWidth="1.8" />
                  <polygon points="0,4 11,20 0,38 -11,20" fill={c.main} stroke={c.stroke} strokeWidth="2.6" strokeLinejoin="round" />
                  <polygon points="0,11 5.5,20 0,30 -5.5,20" fill={c.light} />
                </g>
                <SparkleStar x={-66} y={36} size={bigAccessory ? 12 : 9} fill="#FACC15" />
                <SparkleStar x={66} y={36} size={bigAccessory ? 12 : 9} fill="#FACC15" />
              </g>
            )}
          </g>

          {itemKey === 'necklace' && (
            <g transform="translate(0, 42)">
              <path d="M-26 2 C-22 24, 22 24, 26 2" fill="none" stroke={c.stroke} strokeWidth="3.4" strokeLinecap="round" />
              {[
                [-22, 10],
                [-14, 17],
                [14, 17],
                [22, 10],
              ].map(([bx, by], i) => (
                <circle key={i} cx={bx} cy={by} r="5.5" fill={c.main} stroke={c.stroke} strokeWidth="2.2" />
              ))}
              <polygon points="0,12 11,25 0,40 -11,25" fill={c.main} stroke={c.stroke} strokeWidth="2.8" strokeLinejoin="round" />
              <polygon points="0,18 5.5,25 0,33 -5.5,25" fill={c.light} />
              <SparkleStar x={24} y={32} size={9} fill="#FACC15" />
            </g>
          )}

          {itemKey === 'scarf' && (
            <g transform="translate(0, 42)">
              <rect x="12" y="10" width="22" height="38" rx="7" fill={c.shade} stroke={c.stroke} strokeWidth="2.8" />
              <rect x="-36" y="-8" width="72" height="24" rx="12" fill={c.main} stroke={c.stroke} strokeWidth="3" />
              <rect x="-26" y="8" width="24" height="42" rx="7" fill={c.main} stroke={c.stroke} strokeWidth="2.8" />
              <line x1="-24" y1="26" x2="-4" y2="26" stroke={c.light} strokeWidth="5" />
              <line x1="-24" y1="38" x2="-4" y2="38" stroke={c.light} strokeWidth="5" />
              <line x1="-22" y1="50" x2="-22" y2="57" stroke={c.stroke} strokeWidth="2.6" strokeLinecap="round" />
              <line x1="-14" y1="50" x2="-14" y2="57" stroke={c.stroke} strokeWidth="2.6" strokeLinecap="round" />
              <line x1="-6" y1="50" x2="-6" y2="57" stroke={c.stroke} strokeWidth="2.6" strokeLinecap="round" />
            </g>
          )}
        </g>
      </g>
    );
  }

  // CATEGORY B: UPPER-BODY HALF PORTRAIT
  if (
    itemKey === 'shirt' ||
    itemKey === 't-shirt' ||
    itemKey === 'jumper' ||
    itemKey === 'sweatshirt' ||
    itemKey === 'jacket' ||
    itemKey === 'coat' ||
    itemKey === 'uniform' ||
    itemKey === 'dress' ||
    itemKey === 'gloves' ||
    itemKey === 'bag'
  ) {
    const isNeutralTop = itemKey === 'gloves' || itemKey === 'bag';
    const topMain = isNeutralTop ? '#E2E8F0' : c.main;
    const topShade = isNeutralTop ? '#CBD5E1' : c.shade;
    const topLight = isNeutralTop ? '#F8FAFC' : c.light;
    const topStroke = isNeutralTop ? '#64748B' : c.stroke;

    return (
      <g>
        {subject === 'I' && <SelfSubjectBadge />}

        <g transform="translate(130, 108) scale(1.12)">
          {itemKey === 'sweatshirt' && (
            <path d="M-36 36 C-42 6, 42 6, 36 36 Z" fill={c.shade} stroke={c.stroke} strokeWidth={sw} />
          )}

          {itemKey === 'gloves' ? (
            <g>
              <path d="M-38 46 L-62 16" stroke={topStroke} strokeWidth="22" strokeLinecap="round" />
              <path d="M-38 46 L-62 16" stroke={topMain} strokeWidth="16" strokeLinecap="round" />
              <path d="M38 46 L62 16" stroke={topStroke} strokeWidth="22" strokeLinecap="round" />
              <path d="M38 46 L62 16" stroke={topMain} strokeWidth="16" strokeLinecap="round" />
            </g>
          ) : (
            <g>
              <path d="M-38 46 L-64 84" stroke={topStroke} strokeWidth="26" strokeLinecap="round" />
              <path d="M-38 46 L-64 84" stroke={topMain} strokeWidth="20" strokeLinecap="round" />
              <circle cx="-68" cy="90" r="10" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="2.6" />

              <path d="M38 46 L64 84" stroke={topStroke} strokeWidth="26" strokeLinecap="round" />
              <path d="M38 46 L64 84" stroke={topMain} strokeWidth="20" strokeLinecap="round" />
              <circle cx="68" cy="90" r="10" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="2.6" />
            </g>
          )}

          {itemKey === 'dress' ? (
            <g>
              <path
                d="M-34 38 L-66 112 Q0 124 66 112 L34 38 Q0 50 -34 38 Z"
                fill={c.main}
                stroke={c.stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
              <rect x="-36" y="64" width="72" height="10" rx="4" fill={c.light} stroke={c.stroke} strokeWidth="2.2" />
              <line x1="-18" y1="75" x2="-30" y2="112" stroke={c.shade} strokeWidth="2.4" />
              <line x1="0" y1="75" x2="0" y2="115" stroke={c.shade} strokeWidth="2.4" />
              <line x1="18" y1="75" x2="30" y2="112" stroke={c.shade} strokeWidth="2.4" />
            </g>
          ) : (
            <g>
              <path
                d="M-40 38 C-44 38, -46 58, -46 112 H46 C46 58, 44 38, 40 38 Q0 50 -40 38 Z"
                fill={topMain}
                stroke={topStroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />

              {itemKey === 'shirt' && (
                <g>
                  <path d="M-20 38 L0 58 L-10 66 L-28 45 Z" fill={topLight} stroke={topStroke} strokeWidth="2.4" />
                  <path d="M20 38 L0 58 L10 66 L28 45 Z" fill={topLight} stroke={topStroke} strokeWidth="2.4" />
                  <line x1="0" y1="58" x2="0" y2="112" stroke={topStroke} strokeWidth="2.4" />
                  <circle cx="0" cy="74" r="3" fill={topLight} stroke={topStroke} strokeWidth="1.6" />
                  <circle cx="0" cy="92" r="3" fill={topLight} stroke={topStroke} strokeWidth="1.6" />
                  <path d="M12 68 H32 V84 Q22 88 12 84 Z" fill={topShade} stroke={topStroke} strokeWidth="2.2" />
                </g>
              )}

              {itemKey === 't-shirt' && (
                <g>
                  <path d="M-22 39 Q0 54 22 39" fill="none" stroke={topLight} strokeWidth="5" strokeLinecap="round" />
                  <rect x="-44" y="68" width="88" height="14" fill={topLight} opacity="0.82" />
                  <line x1="-44" y1="68" x2="44" y2="68" stroke={topStroke} strokeWidth="2" />
                  <line x1="-44" y1="82" x2="44" y2="82" stroke={topStroke} strokeWidth="2" />
                </g>
              )}

              {itemKey === 'jumper' && (
                <g>
                  <path d="M-22 39 Q0 53 22 39" fill="none" stroke={topLight} strokeWidth="6" strokeLinecap="round" />
                  <polyline
                    points="-38,72 -26,60 -14,72 -2,60 10,72 22,60 36,72"
                    fill="none"
                    stroke={topLight}
                    strokeWidth="4.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <rect x="-45" y="98" width="90" height="13" fill={topShade} stroke={topStroke} strokeWidth="2.4" />
                </g>
              )}

              {itemKey === 'sweatshirt' && (
                <g>
                  <line x1="-10" y1="48" x2="-10" y2="72" stroke={topLight} strokeWidth="3.6" strokeLinecap="round" />
                  <line x1="10" y1="48" x2="10" y2="72" stroke={topLight} strokeWidth="3.6" strokeLinecap="round" />
                  <path d="M-28 80 H28 L34 106 H-34 Z" fill={topShade} stroke={topStroke} strokeWidth="2.4" strokeLinejoin="round" />
                </g>
              )}

              {itemKey === 'jacket' && (
                <g>
                  <path d="M-24 38 L-18 28 H18 L24 38 Q0 48 -24 38 Z" fill={topShade} stroke={topStroke} strokeWidth="2.6" />
                  <line x1="0" y1="44" x2="0" y2="112" stroke={topLight} strokeWidth="5" />
                  <line x1="0" y1="44" x2="0" y2="112" stroke={topStroke} strokeWidth="2.4" strokeDasharray="5 4" />
                  <line x1="-32" y1="86" x2="-14" y2="86" stroke={topStroke} strokeWidth="3.4" strokeLinecap="round" />
                  <line x1="14" y1="86" x2="32" y2="86" stroke={topStroke} strokeWidth="3.4" strokeLinecap="round" />
                </g>
              )}

              {itemKey === 'coat' && (
                <g>
                  <path d="M-26 38 L0 70 L-20 76 L-34 46 Z" fill={topLight} stroke={topStroke} strokeWidth="2.6" />
                  <path d="M26 38 L0 70 L20 76 L34 46 Z" fill={topLight} stroke={topStroke} strokeWidth="2.6" />
                  <line x1="0" y1="70" x2="0" y2="112" stroke={topStroke} strokeWidth="2.8" />
                  <circle cx="-14" cy="84" r="4" fill={topShade} stroke={topStroke} strokeWidth="1.8" />
                  <circle cx="14" cy="84" r="4" fill={topShade} stroke={topStroke} strokeWidth="1.8" />
                  <circle cx="-14" cy="100" r="4" fill={topShade} stroke={topStroke} strokeWidth="1.8" />
                  <circle cx="14" cy="100" r="4" fill={topShade} stroke={topStroke} strokeWidth="1.8" />
                </g>
              )}

              {itemKey === 'uniform' && (
                <g>
                  <polygon points="-24,38 24,38 0,78" fill="#FFFFFF" stroke={topStroke} strokeWidth="2.4" strokeLinejoin="round" />
                  <polygon points="-6,40 6,40 8,70 0,80 -8,70" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2.2" strokeLinejoin="round" />
                  <circle cx="22" cy="68" r="8" fill="#FACC15" stroke="#854D0E" strokeWidth="2.2" />
                  <line x1="0" y1="78" x2="0" y2="112" stroke={topStroke} strokeWidth="2.6" />
                </g>
              )}
            </g>
          )}

          <g transform="translate(0, -14) scale(0.95)">
            <CharacterHead subject={subject} />
          </g>

          {itemKey === 'gloves' && (
            <g>
              <g transform="translate(-72, 4) scale(0.86)">
                <path
                  d="M-16 28 V-14 C-16 -22 -8 -22 -8 -14 V-6 V-24 C-8 -32 0 -32 0 -24 V-8 V-26 C0 -34 8 -34 8 -26 V-6 V-20 C8 -26 16 -26 16 -20 V10 L20 2 C25 -2 30 3 26 10 L14 28 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
                <rect x="-18" y="24" width="34" height="10" rx="4" fill={c.light} stroke={c.stroke} strokeWidth="2.6" />
              </g>
              <g transform="translate(72, 4) scale(-0.86, 0.86)">
                <path
                  d="M-16 28 V-14 C-16 -22 -8 -22 -8 -14 V-6 V-24 C-8 -32 0 -32 0 -24 V-8 V-26 C0 -34 8 -34 8 -26 V-6 V-20 C8 -26 16 -26 16 -20 V10 L20 2 C25 -2 30 3 26 10 L14 28 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
                <rect x="-18" y="24" width="34" height="10" rx="4" fill={c.light} stroke={c.stroke} strokeWidth="2.6" />
              </g>
              <SparkleStar x={-90} y={-20} size={9} fill="#FACC15" />
              <SparkleStar x={90} y={-20} size={9} fill="#FACC15" />
            </g>
          )}

          {itemKey === 'bag' && (
            <g transform="translate(48, 48)">
              <path d="M-16 0 C-16 -22, 16 -22, 16 0" fill="none" stroke={c.stroke} strokeWidth="5.5" strokeLinecap="round" />
              <rect x="-36" y="0" width="72" height="56" rx="14" fill={c.main} stroke={c.stroke} strokeWidth="3.4" />
              <path
                d="M-36 14 Q0 30 36 14 V10 C36 3 30 0 22 0 H-22 C-30 0 -36 3 -36 10 Z"
                fill={c.shade}
                stroke={c.stroke}
                strokeWidth="3"
              />
              <rect x="-9" y="16" width="18" height="14" rx="4" fill={c.light} stroke={c.stroke} strokeWidth="2.4" />
              <circle cx="0" cy="23" r="2.6" fill={c.stroke} />
              <SparkleStar x={44} y={-8} size={9} fill="#FACC15" />
            </g>
          )}
        </g>
      </g>
    );
  }

  // CATEGORY C: FULL-BODY / LOWER-HERO POSE
  const isFootwear = itemKey === 'boots' || itemKey === 'shoes' || itemKey === 'socks';
  return (
    <g>
      {subject === 'I' && <SelfSubjectBadge />}

      <g transform="translate(130, 62) scale(0.92)">
        <path
          d="M-34 42 L-56 76 L-40 84 L-30 68 L-30 100 H30 V68 L40 84 L56 76 L34 42 Z"
          fill="#F1F5F9"
          stroke="#64748B"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="-50" cy="83" r="8" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="2.4" />
        <circle cx="50" cy="83" r="8" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="2.4" />

        <g transform="translate(0, -2) scale(0.92)">
          <CharacterHead subject={subject} />
        </g>

        {itemKey === 'skirt' && (
          <g>
            <rect x="-22" y="140" width="14" height="32" rx="6" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="2.6" />
            <rect x="8" y="140" width="14" height="32" rx="6" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="2.6" />
            <ellipse cx="-16" cy="174" rx="14" ry="7" fill="#94A3B8" stroke="#475569" strokeWidth="2.4" />
            <ellipse cx="16" cy="174" rx="14" ry="7" fill="#94A3B8" stroke="#475569" strokeWidth="2.4" />

            <rect x="-32" y="92" width="64" height="12" rx="4" fill={c.shade} stroke={c.stroke} strokeWidth={sw} />
            <path
              d="M-32 104 L-58 156 Q0 168 58 156 L32 104 Z"
              fill={c.main}
              stroke={c.stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <line x1="-16" y1="105" x2="-28" y2="158" stroke={c.shade} strokeWidth="2.8" />
            <line x1="0" y1="105" x2="0" y2="162" stroke={c.shade} strokeWidth="2.8" />
            <line x1="16" y1="105" x2="28" y2="158" stroke={c.shade} strokeWidth="2.8" />
            <SparkleStar x={66} y={128} size={10} fill="#FACC15" />
          </g>
        )}

        {(itemKey === 'jeans' || itemKey === 'trousers') && (
          <g>
            <ellipse cx="-22" cy="174" rx="16" ry="8" fill="#94A3B8" stroke="#475569" strokeWidth="2.4" />
            <ellipse cx="22" cy="174" rx="16" ry="8" fill="#94A3B8" stroke="#475569" strokeWidth="2.4" />

            <path
              d="M-34 94 H34 L42 172 H10 L0 124 L-10 172 H-42 Z"
              fill={c.main}
              stroke={c.stroke}
              strokeWidth={sw}
              strokeLinejoin="round"
            />
            <rect x="-34" y="94" width="68" height="10" fill={c.shade} stroke={c.stroke} strokeWidth="2.4" />
            {itemKey === 'jeans' ? (
              <>
                <circle cx="0" cy="99" r="3" fill="#FACC15" stroke={c.stroke} strokeWidth="1.6" />
                <path d="M-32 108 Q-18 110 -18 122" fill="none" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M32 108 Q18 110 18 122" fill="none" stroke="#F59E0B" strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : (
              <>
                <line x1="-20" y1="112" x2="-24" y2="168" stroke={c.light} strokeWidth="2.6" opacity="0.7" />
                <line x1="20" y1="112" x2="24" y2="168" stroke={c.light} strokeWidth="2.6" opacity="0.7" />
              </>
            )}
            <SparkleStar x={56} y={136} size={10} fill="#FACC15" />
          </g>
        )}

        {isFootwear && (
          <g>
            <path
              d="M-32 94 H32 L38 126 H8 L0 112 L-8 126 H-38 Z"
              fill="#CBD5E1"
              stroke="#64748B"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <rect x="-28" y="124" width="16" height="24" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="2.4" />
            <rect x="12" y="124" width="16" height="24" fill="#FFE0C2" stroke="#9A5B36" strokeWidth="2.4" />

            {itemKey === 'boots' && (
              <g>
                <path
                  d="M-36 128 H-8 V164 L-2 170 C2 174 0 182 -8 182 H-44 V128 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
                <rect x="-46" y="178" width="46" height="8" rx="3" fill={c.shade} stroke={c.stroke} strokeWidth="2.4" />
                <line x1="-22" y1="142" x2="-10" y2="142" stroke={c.light} strokeWidth="3.4" strokeLinecap="round" />
                <line x1="-22" y1="152" x2="-10" y2="152" stroke={c.light} strokeWidth="3.4" strokeLinecap="round" />

                <path
                  d="M8 128 H36 V164 L44 170 C48 174 46 182 38 182 H6 V128 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
                <rect x="4" y="178" width="46" height="8" rx="3" fill={c.shade} stroke={c.stroke} strokeWidth="2.4" />
                <line x1="22" y1="142" x2="34" y2="142" stroke={c.light} strokeWidth="3.4" strokeLinecap="round" />
                <line x1="22" y1="152" x2="34" y2="152" stroke={c.light} strokeWidth="3.4" strokeLinecap="round" />
                <SparkleStar x={58} y={162} size={10} fill="#FACC15" />
                <SparkleStar x={-58} y={162} size={9} fill="#FACC15" />
              </g>
            )}

            {itemKey === 'shoes' && (
              <g>
                <path
                  d="M-58 176 C-62 164 -48 156 -34 152 L-24 146 H-6 V178 H-58 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth="3.4"
                  strokeLinejoin="round"
                />
                <rect x="-60" y="176" width="56" height="9" rx="4" fill={c.light} stroke={c.stroke} strokeWidth="2.6" />
                <line x1="-34" y1="156" x2="-24" y2="151" stroke={c.light} strokeWidth="3.4" strokeLinecap="round" />

                <path
                  d="M6 146 H24 L34 152 C48 156 62 164 58 176 H6 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth="3.4"
                  strokeLinejoin="round"
                />
                <rect x="4" y="176" width="56" height="9" rx="4" fill={c.light} stroke={c.stroke} strokeWidth="2.6" />
                <line x1="24" y1="151" x2="34" y2="156" stroke={c.light} strokeWidth="3.4" strokeLinecap="round" />
                <SparkleStar x={66} y={166} size={10} fill="#FACC15" />
                <SparkleStar x={-66} y={166} size={9} fill="#FACC15" />
              </g>
            )}

            {itemKey === 'socks' && (
              <g>
                <path
                  d="M-32 130 H-8 V162 L-24 176 C-34 184 -44 176 -38 164 L-32 152 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
                <rect x="-32" y="130" width="24" height="9" fill={c.light} stroke={c.stroke} strokeWidth="2.4" />
                <line x1="-31" y1="146" x2="-9" y2="146" stroke={c.light} strokeWidth="4.5" />

                <path
                  d="M8 130 H32 V152 L38 164 C44 176 34 184 24 176 L8 162 Z"
                  fill={c.main}
                  stroke={c.stroke}
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
                <rect x="8" y="130" width="24" height="9" fill={c.light} stroke={c.stroke} strokeWidth="2.4" />
                <line x1="9" y1="146" x2="31" y2="146" stroke={c.light} strokeWidth="4.5" />
                <SparkleStar x={52} y={164} size={10} fill="#FACC15" />
                <SparkleStar x={-52} y={164} size={9} fill="#FACC15" />
              </g>
            )}
          </g>
        )}
      </g>
    </g>
  );
}

/**
 * Mode 1 fallback hero garment showcase.
 */
function StandaloneGarment({
  itemKey,
  color,
}: {
  itemKey: ClothingItemKey;
  color: ClothingColor;
}) {
  const c = COLOR_PALETTE[color];
  const sw = 3.2;

  switch (itemKey) {
    case 'hat':
      return (
        <g>
          <ellipse cx="60" cy="80" rx="46" ry="12" fill={c.shade} stroke={c.stroke} strokeWidth={sw} />
          <path d="M28 76 C28 42, 42 28, 60 28 C78 28, 92 42, 92 76 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M29 67 Q60 75 91 67 L92 75 Q60 83 28 75 Z" fill={c.light} stroke={c.stroke} strokeWidth={2.2} />
        </g>
      );
    case 'shirt':
      return (
        <g>
          <path d="M36 22 L14 38 L24 56 L34 48 L34 98 L86 98 L86 48 L96 56 L106 38 L84 22 L60 34 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M44 22 L60 38 L52 44 L38 28 Z" fill={c.light} stroke={c.stroke} strokeWidth={2.4} />
          <path d="M76 22 L60 38 L68 44 L82 28 Z" fill={c.light} stroke={c.stroke} strokeWidth={2.4} />
          <line x1="60" y1="38" x2="60" y2="97" stroke={c.stroke} strokeWidth={2.4} />
        </g>
      );
    case 't-shirt':
      return (
        <g>
          <path d="M40 24 L14 40 L24 58 L36 50 L36 98 L84 98 L84 50 L96 58 L106 40 L80 24 Q60 36 40 24 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <rect x="38" y="54" width="44" height="12" fill={c.light} />
        </g>
      );
    case 'sunglasses':
      return (
        <g>
          <rect x="14" y="46" width="40" height="32" rx="11" fill={c.main} stroke={c.stroke} strokeWidth={sw} />
          <rect x="66" y="46" width="40" height="32" rx="11" fill={c.main} stroke={c.stroke} strokeWidth={sw} />
          <path d="M54 58 Q60 52 66 58" fill="none" stroke={c.stroke} strokeWidth={4.5} />
          <rect x="19" y="51" width="30" height="22" rx="7" fill="#0F172A" />
          <rect x="71" y="51" width="30" height="22" rx="7" fill="#0F172A" />
          <path d="M23 68 L35 55 M75 68 L87 55" stroke="#FFFFFF" strokeWidth={3.2} strokeLinecap="round" opacity="0.65" />
        </g>
      );
    case 'dress':
      return (
        <g>
          <path d="M44 20 L38 46 L20 98 Q60 106 100 98 L82 46 L76 20 Q60 30 44 20 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <rect x="38" y="47" width="44" height="9" rx="3" fill={c.light} stroke={c.stroke} strokeWidth={2.2} />
        </g>
      );
    case 'boots':
      return (
        <g>
          <path d="M22 26 H48 V70 L56 76 C60 79 60 88 54 90 H20 V26 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M64 32 H90 V76 L98 82 C102 85 102 94 96 96 H62 V32 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <rect x="19" y="88" width="38" height="7" rx="3" fill={c.shade} stroke={c.stroke} strokeWidth={2.4} />
          <rect x="61" y="94" width="38" height="7" rx="3" fill={c.shade} stroke={c.stroke} strokeWidth={2.4} />
        </g>
      );
    case 'coat':
      return (
        <g>
          <path d="M38 18 L14 42 L22 72 L34 66 L30 104 H90 L86 66 L98 72 L106 42 L82 18 L60 32 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M38 18 L60 44 L44 50 L34 26 Z M82 18 L60 44 L76 50 L86 26 Z" fill={c.light} stroke={c.stroke} strokeWidth={2.4} />
          <line x1="60" y1="44" x2="60" y2="104" stroke={c.stroke} strokeWidth={2.6} />
        </g>
      );
    case 'bag':
      return (
        <g>
          <path d="M44 38 C44 18, 76 18, 76 38" fill="none" stroke={c.stroke} strokeWidth={5.5} strokeLinecap="round" />
          <rect x="22" y="38" width="76" height="60" rx="14" fill={c.main} stroke={c.stroke} strokeWidth={sw} />
          <path d="M22 50 Q60 68 98 50 V48 C98 41 92 38 84 38 H36 C28 38 22 41 22 48 Z" fill={c.shade} stroke={c.stroke} strokeWidth={sw} />
          <rect x="52" y="54" width="16" height="14" rx="4" fill={c.light} stroke={c.stroke} strokeWidth={2.4} />
        </g>
      );
    case 'socks':
      return (
        <g>
          <path d="M26 22 H48 V64 L32 82 C24 89 32 98 42 94 L60 76 V22 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M66 26 H88 V68 L72 86 C64 93 72 102 82 98 L100 80 V26 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <rect x="26" y="22" width="22" height="10" fill={c.light} stroke={c.stroke} strokeWidth={2.4} />
          <rect x="66" y="26" width="22" height="10" fill={c.light} stroke={c.stroke} strokeWidth={2.4} />
        </g>
      );
    case 'earrings':
      return (
        <g>
          <polygon points="38,34 52,58 38,88 24,58" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <polygon points="82,34 96,58 82,88 68,58" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <polygon points="38,44 45,58 38,76 31,58" fill={c.light} />
          <polygon points="82,44 89,58 82,76 75,58" fill={c.light} />
        </g>
      );
    case 'jumper':
      return (
        <g>
          <path d="M38 24 L12 48 L22 76 L34 68 L34 96 H86 V68 L98 76 L108 48 L82 24 Q60 32 38 24 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <polyline points="38,54 46,46 54,54 62,46 70,54 78,46 84,52" fill="none" stroke={c.light} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case 'skirt':
      return (
        <g>
          <rect x="36" y="28" width="48" height="12" rx="4" fill={c.shade} stroke={c.stroke} strokeWidth={sw} />
          <path d="M36 40 L18 94 Q60 104 102 94 L84 40 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
        </g>
      );
    case 'jeans':
      return (
        <g>
          <path d="M32 20 H88 L94 100 H68 L60 54 L52 100 H26 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <circle cx="60" cy="25" r="3" fill="#FACC15" stroke={c.stroke} strokeWidth={1.6} />
        </g>
      );
    case 'scarf':
      return (
        <g>
          <rect x="66" y="48" width="22" height="48" rx="6" fill={c.shade} stroke={c.stroke} strokeWidth={sw} />
          <rect x="24" y="28" width="72" height="28" rx="14" fill={c.main} stroke={c.stroke} strokeWidth={sw} />
          <rect x="34" y="46" width="24" height="48" rx="6" fill={c.main} stroke={c.stroke} strokeWidth={sw} />
          <line x1="36" y1="68" x2="56" y2="68" stroke={c.light} strokeWidth={5} />
        </g>
      );
    case 'jacket':
      return (
        <g>
          <path d="M40 20 L14 44 L24 72 L34 64 L34 98 H86 V64 L96 72 L106 44 L80 20 L60 28 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <line x1="60" y1="26" x2="60" y2="98" stroke={c.light} strokeWidth={4} />
        </g>
      );
    case 'shoes':
      return (
        <g>
          <path d="M14 58 L24 38 L40 42 L56 54 C64 56 66 66 60 70 H14 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M52 84 L62 64 L78 68 L94 80 C102 82 104 92 98 96 H52 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <rect x="13" y="68" width="50" height="7" rx="3.5" fill={c.light} stroke={c.stroke} strokeWidth={2.2} />
          <rect x="51" y="94" width="50" height="7" rx="3.5" fill={c.light} stroke={c.stroke} strokeWidth={2.2} />
        </g>
      );
    case 'uniform':
      return (
        <g>
          <path d="M36 22 L14 42 L22 72 L34 64 L34 98 H86 V64 L98 72 L106 42 L84 22 L60 32 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <polygon points="44,22 76,22 60,56" fill="#FFFFFF" stroke={c.stroke} strokeWidth={2.2} />
          <polygon points="56,24 64,24 66,50 60,58 54,50" fill="#EF4444" stroke={c.stroke} strokeWidth={2} />
          <circle cx="74" cy="52" r="6" fill="#FACC15" stroke={c.stroke} strokeWidth={2} />
        </g>
      );
    case 'gloves':
      return (
        <g>
          <path d="M24 88 V46 C24 38 32 38 32 46 V54 V34 C32 26 40 26 40 34 V52 V32 C40 24 48 24 48 32 V54 V38 C48 32 55 32 55 38 V68 L58 60 C62 56 67 60 63 67 L52 88 Z" fill={c.main} stroke={c.stroke} strokeWidth={2.8} strokeLinejoin="round" />
          <path d="M96 88 V46 C96 38 88 38 88 46 V54 V34 C88 26 80 26 80 34 V52 V32 C80 24 72 24 72 32 V54 V38 C72 32 65 32 65 38 V68 L62 60 C58 56 53 60 57 67 L68 88 Z" fill={c.main} stroke={c.stroke} strokeWidth={2.8} strokeLinejoin="round" />
        </g>
      );
    case 'sweatshirt':
      return (
        <g>
          <path d="M36 28 L12 52 L22 78 L34 68 L34 96 H86 V68 L98 78 L108 52 L84 28 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M40 28 C40 12, 80 12, 80 28 Q60 38 40 28 Z" fill={c.shade} stroke={c.stroke} strokeWidth={sw} />
        </g>
      );
    case 'trousers':
      return (
        <g>
          <path d="M32 20 H88 L90 100 H66 L60 52 L54 100 H30 Z" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <rect x="32" y="20" width="56" height="10" fill={c.shade} stroke={c.stroke} strokeWidth={2.2} />
        </g>
      );
    case 'necklace':
      return (
        <g>
          <path d="M26 28 C26 74, 94 74, 94 28" fill="none" stroke={c.stroke} strokeWidth={3.5} strokeLinecap="round" />
          <polygon points="60,58 72,74 60,94 48,74" fill={c.main} stroke={c.stroke} strokeWidth={sw} strokeLinejoin="round" />
          <polygon points="60,65 66,74 60,85 54,74" fill={c.light} />
        </g>
      );
  }
}

function AtaturkPortraitScene() {
  const sw = 2.8;
  return (
    <g>
      {/* Classic warm oval vignette */}
      <ellipse cx="130" cy="124" rx="84" ry="96" fill="#FEF3C7" stroke="#D97706" strokeWidth="3.5" opacity="0.72" />

      {/* Dark tailored jacket & shoulders */}
      <path
        d="M54 236 C56 184, 78 164, 108 158 L130 166 L152 158 C182 164, 204 184, 206 236 Z"
        fill="#1E293B"
        stroke="#0F172A"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      {/* Crisp white dress shirt V-front */}
      <polygon points="110,158 150,158 130,208" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
      {/* Shirt collar points */}
      <polygon points="110,156 126,172 118,176 105,164" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
      <polygon points="150,156 134,172 142,176 155,164" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
      {/* Classic dark burgundy/navy tie */}
      <polygon points="124,168 136,168 133,178 127,178" fill="#991B1B" stroke="#0F172A" strokeWidth="1.8" />
      <polygon points="127,178 133,178 136,216 130,224 124,216" fill="#B91C1C" stroke="#0F172A" strokeWidth="1.8" />
      {/* Jacket lapels */}
      <polygon points="108,158 92,182 114,216 124,208" fill="#334155" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
      <polygon points="152,158 168,182 146,216 136,208" fill="#334155" stroke="#0F172A" strokeWidth="2.2" strokeLinejoin="round" />
      {/* Pocket square */}
      <polygon points="158,196 174,193 172,202 158,202" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.5" />

      {/* Neck */}
      <rect x="116" y="138" width="28" height="24" rx="8" fill="#F5C7A1" stroke="#0F172A" strokeWidth="2.2" />

      {/* Ears */}
      <ellipse cx="86" cy="108" rx="7" ry="12" fill="#F5C7A1" stroke="#0F172A" strokeWidth="2.2" />
      <ellipse cx="174" cy="108" rx="7" ry="12" fill="#F5C7A1" stroke="#0F172A" strokeWidth="2.2" />

      {/* Face */}
      <path
        d="M89 96 C89 60, 171 60, 171 96 C171 130, 154 149, 130 150 C106 149, 89 130, 89 96 Z"
        fill="#FCE0C8"
        stroke="#0F172A"
        strokeWidth={sw}
      />

      {/* Swept-back blonde hair */}
      <path
        d="M86 100 C83 68, 102 44, 132 45 C160 46, 177 66, 174 100 C168 82, 160 72, 146 68 C134 65, 118 68, 106 74 C96 78, 90 88, 86 100 Z"
        fill="#EAB308"
        stroke="#854D0E"
        strokeWidth={sw}
        strokeLinejoin="round"
      />
      {/* Blonde hair wave highlight */}
      <path d="M104 60 C122 52, 144 52, 158 62" fill="none" stroke="#FEF08A" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M108 69 C124 62, 142 62, 154 69" fill="none" stroke="#CA8A04" strokeWidth="2.2" strokeLinecap="round" />

      {/* Expressive blonde eyebrows */}
      <path d="M101 91 Q112 86 121 91" fill="none" stroke="#A16207" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M139 91 Q148 86 159 91" fill="none" stroke="#A16207" strokeWidth="3.4" strokeLinecap="round" />

      {/* Clear bright blue eyes */}
      <ellipse cx="112" cy="103" rx="9" ry="7.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
      <circle cx="113" cy="103" r="5" fill="#2563EB" />
      <circle cx="113" cy="103" r="2.4" fill="#0F172A" />
      <circle cx="115" cy="101" r="1.5" fill="#FFFFFF" />

      <ellipse cx="148" cy="103" rx="9" ry="7.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
      <circle cx="147" cy="103" r="5" fill="#2563EB" />
      <circle cx="147" cy="103" r="2.4" fill="#0F172A" />
      <circle cx="149" cy="101" r="1.5" fill="#FFFFFF" />

      {/* Nose & calm dignified smile */}
      <path d="M130 105 L127 119 Q130 121 134 119" fill="none" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
      <path d="M119 131 Q130 137 141 131" fill="none" stroke="#7C2D12" strokeWidth="2.5" strokeLinecap="round" />

      {/* Small Turkish star-crescent lapel pin accent */}
      <circle cx="104" cy="184" r="5.5" fill="#DC2626" stroke="#FDE047" strokeWidth="1.5" />
      <circle cx="104" cy="184" r="2" fill="#FFFFFF" />
    </g>
  );
}

export const ClothingIllustration: React.FC<ClothingIllustrationProps> = ({
  illustration,
  itemKey = 'hat',
  color = 'blue',
  subject,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');

  const activeSpec: IllustrationSpec | null =
    illustration ??
    (subject
      ? { subject, category: 'clothes', itemKey, color }
      : null);

  if (activeSpec) {
    const backdrop = getStudioBackdrop(activeSpec);
    const ariaText =
      activeSpec.category === 'hair'
        ? `${activeSpec.subject} with ${activeSpec.hairLength ?? ''} ${activeSpec.hairStyle ?? ''} ${activeSpec.hairColor ?? ''} hair`
        : activeSpec.category === 'eyes'
          ? `${activeSpec.subject} with ${activeSpec.eyeColor ?? ''} eyes`
          : activeSpec.category === 'school_bag'
            ? `${activeSpec.subject} with a ${activeSpec.color ?? ''} school bag`
            : `${activeSpec.subject} wearing ${activeSpec.color ?? ''} ${activeSpec.itemKey ?? ''}`;

    return (
      <svg
        viewBox="0 0 260 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full block ${className}`}
        role="img"
        aria-label={ariaText}
      >
        <defs>
          <radialGradient id={`studio-${uid}`} cx="50%" cy="48%" r="62%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor={backdrop.inner} />
            <stop offset="100%" stopColor={backdrop.outer} />
          </radialGradient>
        </defs>

        {/* Oversized full-bleed radial studio backdrop so zero white bars ever show */}
        <rect x="-220" y="-220" width="700" height="680" fill={`url(#studio-${uid})`} />

        {/* Subtle comic studio spotlight ring */}
        <circle cx="130" cy="122" r="96" fill="#FFFFFF" opacity="0.45" />
        <circle cx="130" cy="122" r="82" fill="none" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="8 8" opacity="0.7" />

        <SparkleStar x={232} y={32} size={9} fill={backdrop.sparkle} />
        <SparkleStar x={28} y={208} size={8} fill={backdrop.sparkle} />

        {activeSpec.subject === 'Atatürk' ? (
          <AtaturkPortraitScene />
        ) : activeSpec.category === 'clothes' ? (
          <CharacterWearingScene
            subject={activeSpec.subject}
            itemKey={activeSpec.itemKey ?? 'hat'}
            color={activeSpec.color ?? 'blue'}
            bigAccessory={activeSpec.bigAccessory}
          />
        ) : (
          <AppearanceScene spec={activeSpec} />
        )}
      </svg>
    );
  }

  // Standalone Mode 1 fallback garment card
  const backdrop = getStudioBackdrop({
    subject: 'He',
    category: 'clothes',
    itemKey,
    color,
  });

  return (
    <svg
      viewBox="0 0 240 220"
      preserveAspectRatio="xMidYMid meet"
      className={`w-full h-full block ${className}`}
      role="img"
      aria-label={`${color} ${itemKey}`}
    >
      <defs>
        <radialGradient id={`studio-solo-${uid}`} cx="50%" cy="48%" r="60%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor={backdrop.inner} />
          <stop offset="100%" stopColor={backdrop.outer} />
        </radialGradient>
      </defs>
      <rect x="-200" y="-200" width="640" height="620" fill={`url(#studio-solo-${uid})`} />
      <circle cx="120" cy="112" r="86" fill="#FFFFFF" opacity="0.52" />
      <SparkleStar x={208} y={34} size={9} fill={backdrop.sparkle} />
      <SparkleStar x={32} y={186} size={8} fill={backdrop.sparkle} />
      <g transform="translate(24, 16) scale(1.6)">
        <StandaloneGarment itemKey={itemKey} color={color} />
      </g>
    </svg>
  );
};
