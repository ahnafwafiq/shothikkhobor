"use server";

import { verifyAppCheckToken } from "@/lib/firebase-admin";
import { extractPhotocardData } from "@/lib/imageOCR";
import { searchTopicArticles } from "@/lib/newsRSS";

export async function handleFactCheckSubmitServer(
    text: string | undefined,
    imageLink: string | undefined,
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

    if (imageLink) {
        const imageExtractedData = await extractPhotocardData(imageLink);
        const news = await searchTopicArticles(imageExtractedData.headline);
    }

    return {
        error: false,
        reportId: "",
    };
}

