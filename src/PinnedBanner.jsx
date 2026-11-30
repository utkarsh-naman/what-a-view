import React, { useLayoutEffect, useRef, useState } from "react";
import { Pin } from "lucide-react";
import { messageSummary } from "./messageActions";

const visibleMarkers = 6;
const dotStep = 6;

export default function PinnedBanner({ messages, jump, onJump }) {
  const [lastJumped, setLastJumped] = useState(null);
  const markers = useRef(null);
  const jumpedIndex = jump ? messages.findIndex(message => message.id === jump.id) : -1;
  const jumped = messages[jumpedIndex]?.id;
  const visitedIndex = jumpedIndex >= 0 ? jumpedIndex : lastJumped == null ? -1 : messages.findIndex(message => message.id === lastJumped);
  const index = Math.max(0, visitedIndex);
  const count = messages.length;
  const dots = count > visibleMarkers;
  const first = dots ? Math.min(Math.max(0, index - Math.floor(visibleMarkers / 2)), count - visibleMarkers) : 0;

  useLayoutEffect(() => {
    if (jumped != null) setLastJumped(jumped);
  }, [jumped]);

  useLayoutEffect(() => {
    if (dots) markers.current.scrollTop = first * dotStep;
  }, [dots, first]);

  if (!count) return null;
  const summary = messageSummary(messages[index]);
  const nextIndex = (visitedIndex + 1) % count;

  return (
    <button type="button" className="pinned-banner" aria-label={`Jump to pinned message ${nextIndex + 1} of ${count}`}
      onClick={() => onJump(messages[nextIndex].id)}>
      <span className={`pin-markers${dots ? " pin-dots" : ""}`} ref={markers} aria-hidden="true" style={dots ? { height: visibleMarkers * dotStep } : undefined}>
        <span className="pin-marker-track" style={dots ? { height: count * dotStep } : undefined}>
          {Array.from({ length: Math.min(count, visibleMarkers) }, (_, offset) => {
            const marker = first + offset;
            return <span key={marker} className={marker === index ? "current" : undefined} style={dots ? { top: marker * dotStep + 1 } : undefined} />;
          })}
        </span>
      </span>
      <Pin size={17} aria-hidden="true" />
      <span className="pinned-summary" title={summary}>{summary}</span>
    </button>
  );
}
