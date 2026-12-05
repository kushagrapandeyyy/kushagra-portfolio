import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGBAFormat, UnsignedByteType } from "three";

const columns = 96;
const rows = 48;
const step = 1 / 90;
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

export const surfaceSampling = /* glsl */ `
  uniform sampler2D uField;
  uniform vec2 uSlope;
  float wave(vec2 uv) {
    vec2 packed = texture2D(uField, clamp(uv, 0.0, 1.0)).rg;
    return dot(packed, vec2(65280.0, 255.0)) * (3.0 / 65535.0) - 1.5;
  }
  float surface(vec2 uv, float t) {
    float calm = sin(uv.x * 10.0 + uv.y * 5.0 + t * 1.28) * .036
      + sin(uv.x * -23.0 + uv.y * 12.0 + t * 1.94) * .017;
    float displacement = wave(uv) + dot(uv - .5, uSlope) + calm;
    // Compress the highest crests as they approach the top of the tank.
    return displacement > .32 ? .32 + .245 * (1.0 - exp(-4.1*(displacement-.32))) : displacement;
  }
`;

export function createWaves() {
  let previous = new Float32Array(columns * rows);
  let current = new Float32Array(previous.length);
  const pixels = new Uint8Array(current.length * 4);
  const texture = new DataTexture(pixels, columns, rows, RGBAFormat, UnsignedByteType);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  const slope = [0, 0];
  const velocity = [0, 0];
  const tilt = [0, 0];
  let accumulator = 0;

  function upload() {
    for (let i = 0; i < current.length; i++) {
      const packed = Math.round((clamp(current[i], -1.5, 1.5) + 1.5) * (65535 / 3));
      pixels[i * 4] = packed >> 8;
      pixels[i * 4 + 1] = packed & 255;
    }
    texture.needsUpdate = true;
  }

  function impulse(u: number, v: number, strength: number, radius: number) {
    const x = clamp(u, 0, 1) * (columns - 1);
    const y = clamp(v, 0, 1) * (rows - 1);
    for (let k = Math.max(0, Math.floor(y - radius)); k <= Math.min(rows - 1, y + radius); k++) {
      for (let j = Math.max(0, Math.floor(x - radius)); j <= Math.min(columns - 1, x + radius); j++) {
        const distance = Math.hypot(j - x, k - y) / radius;
        if (distance < 1) {
          const index = k * columns + j;
          const crest = Math.cos(distance * Math.PI * 1.36) * (1 - distance);
          previous[index] -= strength * crest;
        }
      }
    }
  }

  function update(dt: number) {
    accumulator += Math.min(dt, .043);
    while (accumulator >= step) {
      for (let y = 0; y < rows; y++) {
        const up = Math.max(0, y - 1) * columns;
        const down = Math.min(rows - 1, y + 1) * columns;
        const row = y * columns;
        for (let x = 0; x < columns; x++) {
          const i = row + x;
          const h = current[i];
          const across = current[row + Math.max(0, x - 1)] + current[row + Math.min(columns - 1, x + 1)] - 2 * h;
          const depth = current[up + x] + current[down + x] - 2 * h;
          previous[i] = clamp(h + (h - previous[i]) * .978 + .16 * across + .27 * depth - h * .0018, -.95, .95);
        }
      }
      [current, previous] = [previous, current];
      for (let axis = 0; axis < 2; axis++) {
        velocity[axis] += ((tilt[axis] - slope[axis]) * 14 - velocity[axis] * 1.95) * step;
        slope[axis] += velocity[axis] * step;
        if (Math.abs(slope[axis]) > 1.75) {
          slope[axis] = clamp(slope[axis], -1.75, 1.75);
          velocity[axis] *= -.24;
        }
      }
      accumulator -= step;
    }
    upload();
  }

  function sample(u: number, v: number) {
    const x = clamp(u, 0, 1) * (columns - 1);
    const y = clamp(v, 0, 1) * (rows - 1);
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const right = Math.min(ix + 1, columns - 1);
    const down = Math.min(iy + 1, rows - 1);
    const top = current[iy * columns + ix] * (1 - x + ix) + current[iy * columns + right] * (x - ix);
    const bottom = current[down * columns + ix] * (1 - x + ix) + current[down * columns + right] * (x - ix);
    return top * (1 - y + iy) + bottom * (y - iy) + (u - .5) * slope[0] + (v - .5) * slope[1];
  }

  upload();
  return { texture, slope, velocity, tilt, impulse, update, sample };
}
