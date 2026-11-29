import React, { useEffect, useRef } from "react";
import logo from "./assets/whatszip-opaque-dynamic.svg";

export default function BrandButton({ onClick }) {
  const graphic = useRef(null);
  const hovering = useRef(false);
  const replayTimer = useRef(null);

  useEffect(() => () => window.clearTimeout(replayTimer.current), []);

  function replayWhileHovered() {
    if (!hovering.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const svg = graphic.current?.contentDocument?.documentElement;
    if (!svg?.setCurrentTime) return;

    const duration = svg.querySelector("animateTransform").getSimpleDuration();
    let elapsed = svg.getCurrentTime();
    if (elapsed >= duration) {
      svg.setCurrentTime(0);
      elapsed = 0;
    }

    window.clearTimeout(replayTimer.current);
    replayTimer.current = window.setTimeout(replayWhileHovered, Math.max(16, (duration - elapsed) * 1000));
  }

  function stopReplay() {
    hovering.current = false;
    window.clearTimeout(replayTimer.current);
  }

  function sizeLogo() {
    const svg = graphic.current?.contentDocument?.documentElement;
    if (!svg?.setCurrentTime) return;
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "100%");
    replayWhileHovered();
  }

  return (
    <button className="brand" onClick={onClick} aria-label="WhatsZip home" onPointerEnter={event => {
      if (event.pointerType === "touch") return;
      hovering.current = true;
      replayWhileHovered();
    }} onPointerLeave={stopReplay}>
      <object className="brand-icon" type="image/svg+xml" data={logo} aria-hidden="true" tabIndex={-1} ref={graphic} onLoad={sizeLogo} />
      <span>WhatsZip</span>
    </button>
  );
}
