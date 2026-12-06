import "server-only";

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import {getFirestore} from "firebase-admin/firestore"

const localServiceAccountPath = resolve(
    process.cwd(),
    "shothik-khobor-firebase-adminsdk-fbsvc-40a215aa5d.json",
);
const hasLocalServiceAccount = existsSync(/*turbopackIgnore: true*/ localServiceAccountPath);
const adminCredential =
    process.env.GOOGLE_APPLICATION_CREDENTIALS || !hasLocalServiceAccount
        ? applicationDefault()
        : cert(localServiceAccountPath);
const projectId =
    process.env.GOOGLE_CLOUD_PROJECT ?? process.env.GCLOUD_PROJECT ?? "shothik-khobor";

const appName = "firebase-admin-app-check";
export const adminApp =
    getApps().find((app) => app.name === appName) ??
    initializeApp({ credential: adminCredential, projectId }, appName);

const firebaseAdminAppCheck = getAppCheck(adminApp);

export const adminDb = getFirestore(adminApp)

export async function verifyAppCheckToken(token: string): Promise<void> {
    await firebaseAdminAppCheck.verifyToken(token);
}
