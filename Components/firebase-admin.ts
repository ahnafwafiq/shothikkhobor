import "server-only";

import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";

function requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}

const serviceAccount = {
    projectId: requireEnv("PROJECT_ID"),
    privateKey: requireEnv("PRIVATE_KEY").replace(/\\n/g, "\n"),
    clientEmail: requireEnv("CLIENT_EMAIL"),
};

export const adminApp =
    getApps().find((app) => app.name === "[DEFAULT]") ??
    initializeApp({ credential: cert(serviceAccount) });

const firebaseAdminAppCheck = getAppCheck(adminApp);

export async function verifyAppCheckToken(token: string): Promise<void> {
    await firebaseAdminAppCheck.verifyToken(token);
}
