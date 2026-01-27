import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import QRCode from "react-qr-code";
import { Header } from "../../sections/index.js";
import "./RecipientQR.css";

const RecipientQR = () => {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(null);

  useEffect(() => {
    const tokenFromUrl = searchParams.get("token");
    if (tokenFromUrl) {
      setToken(tokenFromUrl);
    }
  }, [searchParams]);

  return (
    <>
      <nav className="simple-header" style={{padding: '20px', borderBottom: '1px solid #eee', textAlign: 'center'}}>
        <h1 style={{margin: 0}}>Sioux Pickup QR</h1>
      </nav>

      <main className="recipient-container">
        <div className="qr-card">
          <h2>Your Pickup Code</h2>
          
          {token ? (
            <>
              <p className="instruction">
                Scan this QR code at the locker terminal to open your locker.
              </p>
              
              <div className="qr-wrapper">
                <QRCode 
                    value={token} 
                    size={256} 
                    style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                    viewBox={`0 0 256 256`}
                />
              </div>
            </>
          ) : (
            <div className="error-message">
              <p>❌ No valid token found.</p>
              <p>Please check the link in your email.</p>
            </div>
          )}
        </div>
      </main>
    </>
  );
};

export default RecipientQR;