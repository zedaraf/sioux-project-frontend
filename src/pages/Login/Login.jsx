import React, { useState } from "react";
import "./Login.css";
import { useAuth } from "../../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../firebase";

const Login = () => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [showResetDialog, setShowResetDialog] = useState(false);
    const [resetEmail, setResetEmail] = useState("");
    const [resetMessage, setResetMessage] = useState("");
    const [resetError, setResetError] = useState("");
    const [resetSubmitting, setResetSubmitting] = useState(false);

    const { login } = useAuth();
    const navigate = useNavigate();

    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setSubmitting(true);
        try {
            await login(email, password);
            // go to home after successful login
            navigate("/home", { replace: true });
        } catch (err) {
            // Map firebase error codes to friendly messages
            const code = err?.code || "";
            const friendly = getFriendlyAuthError(code, err?.message);
            setError(friendly);
        } finally {
            setSubmitting(false);
        }
    };

    const getFriendlyAuthError = (code = "", rawMessage = "") => {
        // code examples: 'auth/wrong-password', 'auth/user-not-found', etc.
        switch (code) {
            case "auth/invalid-email":
                return "Please enter a valid email address.";
            case "auth/user-disabled":
                return "This account has been disabled. Contact support.";
            case "auth/user-not-found":
                return "No account found with that email.";
            case "auth/wrong-password":
                return "Incorrect password. Please try again.";
            case "auth/too-many-requests":
                return "Too many failed attempts. Please try again later.";
            case "auth/network-request-failed":
                return "Network error. Check your connection and try again.";
            case "auth/invalid-credential":
                return "Invalid authentication credentials.";
            default:
                // If code is missing but message contains something helpful, fallback to a trimmed message.
                if (rawMessage) {
                    // Avoid showing raw Firebase error tech strings like 'Firebase: Error (auth/..)'
                    const cleaned = rawMessage.replace(/Firebase:\s*Error\s*\(|\)/gi, "").trim();
                    // If cleaned still contains 'auth/' treat as generic
                    if (!/auth\//i.test(cleaned)) return cleaned;
                }
                return "Failed to sign in. Please check your credentials and try again.";
        }
    };

    const getFriendlyResetError = (code = "") => {
        switch (code) {
            case "auth/invalid-email":
                return "Please enter a valid email address.";
            case "auth/user-not-found":
                return "No account found with that email.";
            case "auth/missing-email":
                return "Please enter your email before requesting a reset.";
            default:
                return "Couldn't send reset instructions. Please try again.";
        }
    };

    const openResetDialog = () => {
        setResetError("");
        setResetMessage("");
        setResetEmail(email);
        setShowResetDialog(true);
    };

    const closeResetDialog = () => {
        if (resetSubmitting) return;
        setShowResetDialog(false);
    };

    const handleResetSubmit = async (e) => {
        e.preventDefault();
        setResetError("");
        setResetMessage("");
        const trimmed = resetEmail.trim();
        if (!trimmed) {
            setResetError("Please enter your email.");
            return;
        }
        setResetSubmitting(true);
        try {
            await sendPasswordResetEmail(auth, trimmed);
            setResetMessage("Check your inbox for a password reset link.");
        } catch (err) {
            const friendly = getFriendlyResetError(err?.code);
            setResetError(friendly);
        } finally {
            setResetSubmitting(false);
        }
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour >= 5 && hour < 12) return "Good morning";
        if (hour >= 12 && hour < 17) return "Good afternoon";
        if (hour >= 17 && hour < 21) return "Good evening";
        return "Good night";
    };

    return (
        <div className="login-page">
            <div className="login-card">
                <div className="login-intro">
                    <h1 className="login-greeting">{getGreeting()}</h1>
                    <p className="login-sub">Let's sign you in</p>
                </div>

                <form className="login-form" onSubmit={handleSubmit}>
                    {error && <div className="login-error">{error}</div>}

                    <label className="input-label">
                        <span className="visually-hidden">Email</span>
                        <input
                            className="pill-input"
                            placeholder="Email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </label>

                    <label className="input-label password-label">
                        <span className="visually-hidden">Password</span>
                        <input
                            className="pill-input with-icon"
                            placeholder="Password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                        <button
                            type="button"
                            className="eye-btn"
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            onClick={() => setShowPassword((s) => !s)}
                        >
                            {showPassword ? (
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 20c-5 0-9.27-3.11-11-8 1.02-2.59 2.8-4.78 4.98-6.12M9.88 9.88A3 3 0 0 0 14.12 14.12M3 3l18 18" stroke="#333" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                            ) : (
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" stroke="#333" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="12" cy="12" r="3" stroke="#333" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                            )}
                        </button>
                    </label>

                    <button className="submit-btn" type="submit" disabled={submitting}>
                        {submitting ? "Signing in..." : "Log in"}
                    </button>
                    <button
                        type="button"
                        className="text-btn"
                        onClick={openResetDialog}
                    >
                        Forgot password?
                    </button>
                </form>
            </div>

            {showResetDialog && (
                <div className="reset-overlay" role="dialog" aria-modal="true">
                    <div className="reset-dialog">
                        <div className="reset-header">
                            <h2>Reset password</h2>
                            <button
                                type="button"
                                className="reset-close"
                                onClick={closeResetDialog}
                                aria-label="Close dialog"
                            >
                                ×
                            </button>
                        </div>
                        <form onSubmit={handleResetSubmit} className="reset-form">
                            <label className="input-label">
                                <span className="visually-hidden">Email</span>
                                <input
                                    className="pill-input"
                                    placeholder="Email"
                                    type="email"
                                    value={resetEmail}
                                    onChange={(e) => setResetEmail(e.target.value)}
                                    required
                                />
                            </label>
                            {resetError && <p className="reset-error">{resetError}</p>}
                            {resetMessage && <p className="reset-success">{resetMessage}</p>}
                            <p className="reset-hint">We'll send a link to help you create a new password.</p>
                            <div className="reset-actions">
                                <button
                                    type="button"
                                    className="text-btn muted"
                                    onClick={closeResetDialog}
                                    disabled={resetSubmitting}
                                >
                                    Cancel
                                </button>
                                <button className="submit-btn" type="submit" disabled={resetSubmitting}>
                                    {resetSubmitting ? "Sending..." : "Send reset link"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Login;
