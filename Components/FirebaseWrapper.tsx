"use client";
import { type FirebaseOptions, getApp, getApps, initializeApp } from "firebase/app";
import { getStorage } from "firebase/storage";
import type { ReactNode } from "react";
import { FirebaseAppProvider, StorageProvider } from "reactfire";

export const firebaseConfig: FirebaseOptions = {
    apiKey: "AIzaSyBaNXRvuNHuNDar6GnpBoFld9CcISniKKU",
    authDomain: "shothik-khobor.firebaseapp.com",
    projectId: "shothik-khobor",
    storageBucket: "shothik-khobor.firebasestorage.app",
    messagingSenderId: "700566048276",
    appId: "1:700566048276:web:5c0f6def404d3469c06101",
    measurementId: "G-EWED0WPKMB",
};

const firebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const firebaseStorage = getStorage(firebaseApp);

export function FirebaseWrapper({ children }: { children: ReactNode }) {
    return (
        <FirebaseAppProvider firebaseApp={firebaseApp}>
            <StorageProvider sdk={firebaseStorage}>{children}</StorageProvider>
        </FirebaseAppProvider>
    );
}

export default FirebaseWrapper;
