import "server-only";

import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import { getFirestore } from "firebase-admin/firestore";

const projectId =
    process.env.FIREBASE_PROJECT_ID ??
    process.env.GOOGLE_CLOUD_PROJECT ??
    process.env.GCLOUD_PROJECT ??
    "shothik-khobor";
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY;

if (Boolean(clientEmail) !== Boolean(privateKey)) {
    throw new Error(
        "Set both FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY to configure Firebase Admin credentials.",
    );
}

const adminCredential =
    clientEmail && privateKey
        ? cert({
              projectId,
              clientEmail,
              privateKey: privateKey.replace(/\\n/g, "\n"),
          })
        : applicationDefault();

const appName = "firebase-admin-app-check";
export const adminApp =
    getApps().find((app) => app.name === appName) ??
    initializeApp({ credential: adminCredential, projectId }, appName);

const firebaseAdminAppCheck = getAppCheck(adminApp);

export const adminDb = getFirestore(adminApp);

export async function verifyAppCheckToken(token: string): Promise<void> {
    await firebaseAdminAppCheck.verifyToken(token);
}
