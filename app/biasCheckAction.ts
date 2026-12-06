"use server";

import { GoogleGenAI, Type } from "@google/genai/node";
import { adminDb } from "@/lib/firebase-admin";
import { searchTopicArticles } from "@/lib/newsRSS";
import type { ArticleBiasDetail, BiasReport, OutletPlacement } from "@/types/biasReport";

import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { GoogleDecoder } from "google-news-url-decoder";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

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

async function createBiasReport(headline: string): Promise<BiasCheckActionResult> {
    const cleanHeadline = headline.trim();
    if (!cleanHeadline) throw new Error("Please enter a news headline.");

    // 1. Fetch bilingual articles via your RSS engine
    const { articles } = await searchTopicArticles(cleanHeadline, {
        timeWindow: "30d",
        maxResults: 16,
    });

    if (articles.length === 0) {
        throw new Error("No media coverage found for this headline.");
    }

    // Keep one representative article per outlet so the graph stays uncluttered
    const uniqueByOutlet = new Map<string, (typeof articles)[number]>();
    for (const art of articles) {
        const key = art.sourceDomain || art.sourceName.toLowerCase();
        if (!uniqueByOutlet.has(key)) uniqueByOutlet.set(key, art);
    }
    const outletArticles = Array.from(uniqueByOutlet.values()).slice(0, 14);

    const indexedHeadlines = outletArticles.map((a, index) => ({
        index,
        outlet: a.sourceName,
        isReputed: a.isReputed,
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

    const parsed = JSON.parse(response.text!);

    const placementMap = new Map<number, any>(parsed.placements.map((p: any) => [p.index, p]));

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

    const docRef = await adminDb.collection("biasReports").add(reportData);
    return { reportId: docRef.id, error: false };
}

function getBiasCheckErrorMessage(error: unknown): string {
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
    headline: string,
    appCheckToken: string,
): Promise<BiasCheckActionResult> {
    try {
        return await createBiasReport(headline);
    } catch (error) {
        console.error("Bias analysis failed:", error);
        return {
            reportId: "",
            error: true,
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
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);

        const htmlRes = await fetch(decodedUrl, {
            signal: controller.signal,
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
                "Accept-Language": "bn-BD,bn;q=0.9,en-US;q=0.8,en;q=0.7",
            },
        });
        clearTimeout(timeout);

        if (!htmlRes.ok) {
            return { decodedUrl, title: "", publishedDate: null, paragraphs: [], blocked: true };
        }

        const html = await htmlRes.text();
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
): Promise<ArticleBiasDetail> {
    if (!reportId?.trim()) {
        throw new Error("Missing reportId. Make sure report.id is passed from page.tsx.");
    }
    const docRef = adminDb.collection("biasReports").doc(reportId);
    const snap = await docRef.get();
    if (!snap.exists) throw new Error("Report not found.");

    const report = snap.data() as Omit<BiasReport, "id">;

    // Return immediately if already analyzed & cached in Firestore
    if (report.articleDetails?.[outletId]) {
        return report.articleDetails[outletId];
    }

    const outlet = report.outlets.find((o) => o.id === outletId);
    if (!outlet) throw new Error("Outlet not found in this report.");

    // 1. Lazy-fetch full article text now
    const fetched = await fetchCleanArticle(outlet.rssLink);
    const textToAnalyze = fetched.blocked
        ? outlet.title
        : `${fetched.title || outlet.title}\n\n${fetched.paragraphs.join("\n\n")}`;

    // 2. Ask Gemini to extract exact verbatim loaded phrases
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

    // Keep only phrases that genuinely exist verbatim in the rendered text
    const fullBody = fetched.blocked ? outlet.title : fetched.paragraphs.join("\n");
    const verifiedPhrases = (aiResult.loadedPhrases || []).filter(
        (item: { phrase: string }) =>
            item.phrase && item.phrase.trim().length > 2 && fullBody.includes(item.phrase.trim()),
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

    // 3. Cache into Firestore map so future clicks on this outlet are instant
    await docRef.update({
        [`articleDetails.${outletId}`]: detail,
    });

    return detail;
}
