
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyBRRlEuikhDL5dDjMNtdfXkOvpihOeGOfI",
    authDomain: "jobboardpro-410a9.firebaseapp.com",
    projectId: "jobboardpro-410a9",
    storageBucket: "jobboardpro-410a9.appspot.com",
    messagingSenderId: "367098418049", // Sourced from typical firebase defaults, but might need user input if auth fails. Actually, only apiKey and projectId are strictly needed for Firestore widely open.
    appId: "1:367098418049:web:3e3c6a0c0c0c0c0c" // Placeholder, might not be needed for just DB. 
    // Let's stick to the minimal config likely to work based on the provided info.
};

// Simplified config based on user input
const appConfig = {
    apiKey: "AIzaSyBRRlEuikhDL5dDjMNtdfXkOvpihOeGOfI",
    authDomain: "jobboardpro-410a9.firebaseapp.com",
    projectId: "jobboardpro-410a9",
};

const app = initializeApp(appConfig);
export const db = getFirestore(app);
