import React, { useMemo, useState } from "react";
import { Copy, Download, Pin, PinOff, SquareCheck, Star, X } from "lucide-react";
import { Dialog, IconButton } from "./Controls";
import { buildDownload, downloadBlob, downloadTypes, getMessageContents } from "./messageActions";

export function MessageMenu({ popup, starred, pinned, onAction }) {
  return (
    <div className="chat-actions message-menu" ref={popup} popover="auto" role="group" aria-label="Message actions">
      <button onClick={() => onAction("download")}><Download size={16} /> Download</button>
      <button onClick={() => onAction("copy")}><Copy size={16} /> Copy</button>
      <button onClick={() => onAction("select")}><SquareCheck size={16} /> Select</button>
      <button onClick={() => onAction("star")}><Star size={16} /> {starred ? "Unstar" : "Star"}</button>
      <button onClick={() => onAction("pin")}>{pinned ? <PinOff size={16} /> : <Pin size={16} />} {pinned ? "Unpin" : "Pin"}</button>
    </div>
  );
}

export function SelectionToolbar({ count, allStarred, onClose, onStar, onDownload }) {
  return (
    <footer className="selection-toolbar" aria-label="Message selection">
      <IconButton label="Clear selection" onClick={onClose}><X size={20} /></IconButton>
      <span role="status">{count.toLocaleString()} selected</span>
      <div className="selection-actions">
        <button className="button secondary compact" onClick={onStar}><Star size={16} /> {allStarred ? "Unstar" : "Star"}</button>
        <button className="button secondary compact" onClick={onDownload}><Download size={16} /> Download</button>
      </div>
    </footer>
  );
}

export function DownloadMessages({ chat, messages, onClose, onDone }) {
  const contents = useMemo(() => getMessageContents(chat, messages), [chat, messages]);
  const counts = {};
  for (const { text, category } of contents) {
    if (text) counts.text = (counts.text || 0) + 1;
    if (category) counts[category] = (counts[category] || 0) + 1;
  }
  const [included, setIncluded] = useState(() => new Set(Object.keys(counts)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download(event) {
    event.preventDefault();
    if (!included.size || busy) return;
    setBusy(true);
    setError("");
    try {
      const { name, blob } = await buildDownload(chat.name, contents, included);
      downloadBlob(blob, name);
      onDone();
    } catch {
      setError("Couldn’t create the ZIP. Try again.");
      setBusy(false);
    }
  }

  return (
    <Dialog label="Download messages" onClose={() => { if (!busy) onClose(); }}>
      <form className="dialog-content" onSubmit={download}>
        <div className="dialog-heading"><h2>Download messages</h2><IconButton label="Close download" disabled={busy} onClick={onClose}><X size={19} /></IconButton></div>
        <fieldset className="download-types">
          <legend>Include in ZIP</legend>
          {downloadTypes.filter(([id]) => id !== "documents" || counts.documents).map(([id, name]) => (
            <label key={id}>
              <input type="checkbox" checked={included.has(id)} disabled={!counts[id] || busy} onChange={event => {
                const checked = event.target.checked;
                setIncluded(current => {
                  const next = new Set(current);
                  if (checked) next.add(id);
                  else next.delete(id);
                  return next;
                });
              }} />
              <span>{name}</span><small>{(counts[id] || 0).toLocaleString()}</small>
            </label>
          ))}
        </fieldset>
        {error && <p role="alert" className="field-error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="button primary" disabled={busy || !included.size}><Download size={16} />{busy ? "Preparing ZIP…" : "Download ZIP"}</button>
        </div>
      </form>
    </Dialog>
  );
}
