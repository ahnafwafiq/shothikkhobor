"use server";

import { GoogleGenAI, Type } from "@google/genai/node";
import { randomUUID } from "node:crypto";
import { adminDb, verifyAppCheckToken } from "@/lib/firebase-admin";
import {
    fetchPublicArticleHtml,
    getArticleUrl,
    PublicArticleError as BiasInputError,
} from "@/lib/publicArticle";
import { searchTopicArticles, type RssArticle } from "@/lib/newsRSS";
import type { ArticleBiasDetail, BiasReport, BiasSide, OutletPlacement } from "@/types/biasReport";

import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { GoogleDecoder } from "google-news-url-decoder";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
const REGENERATE_AFTER_MS = 3 * 60 * 60 * 1000;
const ARTICLE_BIAS_LOCK_TTL_MS = 5 * 60 * 1000;

const initialBiasSchema = {
    type: Type.OBJECT,
    properties: {
        accuracyScore: { type: Type.NUMBER },
        accuracySummary: { type: Type.STRING },
        sideA: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
            },
            required: ["name", "description"],
        },
        sideB: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
            },
            required: ["name", "description"],
        },
        placements: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    index: { type: Type.NUMBER },
                    biasScore: { type: Type.NUMBER }, // -100 to +100
                    side: { type: Type.STRING, enum: ["sideA", "neutral", "sideB"] },
                    shortReason: { type: Type.STRING },
                },
                required: ["index", "biasScore", "side", "shortReason"],
            },
        },
    },
    required: ["accuracyScore", "accuracySummary", "sideA", "sideB", "placements"],
};

type BiasCheckActionResult = {
    reportId: string;
    error: boolean;
    errorMessage?: string;
};

interface InitialBiasResult {
    accuracyScore: number;
    accuracySummary: string;
    sideA: BiasReport["sideA"];
    sideB: BiasReport["sideB"];
    placements: {
        index: number;
        biasScore: number;
        side: BiasSide;
        shortReason: string;
    }[];
}

async function fetchProvidedArticle(url: URL): Promise<{ headline: string; article: RssArticle }> {
    const { url: finalUrl, html } = await fetchPublicArticleHtml(url);
    const { document } = parseHTML(html);
    const publishedDate = extractPublishedDate(document as unknown as Document);
    const reader = new Readability(document as unknown as Document);
    const parsed = reader.parse();
    const title = parsed?.title?.trim() || "";
    const paragraphs = (parsed?.textContent ?? "")
        .split(/\n+/)
        .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
        .filter((paragraph) => paragraph.length > 35);
    const bodyLength = paragraphs.reduce((length, paragraph) => length + paragraph.length, 0);

    if (title.length < 12 || tokenizeHeadline(title).length < 3 || bodyLength < 200) {
        throw new BiasInputError(
            "That link doesn't contain a readable news article. Paste a news headline or a public article page.",
        );
    }

    const sourceDomain = finalUrl.hostname.replace(/^www\./, "").toLowerCase();
    const sourceName = sourceDomain.split(".")[0] || sourceDomain;

    return {
        headline: title,
        article: {
            title,
            link: finalUrl.toString(),
            pubDate: publishedDate ?? "",
            publishedTimestamp: publishedDate ? Date.parse(publishedDate) : 0,
            sourceName,
            sourceDomain,
            sourceLogoUrl: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(sourceDomain)}&sz=128`,
            isReputed: false,
            language: /[\u0980-\u09FF]/.test(`${title} ${paragraphs.slice(0, 3).join(" ")}`)
                ? "bn"
                : "en",
            relevanceScore: 100,
            isProvidedArticle: true,
        },
    };
}

function tokenizeHeadline(headline: string): string[] {
    return headline
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\s]+/gu, " ")
        .split(/\s+/)
        .filter(Boolean);
}

function isSameArticle(rssArticle: RssArticle, providedArticle: RssArticle): boolean {
    const normalize = (title: string) =>
        title
            .toLowerCase()
            .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
            .trim();
    if (rssArticle.sourceDomain !== providedArticle.sourceDomain) return false;
    if (normalize(rssArticle.title) === normalize(providedArticle.title)) return true;

    const rssWords = new Set(tokenizeHeadline(rssArticle.title));
    const providedWords = new Set(tokenizeHeadline(providedArticle.title));
    const overlap = [...rssWords].filter((word) => providedWords.has(word)).length;
    return overlap / Math.max(1, Math.min(rssWords.size, providedWords.size)) >= 0.8;
}

async function generateBiasReportData(
    headline: string,
    providedArticle?: RssArticle,
): Promise<Omit<BiasReport, "id">> {
    const cleanHeadline = headline.trim();
    if (!cleanHeadline) throw new Error("Please enter a news headline.");

    // 1. Fetch bilingual articles via your RSS engine
    const { articles, queriesUsed } = await searchTopicArticles(cleanHeadline, {
        timeWindow: "30d",
        maxResults: 16,
        requireHeadlineValidation: true,
    });

    if (!queriesUsed.headlineValidationSucceeded) {
        throw new BiasInputError("Could not validate this headline. Please try again.");
    }

    if (!queriesUsed.isValidNewsHeadline) {
        throw new BiasInputError(
            "That doesn't look like a valid news headline. Enter a real news headline or paste a news article link.",
        );
    }

    if (articles.length === 0 && !providedArticle) {
        throw new Error("No media coverage found for this headline.");
    }

    // Keep one representative article per outlet so the graph stays uncluttered
    const uniqueByOutlet = new Map<string, (typeof articles)[number]>();
    for (const art of articles) {
        const key = art.sourceDomain || art.sourceName.toLowerCase();
        if (!uniqueByOutlet.has(key)) uniqueByOutlet.set(key, art);
    }
    const outletArticles = Array.from(uniqueByOutlet.values()).slice(0, 14);
    if (
        providedArticle &&
        !outletArticles.some((article) => isSameArticle(article, providedArticle))
    ) {
        outletArticles.unshift(providedArticle);
    }

    const indexedHeadlines = outletArticles.map((a, index) => ({
        index,
        outlet: a.sourceName,
        isReputed: a.isReputed,
        isProvidedArticle: a.isProvidedArticle ?? false,
        language: a.language,
        headline: a.title,
    }));

    // 2. Dynamically define Side A vs Side B + score accuracy & outlet framing
    const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `
You are an impartial Bangladeshi media bias analyst.
USER HEADLINE: "${cleanHeadline}"

LIVE MEDIA COVERAGE FOUND:
${JSON.stringify(indexedHeadlines)}

TASKS:
1. Define TWO specific opposing sides relevant to THIS exact news story:
   - sideA & sideB (e.g., "BNP" vs "Jamaat", "Government" vs "Opposition", "Protesters" vs "Authorities", "Consumers" vs "Syndicate/Businesses").
   - Keep each name short (1-3 words) and give a neutral 1-sentence description.
2. Score accuracyScore (0-100):
   - High (75-100) if multiple reputed independent Bangladeshi outlets corroborate the core event.
   - Mid (45-74) if coverage is limited, unconfirmed, or contradictory.
   - Low (0-44) if zero/few reputed outlets confirm the headline claim.
   - Write a 2-sentence accuracySummary.
3. For EVERY item in the list (matching its exact "index"):
   - Analyze headline wording, framing, passive/active voice, and blame attribution.
   - Assign biasScore from -100 (strongly favors sideA) to +100 (strongly favors sideB), with -15 to +15 as "neutral".
   - Set "side" to "sideA" (score < -15), "neutral" (-15 to 15), or "sideB" (score > 15).
   - Provide a concise 1-sentence shortReason citing specific framing cues.
    `.trim(),
        config: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: initialBiasSchema,
        },
    });

    const parsed = JSON.parse(response.text!) as InitialBiasResult;
    const placementMap = new Map(
        parsed.placements.map((placement) => [placement.index, placement]),
    );

    const outlets: OutletPlacement[] = outletArticles.map((art, index) => {
        const p = placementMap.get(index) ?? {
            biasScore: 0,
            side: "neutral",
            shortReason: "Standard headline reporting.",
        };
        return {
            id: `outlet_${index}`,
            sourceName: art.sourceName,
            sourceDomain: art.sourceDomain,
            sourceLogoUrl: art.sourceLogoUrl,
            title: art.title,
            rssLink: art.link,
            pubDate: art.pubDate,
            language: art.language,
            isProvidedArticle: art.isProvidedArticle ?? false,
            isReputed: art.isReputed,
            biasScore: Math.max(-100, Math.min(100, Math.round(p.biasScore))),
            side: p.side,
            shortReason: p.shortReason,
        };
    });

    const reportData: Omit<BiasReport, "id"> = {
        queryHeadline: cleanHeadline,
        accuracyScore: Math.max(0, Math.min(100, Math.round(parsed.accuracyScore))),
        accuracySummary: parsed.accuracySummary,
        sideA: parsed.sideA,
        sideB: parsed.sideB,
        outlets,
        articleDetails: {},
        createdAt: Date.now(),
    };

    return reportData;
}

async function createBiasReport(
    headline: string,
    providedArticle?: RssArticle,
): Promise<BiasCheckActionResult> {
    const reportData = await generateBiasReportData(headline, providedArticle);
    const docRef = await adminDb.collection("biasReports").add(reportData);
    return { reportId: docRef.id, error: false };
}

function getBiasCheckErrorMessage(error: unknown): string {
    if (error instanceof BiasInputError) return error.message;
    const message = error instanceof Error ? error.message : String(error);
    if (
        message.includes("RESOURCE_EXHAUSTED") ||
        message.includes("prepayment credits are depleted") ||
        message.includes('status":402')
    ) {
        return "The AI analysis service is temporarily unavailable because its usage credits are depleted. Please try again later.";
    }

    return "Could not analyze the submitted news. Please try again.";
}

export async function handleBiasCheckSubmitServer(
    headlineOrUrl: string,
    appCheckToken: string,
): Promise<BiasCheckActionResult> {
    if (!appCheckToken) {
        return {
            reportId: "",
            error: true,
            errorMessage: "Human verification failed. Refresh the page and try again.",
        };
    }

    try {
        await verifyAppCheckToken(appCheckToken);
    } catch (error) {
        console.error("Firebase App Check token verification failed:", error);
        return {
            reportId: "",
            error: true,
            errorMessage: "Human verification failed. Refresh the page and try again.",
        };
    }

    try {
        const input = typeof headlineOrUrl === "string" ? headlineOrUrl.trim() : "";
        if (!input) {
            throw new BiasInputError("Please enter a news headline or paste an article link.");
        }

        const articleUrl = getArticleUrl(input);
        if (articleUrl) {
            const provided = await fetchProvidedArticle(articleUrl);
            return await createBiasReport(provided.headline, provided.article);
        }

        return await createBiasReport(input);
    } catch (error) {
        if (!(error instanceof BiasInputError)) console.error("Bias analysis failed:", error);

        return {
            reportId: "",
            error: true,
            errorMessage: getBiasCheckErrorMessage(error),
        };
    }
}

export async function regenerateBiasReport(
    reportId: string,
    appCheckToken: string,
): Promise<{ success: boolean; errorMessage?: string }> {
    try {
        if (!appCheckToken) {
            throw new BiasInputError("Human verification failed. Refresh the page and try again.");
        }
        try {
            await verifyAppCheckToken(appCheckToken);
        } catch (error) {
            console.error("Firebase App Check token verification failed:", error);
            throw new BiasInputError("Human verification failed. Refresh the page and try again.");
        }

        if (!reportId?.trim()) {
            throw new BiasInputError("This report could not be regenerated.");
        }

        const reportRef = adminDb.collection("biasReports").doc(reportId);
        const snapshot = await reportRef.get();
        if (!snapshot.exists) throw new BiasInputError("This report could not be found.");

        const stored = snapshot.data() as Omit<BiasReport, "id">;
        const createdAt = Number(stored.createdAt);
        if (!Number.isFinite(createdAt) || Date.now() - createdAt < REGENERATE_AFTER_MS) {
            throw new BiasInputError("This report was generated recently. Try again later.");
        }

        const providedOutlet = stored.outlets.find((outlet) => outlet.isProvidedArticle);
        const providedArticle: RssArticle | undefined = providedOutlet
            ? {
                  title: providedOutlet.title,
                  link: providedOutlet.rssLink,
                  pubDate: providedOutlet.pubDate,
                  publishedTimestamp: Date.parse(providedOutlet.pubDate) || 0,
                  sourceName: providedOutlet.sourceName,
                  sourceDomain: providedOutlet.sourceDomain,
                  sourceLogoUrl: providedOutlet.sourceLogoUrl,
                  isReputed: providedOutlet.isReputed,
                  isProvidedArticle: true,
                  language: providedOutlet.language,
                  relevanceScore: 100,
              }
            : undefined;

        const refreshedReport = await generateBiasReportData(stored.queryHeadline, providedArticle);
        await reportRef.set(refreshedReport);
        return { success: true };
    } catch (error) {
        if (!(error instanceof BiasInputError)) {
            console.error("Bias report regeneration failed:", error);
        }
        return {
            success: false,
            errorMessage: getBiasCheckErrorMessage(error),
        };
    }
}

// Functionality for individual article bias report

const articleBiasSchema = {
    type: Type.OBJECT,
    properties: {
        overallSummary: { type: Type.STRING },
        refinedBiasScore: { type: Type.NUMBER },
        refinedSide: { type: Type.STRING, enum: ["sideA", "neutral", "sideB"] },
        loadedPhrases: {
            type: Type.ARRAY,
            items: {
                type: Type.OBJECT,
                properties: {
                    phrase: { type: Type.STRING },
                    favors: { type: Type.STRING, enum: ["sideA", "neutral", "sideB"] },
                    reason: { type: Type.STRING },
                },
                required: ["phrase", "favors", "reason"],
            },
        },
    },
    required: ["overallSummary", "refinedBiasScore", "refinedSide", "loadedPhrases"],
};

async function fetchCleanArticle(rssUrl: string): Promise<{
    decodedUrl: string;
    title: string;
    publishedDate: string | null;
    paragraphs: string[];
    blocked: boolean;
}> {
    // 1. Decode Google News redirect URL -> real publisher URL
    let decodedUrl = rssUrl;
    try {
        const decoder = new GoogleDecoder();
        const res = await decoder.decode(rssUrl);
        if (res?.status && res.decoded_url) {
            decodedUrl = res.decoded_url;
        }
    } catch {
        // Keep original URL as fallback
    }

    // 2. Fetch HTML and strip navigation/ads using Readability
    try {
        const page = await fetchPublicArticleHtml(new URL(decodedUrl));
        decodedUrl = page.url.toString();
        const html = page.html;
        const { document } = parseHTML(html);
        const publishedDate = extractPublishedDate(document as unknown as Document);
        const reader = new Readability(document as unknown as Document);
        const parsed = reader.parse();

        const rawText = parsed?.textContent?.trim() || "";
        const paragraphs = rawText
            .split(/\n+/)
            .map((p) => p.replace(/\s+/g, " ").trim())
            .filter((p) => p.length > 35);

        if (paragraphs.length === 0) {
            return {
                decodedUrl,
                title: parsed?.title || "",
                publishedDate,
                paragraphs: [],
                blocked: true,
            };
        }

        return {
            decodedUrl,
            title: parsed?.title || "",
            publishedDate,
            paragraphs: paragraphs.slice(0, 30), // Cap length for clean rendering & token speed
            blocked: false,
        };
    } catch {
        return { decodedUrl, title: "", publishedDate: null, paragraphs: [], blocked: true };
    }
}

function extractPublishedDate(document: Document): string | null {
    const selectors = [
        'meta[property="article:published_time"]',
        'meta[property="og:published_time"]',
        'meta[name="pubdate"]',
        'meta[name="publishdate"]',
        'meta[name="date"]',
        'meta[name="parsely-pub-date"]',
        '[itemprop="datePublished"]',
        "time[datetime]",
    ];

    for (const selector of selectors) {
        const element = document.querySelector(selector);
        const value =
            element?.getAttribute("content") ??
            element?.getAttribute("datetime") ??
            element?.textContent?.trim();
        if (!value) continue;

        const timestamp = Date.parse(value);
        if (Number.isNaN(timestamp)) continue;

        return new Date(timestamp).toISOString();
    }

    return null;
}

export async function checkArticleBiasAction(
    reportId: string,
    outletId: string,
    appCheckToken: string,
): Promise<ArticleBiasDetail> {
    if (!reportId?.trim()) {
        throw new Error("Missing reportId. Make sure report.id is passed from page.tsx.");
    }
    if (!appCheckToken) {
        throw new BiasInputError("Human verification failed. Refresh the page and try again.");
    }
    try {
        await verifyAppCheckToken(appCheckToken);
    } catch (error) {
        console.error("Firebase App Check token verification failed:", error);
        throw new BiasInputError("Human verification failed. Refresh the page and try again.");
    }

    const docRef = adminDb.collection("biasReports").doc(reportId);
    const lockRef = docRef.collection("articleBiasAnalysisLocks").doc(outletId);
    const leaseId = randomUUID();
    const leaseExpiresAt = Date.now() + ARTICLE_BIAS_LOCK_TTL_MS;
    let report: Omit<BiasReport, "id"> | undefined;
    let outlet: OutletPlacement | undefined;
    let cachedDetail: ArticleBiasDetail | undefined;

    await adminDb.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(docRef);
        if (!snapshot.exists) throw new Error("Report not found.");

        report = snapshot.data() as Omit<BiasReport, "id">;
        outlet = report.outlets.find((item) => item.id === outletId);
        if (!outlet) throw new Error("Outlet not found in this report.");

        cachedDetail = report.articleDetails?.[outletId];
        if (cachedDetail) return;

        const lockSnapshot = await transaction.get(lockRef);
        const activeLeaseExpiry = Number(lockSnapshot.data()?.leaseExpiresAt);
        if (lockSnapshot.exists && activeLeaseExpiry > Date.now()) {
            throw new BiasInputError("This article is already being analyzed. Please try again.");
        }

        transaction.set(lockRef, { leaseId, leaseExpiresAt });
    });

    if (cachedDetail) return cachedDetail;
    if (!report || !outlet) throw new Error("Could not prepare article bias analysis.");

    try {
        const fetched = await fetchCleanArticle(outlet.rssLink);
        const textToAnalyze = fetched.blocked
            ? outlet.title
            : `${fetched.title || outlet.title}\n\n${fetched.paragraphs.join("\n\n")}`;

        const response = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: `
Analyze this article from "${outlet.sourceName}" for loaded language, framing bias, emotional adjectives, or one-sided attribution.

STORY SIDES:
- sideA: ${report.sideA.name} (${report.sideA.description})
- sideB: ${report.sideB.name} (${report.sideB.description})

ARTICLE TEXT:
"""
${textToAnalyze.slice(0, 12000)}
"""

STRICT RULES FOR loadedPhrases:
- Return 3 to 10 phrases (or empty array [] if genuinely neutral/objective).
- EVERY "phrase" MUST be an EXACT, character-for-character verbatim substring copied from the ARTICLE TEXT above (same Bangla/English spelling and punctuation) so it can be highlighted programmatically.
- Keep each phrase between 2 and 12 words.
- Explain briefly in "reason" why that phrase tilts toward sideA, sideB, or sensationalism.
    `.trim(),
            config: {
                temperature: 0,
                responseMimeType: "application/json",
                responseSchema: articleBiasSchema,
            },
        });

        const aiResult = JSON.parse(response.text!);
        const fullBody = fetched.blocked ? outlet.title : fetched.paragraphs.join("\n");
        const verifiedPhrases = (aiResult.loadedPhrases || []).filter(
            (item: { phrase: string }) =>
                item.phrase &&
                item.phrase.trim().length > 2 &&
                fullBody.includes(item.phrase.trim()),
        );

        const detail: ArticleBiasDetail = {
            decodedUrl: fetched.decodedUrl,
            articleTitle: fetched.title || outlet.title,
            paragraphs: fetched.blocked ? [outlet.title] : fetched.paragraphs,
            loadedPhrases: verifiedPhrases,
            overallSummary: aiResult.overallSummary,
            refinedBiasScore: Math.max(-100, Math.min(100, Math.round(aiResult.refinedBiasScore))),
            refinedSide: aiResult.refinedSide,
            publishedDate: fetched.publishedDate ?? (outlet.pubDate || null),
            fetchBlocked: fetched.blocked,
        };

        return await adminDb.runTransaction(async (transaction) => {
            const currentReportSnapshot = await transaction.get(docRef);
            const lockSnapshot = await transaction.get(lockRef);
            if (!currentReportSnapshot.exists) throw new Error("Report not found.");
            if (lockSnapshot.data()?.leaseId !== leaseId) {
                throw new Error("Article bias analysis lease expired. Please try again.");
            }

            const currentReport = currentReportSnapshot.data() as Omit<BiasReport, "id">;
            const existingDetail = currentReport.articleDetails?.[outletId];
            if (existingDetail) {
                transaction.delete(lockRef);
                return existingDetail;
            }

            transaction.update(docRef, {
                [`articleDetails.${outletId}`]: detail,
            });
            transaction.delete(lockRef);
            return detail;
        });
    } catch (error) {
        try {
            await adminDb.runTransaction(async (transaction) => {
                const lockSnapshot = await transaction.get(lockRef);
                if (lockSnapshot.data()?.leaseId === leaseId) transaction.delete(lockRef);
            });
        } catch (releaseError) {
            console.error("Could not release article bias analysis lease:", releaseError);
        }
        throw error;
    }
}
