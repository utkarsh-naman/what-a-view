import React from "react";
import { Import, LockKeyhole } from "lucide-react";
import { description, hostname } from "../site/in/content.js";

export default function ImportPane({ dragging, onChoose, busy, ready, hasChats }) {
  return (
    <main className={`import-pane${dragging ? " active-drop" : ""}`} aria-label="Import chat">
      <div className="import-content">
        <div className="import-drop">
          <Import className="import-icon" size={27} strokeWidth={1.75} />
          <h2>{hasChats ? "Open a chat" : "Import a chat"}</h2>
          <p id="import-formats">{hasChats ? "Select a chat or drop another .zip or .txt export here." : (
            window.location.hostname === hostname ? description : "Drop a WhatsApp .zip or .txt export here."
          )}</p>
          <button className="button primary" onClick={onChoose} disabled={!ready || busy} aria-describedby="import-formats">
            {busy ? "Importing…" : "Choose files"}
          </button>
        </div>
        <p className="import-privacy"><LockKeyhole size={14} /> Your files stay in this browser</p>
      </div>
    </main>
  );
}
