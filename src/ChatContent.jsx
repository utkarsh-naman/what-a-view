import React, { useEffect, useState } from "react";
import { Dialog, IconButton, useObjectUrl } from "./Controls";
import { AudioLines, Download, FileText, Paperclip, Phone, Play, X, ZoomIn } from "lucide-react";
import { findMedia } from "./parser";

const webLink = /https?:\/\/[^\s<>"']+/gi;
const blankMessage = /^[\s\p{Default_Ignorable_Code_Point}]*$/u;
const voiceCallLabel = "Voice call";

function isVoiceCall(message) {
  return message && !message.isSystem && !message.attachmentType && !message.attachmentName && blankMessage.test(message.text ?? "");
}

export function messageDisplayText(message) {
  return isVoiceCall(message) ? voiceCallLabel : message?.text;
}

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

export function attachmentFile(chat, message) {
  const mediaMap = chat.mediaBySource?.[message.mediaSource] || chat.mediaMap;
  return findMedia(mediaMap, message.attachmentName);
}

export function Attachment({ message, chat, onPreview, tile = false }) {
  const file = attachmentFile(chat, message);
  const url = useObjectUrl(file);
  const type = message.attachmentType;

  if (!file) {
    return <div className="media-missing"><Paperclip size={16} /><span>{message.attachmentName || "Media omitted"}</span></div>;
  }

  if (!url) return <div className="media-loading">Loading attachment…</div>;

  if (type === "image" || (type === "video" && tile)) {
    return (
      <button className={`image-wrap${tile ? " media-tile" : ""}`} onClick={() => onPreview(message.id)} aria-label={`Preview ${file.name}`}>
        {type === "image" ? <img src={url} alt={file.name} loading="lazy" /> : <video src={url} preload="metadata" muted />}
        <span className="zoom-badge">{type === "image" ? <ZoomIn size={15} /> : <Play size={15} />}</span>
      </button>
    );
  }

  if (type === "video") return <video className="chat-video" controls preload="metadata" src={url} />;

  if (type === "audio") {
    return (
      <div className="audio-card">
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

export function MessageBubble({ message, own, isTarget, chat, onPreview }) {
  if (message.isSystem) return <div className={`system-message${isTarget ? " target" : ""}`}>{message.text}</div>;

  const voiceCall = isVoiceCall(message);
  const isMediaOnly = message.attachmentType && (
    !message.text || message.attachmentType === "media" || message.text === message.attachmentName ||
    /^<attached:[^>]+>$/i.test(message.text) || /\(file attached\)$/i.test(message.text)
  );

  return (
    <div className={`message-row${own ? " own" : ""}`}>
      <article className={`bubble${isTarget ? " target" : ""}`}>
        {!own && message.author && <div className="author">{message.author}</div>}
        {message.attachmentType && <Attachment message={message} chat={chat} onPreview={onPreview} />}
        {voiceCall ? (
          <div className="voice-call"><span className="voice-call-icon"><Phone size={16} aria-hidden="true" /></span><strong>{voiceCallLabel}</strong></div>
        ) : !isMediaOnly && <MessageText text={message.text} />}
        <div className="message-meta">{message.time}</div>
      </article>
    </div>
  );
}

export function Preview({ preview, label = preview.file.name, onClose, onNavigateMedia }) {
  const url = useObjectUrl(preview.file);
  const [failedUrl, setFailedUrl] = useState(null);
  const failed = url && url === failedUrl;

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

  return (
    <Dialog label={label} onClose={onClose} className="preview-dialog">
      <div className="preview-toolbar">
        <strong title={label}>{label}</strong>
        {url && <a className="icon-button" href={url} download={preview.file.name} aria-label="Download attachment" title="Download attachment"><Download size={18} /></a>}
        <IconButton label="Close preview" onClick={onClose}><X size={20} /></IconButton>
      </div>
      {failed ? <p className="preview-error">This browser can’t preview this file. You can download it above.</p> : preview.type === "video" ? (
        <video controls src={url || undefined} onError={() => setFailedUrl(url)} />
      ) : <img src={url || undefined} alt={label} onError={() => setFailedUrl(url)} />}
    </Dialog>
  );
}
