/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, firebaseSignOut, onAuthStateChanged, signInWithEmailAndPassword } from "../firebase";

const defaultClaims = { admin: false };
const AUTH_RELOAD_KEY = "auth:lastReloadTs";
const AUTH_RELOAD_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

const canUseStorage = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined";
const isLocalhost = () =>
    typeof window !== "undefined" &&
    ["localhost", "127.0.0.1", "::1"].includes(window.location?.hostname || "");

const ensureReloadThrottle = async (firebaseUser) => {
    if (!firebaseUser) return;

    if (isLocalhost()) {
        try {
            await firebaseUser.reload();
        } catch (err) {
            console.warn("Failed to reload Firebase user", err);
        }
        return;
    }

    if (!canUseStorage()) return;
    const lastReloadTs = Number(window.localStorage.getItem(AUTH_RELOAD_KEY) || 0);
    const now = Date.now();
    if (now - lastReloadTs < AUTH_RELOAD_INTERVAL_MS) return;

    try {
        await firebaseUser.reload();
        window.localStorage.setItem(AUTH_RELOAD_KEY, String(now));
    } catch (err) {
        console.warn("Failed to reload Firebase user", err);
    }
};

const AuthContext = createContext();

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [claims, setClaims] = useState(defaultClaims);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (u) => {
            setUser(u);
            if (u) {
                try {
                    await ensureReloadThrottle(u);
                    const tokenResult = await u.getIdTokenResult();
                    localStorage.setItem("accessToken", tokenResult.token);
                    setClaims(tokenResult?.claims || defaultClaims);
                } catch {
                    setClaims(defaultClaims);
                }
            } else {
                localStorage.removeItem("accessToken");
                setClaims(defaultClaims);
            }
            setLoading(false);
        });
        return unsubscribe;
    }, []);

    const login = (email, password) => {
        return signInWithEmailAndPassword(auth, email, password);
    };

    const logout = () => {
        return firebaseSignOut(auth);
    };

    const isAdmin = Boolean(claims?.admin);
    const roleLabel = isAdmin ? "Admin" : "Receptionist";

    const value = { user, loading, login, logout, claims, isAdmin, roleLabel };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    return useContext(AuthContext);
}
