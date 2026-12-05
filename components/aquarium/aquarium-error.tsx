"use client";

import { ArrowLeft, ArrowRight, RotateCw, Waves } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { mountAquarium } from "./aquarium-scene";
import "./aquarium.css";

export default function AquariumError({ initiallyOffline = false }: { initiallyOffline?: boolean }) {
  const [offline, setOffline] = useState(initiallyOffline);
  const [ready, setReady] = useState(false);
  const [motion, setMotion] = useState<"enable" | "active" | "hidden">("hidden");
  const [retrying, setRetrying] = useState(false);
  const [status, setStatus] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const aquarium = useRef<ReturnType<typeof mountAquarium> | null>(null);
  const retry = useRef<AbortController | null>(null);

  useEffect(() => {
    const wentOffline = () => { setOffline(true); setStatus(""); };
    const wentOnline = () => setStatus("Network detected. Retry to reconnect.");
    if (!navigator.onLine) wentOffline();
    window.addEventListener("offline", wentOffline);
    window.addEventListener("online", wentOnline);
    return () => {
      retry.current?.abort();
      retry.current = null;
      window.removeEventListener("offline", wentOffline);
      window.removeEventListener("online", wentOnline);
    };
  }, []);

  useEffect(() => {
    if (!stage.current) return;
    try {
      aquarium.current = mountAquarium(stage.current, setReady);
      setMotion(aquarium.current.motion);
    } catch {
      setReady(false);
    }
    return () => {
      aquarium.current?.dispose();
      aquarium.current = null;
    };
  }, []);

  useEffect(() => aquarium.current?.setOffline(offline), [offline]);

  async function reconnect() {
    if (retry.current) return;
    const controller = new AbortController();
    retry.current = controller;
    setRetrying(true);
    setStatus("Checking connection…");
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch("/connection-check.txt", {
        cache: "no-store",
        redirect: "error",
        signal: controller.signal,
      });
      if (!response.ok || (await response.text()).trim() !== "aquarium-online") throw new Error();
      if (window.location.pathname.replace(/\/$/, "") === "/offline") {
        window.location.assign("/");
      } else {
        window.location.reload();
      }
    } catch {
      if (retry.current === controller) {
        setStatus("Still offline. Try again when you’re connected.");
        setRetrying(false);
      }
    } finally {
      window.clearTimeout(timeout);
      if (retry.current === controller) retry.current = null;
    }
  }

  return (
    <main className="aquarium-error">
      <header className="aquarium-header">
        <a className="aquarium-brand" href="/" aria-label="Kushagra Pandey, homepage">
          <span className="aquarium-brand-mark">KP</span>
          <span>Kushagra Pandey</span>
        </a>
        <span className="aquarium-header-state"><i /> {offline ? "Offline" : "Page not found"}</span>
      </header>

      <div className="aquarium-stage" data-ready={ready}>
        <div className="aquarium-canvas" ref={stage} aria-hidden="true" />
        {!ready && <div className="aquarium-fallback" aria-hidden="true">{offline ? "OFFLINE" : "404"}</div>}
      </div>

      <section className="aquarium-message" aria-labelledby="aquarium-title">
        <h1 id="aquarium-title">{offline ? "Connection lost." : "This page sank."}</h1>
        <p>{offline ? "Reconnect to the internet, then try again." : "The page you’re looking for couldn’t be found."}</p>
        {offline ? (
          <button className="aquarium-action" type="button" onClick={reconnect} disabled={retrying}>
            <RotateCw size={16} aria-hidden="true" /> {retrying ? "Checking…" : "Retry connection"}
          </button>
        ) : (
          <a className="aquarium-action" href="/"><ArrowLeft size={16} aria-hidden="true" /> Back to homepage</a>
        )}
        {offline && <p className="aquarium-status" role="status">{status}</p>}
      </section>

      {ready && (
        <div className="aquarium-controls">
          <span className="aquarium-hint"><Waves size={15} aria-hidden="true" /><span className="aquarium-mouse">Move your cursor to ripple the water</span><span className="aquarium-touch">Swipe to ripple the water</span></span>
          {motion === "enable" && (
            <button type="button" onClick={async () => setMotion(await aquarium.current?.enableMotion() ? "active" : "hidden")}>
              Enable motion <ArrowRight size={13} aria-hidden="true" />
            </button>
          )}
          {motion === "active" && <span className="aquarium-motion-hint">Tilt or shake your device</span>}
        </div>
      )}
    </main>
  );
}
