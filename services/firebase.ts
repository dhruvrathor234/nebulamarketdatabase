
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAnVa0V3zcbQchsHtagQJnEeN4wrmGvqYU",
  authDomain: "nebulamarket-fa311.firebaseapp.com",
  projectId: "nebulamarket-fa311",
  storageBucket: "nebulamarket-fa311.firebasestorage.app",
  messagingSenderId: "314754324608",
  appId: "",
  measurementId: "G-EG0DWEF95K"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
