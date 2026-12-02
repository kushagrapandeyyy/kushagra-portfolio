const SIZE = 256;
const CELL = 512;
const GRID = 32;
const GRID_STRIDE = GRID + 1;
const SCALE = SIZE / CELL;
const FACE_CENTER_X = 256 * SCALE;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Landmark = [fromX: number, fromY: number, toX: number, toY: number];

const enum Pose {
  Rest, TieReach, TieGrip, TieRelease, GlassesChest, GlassesCollar, GlassesSeated, HandsLowering, Final, GlassesLow,
}

const restHands: [number, number][] = [[95, 540], [125, 527], [74, 514], [416, 540], [386, 527], [437, 514]];

// Knuckles, fingertips and cuffs in each 512px sprite cell, left hand then right hand.
const hands: Record<Pose, [number, number][]> = {
  [Pose.Rest]: restHands,
  [Pose.TieReach]: [[172, 416], [228, 373], [130, 467], [339, 426], [284, 383], [383, 469]],
  [Pose.TieGrip]: [[211, 409], [260, 361], [169, 456], [295, 455], [266, 420], [333, 482]],
  [Pose.TieRelease]: [[154, 459], [195, 426], [114, 487], [363, 461], [326, 427], [405, 487]],
  [Pose.GlassesChest]: [[133, 420], [182, 383], [99, 455], [374, 421], [330, 382], [407, 461]],
  [Pose.GlassesCollar]: [[116, 343], [193, 305], [113, 423], [386, 342], [321, 303], [404, 419]],
  [Pose.GlassesSeated]: [[127, 208], [181, 165], [114, 263], [383, 210], [330, 165], [400, 265]],
  [Pose.HandsLowering]: [[108, 299], [174, 262], [90, 365], [399, 295], [336, 260], [414, 366]],
  [Pose.Final]: restHands,
  [Pose.GlassesLow]: [[127, 215], [181, 173], [114, 265], [383, 217], [330, 173], [400, 267]],
};

// Each gesture finishes before the next one starts. The gaps hold the current pose.
const movements = [
  { to: Pose.TieRelease, start: 1350, end: 1810 },
  { to: Pose.TieReach, start: 1810, end: 2280 },
  { to: Pose.TieGrip, start: 2280, end: 2840 },
  { to: Pose.TieRelease, start: 2840, end: 3510 },
  { to: Pose.Rest, start: 3510, end: 4250 },
  { to: Pose.GlassesChest, start: 5150, end: 6030, glasses: true },
  { to: Pose.GlassesCollar, start: 6030, end: 6460, glasses: true },
  { to: Pose.GlassesLow, start: 6460, end: 7250, glasses: true },
  { to: Pose.GlassesSeated, start: 7250, end: 7880, glasses: true },
  { to: Pose.HandsLowering, start: 7880, end: 8710 },
  { to: Pose.Final, start: 8710, end: 9450 },
];

const glassesLift: Partial<Record<Pose, number>> = {
  [Pose.Rest]: -164,
  [Pose.GlassesChest]: 0,
  [Pose.GlassesCollar]: 41,
  [Pose.GlassesLow]: 187,
  [Pose.GlassesSeated]: 195,
};

const fixedLandmarks: Landmark[] = [
  [0, 0, 0, 0], [512, 0, 512, 0], [0, 512, 0, 512], [512, 512, 512, 512],
  [256, 70, 256, 70], [212, 166, 212, 166], [299, 166, 299, 166],
  [256, 190, 256, 190], [216, 225, 216, 225], [296, 225, 296, 225],
  [256, 245, 256, 245], [256, 283, 256, 283],
  [73, 324, 73, 324], [441, 324, 441, 324],
  [196, 320, 196, 320], [256, 324, 256, 324], [315, 320, 315, 320],
  [256, 388, 256, 388], [256, 448, 256, 448], [257, 502, 257, 502],
];

export const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (start: number, end: number, fraction: number) => start + (end - start) * fraction;
const smooth = (value: number) => {
  const fraction = clamp(value);
  return fraction * fraction * (3 - 2 * fraction);
};

function readPoses(sheet: HTMLImageElement) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.imageSmoothingEnabled = false;

  const cell = sheet.naturalWidth / 3;
  return Array.from({ length: 9 }, (_, index) => {
    context.drawImage(sheet, (index % 3) * cell, Math.floor(index / 3) * cell, cell, cell, 0, 0, SIZE, SIZE);
    const pixels = context.getImageData(0, 0, SIZE, SIZE).data;
    return Uint8Array.from({ length: SIZE * SIZE }, (_, pixel) => pixels[pixel * 4]);
  });
}

function motionGrid(landmarks: Landmark[], fraction: number) {
  const motion = new Float32Array(GRID_STRIDE * GRID_STRIDE * 2);

  for (let row = 0; row <= GRID; row++) {
    for (let col = 0; col <= GRID; col++) {
      let dx = 0;
      let dy = 0;
      let weights = 0;

      for (const [fromX, fromY, toX, toY] of landmarks) {
        const x = col * CELL / GRID - mix(fromX, toX, fraction);
        const y = row * CELL / GRID - mix(fromY, toY, fraction);
        const distanceSquared = 160 + x * x + y * y;
        const weight = 1 / (distanceSquared * distanceSquared);
        dx += (toX - fromX) * weight;
        dy += (toY - fromY) * weight;
        weights += weight;
      }

      const index = (row * GRID_STRIDE + col) * 2;
      motion[index] = dx * SCALE / weights;
      motion[index + 1] = dy * SCALE / weights;
    }
  }
  return motion;
}

function sample(pose: Uint8Array, x: number, y: number) {
  const col = Math.round(x);
  const row = Math.round(y);
  return col >= 0 && col < SIZE && row >= 0 && row < SIZE ? pose[row * SIZE + col] : 0;
}

function prepareGlasses(poses: Uint8Array[]) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) return null;

  // The lenses travel as a rigid layer while the hands and sleeves deform.
  const rims = new Path2D("M191 353 L231 353 L250 358 L268 358 L290 353 L334 353 L332 362 L327 364 L323 378 L315 386 L287 389 L276 384 L268 372 L264 363 L253 363 L245 379 L234 388 L210 388 L201 383 L197 370 L196 363 L190 361 Z");
  const moving = context.createImageData(SIZE, SIZE);
  const chest = poses[Pose.GlassesChest];

  for (let row = Math.floor(352 * SCALE); row <= Math.ceil(390 * SCALE); row++) {
    for (let col = Math.floor(189 * SCALE); col <= Math.ceil(335 * SCALE); col++) {
      if (!context.isPointInPath(rims, col / SCALE, row / SCALE)) continue;
      const source = row * SIZE + col;
      const offset = source * 4;
      const light = Math.max(0, Math.floor((chest[source] - 5) / 12) * 12);
      moving.data[offset] = moving.data[offset + 1] = moving.data[offset + 2] = light;
      moving.data[offset + 3] = 255;
    }
  }
  context.putImageData(moving, 0, 0);

  const bare = poses[Pose.TieReach];
  const rest = poses[Pose.Rest];
  const seated = poses[Pose.GlassesSeated];
  poses[Pose.GlassesLow] = seated.map((value, index) => {
    const x = (index % SIZE) / SCALE;
    const y = Math.floor(index / SIZE) / SCALE;
    const movement = (1 - smooth((Math.abs(y - 175) - 32) / 32)) * (1 - smooth((Math.abs(x - 256) - 150) / 24));
    if (movement === 0) return value;
    return sample(seated, index % SIZE, Math.floor(index / SIZE) - 8 * SCALE * movement);
  });

  const clean = new Map<Pose, Uint8Array>([[Pose.Rest, rest]]);
  for (const pose of [Pose.GlassesChest, Pose.GlassesCollar, Pose.GlassesLow, Pose.GlassesSeated]) {
    const lift = glassesLift[pose]!;
    const base = pose === Pose.GlassesChest || pose === Pose.GlassesCollar ? rest : bare;
    clean.set(pose, poses[pose].map((value, index) => {
      const x = (index % SIZE) / SCALE;
      const y = Math.floor(index / SIZE) / SCALE + lift;
      const horizontal = clamp((77 - Math.abs(x - 260)) / 8);
      const vertical = clamp((y - 340) / 9) * clamp((398 - y) / 8);
      return mix(value, base[index], horizontal * vertical);
    }));
  }
  return { canvas, clean };
}

const DISSOLVE_START = 10300;
export const BLOOM_START = 10520;
export const HERO_START = 10880;
export const END = 11960;

function faceWithGlasses(reference: Uint8Array, eyewear: Uint8Array) {
  return reference.map((light, index) => {
    const x = (index % SIZE) / SCALE;
    const y = Math.floor(index / SIZE) / SCALE;
    const width = clamp((79 - Math.abs(x - 256)) / 7);
    const height = clamp((y - 148) / 6) * clamp((215 - y) / 12);
    return mix(light, eyewear[index], width * height);
  });
}

export function createPortraitRenderer(canvas: HTMLCanvasElement, sheet: HTMLImageElement) {
  const context = canvas.getContext("2d");
  const poses = readPoses(sheet);
  if (!context || !poses) return null;
  const glasses = prepareGlasses(poses);
  if (!glasses) return null;
  const referenceFace = poses[Pose.TieReach];
  const wornFace = faceWithGlasses(referenceFace, poses[Pose.Final]);
  const lowFace = faceWithGlasses(referenceFace, poses[Pose.GlassesLow]);
  const faceForPose = (pose: Pose) => {
    if (pose === Pose.GlassesLow) return lowFace;
    if (pose >= Pose.GlassesSeated) return wornFace;
    return referenceFace;
  };

  const frame = context.createImageData(SIZE, SIZE);
  const pixels = frame.data;
  pixels.fill(255);

  const headLock = new Float32Array(SIZE * SIZE);
  const thresholds = new Float32Array(SIZE * SIZE);
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      const hash = Math.imul(row + 41, 1597334677) ^ Math.imul(col + 73, 3812015801);
      const noise = ((hash ^ (hash >>> 13)) >>> 0) / 4294967295;
      const distance = Math.hypot((col / SIZE - 0.5) * 1.1, (row / SIZE - 0.40) * 0.74);
      const index = row * SIZE + col;
      thresholds[index] = distance * 0.72 + noise * 0.53;
      // Keep the original head pixels registered while the hands move around them.
      const distanceFromCenter = Math.abs(col - FACE_CENTER_X) / SCALE;
      headLock[index] = clamp((96 - distanceFromCenter) / 22) * clamp((294 - row / SCALE) / 24);
    }
  }

  const particles: { row: number; col: number; light: number; scatter: number }[] = [];
  for (let row = 15; row < SIZE - 5; row += 4) {
    for (let col = 5; col < SIZE - 5; col += 4) {
      const index = row * SIZE + col;
      const light = poses[Pose.Final][index];
      const scatter = thresholds[index];
      if (light > 47 && scatter > 0.37) particles.push({ row, col, light, scatter });
    }
  }

  let previousStill = -1;
  return (time: number) => {
    const intervalIndex = movements.findIndex(({ end }) => time < end);
    const interval = movements[intervalIndex];
    const pose = intervalIndex === -1 ? Pose.Final : movements[intervalIndex - 1]?.to ?? Pose.Rest;
    const nextPose = interval?.to ?? pose;
    const t = interval ? clamp((time - interval.start) / (interval.end - interval.start)) : 0;
    // Carry velocity through intermediate poses. Ease only at the ends of a gesture.
    const movingIn = interval && movements[intervalIndex - 1]?.end === interval.start ? 1 : 0;
    const movingOut = interval && movements[intervalIndex + 1]?.start === interval.end ? 1 : 0;
    const progress = smooth(t) + t * (1 - t) * ((1 - t) * movingIn - t * movingOut);
    const reveal = smooth(time / 920);
    const dissolve = clamp((time - DISSOLVE_START) / 1160);
    const still = progress === 0 && reveal === 1 && dissolve === 0;
    if (still && previousStill === pose) return;
    previousStill = still ? pose : -1;

    const handLandmarks = hands[pose].map<Landmark>(([fromX, fromY], index) => {
      const [toX, toY] = hands[nextPose][index];
      return [fromX, fromY, toX, toY];
    });
    const flow = progress > 0 ? motionGrid([...handLandmarks, ...fixedLandmarks], progress) : null;
    const source = poses[pose];
    const target = poses[nextPose];
    const sourceFace = faceForPose(pose);
    const targetFace = faceForPose(nextPose);
    const cleanSource = interval?.glasses ? glasses.clean.get(pose) : undefined;
    const cleanTarget = interval?.glasses ? glasses.clean.get(nextPose) : undefined;
    const glassesOpacity = cleanSource && cleanTarget ? smooth(progress / 0.13) * smooth((1 - progress) / 0.13) : 0;
    const stride = SIZE / GRID;

    for (let row = 0; row < SIZE; row++) {
      const gridRow = Math.floor(row / stride);
      const v = row / stride - gridRow;
      const band = Math.floor(row / 4);
      const scan = dissolve > 0 && dissolve < 0.75 && (band + Math.floor(time / 42)) % 17 === 0;
      const shift = scan ? Math.round(Math.sin(band * 11.7) * 12 * Math.sin(dissolve * Math.PI)) : 0;

      for (let col = 0; col < SIZE; col++) {
        const index = row * SIZE + col;
        const threshold = thresholds[index];
        const opacity = clamp((reveal - threshold) * 11) * clamp((threshold - dissolve) * 13 + 1);
        if (opacity === 0) {
          pixels[index * 4 + 3] = 0;
          continue;
        }
        let light = shift ? sample(source, col + shift, row) : source[index];

        if (flow) {
          const gridCol = Math.floor(col / stride);
          const u = col / stride - gridCol;
          const top = (gridRow * GRID_STRIDE + gridCol) * 2;
          const bottom = top + GRID_STRIDE * 2;
          const dx = mix(mix(flow[top], flow[top + 2], u), mix(flow[bottom], flow[bottom + 2], u), v);
          const dy = mix(mix(flow[top + 1], flow[top + 3], u), mix(flow[bottom + 1], flow[bottom + 3], u), v);
          const fromX = col - dx * progress;
          const fromY = row - dy * progress;
          const toX = col + dx * (1 - progress);
          const toY = row + dy * (1 - progress);
          light = mix(sample(source, fromX, fromY), sample(target, toX, toY), progress);
          if (cleanSource && cleanTarget) {
            const cleanLight = mix(sample(cleanSource, fromX, fromY), sample(cleanTarget, toX, toY), progress);
            light = mix(light, cleanLight, glassesOpacity);
          }
        }

        if (headLock[index] > 0) {
          const face = shift ? sample(sourceFace, col + shift, row) : mix(sourceFace[index], targetFace[index], progress);
          light = mix(light, mix(face, referenceFace[index], glassesOpacity), headLock[index]);
        }
        const shadowDetail = Math.max(0, 9 - Math.abs(light - 42) * 0.25);
        const dither = BAYER[(row % 4) * 4 + col % 4] / 16;
        const level = Math.floor(Math.max(0, light + shadowDetail - 6) / 36 + dither);
        pixels[index * 4 + 3] = Math.min(255, level * 36) * opacity;
      }
    }

    context.putImageData(frame, 0, 0);

    if (glassesOpacity > 0) {
      const lift = mix(glassesLift[pose]!, glassesLift[nextPose]!, progress);
      context.globalAlpha = glassesOpacity;
      context.drawImage(glasses.canvas, 0, -Math.round(lift * SCALE));
      context.globalAlpha = 1;
    }

    if (dissolve === 0 || dissolve === 1) return;
    context.fillStyle = "#fff";
    for (const { row, col, light, scatter } of particles) {
      const travel = (dissolve - scatter * 0.68) * 2;
      if (travel <= 0 || travel >= 1) continue;
      context.globalAlpha = light / 365 * (1 - travel);
      context.fillRect(
        Math.round(col + (col - SIZE / 2) * travel * 0.44 + Math.sin(row) * travel * 15),
        Math.round(row - travel * (12 + scatter * 36)),
        light > 150 ? 2 : 1,
        1,
      );
    }
    context.globalAlpha = 1;
  };
}

export const PORTRAIT_SIZE = SIZE;
