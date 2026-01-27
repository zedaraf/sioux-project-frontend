import React, { useState } from "react";
import QRCode from "react-qr-code";
import { Header } from "../../sections/index.js";

const EmailSimulator = () => {
  const [token, setToken] = useState("");

  return (
    <>
      <Header name="Email Simulator" />
      <div style={{ padding: "40px", textAlign: "center", maxWidth: "600px", margin: "0 auto" }}>
        <h2>Simulate Recipient Phone</h2>
        <p>Paste the token string here to generate the QR code.</p>
        
        <input 
            type="text" 
            placeholder="Paste token here..." 
            value={token}
            onChange={(e) => setToken(e.target.value)}
            style={{ width: "100%", padding: "10px", marginBottom: "20px", borderRadius: "8px", border: "1px solid #ccc" }}
        />

        {token && (
            <div style={{ background: "white", padding: "20px", display: "inline-block", border: "1px solid #ddd", borderRadius: "10px" }}>
                <QRCode value={token} size={256} />
                <p style={{marginTop: "10px", fontSize: "12px", color: "#666"}}>Scan this with the Locker Terminal</p>
            </div>
        )}
      </div>
    </>
  );
};

export default EmailSimulator;