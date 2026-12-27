import React, { useRef, useState } from "react";
import CoinScene from "./CoinScene";
import buyMeACoffee from "./assets/donations/bmc.svg";
import patreon from "./assets/donations/patreon.svg";
import paypal from "./assets/donations/paypal.svg";
import upi from "./assets/donations/upi.svg";
import upiQr from "./assets/donations/upi-payment.svg";
import runningGentleman from "./assets/donations/running-gentleman.svg";
import "./upi.css";

// Use the same recipient and account identifier encoded in upi-payment.svg.
const upiPayment = 'upi://pay?pa=utkarshnaman1@oksbi&pn=UTKARSH%20NAMAN&aid=uGICAgIDN5eijQg'

function payWithUpi(event) {
  event.preventDefault()
  const amount = Number(new FormData(event.currentTarget).get('amount'))
  if (!Number.isFinite(amount) || amount < 0.01) return
  const payment = new URL(upiPayment)
  payment.searchParams.set('am', amount.toFixed(2))
  payment.searchParams.set('cu', 'INR')
  window.location.assign(payment.href)
}

export default function DonationPage() {
  const form = useRef(null);
  const [open, setOpen] = useState(false);
  const upiDialog = useRef(null);
  return <main className="donation-page" aria-labelledby="donation-title">
    <div className="donation-content">
      <h1 id="donation-title">Support WhatsZip</h1>
      <button type="button" aria-label="Donate via UPI" aria-haspopup="dialog" onClick={() => { upiDialog.current.showModal(); setOpen(true); }}>
        <img src={upi} alt="UPI" />
      </button>
      <a href="https://www.paypal.com/paypalme/utkarshnaman2301" target="_blank" rel="noopener noreferrer">
        <img src={paypal} alt="PayPal" />
      </a>
      <a href="https://buymeacoffee.com/utkarshnaman" target="_blank" rel="noopener noreferrer">
        <img src={buyMeACoffee} alt="Buy Me a Coffee" />
      </a>
      <a href="https://www.patreon.com/c/utnam" target="_blank" rel="noopener noreferrer">
        <img src={patreon} alt="Patreon" />
      </a>
    </div>
    <div className="donation-art">
      <img className="donation-running-gentleman" src={runningGentleman} alt="" draggable={false} />
    </div>

  <dialog className="upi-dialog" ref={upiDialog} aria-labelledby="upi-title"
    onClick={event => { if (event.target === event.currentTarget) upiDialog.current.close(); }}
    onDragStart={event => event.preventDefault()}
    onKeyDown={event => { if(event.key === "Escape") event.stopPropagation(); }} onClose={() => { form.current.reset(); setOpen(false) }}>
        <div className="upi-panel">
        {open && <CoinScene />}
        <button className="upi-close" type="button" aria-label="Close donation dialog" onClick={() => upiDialog.current.close()}>×</button>
        <h2 id="upi-title">Donate with UPI</h2>
        <p>Scan the QR code or enter an amount to open your UPI app.</p>
        <div className="upi-code">
          <img src={upiQr} alt="UPI payment QR code for Utkarsh Naman" width="990" height="990" loading="lazy" draggable={false}/>
        </div>
        <form ref={form} onSubmit={payWithUpi}>
          <label htmlFor="upi-amount">Amount (₹)</label>
          <input id="upi-amount" name="amount" type="number" inputMode="decimal" min=".01" step=".01" required/>
          <button className="upi-pay" type="submit">Pay</button>
        </form>
        </div>
      </dialog>
  </main>;
}
