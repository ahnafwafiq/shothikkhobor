"use server"

export async function handleSearchSubmit(text?: string, imagelink?: string): Promise<{ reportId: string; error: boolean; errorMessage?: string; }> {
    // ...
    return {
        error: false,
        reportId: ""
    }
}