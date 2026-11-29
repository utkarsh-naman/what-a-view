import React, { useEffect, useRef, useState } from "react";
import { Aperture, Eraser, Trash2, X } from "lucide-react";

export function IconButton({ label, className = "", children, ...props }) {
  return <button type="button" className={`icon-button ${className}`} aria-label={label} title={label} {...props}>{children}</button>;
}

export function ChatRemovalActions({ disabled, onAction }) {
  return <>
    <button type="button" className="danger" disabled={disabled} onClick={() => onAction("clear")}><Eraser size={16} /> Clear chat</button>
    <button type="button" className="danger" disabled={disabled} onClick={() => onAction("delete")}><Trash2 size={16} /> Delete chat</button>
  </>;
}

export function SearchField({ value, onChange, label, children, autoFocus }) {
  return (
    <div className="search-field">
      {children}
      <input type="search" aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)} autoFocus={autoFocus} />
      {value && <IconButton label={`Clear ${label.toLowerCase()}`} onClick={() => onChange("")}><X size={15} /></IconButton>}
    </div>
  );
}

export function useObjectUrl(file) {
  const [asset, setAsset] = useState(null);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setAsset({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return asset && asset.file === file ? asset.url : null;
}

export function Avatar({ name, photoUrl, size = "regular" }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("");
  return (
    <span className={`avatar avatar-${size}`} aria-hidden="true">
      {photoUrl ? <img src={photoUrl} alt="" /> : initials || <Aperture size={20} />}
    </span>
  );
}

export function Dialog({ label, onClose, className = "", role, children }) {
  const dialog = useRef(null);

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  return (
    <dialog ref={dialog} role={role} aria-label={label} className={`dialog ${className}`} onCancel={(e) => {
      e.preventDefault();
      onClose();
    }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      {children}
    </dialog>
  );
}

