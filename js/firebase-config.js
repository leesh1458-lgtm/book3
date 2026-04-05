/**
 * Firebase Configuration and Initialization
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { getFirestore, doc, setDoc, getDoc } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';
import {
    getAuth,
    onAuthStateChanged,
    signInWithPopup,
    GoogleAuthProvider,
    signOut,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';

const firebaseConfig = {
    apiKey: "AIzaSyBRk6X6rtV3zLHpR28MzU43vg0vqcIVyl4",
    authDomain: "diary1-7631d.firebaseapp.com",
    projectId: "diary1-7631d",
    storageBucket: "diary1-7631d.firebasestorage.app",
    messagingSenderId: "1077741490656",
    appId: "1:1077741490656:web:df96fc46fd3d92ab905b85",
    measurementId: "G-2G9WYHNLXF"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

window.db = db;
window.auth = auth;
window.FirebaseSDK = {
    onAuthStateChanged,
    signInWithPopup,
    GoogleAuthProvider,
    signOut,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    doc,
    setDoc,
    getDoc
};

console.log("Firebase initialized and SDK functions exported");
