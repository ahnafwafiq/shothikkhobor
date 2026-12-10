export type BiasSide = "sideA" | "neutral" | "sideB";

export interface BiasCategory {
    name: string; // e.g., "BNP" or "Protesters"
    description: string; // 1-sentence definition of what favoring this side means
}

export interface OutletPlacement {
    id: string;
    sourceName: string;
    sourceDomain: string;
    sourceLogoUrl: string;
    title: string;
    rssLink: string;
    pubDate: string;
    language: "bn" | "en";
    isReputed: boolean;
    isProvidedArticle?: boolean;
    /** -100 = strongly Side A, 0 = Neutral, +100 = strongly Side B */
    biasScore: number;
    side: BiasSide;
    shortReason: string;
}

export interface LoadedPhrase {
    phrase: string; // Exact verbatim substring from the article
    favors: BiasSide; // Which side this phrasing leans toward
    reason: string; // Brief explanation of why it's loaded/biased
}

export interface ArticleBiasDetail {
    decodedUrl: string;
    articleTitle: string;
    paragraphs: string[];
    loadedPhrases: LoadedPhrase[];
    overallSummary: string;
    refinedBiasScore: number;
    refinedSide: BiasSide;
    publishedDate?: string | null;
    fetchBlocked?: boolean; // Graceful fallback if Cloudflare blocks scraping
}

export interface BiasReport {
    id: string;
    queryHeadline: string;
    accuracyScore: number; // 0 - 100
    accuracySummary: string;
    sideA: BiasCategory;
    sideB: BiasCategory;
    outlets: OutletPlacement[];
    /** Keyed by outlet.id so lazy "Check Bias" updates are atomic in Firestore */
    articleDetails: Record<string, ArticleBiasDetail>;
    createdAt: number;
}
