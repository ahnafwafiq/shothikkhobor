"use server";

import { verifyAppCheckToken } from "@/Components/firebase-admin";

export async function handleSearchSubmit(
    text: string | undefined,
    imagelink: string | undefined,
    appCheckToken: string,
): Promise<{ reportId: string; error: boolean; errorMessage?: string }> {
    if (!appCheckToken) {
        return {
            error: true,
            reportId: "",
            errorMessage: "Human verification failed. Refresh the page and try again.",
        };
    }

    try {
        await verifyAppCheckToken(appCheckToken);
    } catch (error) {
        console.error("Firebase App Check token verification failed:", error);
        return {
            error: true,
            reportId: "",
            errorMessage: "Human verification failed. Refresh the page and try again.",
        };
    }

    // Continue with the search only after App Check verification succeeds.
    return {
        error: false,
        reportId: "",
    };
}
