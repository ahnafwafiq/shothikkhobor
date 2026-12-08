"use server";

import { GoogleGenAI, Type } from "@google/genai/node";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { adminDb, verifyAppCheckToken } from "@/lib/firebase-admin";
import { searchTopicArticles, type RssArticle } from "@/lib/newsRSS";
import type { ArticleBiasDetail, BiasReport, BiasSide, OutletPlacement } from "@/types/biasReport";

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

class BiasInputError extends Error {}

const SOCIAL_MEDIA_HOSTS = [
    "facebook.com",
    "fb.watch",
    "instagram.com",
    "threads.net",
    "twitter.com",
    "x.com",
    "tiktok.com",
    "reddit.com",
    "youtube.com",
    "youtu.be",
    "linkedin.com",
    "pinterest.com",
    "snapchat.com",
    "discord.com",
    "telegram.org",
    "t.me",
    "whatsapp.com",
    "vk.com",
];

function getArticleUrl(input: string): URL | null {
    const trimmed = input.trim();
    if (/^(?:file|javascript|data|ftp):/i.test(trimmed)) {
        throw new BiasInputError("Please provide a valid public article link.");
    }
    const looksLikeUrl =
        /^(?:[a-z][a-z0-9+.-]*:\/\/|www\.)/i.test(trimmed) ||
        (!/\s/.test(trimmed) &&
            /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s]*)?$/i.test(trimmed));

    if (!looksLikeUrl) return null;

    try {
        const url = new URL(/^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
            throw new BiasInputError("Please provide a valid public article link.");
        }
        if (url.username || url.password) {
            throw new BiasInputError("Please provide a valid public article link.");
        }
        return url;
    } catch (error) {
        if (error instanceof BiasInputError) throw error;
        throw new BiasInputError("Please provide a valid public article link.");
    }
}

function isPublicIpAddress(address: string): boolean {
    const version = isIP(address);
    if (version === 4) {
        const octets = address.split(".").map(Number);
        const [a, b] = octets;
        return !(
            a === 0 ||
            a === 10 ||
            a === 127 ||
            (a === 100 && b >= 64 && b <= 127) ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            (a === 192 && b === 0) ||
            (a === 192 && b === 0 && octets[2] === 2) ||
            (a === 198 && (b === 18 || b === 19)) ||
            (a === 198 && b === 51 && octets[2] === 100) ||
            (a === 203 && b === 0 && octets[2] === 113) ||
            a >= 224
        );
    }
    if (version === 6) {
        const normalized = address.toLowerCase();
        return !(
            normalized === "::" ||
            normalized === "::1" ||
            normalized.startsWith("::ffff:") ||
            normalized.startsWith("fc") ||
            normalized.startsWith("fd") ||
            normalized.startsWith("fe8") ||
            normalized.startsWith("fe9") ||
            normalized.startsWith("fea") ||
            normalized.startsWith("feb") ||
            normalized.startsWith("ff") ||
            normalized.startsWith("2001:db8:")
        );
    }
    return false;
}

async function validatePublicArticleUrl(url: URL): Promise<void> {
    const hostname = url.hostname
        .toLowerCase()
        .replace(/^\[|\]$/g, "")
        .replace(/\.$/, "");
    if (url.port && url.port !== "80" && url.port !== "443") {
        throw new BiasInputError(
            "Please provide a public article link using its standard web address.",
        );
    }
    if (
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname.endsWith(".local") ||
        hostname.endsWith(".internal")
    ) {
        throw new BiasInputError("Please provide a publicly accessible news article link.");
    }

    const isSocialMedia = SOCIAL_MEDIA_HOSTS.some(
        (host) => hostname === host || hostname.endsWith(`.${host}`),
    );
    if (isSocialMedia) {
        throw new BiasInputError(
            "This social media site does not allow automated article access. Paste the news headline instead.",
        );
    }

    const addresses = isIP(hostname)
        ? [{ address: hostname }]
        : await lookup(hostname, { all: true, verbatim: true });

    if (addresses.length === 0 || addresses.some(({ address }) => !isPublicIpAddress(address))) {
        throw new BiasInputError("Please provide a publicly accessible news article link.");
    }
}

async function fetchPublicArticleHtml(startUrl: URL): Promise<{ url: URL; html: string }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
        let currentUrl = startUrl;

        for (let redirectCount = 0; redirectCount <= 5; redirectCount += 1) {
            await validatePublicArticleUrl(currentUrl);
            const response = await fetch(currentUrl, {
                redirect: "manual",
                signal: controller.signal,
                headers: {
                    "User-Agent":
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
                    Accept: "text/html,application/xhtml+xml",
                    "Accept-Language": "bn-BD,bn;q=0.9,en-US;q=0.8,en;q=0.7",
                },
            });

            if (response.status >= 300 && response.status < 400) {
                const location = response.headers.get("location");
                await response.body?.cancel();
                if (!location || redirectCount === 5) break;
                currentUrl = new URL(location, currentUrl);
                continue;
            }

            if (!response.ok) {
                await response.body?.cancel();
                throw new BiasInputError(
                    "We couldn't access that article. Check the link or paste the news headline instead.",
                );
            }

            const contentType = response.headers.get("content-type") ?? "";
            if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
                await response.body?.cancel();
                throw new BiasInputError("That link does not appear to be a news article webpage.");
            }

            if (Number(response.headers.get("content-length")) > 4_000_000) {
                await response.body?.cancel();
                throw new BiasInputError("That article page is too large to analyze.");
            }

            const reader = response.body?.getReader();
            if (!reader) {
                throw new BiasInputError("We couldn't read the article at that link.");
            }

            const chunks: Uint8Array[] = [];
            let totalBytes = 0;
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                totalBytes += value.byteLength;
                if (totalBytes > 4_000_000) {
                    await reader.cancel();
                    throw new BiasInputError("That article page is too large to analyze.");
                }
                chunks.push(value);
            }

            const bytes = new Uint8Array(totalBytes);
            let offset = 0;
            for (const chunk of chunks) {
                bytes.set(chunk, offset);
                offset += chunk.byteLength;
            }
            return { url: currentUrl, html: new TextDecoder().decode(bytes) };
        }

        throw new BiasInputError(
            "We couldn't access that article. Check the link or paste the news headline instead.",
        );
    } catch (error) {
        if (error instanceof BiasInputError) throw error;
        throw new BiasInputError(
            "We couldn't access that article. Check the link or paste the news headline instead.",
        );
    } finally {
        clearTimeout(timeout);
    }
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

async function createBiasReport(
    headline: string,
    providedArticle?: RssArticle,
): Promise<BiasCheckActionResult> {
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
