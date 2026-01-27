// Firebase initialization and auth exports
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import {
    getAuth,
    signInWithEmailAndPassword,
    signOut as firebaseSignOut,
    onAuthStateChanged,
} from "firebase/auth";

const firebaseConfig = {
    apiKey: "AIzaSyA9Bj8LA901LagVUMtEgBemDs32ndpkk5M",
    authDomain: "sioux-last-100.firebaseapp.com",
    projectId: "sioux-last-100",
    storageBucket: "sioux-last-100.firebasestorage.app",
    messagingSenderId: "627579863048",
    appId: "1:627579863048:web:a0d1acd983412b3880d1bd",
    measurementId: "G-TR18DWQ2DX",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

export { auth, signInWithEmailAndPassword, firebaseSignOut, onAuthStateChanged, db };
