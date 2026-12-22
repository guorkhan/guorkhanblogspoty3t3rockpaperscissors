import type { HoopCount } from './types';

export const DEFAULT_HOOP_COUNT: HoopCount = 9;

export const HOOP_COUNT_OPTIONS: readonly {
  count: HoopCount;
  label: string;
  tag: string;
  fullLabel: string;
}[] = [
  { count: 7, label: '7', tag: 'Fast', fullLabel: '7 (Fast)' },
  { count: 9, label: '9', tag: 'Normal', fullLabel: '9 (Normal)' },
  { count: 11, label: '11', tag: 'Long', fullLabel: '11 (Long)' },
];

export function normalizeHoopCount(value: unknown): HoopCount {
  const num = Number(value);
  if (num === 7 || num === 9 || num === 11) return num;
  return DEFAULT_HOOP_COUNT;
}

export interface FloorPoint {
  x: number;
  z: number;
}

export interface HoopPaletteEntry {
  hex: number;
  css: string;
  label: string;
  sub?: string;
}

export interface TrackGeometry {
  hoopCount: HoopCount;
  leftStartPos: number;
  rightStartPos: number;
  leftWinPos: number;
  rightWinPos: number;
  /** Length = hoopCount + 2: [0] = Left Start Pad, [1..N] = Hoops 1..N, [N+1] = Right Start Pad */
  padPos: readonly FloorPoint[];
  /** 4 waiting teammate slots curving cleanly behind Left Start Pad */
  leftQueueSlots: readonly FloorPoint[];
  /** 4 waiting teammate slots curving cleanly behind Right Start Pad */
  rightQueueSlots: readonly FloorPoint[];
  /** N glossy candy/neon hoop colors with Goal labels on Hoop 1 and Hoop N */
  palette: readonly HoopPaletteEntry[];
  /** Ideal horizontal camera half-width so all N hoops + start pads + queues fill the view */
  cameraHalfWidth: number;
}

const PAD_POS_7: readonly FloorPoint[] = [
  { x: -9.15, z: 1.1 },   // 0: Left Start Launch Pad
  { x: -6.6, z: 1.38 },   // 1: Hoop 1 (Red Goal)
  { x: -4.4, z: 0.15 },   // 2: Hoop 2
  { x: -2.2, z: -1.18 },  // 3: Hoop 3
  { x: 0.0, z: -0.1 },    // 4: Hoop 4 (Center)
  { x: 2.2, z: 1.22 },    // 5: Hoop 5
  { x: 4.4, z: 0.25 },    // 6: Hoop 6
  { x: 6.6, z: -0.35 },   // 7: Hoop 7 (White Goal)
  { x: 9.15, z: 1.1 },    // 8: Right Start Launch Pad
];

const PAD_POS_9: readonly FloorPoint[] = [
  { x: -10.95, z: 1.15 }, // 0: Left Start Launch Pad
  { x: -8.4, z: 1.45 },   // 1: Hoop 1 (Red Goal)
  { x: -6.35, z: 0.3 },   // 2: Hoop 2
  { x: -4.3, z: -1.1 },   // 3: Hoop 3
  { x: -2.15, z: -1.3 },  // 4: Hoop 4
  { x: 0.0, z: 0.15 },    // 5: Hoop 5 (Center)
  { x: 2.15, z: 1.35 },   // 6: Hoop 6
  { x: 4.3, z: 0.8 },     // 7: Hoop 7
  { x: 6.35, z: -0.75 },  // 8: Hoop 8
  { x: 8.4, z: -0.2 },    // 9: Hoop 9 (White Goal)
  { x: 10.95, z: 1.15 },  // 10: Right Start Launch Pad
];

const PAD_POS_11: readonly FloorPoint[] = [
  { x: -12.35, z: 1.18 }, // 0: Left Start Launch Pad
  { x: -9.85, z: 1.55 },  // 1: Hoop 1 (Red Goal)
  { x: -7.85, z: 0.48 },  // 2: Hoop 2
  { x: -5.85, z: -0.95 }, // 3: Hoop 3
  { x: -3.85, z: -1.42 }, // 4: Hoop 4
  { x: -1.9, z: -0.52 },  // 5: Hoop 5
  { x: 0.0, z: 0.85 },    // 6: Hoop 6 (Center)
  { x: 1.9, z: 1.48 },    // 7: Hoop 7
  { x: 3.85, z: 0.48 },   // 8: Hoop 8
  { x: 5.85, z: -0.95 },  // 9: Hoop 9
  { x: 7.85, z: -1.42 },  // 10: Hoop 10
  { x: 9.85, z: -0.1 },   // 11: Hoop 11 (White Goal)
  { x: 12.35, z: 1.18 },  // 12: Right Start Launch Pad
];

const BASE_RAINBOW_COLORS: readonly { hex: number; css: string }[] = [
  { hex: 0xef1c2e, css: '#EF1C2E' }, // Vivid Red
  { hex: 0xff6b00, css: '#FF6B00' }, // Bright Orange
  { hex: 0xffcc00, css: '#EAB308' }, // Sunny Yellow
  { hex: 0x84cc16, css: '#65A30D' }, // Lime Green
  { hex: 0x00c853, css: '#00B84B' }, // Emerald Green
  { hex: 0x00bcd4, css: '#00ACC1' }, // Turquoise
  { hex: 0x0284c7, css: '#0284C7' }, // Sky Blue
  { hex: 0x2563eb, css: '#2563EB' }, // Royal Blue
  { hex: 0x7c3aed, css: '#7C3AED' }, // Vivid Purple
  { hex: 0xe11d8a, css: '#DB2777' }, // Hot Pink
  { hex: 0x10b981, css: '#059669' }, // Mint Teal
];

const PALETTE_INDEX_MAP: Record<HoopCount, readonly number[]> = {
  7: [0, 1, 2, 4, 6, 8, 10],
  9: [0, 1, 2, 3, 5, 6, 8, 9, 10],
  11: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
};

function buildQueueSlots(padAbsX: number, sign: -1 | 1): readonly FloorPoint[] {
  // Exact relative curve behind each Launch Pad (matches original 11-hoop layout at padAbsX = 12.35)
  const offsets: readonly FloorPoint[] = [
    { x: 0.8, z: -0.5 },
    { x: -0.25, z: -1.75 },
    { x: -1.55, z: -2.7 },
    { x: -3.0, z: -3.2 },
  ];
  return offsets.map((o) => ({
    x: Number((sign * (padAbsX + o.x)).toFixed(2)),
    z: o.z,
  }));
}

function buildPalette(hoopCount: HoopCount): readonly HoopPaletteEntry[] {
  const indices = PALETTE_INDEX_MAP[hoopCount];
  return indices.map((colorIdx, i) => {
    const base = BASE_RAINBOW_COLORS[colorIdx];
    const num = i + 1;
    const entry: HoopPaletteEntry = {
      hex: base.hex,
      css: base.css,
      label: String(num),
    };
    if (num === 1) entry.sub = 'RED';
    else if (num === hoopCount) entry.sub = 'WHITE';
    return entry;
  });
}

const TRACK_CACHE: Record<HoopCount, TrackGeometry> = {
  7: {
    hoopCount: 7,
    leftStartPos: 0,
    rightStartPos: 8,
    leftWinPos: 7,
    rightWinPos: 1,
    padPos: PAD_POS_7,
    leftQueueSlots: buildQueueSlots(9.15, -1),
    rightQueueSlots: buildQueueSlots(9.15, 1),
    palette: buildPalette(7),
    cameraHalfWidth: 12.0,
  },
  9: {
    hoopCount: 9,
    leftStartPos: 0,
    rightStartPos: 10,
    leftWinPos: 9,
    rightWinPos: 1,
    padPos: PAD_POS_9,
    leftQueueSlots: buildQueueSlots(10.95, -1),
    rightQueueSlots: buildQueueSlots(10.95, 1),
    palette: buildPalette(9),
    cameraHalfWidth: 13.8,
  },
  11: {
    hoopCount: 11,
    leftStartPos: 0,
    rightStartPos: 12,
    leftWinPos: 11,
    rightWinPos: 1,
    padPos: PAD_POS_11,
    leftQueueSlots: buildQueueSlots(12.35, -1),
    rightQueueSlots: buildQueueSlots(12.35, 1),
    palette: buildPalette(11),
    cameraHalfWidth: 15.2,
  },
};

export function buildTrackGeometry(hoopCount: HoopCount): TrackGeometry {
  return TRACK_CACHE[hoopCount] ?? TRACK_CACHE[DEFAULT_HOOP_COUNT];
}
