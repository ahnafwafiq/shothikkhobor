"use client";
import { type AppCheck, initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { type FirebaseOptions, getApp, getApps, initializeApp } from "firebase/app";
import { getStorage } from "firebase/storage";
import type { ReactNode } from "react";
import { AppCheckProvider, FirebaseAppProvider, StorageProvider } from "reactfire";

declare global {
    interface Window {
        FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean;
        __SHOTHIK_FIREBASE_APPCHECK__?: AppCheck;
    }
}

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
const firebaseAppCheck =
    typeof window === "undefined"
        ? null
        : (window.__SHOTHIK_FIREBASE_APPCHECK__ ??= (() => {
              const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY;
              if (!siteKey) {
                  throw new Error(
                      "NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY is required to initialize App Check.",
                  );
              }

              const debugToken = process.env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN;
              if (process.env.NODE_ENV === "development" && debugToken) {
                  window.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === "true" ? true : debugToken;
              }

              return initializeAppCheck(firebaseApp, {
                  provider: new ReCaptchaEnterpriseProvider(siteKey),
                  isTokenAutoRefreshEnabled: true,
              });
          })());
const firebaseStorage = getStorage(firebaseApp);

export function getFirebaseAppCheck(): AppCheck {
    if (!firebaseAppCheck) {
        throw new Error("Firebase App Check is only initialized in the browser.");
    }

    return firebaseAppCheck;
}

export function FirebaseWrapper({ children }: { children: ReactNode }) {
    return (
        <FirebaseAppProvider firebaseApp={firebaseApp}>
            {firebaseAppCheck ? (
                <AppCheckProvider sdk={firebaseAppCheck}>
                    <StorageProvider sdk={firebaseStorage}>{children}</StorageProvider>
                </AppCheckProvider>
            ) : (
                <StorageProvider sdk={firebaseStorage}>{children}</StorageProvider>
            )}
        </FirebaseAppProvider>
    );
}

export default FirebaseWrapper;
