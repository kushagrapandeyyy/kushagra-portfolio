"use client";

import { useEffect, useRef, useState } from "react";
import { renderPortraitVideo } from "./portrait-intro-video";
import "./portrait-intro.css";

const TITLE = "</kushagra pandey>";
const VIDEO_SRC = "/daredevil-hero-optimized.mp4";
const TYPE_START = 240;
const LETTER_TIME = 66;
const TITLE_HOLD = 160;
const TITLE_SLIDE = 680;
const VIDEO_START_LIMIT = 2000;
const VIDEO_PLAY_LIMIT = 12000;
const FADE_TIME = 550;

export default function PortraitIntro() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const overlay = overlayRef.current;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const title = titleRef.current;
    if (done || !overlay || !video || !canvas || !title) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (reducedMotion.matches || getComputedStyle(overlay).visibility === "hidden") {
      setDone(true);
      return;
    }

    overlay.dataset.running = "";
    overlay.style.setProperty("--intro-title-slide", `${TITLE_SLIDE}ms`);
    overlay.style.setProperty("--intro-fade", `${FADE_TIME}ms`);

    let sequenceTimer = 0;
    let playbackTimer = 0;
    let stallTimer = 0;
    let letters = 0;
    let playbackStarted = false;
    let leaving = false;
    let stopRendering: (() => void) | undefined;

    const finish = () => setDone(true);

    const handoff = () => {
      if (leaving) return;
      leaving = true;
      window.clearTimeout(playbackTimer);
      window.clearTimeout(stallTimer);
      video.pause();
      overlay.dataset.phase = "handoff";
      sequenceTimer = window.setTimeout(finish, FADE_TIME);
    };

    const showVideo = () => {
      window.clearTimeout(stallTimer);
      if (leaving || playbackStarted) return;
      playbackStarted = true;
      stopRendering = renderPortraitVideo(canvas, video, () => {
        delete overlay.dataset.videoComposited;
      });
      if (stopRendering) overlay.dataset.videoComposited = "";
      overlay.dataset.videoPlaying = "";
      window.clearTimeout(playbackTimer);
      playbackTimer = window.setTimeout(handoff, VIDEO_PLAY_LIMIT);
    };

    const waitForVideo = () => {
      if (!playbackStarted || leaving) return;
      window.clearTimeout(stallTimer);
      stallTimer = window.setTimeout(handoff, VIDEO_START_LIMIT);
    };

    const startVideo = () => {
      if (saveData || video.error) {
        handoff();
        return;
      }
      video.addEventListener("playing", showVideo);
      video.addEventListener("waiting", waitForVideo);
      video.addEventListener("ended", handoff);
      video.addEventListener("error", handoff);
      playbackTimer = window.setTimeout(handoff, VIDEO_START_LIMIT);
      video.play().catch(handoff);
    };

    const slideTitle = () => {
      overlay.dataset.settled = "";
      sequenceTimer = window.setTimeout(startVideo, TITLE_SLIDE);
    };

    const typeLetter = () => {
      // Buffer during typing, after the initial page resources have started loading.
      if (letters === 0 && !saveData) video.src = VIDEO_SRC;
      title.textContent = TITLE.slice(0, ++letters);
      sequenceTimer = letters < TITLE.length
        ? window.setTimeout(typeLetter, LETTER_TIME)
        : window.setTimeout(slideTitle, TITLE_HOLD);
    };

    const skipOnKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab") finish();
    };
    const skipIfReduced = () => {
      if (reducedMotion.matches) finish();
    };

    reducedMotion.addEventListener("change", skipIfReduced);
    window.addEventListener("keydown", skipOnKey);
    sequenceTimer = window.setTimeout(typeLetter, TYPE_START);

    return () => {
      leaving = true;
      stopRendering?.();
      window.clearTimeout(sequenceTimer);
      window.clearTimeout(playbackTimer);
      window.clearTimeout(stallTimer);
      reducedMotion.removeEventListener("change", skipIfReduced);
      window.removeEventListener("keydown", skipOnKey);
      video.removeEventListener("playing", showVideo);
      video.removeEventListener("waiting", waitForVideo);
      video.removeEventListener("ended", handoff);
      video.removeEventListener("error", handoff);
      if (video.hasAttribute("src")) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      delete overlay.dataset.running;
    };
  }, [done]);

  if (done) return null;
  return (
    <div ref={overlayRef} className="portrait-intro" data-phase="playing" aria-hidden="true">
      <div className="portrait-intro__matrix" />
      <div className="portrait-intro__stage">
        <video ref={videoRef} className="portrait-intro__video" preload="auto" muted playsInline />
        <canvas ref={canvasRef} className="portrait-intro__composite" />
      </div>
      <div className="portrait-intro__title">
        <span ref={titleRef} />
      </div>
    </div>
  );
}
