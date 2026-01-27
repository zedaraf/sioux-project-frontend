import React, { useState, useRef } from "react";
import axios from "axios";
import { Scanner } from "@yudiel/react-qr-scanner";
import "./Pickup.css";

const Pickup = () => {
  const [scanStatus, setScanStatus] = useState("idle");
  const [message, setMessage] = useState("Scan your QR code to unlock");
  const [manualToken, setManualToken] = useState("");
  const [showManual, setShowManual] = useState(false);
  
  const isProcessing = useRef(false); 

  const apiBaseUrl = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

  const unlockLocker = async (token) => {
    if (isProcessing.current) return;

    isProcessing.current = true;

    setScanStatus("processing");
    setMessage("Verifying...");

    try {
      const response = await axios.post(`${apiBaseUrl}/v1/pickup`, { token });
      
      setScanStatus("success");
      setMessage("Locker unlocked! 🔓");

      setTimeout(() => {
        setScanStatus("idle");
        setMessage("Scan your QR code to unlock");
        isProcessing.current = false;
      }, 5000);

    } catch (error) {
      console.error("Pickup failed", error);
      setScanStatus("error");
      setMessage(error.response?.data?.msg || "Invalid code ❌");
      
      setTimeout(() => {
        setScanStatus("idle");
        setMessage("Scan your QR code to unlock");
        isProcessing.current = false;
      }, 3000);
    }
  };

  const handleScan = (result) => {
    if (result && result.length > 0 && !isProcessing.current) {
      const token = result[0].rawValue;
      if (token) {
        unlockLocker(token);
      }
    }
  };

  return (
    <div className="kiosk-wrapper">
      <div className="kiosk-header">
        <div className="brand-logo">SIOUX <span className="brand-thin">SMART LOCKERS</span></div>
      </div>

      <main className="kiosk-content">
        <div className={`scanner-frame-wrapper ${scanStatus}`}>
            <div className="scanner-overlay">
                <div className="corner top-left"></div>
                <div className="corner top-right"></div>
                <div className="corner bottom-left"></div>
                <div className="corner bottom-right"></div>
            </div>

            <div className="camera-view">
                {scanStatus === "success" ? (
                    <div className="success-animation">
                        <div className="checkmark">✔</div>
                    </div>
                ) : (
                    <Scanner 
                        onScan={handleScan}
                        onError={(error) => console.log(error)}
                        components={{ audio: false, finder: false }}
                        styles={{
                            container: { width: '100%', height: '100%' },
                            video: { objectFit: 'cover' }
                        }}
                    />
                )}
            </div>
        </div>

        <h1 className={`kiosk-status-text ${scanStatus}`}>{message}</h1>
        
        <div className="manual-override">
            <button 
                className="text-link" 
                onClick={() => setShowManual(!showManual)}
            >
                {showManual ? "Hide Manual Entry" : "Trouble scanning?"}
            </button>
            
            {showManual && (
                <div className="manual-input-group">
                    <input 
                        type="text" 
                        placeholder="Enter token manually"
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                    />
                    <button onClick={() => unlockLocker(manualToken)}>GO</button>
                </div>
            )}
        </div>
      </main>

      <div className="kiosk-footer">
        System Operational
      </div>
    </div>
  );
};

export default Pickup;