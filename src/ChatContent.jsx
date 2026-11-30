import React, { useEffect, useRef, useState } from "react";
import { Dialog, IconButton, useObjectUrl } from "./Controls";
import { AudioLines, Download, FileText, Paperclip, Phone, Pin, Play, Star, X, ZoomIn } from "lucide-react";
import { attachmentFile, dragAttachment, isAttachmentOnly, isEditedMessage, isVoiceCall, messageDisplayText, voiceCallLabel } from "./messageActions";

export { attachmentFile, messageDisplayText } from "./messageActions";

const webLink = /https?:\/\/[^\s<>"']+/gi;

export function extractLinks(text) {
  return Array.from(text.matchAll(webLink), match => {
    const url = match[0].replace(/[.,!?;:]+$/, "");
    return { url, index: match.index };
  }).filter(({ url }) => URL.canParse(url));
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

export function formatDate(message, abbreviated = false) {
  return message.timestamp?.toLocaleDateString(undefined, {
    month: abbreviated ? "short" : "long",
    day: "numeric",
    ...(!abbreviated || message.timestamp.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {})
  }) || message.date;
}

export function MessageText({ text }) {
  const links = extractLinks(text);
  const parts = [];
  let offset = 0;
  for (const { url, index } of links) {
    parts.push(text.slice(offset, index));
    parts.push(<a key={index} href={url} target="_blank" rel="noreferrer">{url}</a>);
    offset = index + url.length;
  }
  parts.push(text.slice(offset));
  return <div className="message-text">{parts}</div>;
}

export function Attachment({ message, chat, onPreview, tile = false }) {
  const file = attachmentFile(chat, message);
  const url = useObjectUrl(file);
  const type = message.attachmentType;

  if (!file) {
    return <div className="media-missing"><Paperclip size={16} /><span>{message.attachmentName || "Media omitted"}</span></div>;
  }

  if (!url) return <div className="media-loading">Loading attachment…</div>;
  const drag = event => dragAttachment(event, file, url);

  if (type === "image" || (type === "video" && tile)) {
    return (
      <button className={`image-wrap${tile ? " media-tile" : ""}`} onClick={() => onPreview(message.id)} aria-label={`Preview ${file.name}`}>
        {type === "image" ? <img src={url} alt={file.name} loading="lazy" draggable onDragStart={drag} /> : <video src={url} preload="metadata" muted draggable onDragStart={drag} />}
        <span className="zoom-badge">{type === "image" ? <ZoomIn size={15} /> : <Play size={15} />}</span>
      </button>
    );
  }

  if (type === "video") return <video className="chat-video" controls preload="metadata" src={url} draggable onDragStart={drag} />;

  if (type === "audio") {
    return (
      <div className="audio-card" draggable onDragStart={drag}>
        <AudioLines size={19} />
        <span><strong>{file.name}</strong><small>{formatBytes(file.size)}</small></span>
        <audio controls preload="none" src={url} aria-label={file.name} />
      </div>
    );
  }

  return (
    <a className="file-card" href={url} download={file.name}>
      <FileText size={20} />
      <span><strong>{file.name}</strong><small>{formatBytes(file.size)}</small></span>
      <Download size={16} />
    </a>
  );
}

export function MessageBubble({ message, own, isTarget, chat, onPreview, actions, starred, pinned }) {
  const marks = <>
    {starred && <span role="img" aria-label="Starred"><Star size={12} /></span>}
    {pinned && <span role="img" aria-label="Pinned"><Pin size={12} /></span>}
  </>;
  if (message.isSystem) return <div className={`system-message${isTarget ? " target" : ""}`}>
    {message.text}{(starred || pinned) && <div className="message-meta">{marks}</div>}{actions}
  </div>;
  const voiceCall = isVoiceCall(message);

  return (
    <div className={`message-row${own ? " own" : ""}`}>
      <article className={`bubble${isTarget ? " target" : ""}`}>
        {!own && message.author && <div className="author">{message.author}</div>}
        {message.attachmentType && <Attachment message={message} chat={chat} onPreview={onPreview} />}
        {voiceCall ? (
          <div className="voice-call"><span className="voice-call-icon"><Phone size={16} aria-hidden="true" /></span><strong>{voiceCallLabel}</strong></div>
        ) : !isAttachmentOnly(message) && <MessageText text={messageDisplayText(message)} />}
        <div className="message-meta">{marks}{isEditedMessage(message) && <span>Edited</span>}<time>{message.time}</time></div>
        {actions}
      </article>
    </div>
  );
}

export function Preview({ preview, label = preview.file.name, onClose, onNavigateMedia }) {
  const url = useObjectUrl(preview.file);
  const [failedUrl, setFailedUrl] = useState(null);
  const swipeStart = useRef(null);
  const failed = url && url === failedUrl;
  const drag = event => dragAttachment(event, preview.file, url);

  useEffect(() => {
    if (!onNavigateMedia) return undefined;

    function handleKeyDown(event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const previous = event.key === "<" || event.key === "ArrowLeft";
      const next = event.key === ">" || event.key === "ArrowRight";
      if (!previous && !next) return;
      event.preventDefault();
      onNavigateMedia(previous ? -1 : 1);
    }

    // Capture navigation keys before the focused video controls can seek.
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [onNavigateMedia]);

  function startSwipe(event) {
    swipeStart.current = null;
    if (!onNavigateMedia || event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (event.target instanceof HTMLVideoElement) {
      const { bottom, height } = event.target.getBoundingClientRect();
      if (touch.clientY >= bottom - Math.min(48, height / 3)) return;
    }
    swipeStart.current = { touch, file: preview.file };
  }

  function finishSwipe(event) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!onNavigateMedia || !start || start.file !== preview.file || event.touches.length) return;
    const end = Array.from(event.changedTouches).find(touch => touch.identifier === start.touch.identifier);
    if (!end) return;

    const horizontal = end.clientX - start.touch.clientX;
    const vertical = end.clientY - start.touch.clientY;
    if (Math.abs(horizontal) < 48 || Math.abs(horizontal) <= Math.abs(vertical) * 1.25) return;
    if (event.cancelable) event.preventDefault();
    onNavigateMedia(horizontal < 0 ? 1 : -1);
  }

  return (
    <Dialog label={label} onClose={onClose} className="preview-dialog">
      <div className="preview-toolbar">
        <strong title={label}>{label}</strong>
        {url && <a className="icon-button" href={url} download={preview.file.name} aria-label="Download attachment" title="Download attachment"><Download size={18} /></a>}
        <IconButton label="Close preview" onClick={onClose}><X size={20} /></IconButton>
      </div>
      <div className={`preview-media${onNavigateMedia ? " swipeable-preview" : ""}`} onTouchStart={startSwipe} onTouchEnd={finishSwipe} onTouchCancel={() => { swipeStart.current = null; }}>
        {failed ? <p className="preview-error">This browser can’t preview this file. You can download it above.</p> : preview.type === "video" ? (
          <video controls playsInline src={url || undefined} onError={() => setFailedUrl(url)} draggable={Boolean(url)} onDragStart={drag} />
        ) : <img src={url || undefined} alt={label} onError={() => setFailedUrl(url)} draggable={Boolean(url)} onDragStart={drag} />}
      </div>
    </Dialog>
  );
}
