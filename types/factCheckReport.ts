import type { RssArticle } from "@/lib/newsRSS";

export type FactCheckVerdict =
    "verified" | "mostly_accurate" | "mixed" | "mostly_inaccurate" | "false" | "unverified";

export type FactCheckClaimStatus = "supported" | "partly_supported" | "contradicted" | "unverified";

export interface FactCheckFinding {
    claim: string;
    status: FactCheckClaimStatus;
    explanation: string;
    evidence: string;
}

export interface FactCheckSource {
    title: string;
    url: string;
    domain: string;
}

export interface FactCheckReport {
    id: string;
    queryHeadline: string;
    verdict: FactCheckVerdict;
    accuracyScore: number;
    evidenceStrength: "strong" | "moderate" | "limited";
    summary: string;
    findings: FactCheckFinding[];
    articles: RssArticle[];
    groundedSources: FactCheckSource[];
    createdAt: number;
    inputType: "headline" | "article" | "image";
    sourceInput: string;
    inputImageUrl?: string;
    articleUrl?: string;
    articlePreviewImageUrl?: string;
    articleFetchBlocked: boolean;
    articleFetchNote?: string;
    articleTextTruncated?: boolean;
}
