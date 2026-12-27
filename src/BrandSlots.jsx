import React, { useRef, useState } from "react";
import { Camera, Eye, Info, Pin, Upload, X } from "lucide-react";
import { Dialog, IconButton, useObjectUrl } from "./Controls";
import "./brandSlots.css";

const placements = [
  { slot: 1, price: 100 },
  { slot: 2, price: 70 },
  { slot: 3, price: 50 },
];

function BrandRowContent({ name, message, logoUrl }) {
  return (
    <>
      <span className="brand-camera" aria-hidden="true">
        {logoUrl ? <img src={logoUrl} alt="" /> : <Camera size={19} />}
      </span>
      <span className="chat-row-content">
        <strong>{name || "Your brand name here"}</strong>
        {message && <span>{message}</span>}
      </span>
      <Pin size={14} className="brand-pin" aria-hidden="true" />
    </>
  );
}

export function BrandSlots({ onPromote }) {
  return (
    <ol className="brand-slots" aria-label="Pinned brand placements">
      {placements.map(({ slot, price }) => (
        <li key={slot}>
          <button className="brand-row is-empty" aria-haspopup="dialog" onClick={() => onPromote(slot)}
            aria-label={`Your brand name here, chat ${slot}, $${price} per month`}>
            <BrandRowContent message="Your brand promotion chat here" />
          </button>
        </li>
      ))}
    </ol>
  );
}

function BrandPreview({ name, message, logoUrl, selected }) {
  return (
    <section className="brand-preview" aria-label="Live chat preview">
      <h3><Eye size={17} aria-hidden="true" /> Live preview</h3>
      <ol className="brand-slots" aria-label="Chat list preview">
        {placements.map(({ slot }) => {
          const chosen = selected.includes(slot);
          return (
            <li key={slot}>
              <div className={`brand-row ${chosen ? "is-preview" : "is-empty"}`}>
                {chosen ? (
                  <BrandRowContent name={name.trim()} message={message.trim()} logoUrl={logoUrl} />
                ) : (
                  <BrandRowContent message="Your brand promotion chat here" />
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function BrandDialog({ initialSlot, onClose }) {
  const fileInput = useRef(null);
  const nameInput = useRef(null);
  const [logo, setLogo] = useState(null);
  const [logoError, setLogoError] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [selected, setSelected] = useState([initialSlot]);
  const [paymentNotice, setPaymentNotice] = useState(false);
  const logoUrl = useObjectUrl(logo);
  const total = placements.reduce((sum, { slot, price }) => selected.includes(slot) ? sum + price : sum, 0);

  function chooseLogo(file) {
    if (!file) return;
    setPaymentNotice(false);
    if (!file.type.startsWith("image/") && !/\.(svg|png|jpe?g|webp|gif|avif|bmp|ico)$/i.test(file.name)) {
      setLogoError("Choose an image file for your logo.");
      return;
    }
    setLogoError("");
    setLogo(file);
  }

  function toggleSlot(slot) {
    setSelected(current => current.includes(slot) ? current.filter(id => id !== slot) : [...current, slot]);
  }

  return (
    <Dialog className="brand-dialog" label="Promote your brand (*coming soon)" initialFocus={nameInput} onClose={onClose}>
      <form className="brand-form" onChange={() => setPaymentNotice(false)}
        onDragOver={event => event.preventDefault()} onDrop={event => {
          event.preventDefault();
          event.stopPropagation();
          chooseLogo(event.dataTransfer.files[0]);
        }}
        onSubmit={event => {
          event.preventDefault();
          if (selected.length && !logoError) setPaymentNotice(true);
        }}>
        <div className="dialog-heading">
          <h2>Promote your brand <span className="brand-coming-soon">(*coming soon)</span></h2>
          <IconButton label="Close promotion" onClick={onClose}><X size={20} /></IconButton>
        </div>
        <div className="brand-fields">
          <div>
            <input hidden ref={fileInput} type="file" accept="image/*,.svg" aria-label="Brand logo" onChange={event => {
              chooseLogo(event.target.files[0]);
              event.target.value = "";
            }} />
            <div className="brand-upload">
              <button type="button" onClick={() => fileInput.current.click()}>
                <span className="brand-camera">
                  {logoUrl ? <img src={logoUrl} alt="Brand logo preview" onError={() => {
                    setLogo(null);
                    setLogoError("This image couldn’t be opened. Choose another logo.");
                  }} /> : <Camera size={24} aria-hidden="true" />}
                </span>
                <span><strong><Upload size={15} />{logo ? "Change logo" : "Upload brand logo"}</strong>
                  <small>{logo?.name || "SVG, PNG, JPG or other images"}</small>
                </span>
              </button>
              {(logo || logoError) && <IconButton label="Remove logo" onClick={() => {
                setLogo(null);
                setLogoError("");
                setPaymentNotice(false);
              }}><X size={16} /></IconButton>}
            </div>
            {logoError && <p role="alert" className="brand-error">{logoError}</p>}
          </div>
          <label className="brand-field">
            <span>Brand name <b aria-hidden="true">*</b></span>
            <input ref={nameInput} required pattern=".*\S.*" title="Enter a brand name" placeholder="Your brand name here"
              value={name} onChange={event => setName(event.target.value)} />
          </label>
          <label className="brand-field">
            <span>Brand text <small>Optional</small></span>
            <input placeholder="Your brand promotion chat here" value={message} onChange={event => setMessage(event.target.value)} />
          </label>
          <fieldset className="brand-positions">
            <legend>Pinned chats</legend>
            <p>Choose one or more positions in the chat list.</p>
            <div>
              {placements.map(({ slot, price }) => (
                <label key={slot}>
                  <input type="checkbox" checked={selected.includes(slot)} onChange={() => toggleSlot(slot)} />
                  <span>Chat {slot}</span>
                  <strong>${price}<small>/mo</small></strong>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <BrandPreview name={name} message={message} logoUrl={logoUrl} selected={selected} />
        <div className="brand-checkout">
          <div><span>Monthly total</span><strong aria-live="polite">${total}</strong></div>
          <button className="button" disabled={!total || Boolean(logoError)}>Make payment</button>
        </div>
        {paymentNotice && <p className="brand-notice" role="status"><Info size={17} />Payment method will be soon added.</p>}
      </form>
    </Dialog>
  );
}
