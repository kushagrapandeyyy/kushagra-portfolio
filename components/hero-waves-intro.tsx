"use client";

import { useEffect, useRef, useState } from "react";
import ShapeWaves, { drawShapeWavesText, getTypingCellSize } from "./herowaves";

const NAME = "kushagra pandey";
const FULL_TAG = `</${NAME}>`;
const BACKGROUND = "#120f17";
const REVEAL_SECONDS = 1.6;
const LETTER_MS = 90;
const HOLD_MS = 550;
const EXIT_MS = 450;

function FallbackWaves({ text, layoutText }: { text: string; layoutText?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !context) return;

    function draw(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      const size = layoutText ? getTypingCellSize(width / dpr, 10) : 10;
      const cols = Math.max(1, Math.round(width / (size * dpr)));
      const cell = width / cols;
      const rows = Math.floor(height / cell);
      const top = (height - rows * cell) / 2;
      const radius = cell * 0.375;

      context.fillStyle = "#fff";
      drawShapeWavesText(context, width, height, text, layoutText);
      const mask = context.getImageData(0, 0, width, height).data;
      context.clearRect(0, 0, width, height);
      context.fillStyle = "#929292";

      for (let row = 0; row < rows; row++) {
        const y = top + (row + 0.5) * cell;
        for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * cell;
          if (mask[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] > 127) continue;

          const distance = Math.hypot(x / width - 0.5, y / height - 0.5);
          context.globalAlpha = 1 - Math.min(1, Math.max(0, (distance - 0.34) / 0.37));
          const wave = Math.sin(col * 0.13 + 2 * Math.sin(row * 0.12)) + Math.cos(row * 0.17 + col * 0.06);
          if (wave > 0.5) {
            context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
          } else {
            context.beginPath();
            if (wave < -0.5) {
              context.moveTo(x, y - radius);
              context.lineTo(x + radius, y + radius);
              context.lineTo(x - radius, y + radius);
              context.closePath();
            } else {
              context.arc(x, y, radius, 0, Math.PI * 2);
            }
            context.fill();
          }
        }
      }
    }

    const redraw = () => draw(canvas, context);
    const resizeObserver = new ResizeObserver(redraw);
    resizeObserver.observe(canvas);
    redraw();
    return () => resizeObserver.disconnect();
  }, [text, layoutText]);

  return <canvas ref={canvasRef} className="hero-waves-intro__fallback" />;
}

export default function HeroWavesIntro() {
  const [renderer, setRenderer] = useState<"loading" | "gpu" | "fallback">("loading");
  const [letters, setLetters] = useState(0);
  const [phase, setPhase] = useState<"playing" | "leaving" | "done">("playing");

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const skipIfReduced = () => {
      if (reducedMotion.matches) setPhase("done");
    };
    const skipOnKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab") setPhase("done");
    };
    skipIfReduced();
    reducedMotion.addEventListener("change", skipIfReduced);
    window.addEventListener("keydown", skipOnKey);
    return () => {
      reducedMotion.removeEventListener("change", skipIfReduced);
      window.removeEventListener("keydown", skipOnKey);
    };
  }, []);

  useEffect(() => {
    if (phase === "done" || renderer !== "loading") return;
    const timeout = window.setTimeout(() => setRenderer("fallback"), 2000);
    return () => window.clearTimeout(timeout);
  }, [phase, renderer]);

  const visualReady = renderer !== "loading";
  useEffect(() => {
    if (phase === "done" || !visualReady) return;

    let advance: () => void;
    let delay: number;
    if (phase === "leaving") {
      advance = () => setPhase("done");
      delay = EXIT_MS;
    } else if (letters === NAME.length) {
      advance = () => setPhase("leaving");
      delay = HOLD_MS;
    } else {
      advance = () => setLetters(letters + 1);
      delay = letters === 0 ? REVEAL_SECONDS * 1000 : LETTER_MS;
    }

    const timeout = window.setTimeout(advance, delay);
    return () => window.clearTimeout(timeout);
  }, [letters, phase, visualReady]);

  if (phase === "done") return null;

  const tag = `</${NAME.slice(0, letters)}>`;
  const layoutText = letters > 0 ? FULL_TAG : undefined;

  return (
    <div className="hero-waves-intro" data-phase={phase} aria-hidden="true">
      <div className="hero-waves-intro__frame">
        {renderer === "fallback" ? (
          <FallbackWaves text={tag} layoutText={layoutText} />
        ) : (
          <ShapeWaves
            text={tag}
            layoutText={layoutText}
            backgroundColor={BACKGROUND}
            introDuration={REVEAL_SECONDS}
            onReady={() => setRenderer(current => current === "loading" ? "gpu" : current)}
            onError={() => setRenderer("fallback")}
          />
        )}
      </div>
    </div>
  );
}
