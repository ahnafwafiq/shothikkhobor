"use server"

export async function handleBiasCheckSubmitServer(
    text: string | undefined,
    appCheckToken: string,
): Promise<{ reportId: string; error: boolean; errorMessage?: string }> {
    return {
        reportId: "",
        error: false,
    }
}