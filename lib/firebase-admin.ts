import "server-only";

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";

type ServiceAccountConfig = {
    project_id?: unknown;
};

const localServiceAccountPath = resolve(
    process.cwd(),
    "shothik-khobor-firebase-adminsdk-fbsvc-40a215aa5d.json",
);
const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? localServiceAccountPath;
const adminCredential =
    process.env.GOOGLE_APPLICATION_CREDENTIALS || !existsSync(localServiceAccountPath)
        ? applicationDefault()
        : cert(localServiceAccountPath);
const serviceAccountConfig = existsSync(credentialPath)
    ? (JSON.parse(readFileSync(credentialPath, "utf8")) as ServiceAccountConfig)
    : undefined;
const projectId =
    process.env.GOOGLE_CLOUD_PROJECT ??
    process.env.GCLOUD_PROJECT ??
    (typeof serviceAccountConfig?.project_id === "string"
        ? serviceAccountConfig.project_id
        : undefined);

const appName = "firebase-admin-app-check";
export const adminApp =
    getApps().find((app) => app.name === appName) ??
    initializeApp({ credential: adminCredential, projectId }, appName);

const firebaseAdminAppCheck = getAppCheck(adminApp);

export async function verifyAppCheckToken(token: string): Promise<void> {
    await firebaseAdminAppCheck.verifyToken(token);
}
