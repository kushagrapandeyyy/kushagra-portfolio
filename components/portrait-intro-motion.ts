const SIZE = 256;
const STAGE = 320;
const SCALE = SIZE / STAGE;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

type Point = readonly [number, number];
type Hand = { wrist: Point; finger: Point; outline: string };

const hands = {
  low: [
    { wrist: [59, 310], finger: [119, 272], outline: "M45 320 49 307 58 290 67 272 75 263 87 257 101 254 113 257 124 263 129 271 126 276 128 282 123 285 124 291 119 293 112 285 102 284 93 289 86 303 73 320Z" },
    { wrist: [260, 310], finger: [204, 272], outline: "M245 320 237 306 229 292 220 289 208 294 203 292 203 287 198 286 198 281 194 277 196 268 208 261 221 258 236 261 248 270 256 281 260 297 272 311 272 320Z" },
  ],
  chest: [
    { wrist: [73, 276], finger: [115, 225], outline: "M55 283 60 267 64 261 65 237 67 227 76 217 88 209 100 205 111 206 122 212 126 218 124 222 119 222 122 226 119 231 111 228 103 230 101 245 96 257 85 271 87 280 76 294 68 291Z" },
    { wrist: [250, 277], finger: [206, 225], outline: "M244 294 233 280 234 272 225 262 219 245 218 233 211 228 204 232 200 229 202 222 197 220 198 214 208 207 221 205 235 210 247 220 254 231 256 249 257 263 266 280 259 290Z" },
  ],
  collar: [
    { wrist: [73, 258], finger: [114, 201], outline: "M59 265 65 250 65 223 69 203 78 192 90 186 104 182 116 184 124 191 123 196 117 196 122 201 117 205 112 202 105 203 102 215 97 228 86 246 83 257 87 264 78 279 68 276Z" },
    { wrist: [248, 258], finger: [205, 201], outline: "M244 280 234 266 235 258 229 248 219 231 213 213 214 207 207 203 201 207 196 201 200 196 195 194 197 189 207 184 221 183 236 189 248 198 255 213 256 239 256 248 264 264 258 274Z" },
  ],
  temples: [
    { wrist: [72, 164], finger: [111, 108], outline: "M56 169 62 156 61 132 63 118 73 106 88 98 104 95 116 98 119 103 114 106 118 110 113 115 108 111 104 114 101 126 96 140 86 151 83 164 87 169 81 182 67 177Z" },
    { wrist: [245, 164], finger: [207, 108], outline: "M234 182 228 170 232 165 229 152 219 142 213 130 212 119 208 114 202 116 198 111 203 107 199 104 202 99 214 95 228 97 243 106 252 117 256 130 254 155 261 170 250 177Z" },
  ],
  open: [
    { wrist: [60, 230], finger: [102, 172], outline: "M43 239 50 224 50 201 52 183 60 171 71 163 84 158 96 158 108 164 111 170 106 174 108 180 101 184 103 189 99 194 92 187 86 187 83 199 78 214 73 225 75 237 67 251 54 247Z" },
    { wrist: [257, 230], finger: [217, 171], outline: "M250 252 242 239 245 229 238 217 234 202 230 192 225 186 216 190 212 186 216 180 210 178 213 172 209 169 210 163 221 156 235 155 249 160 260 170 266 183 267 207 266 221 274 239 265 248Z" },
  ],
  reach: [
    { wrist: [83, 285], finger: [144, 238], outline: "M68 287 73 275 79 254 83 240 93 232 113 225 129 223 141 227 151 233 151 239 146 241 147 247 142 251 144 255 139 260 133 255 125 253 119 263 110 275 97 288 99 294 91 308 80 303Z" },
    { wrist: [241, 288], finger: [180, 241], outline: "M234 312 226 301 228 295 215 285 207 269 201 259 191 253 184 259 179 256 180 250 175 249 174 244 171 241 174 235 185 230 201 228 219 231 230 239 237 252 242 270 250 279 255 288 245 306Z" },
  ],
  pinch: [
    { wrist: [111, 274], finger: [163, 227], outline: "M95 270 100 259 107 246 117 234 125 225 135 221 150 215 164 216 174 222 174 227 169 229 172 234 168 238 171 242 167 247 168 253 162 258 150 260 135 272 124 280 125 287 117 302 106 290Z" },
    { wrist: [208, 296], finger: [168, 263], outline: "M207 315 195 311 181 307 169 302 161 294 158 286 160 280 157 275 159 270 157 265 159 259 166 255 178 253 189 257 196 263 203 274 213 285 220 289 227 300 219 315Z" },
  ],
} satisfies Record<string, readonly [Hand, Hand]>;

type HandPose = keyof typeof hands;
type Grip = readonly [HandPose, wristX: number, wristY: number, fingerX: number, fingerY: number];
type Beat = {
  time: number;
  left: Grip;
  right: Grip;
  glasses: readonly [x: number, y: number, angle: number];
  knot: readonly [x: number, y: number];
};

const levelKnot = [0, 0] as const;
const wornGlasses = [159, 109, 0] as const;

// The wrists and fingertips follow separate curves, so the wrists turn as the grip changes.
// The two sides pass the same beats at slightly different heights and angles.
const beats: Beat[] = [
  { time: 0, left: ["low", 49, 365, 91, 331], right: ["low", 269, 367, 225, 337], glasses: [160, 312, -4], knot: levelKnot },
  { time: 380, left: ["low", 59, 351, 104, 315], right: ["low", 264, 357, 212, 321], glasses: [160, 312, -4], knot: levelKnot },
  { time: 730, left: ["chest", 69, 350, 115, 309], right: ["chest", 252, 356, 207, 311], glasses: [160, 312, -4], knot: levelKnot },
  { time: 1040, left: ["chest", 72, 333, 115, 280], right: ["chest", 250, 337, 205, 280], glasses: [160, 282, -2], knot: levelKnot },
  { time: 1440, left: ["chest", 73, 279, 115, 223], right: ["chest", 250, 278, 206, 223], glasses: [160, 224, 1], knot: levelKnot },
  { time: 1760, left: ["collar", 73, 258, 114, 200], right: ["collar", 248, 258, 205, 201], glasses: [160, 201, 1], knot: levelKnot },
  { time: 2280, left: ["temples", 69, 176, 112, 117], right: ["temples", 250, 175, 209, 117], glasses: [160, 118, -1], knot: levelKnot },
  { time: 2520, left: ["temples", 72, 163, 111, 108], right: ["temples", 245, 165, 207, 109], glasses: wornGlasses, knot: levelKnot },
  { time: 2690, left: ["temples", 70, 162, 112, 107], right: ["temples", 247, 162, 205, 106], glasses: [159, 107, -0.8], knot: levelKnot },
  { time: 2850, left: ["temples", 69, 168, 109, 111], right: ["temples", 249, 171, 210, 112], glasses: wornGlasses, knot: levelKnot },
  { time: 3220, left: ["open", 58, 226, 103, 167], right: ["open", 259, 229, 219, 175], glasses: wornGlasses, knot: levelKnot },
  { time: 3690, left: ["low", 57, 319, 105, 270], right: ["low", 266, 324, 218, 277], glasses: wornGlasses, knot: levelKnot },
  { time: 4050, left: ["low", 66, 349, 115, 305], right: ["low", 256, 356, 205, 312], glasses: wornGlasses, knot: levelKnot },
  { time: 4490, left: ["reach", 84, 280, 146, 237], right: ["reach", 242, 287, 180, 244], glasses: wornGlasses, knot: levelKnot },
  { time: 4750, left: ["pinch", 108, 270, 160, 221], right: ["pinch", 209, 295, 172, 259], glasses: wornGlasses, knot: [-1.5, 2] },
  { time: 5030, left: ["pinch", 110, 265, 161, 216], right: ["pinch", 209, 299, 173, 260], glasses: wornGlasses, knot: [0.5, -3] },
  { time: 5250, left: ["pinch", 103, 274, 155, 225], right: ["pinch", 216, 304, 177, 266], glasses: wornGlasses, knot: levelKnot },
  { time: 5580, left: ["reach", 83, 297, 142, 249], right: ["reach", 237, 309, 187, 264], glasses: wornGlasses, knot: levelKnot },
  { time: 6040, left: ["low", 57, 337, 107, 293], right: ["low", 263, 340, 214, 300], glasses: wornGlasses, knot: levelKnot },
  { time: 6620, left: ["low", 52, 391, 91, 343], right: ["low", 269, 393, 229, 348], glasses: wornGlasses, knot: levelKnot },
];

const DISSOLVE_START = 7620;
export const BLOOM_START = 7840;
export const HERO_START = 8200;
export const END = 9280;
export const PORTRAIT_SIZE = SIZE;

export const clamp = (value: number) => Math.max(0, Math.min(1, value));
const mix = (a: number, b: number, fraction: number) => a + (b - a) * fraction;
const smooth = (value: number) => {
  const fraction = clamp(value);
  return fraction * fraction * (3 - 2 * fraction);
};

function curve(index: number, fraction: number, value: (beat: Beat) => number) {
  const from = beats[index];
  const to = beats[index + 1];
  const span = to.time - from.time;
  const a = value(from);
  const b = value(to);
  const speed = (b - a) / span;
  const previous = beats[index - 1];
  const next = beats[index + 2];
  // Use the same slope on both sides of each beat and ease through directional changes.
  const tangent = (incoming: number, outgoing: number) => (
    incoming * outgoing > 0 ? 2 * incoming * outgoing / (incoming + outgoing) : 0
  );
  const entry = previous ? tangent((a - value(previous)) / (from.time - previous.time), speed) : 0;
  const exit = next ? tangent(speed, (value(next) - b) / (next.time - to.time)) : 0;
  return mix(a, b, smooth(fraction)) + fraction * (1 - fraction) * span
    * ((1 - fraction) * entry - fraction * exit);
}

function layer(width: number, height = width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: true });
}

const cells: Record<HandPose, number> = { low: 3, chest: 4, collar: 5, temples: 6, open: 7, reach: 1, pinch: 2 };

function drawCell(context: CanvasRenderingContext2D, sheet: HTMLImageElement, index: number) {
  const cell = sheet.naturalWidth / 3;
  context.drawImage(sheet, index % 3 * cell, Math.floor(index / 3) * cell, cell, cell, 0, 0, STAGE, STAGE);
}

function prepareLayers(sheet: HTMLImageElement) {
  const body = layer(STAGE);
  const eyewear = layer(STAGE);
  const fabric = layer(24, 26);
  if (!body || !eyewear || !fabric) return null;
  drawCell(body, sheet, 0);
  fabric.drawImage(body.canvas, 38, 247, 24, 26, 0, 0, 24, 26);
  eyewear.clip(new Path2D("M114 98 123 96 143 97 155 100 166 100 178 97 196 97 205 99 206 105 202 107 200 115 195 121 187 124 176 124 169 121 163 111 161 106 157 106 153 113 149 120 143 124 131 125 122 122 118 116 116 105 113 104Z"));
  drawCell(eyewear, sheet, 8);

  const handLayers = new Map<Hand, HTMLCanvasElement>();
  for (const pose of Object.keys(cells) as HandPose[]) {
    for (const hand of hands[pose]) {
      const context = layer(STAGE);
      if (!context) return null;
      context.clip(new Path2D(hand.outline));
      drawCell(context, sheet, cells[pose]);
      handLayers.set(hand, context.canvas);
    }
  }

  return { body: body.canvas, eyewear: eyewear.canvas, fabric: fabric.canvas, handLayers };
}

function drawHand(context: CanvasRenderingContext2D, image: HTMLCanvasElement, hand: Hand, wrist: Point, finger: Point, opacity: number) {
  if (opacity === 0) return;
  const dx = hand.finger[0] - hand.wrist[0];
  const dy = hand.finger[1] - hand.wrist[1];
  const x = finger[0] - wrist[0];
  const y = finger[1] - wrist[1];
  context.save();
  context.globalAlpha = opacity;
  context.translate(...wrist);
  context.rotate(Math.atan2(y, x));
  context.scale(Math.max(0.75, Math.min(1.17, Math.hypot(x, y) / Math.hypot(dx, dy))), 1);
  context.rotate(-Math.atan2(dy, dx));
  context.drawImage(image, -hand.wrist[0], -hand.wrist[1]);
  context.restore();
}

function drawSleeve(context: CanvasRenderingContext2D, wrist: Point, side: number, sway: number, fabric: CanvasPattern | null) {
  const [x, y] = wrist;
  const elbowX = mix(side === 0 ? 65 : 254, side === 0 ? 32 : 288, smooth((303 - y) / 145)) + sway;
  const elbowY = Math.min(350, Math.max(239, y + 73));
  const length = Math.hypot(elbowX - x, elbowY - y);
  const normalX = (elbowY - y) / length;
  const normalY = (x - elbowX) / length;
  const edgeX = x + (elbowX - x) * 0.11;
  const edgeY = y + (elbowY - y) * 0.11;

  const shade = context.createLinearGradient(elbowX - 15, elbowY, elbowX + 23, elbowY + 3);
  shade.addColorStop(0, "#090909");
  shade.addColorStop(side === 0 ? 0.58 : 0.31, "#222222");
  shade.addColorStop(1, "#0a0a0a");
  context.fillStyle = shade;
  context.beginPath();
  context.moveTo(edgeX - normalX * 12, edgeY - normalY * 12);
  context.quadraticCurveTo(elbowX - 20, elbowY - 28, elbowX - 22, elbowY);
  context.quadraticCurveTo(elbowX - 25, elbowY + 58, elbowX - 32, 345);
  context.lineTo(elbowX + 32, 345);
  context.quadraticCurveTo(elbowX + 27, elbowY + 52, elbowX + 22, elbowY);
  context.quadraticCurveTo(elbowX + 17, elbowY - 32, edgeX + normalX * 12, edgeY + normalY * 12);
  context.closePath();
  context.fill();
  if (fabric) {
    context.globalAlpha = 0.3;
    context.fillStyle = fabric;
    context.fill();
    context.globalAlpha = 1;
  }
}

function drawBody(context: CanvasRenderingContext2D, body: HTMLCanvasElement, sway: number, chin: number, shoulders: number, knot: Point) {
  // Pin the collar and lapels while the fingers draw the knot up.
  const knotWeight = (y: number) => smooth((y - 198) / 15) * smooth((273 - y) / 48);
  const headWeight = (y: number) => smooth((199 - y) / 48);
  const rowY = (y: number) => y - chin * headWeight(y)
    - shoulders * smooth((y - 169) / 56) * smooth((STAGE - y) / 92);
  for (let y = 0; y < STAGE; y += 4) {
    const shift = sway * smooth((STAGE - y) / 114);
    const y0 = rowY(y);
    const y1 = rowY(y + 4);
    const weight = knotWeight(y + 2);
    if ((knot[0] || knot[1]) && weight > 0) {
      context.drawImage(body, 0, y, 127, 4, shift, y0, 127, y1 - y0 + 0.4);
      context.drawImage(body, 194, y, 126, 4, 194 + shift, y0, 126, y1 - y0 + 0.4);
      for (let x = 127; x < 194; x++) {
        const pull = weight * smooth((33 - Math.abs(x - 160)) / 14);
        context.drawImage(body, x - knot[0] * pull, y - knot[1] * pull, 1, 4, x + shift, y0, 1.35, y1 - y0 + 0.4);
      }
    } else {
      context.drawImage(body, 0, y, STAGE, 4, shift, y0, STAGE, y1 - y0 + 0.4);
    }
  }
}

export function createPortraitRenderer(canvas: HTMLCanvasElement, sheet: HTMLImageElement) {
  const output = canvas.getContext("2d");
  const stage = layer(SIZE);
  const handBlend = layer(SIZE);
  const art = prepareLayers(sheet);
  if (!output || !stage || !handBlend || !art) return null;
  const sleeveFabric = stage.createPattern(art.fabric, "repeat");

  const frame = output.createImageData(SIZE, SIZE);
  frame.data.fill(255);
  const thresholds = Float32Array.from({ length: SIZE * SIZE }, (_, index) => {
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    const hash = Math.imul(row + 41, 1597334677) ^ Math.imul(col + 73, 3812015801);
    const noise = ((hash ^ (hash >>> 13)) >>> 0) / 4294967295;
    return Math.hypot((col / SIZE - 0.5) * 1.1, (row / SIZE - 0.4) * 0.74) * 0.72 + noise * 0.53;
  });

  return (time: number) => {
    const nextBeat = beats.findIndex((beat, i) => i > 0 && time < beat.time);
    const segment = nextBeat < 0 ? beats.length - 2 : nextBeat - 1;
    const from = beats[segment];
    const to = beats[segment + 1];
    const fraction = clamp((time - from.time) / (to.time - from.time));
    const at = (read: (beat: Beat) => number) => curve(segment, fraction, read);
    const sway = 1.2 * Math.sin(time / 790) * (1 - smooth((time - 5700) / 1220));
    const chin = -1.4 * smooth((time - 500) / 1000) * (1 - smooth((time - 1550) / 900))
      + 2.4 * smooth((time - 5800) / 1050) + 0.42 * Math.sin(time / 475);
    const breath = 0.55 * Math.sin(time / 550);

    const arms = (["left", "right"] as const).map((side, i) => {
      const wrist: Point = [at(beat => beat[side][1]) + sway, at(beat => beat[side][2])];
      const finger: Point = [at(beat => beat[side][3]) + sway, at(beat => beat[side][4]) - chin * smooth((190 - wrist[1]) / 36)];
      return { side, wrist, finger, i };
    });
    const shoulders = arms.reduce((rise, { wrist }) => rise + 1.45 * smooth((321 - wrist[1]) / 150), 0);
    stage.setTransform(1, 0, 0, 1, 0, 0);
    stage.clearRect(0, 0, SIZE, SIZE);
    stage.setTransform(SCALE, 0, 0, SCALE, 0, breath * SCALE);
    drawBody(stage, art.body, sway, chin, shoulders, [at(beat => beat.knot[0]), at(beat => beat.knot[1])]);
    for (const { wrist, i } of arms) drawSleeve(stage, wrist, i, sway, sleeveFabric);

    const x = at(beat => beat.glasses[0]);
    const y = at(beat => beat.glasses[1]);
    const followsHead = smooth((157 - y) / 42);
    stage.save();
    stage.translate(x + sway, y - chin * followsHead);
    stage.rotate(at(beat => beat.glasses[2]) * Math.PI / 180);
    stage.drawImage(art.eyewear, -159, -109);
    stage.restore();

    for (const { side, wrist, finger, i } of arms) {
      const first = hands[from[side][0]][i];
      const second = hands[to[side][0]][i];
      const blend = first === second ? 0 : smooth((fraction - 0.12) / 0.76);
      if (blend === 0 || blend === 1) {
        const hand = blend === 0 ? first : second;
        drawHand(stage, art.handLayers.get(hand)!, hand, wrist, finger, 1);
        continue;
      }
      // Blend overlapping silhouettes before compositing them over the glasses and suit.
      handBlend.setTransform(1, 0, 0, 1, 0, 0);
      handBlend.clearRect(0, 0, SIZE, SIZE);
      handBlend.setTransform(SCALE, 0, 0, SCALE, 0, breath * SCALE);
      handBlend.globalCompositeOperation = "lighter";
      drawHand(handBlend, art.handLayers.get(first)!, first, wrist, finger, 1 - blend);
      drawHand(handBlend, art.handLayers.get(second)!, second, wrist, finger, blend);
      stage.save();
      stage.setTransform(1, 0, 0, 1, 0, 0);
      stage.drawImage(handBlend.canvas, 0, 0);
      stage.restore();
    }

    const dissolve = clamp((time - DISSOLVE_START) / 1160);
    const reveal = smooth(time / 480);
    const source = stage.getImageData(0, 0, SIZE, SIZE).data;
    for (let i = 0; i < thresholds.length; i++) {
      const row = Math.floor(i / SIZE);
      const col = i % SIZE;
      const opacity = clamp((reveal - thresholds[i]) * 11) * clamp((thresholds[i] - dissolve) * 13 + 1)
        * smooth((SIZE - row) / 13);
      const light = source[i * 4] * source[i * 4 + 3] / 255;
      const shadow = Math.max(0, 9 - Math.abs(light - 42) * 0.25);
      const dither = BAYER[(row % 4) * 4 + col % 4] / 16;
      const level = Math.floor(Math.max(0, light + shadow - 6) / 36 + dither);
      frame.data[i * 4 + 3] = Math.min(255, level * 36) * opacity;
    }
    output.putImageData(frame, 0, 0);
  };
}
