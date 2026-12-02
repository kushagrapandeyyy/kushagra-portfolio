"use client";

import { useEffect, useRef, useState } from "react";
import { BLOOM_START, END, HERO_START, PORTRAIT_SIZE, clamp, createPortraitRenderer } from "./portrait-intro-motion";
import "./portrait-intro.css";

const TITLE = "</kushagra pandey>";
const TYPE_START = 240;
const LETTER_TIME = 66;
const TITLE_HOLD = 160;
const TITLE_SLIDE = 680;
const PORTRAIT_DELAY = TITLE_SLIDE + 100;
const ASSET_GRACE = 650;

export default function PortraitIntro() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const overlay = overlayRef.current;
    const canvas = canvasRef.current;
    const title = titleRef.current;
    if (!overlay || !canvas || !title) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reducedMotion.matches || getComputedStyle(overlay).visibility === "hidden") {
      setDone(true);
      return;
    }
    overlay.dataset.running = "";

    let animation = 0;
    let draw: ReturnType<typeof createPortraitRenderer> = null;
    let assetFailed = false;
    let titleCompletedAt: number | undefined;
    let slideStartedAt: number | undefined;
    let portraitStartedAt: number | undefined;
    let fallbackStartedAt: number | undefined;
    let previousLength = 0;
    const startedAt = performance.now();
    const sheet = new Image();
    sheet.onload = () => {
      draw = createPortraitRenderer(canvas, sheet);
      assetFailed = draw === null;
    };
    sheet.onerror = () => { assetFailed = true; };
    sheet.src = "/intro-portrait-sequence.webp";

    function finish() {
      cancelAnimationFrame(animation);
      setDone(true);
    }

    function advance(now: number) {
      if (!overlay || !title) return;
      const time = now - startedAt;
      const length = Math.min(TITLE.length, Math.max(0, Math.floor((time - TYPE_START) / LETTER_TIME) + 1));
      if (length !== previousLength) {
        title.textContent = TITLE.slice(0, length);
        previousLength = length;
        if (length === TITLE.length) titleCompletedAt = now;
      }

      if (titleCompletedAt !== undefined && now - titleCompletedAt >= TITLE_HOLD && slideStartedAt === undefined) {
        overlay.style.setProperty("--intro-title-slide", `${TITLE_SLIDE}ms`);
        overlay.dataset.settled = "";
        slideStartedAt = now;
      }

      if (slideStartedAt !== undefined && now - slideStartedAt >= PORTRAIT_DELAY) {
        if (draw && fallbackStartedAt === undefined) {
          portraitStartedAt ??= now;
          const sceneTime = now - portraitStartedAt;
          draw(sceneTime);

          if (sceneTime >= BLOOM_START) {
            const bloom = clamp((sceneTime - BLOOM_START) / 700);
            overlay.style.setProperty("--intro-bloom", String(bloom * bloom));
          }
          if (sceneTime >= HERO_START) {
            overlay.dataset.phase = "handoff";
            const fade = clamp((sceneTime - HERO_START) / (END - HERO_START));
            overlay.style.opacity = String(1 - fade * fade * (3 - 2 * fade));
          }
          if (sceneTime >= END) return finish();
        } else if (assetFailed || now - slideStartedAt >= PORTRAIT_DELAY + ASSET_GRACE) {
          fallbackStartedAt ??= now;
          overlay.dataset.phase = "handoff";
          const fade = clamp((now - fallbackStartedAt) / 550);
          overlay.style.opacity = String(1 - fade);
          if (fade === 1) return finish();
        }
      }

      animation = requestAnimationFrame(advance);
    }

    const skipOnKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab") finish();
    };
    const skipIfReduced = () => {
      if (reducedMotion.matches) finish();
    };

    reducedMotion.addEventListener("change", skipIfReduced);
    window.addEventListener("keydown", skipOnKey);
    animation = requestAnimationFrame(advance);

    return () => {
      cancelAnimationFrame(animation);
      delete overlay.dataset.running;
      sheet.onload = sheet.onerror = null;
      reducedMotion.removeEventListener("change", skipIfReduced);
      window.removeEventListener("keydown", skipOnKey);
    };
  }, []);

  if (done) return null;

  return (
    <div ref={overlayRef} className="portrait-intro" data-phase="playing" aria-hidden="true">
      <div className="portrait-intro__matrix" />
      <div className="portrait-intro__stage">
        <canvas ref={canvasRef} className="portrait-intro__canvas" width={PORTRAIT_SIZE} height={PORTRAIT_SIZE} />
      </div>
      <div className="portrait-intro__title">
        <span ref={titleRef} />
      </div>
    </div>
  );
}
