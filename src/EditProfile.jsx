import React, { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { Avatar, Dialog, IconButton, useObjectUrl } from "./Controls";

function ProfilePhotoCrop({ source, onApply, onClose }) {
  const { image, file, url } = source;
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const [crop, setCrop] = useState({ x: width / 2, y: height / 2, zoom: 1 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const drag = useRef(null);
  const baseSide = Math.min(width, height);
  const side = baseSide / crop.zoom;

  function changeCrop(x, y, zoom) {
    const radius = baseSide / zoom / 2;
    return {
      x: Math.min(width - radius, Math.max(radius, x)),
      y: Math.min(height - radius, Math.max(radius, y)),
      zoom
    };
  }

  function movePhoto(dx, dy) {
    setCrop(current => {
      const scale = baseSide / current.zoom;
      return changeCrop(current.x - dx * scale, current.y - dy * scale, current.zoom);
    });
  }

  async function applyCrop() {
    setSaving(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      const outputSide = Math.min(1024, Math.max(1, Math.round(side)));
      canvas.width = canvas.height = outputSide;
      canvas.getContext("2d").drawImage(image, crop.x - side / 2, crop.y - side / 2, side, side, 0, 0, outputSide, outputSide);
      const result = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (!result) throw new Error("Image encoding failed.");
      const baseName = file.name.replace(/\.[^.]+$/, "") || "profile-photo";
      onApply(new File([result], `${baseName}.png`, { type: result.type }));
    } catch {
      setError("Couldn’t crop this photo. Try a different image.");
      setSaving(false);
    }
  }

  function closeCrop() {
    if (!saving) onClose();
  }

  return (
    <Dialog label="Crop profile picture" onClose={closeCrop}>
      <div className="dialog-content">
        <div className="dialog-heading"><h2>Crop profile picture</h2><IconButton label="Close crop" onClick={closeCrop} disabled={saving}><X size={19} /></IconButton></div>
        <div className="profile-crop-frame" role="group" tabIndex={0} aria-label="Position photo" aria-describedby="profile-crop-hint"
          onPointerDown={event => {
            if (saving || event.button !== 0 || drag.current) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          }}
          onPointerMove={event => {
            if (saving || drag.current?.id !== event.pointerId) return;
            const size = event.currentTarget.getBoundingClientRect().width;
            movePhoto((event.clientX - drag.current.x) / size, (event.clientY - drag.current.y) / size);
            drag.current = { ...drag.current, x: event.clientX, y: event.clientY };
          }}
          onLostPointerCapture={event => { if (drag.current?.id === event.pointerId) drag.current = null; }}
          onKeyDown={event => {
            const offset = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.04], ArrowDown: [0, .04] }[event.key];
            if (saving || !offset) return;
            event.preventDefault();
            movePhoto(...offset);
          }}>
          <img src={url} alt="" draggable={false} style={{ width: `${100 * width / side}%`, height: `${100 * height / side}%`, left: `${50 - 100 * crop.x / side}%`, top: `${50 - 100 * crop.y / side}%` }} />
          <span className="profile-crop-mask" aria-hidden="true" />
        </div>
        <p id="profile-crop-hint" className="profile-crop-hint">Drag the photo or use the arrow keys to reposition it.</p>
        <label className="profile-crop-zoom">
          <span>Zoom</span>
          <input type="range" min="1" max="4" step="0.05" value={crop.zoom} disabled={saving} aria-valuetext={`${Math.round(crop.zoom * 100)}%`} onChange={event => {
            const zoom = Number(event.target.value);
            setCrop(current => changeCrop(current.x, current.y, zoom));
          }} />
          <span aria-hidden="true">{Math.round(crop.zoom * 100)}%</span>
        </label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button secondary" onClick={closeCrop} disabled={saving}>Cancel</button>
          <button type="button" className="button primary" onClick={applyCrop} disabled={saving}>{saving ? "Cropping…" : "Use photo"}</button>
        </div>
      </div>
    </Dialog>
  );
}

export default function EditProfile({ chat, onSave, onClose }) {
  const [name, setName] = useState(chat.name);
  const [photo, setPhoto] = useState(chat.photo);
  const [source, setSource] = useState(null);
  const photoUrl = useObjectUrl(photo);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const photoInput = useRef(null);

  async function selectPhoto(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 ** 2) {
      setError("Choose an image smaller than 10 MB.");
      return;
    }
    setLoading(true);
    setError("");
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      setSource({ image, file });
    } catch {
      setError("Choose an image this browser can open.");
    } finally {
      URL.revokeObjectURL(url);
      setLoading(false);
    }
  }

  const sourceUrl = useObjectUrl(source?.file);

  return (
    <>
      <Dialog label="Edit profile" onClose={onClose}>
        <form className="dialog-content" onSubmit={event => {
          event.preventDefault();
          if (name.trim() && !loading && !source) onSave({ name: name.trim(), photo });
        }}>
          <div className="dialog-heading"><h2>Edit profile</h2><IconButton label="Close" onClick={onClose}><X size={19} /></IconButton></div>
          <div className="profile-photo-edit">
            <Avatar name={name} photoUrl={photoUrl} size="large" />
            <div>
              <button type="button" className="button secondary" disabled={loading} onClick={() => photoInput.current.click()}><Camera size={16} /> Change photo</button>
              {photo && <button type="button" className="text-button" disabled={loading} onClick={() => { setPhoto(null); setError(""); }}>Remove photo</button>}
            </div>
            <input type="file" hidden ref={photoInput} accept="image/*" onChange={selectPhoto} />
          </div>
          {error && <p className="field-error" role="alert">{error}</p>}
          <label className="field-label">Display name<input autoFocus required value={name} maxLength={100} onChange={event => setName(event.target.value)} /></label>
          <div className="dialog-actions">
            <button type="button" className="button secondary" onClick={onClose}>Cancel</button>
            <button className="button primary" disabled={!name.trim() || loading || Boolean(source)}>Save changes</button>
          </div>
        </form>
      </Dialog>
      {sourceUrl && <ProfilePhotoCrop source={{ ...source, url: sourceUrl }} onClose={() => setSource(null)} onApply={cropped => {
        setPhoto(cropped);
        setSource(null);
      }} />}
    </>
  );
}
