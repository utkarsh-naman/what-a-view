import React from "react";
import buyMeACoffee from "./assets/donations/bmc.svg";
import patreon from "./assets/donations/patreon.svg";
import paypal from "./assets/donations/paypal.svg";
import upi from "./assets/donations/upi.svg";
import payment from "./assets/donations/payments.webp";

export default function DonationPage() {
  return <main className="donation-page" aria-labelledby="donation-title">
    <div className="donation-content">
      <h1 id="donation-title">Support WhatsZip</h1>
      <details className="donation-upi">
        <summary aria-label="Show UPI payment QR code"><img src={upi} alt="UPI" /></summary>
        <img className="donation-qr" src={payment} alt="UPI payment QR code" />
      </details>
      <img src={buyMeACoffee} alt="Buy Me a Coffee" />
      <img src={patreon} alt="Patreon" />
      <img src={paypal} alt="PayPal" />
    </div>
  </main>;
}
