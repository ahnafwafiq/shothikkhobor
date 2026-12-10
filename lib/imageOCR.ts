import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export interface PhotocardExtraction {
    isNewsRelated: boolean;
    language: "bn" | "en" | "mixed";
    headline: string;
    subheadlineOrQuote: string | null;
    quotedPerson: {
        name: string | null;
        designation: string | null;
    };
    claimedOutlet: {
        name: string | null;
        websiteOrHandle: string | null;
    };
    publishedDateText: string | null;
    watermarksAndFooters: string[];
    rawVerbatimText: string;
    visualContext: {
        sceneSummary: string;
        visiblePeopleOrEntities: string[];
        layoutAndVisualCues: string[];
    };
    coreClaimForVerification: string;
}

const photocardSchema = {
    type: Type.OBJECT,
    properties: {
        isNewsRelated: { type: Type.BOOLEAN },
        language: { type: Type.STRING, enum: ["bn", "en", "mixed"] },
        headline: { type: Type.STRING },
        subheadlineOrQuote: { type: Type.STRING, nullable: true },
        quotedPerson: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING, nullable: true },
                designation: { type: Type.STRING, nullable: true },
            },
            required: ["name", "designation"],
        },
        claimedOutlet: {
            type: Type.OBJECT,
            properties: {
                name: { type: Type.STRING, nullable: true },
                websiteOrHandle: { type: Type.STRING, nullable: true },
            },
            required: ["name", "websiteOrHandle"],
        },
        publishedDateText: { type: Type.STRING, nullable: true },
        watermarksAndFooters: { type: Type.ARRAY, items: { type: Type.STRING } },
        rawVerbatimText: { type: Type.STRING },
        visualContext: {
            type: Type.OBJECT,
            properties: {
                sceneSummary: { type: Type.STRING },
                visiblePeopleOrEntities: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                },
                layoutAndVisualCues: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                },
            },
            required: ["sceneSummary", "visiblePeopleOrEntities", "layoutAndVisualCues"],
        },
        coreClaimForVerification: { type: Type.STRING },
    },
    required: [
        "isNewsRelated",
        "language",
        "headline",
        "subheadlineOrQuote",
        "quotedPerson",
        "claimedOutlet",
        "publishedDateText",
        "watermarksAndFooters",
        "rawVerbatimText",
        "visualContext",
        "coreClaimForVerification",
    ],
};

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function extractPhotocardData(firebaseImageUrl: string): Promise<PhotocardExtraction> {
    // Downloads original image bytes from Firebase Storage
    const res = await fetch(firebaseImageUrl);
    if (!res.ok) {
        throw new Error(`Failed to fetch uploaded image (${res.status})`);
    }

    const rawMime = res.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg";
    const mimeType = ALLOWED_MIME_TYPES.has(rawMime) ? rawMime : "image/jpeg";
    const arrayBuffer = await res.arrayBuffer();

    // Guard against oversized payloads (keep under 10 MB for inlineData)
    if (arrayBuffer.byteLength > 10 * 1024 * 1024) {
        throw new Error("Uploaded image exceeds the 10MB limit.");
    }

    const base64Image = Buffer.from(arrayBuffer).toString("base64");

    // Single-pass multimodal OCR + visual context extraction
    const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [
            {
                inlineData: {
                    mimeType,
                    data: base64Image,
                },
            },
            {
                text: `
You are an expert Bangladeshi news-photocard OCR and visual analyst.
Extract ALL information from this image with maximum fidelity.

STRICT RULES:
1. rawVerbatimText: Transcribe EVERY visible word, number, date, ticker, logo text, watermark, and footer URL from top to bottom in its original Bangla/English script. Do NOT translate, summarize, or fix typos/spelling errors.
2. headline: Extract the main news headline verbatim. If it's a quote card, put the main quote/headline here.
3. claimedOutlet: Identify any newsroom logo, masthead, or footer domain (e.g., "Prothom Alo", "Jamuna TV", "Somoy TV", "Kalbela"). Set null if none is visible.
4. publishedDateText: Capture any visible date or timestamp exactly as printed (Bangla or English).
5. visualContext.sceneSummary: In 2–3 concise English sentences, describe what the photograph/graphic shows (setting, action, mood, collage layout).
6. visualContext.visiblePeopleOrEntities: List identifiable public figures, organizations, flags, uniforms, or locations clearly visible in the photo (only state names you are confident about; otherwise describe neutrally, e.g., "man in white panjabi speaking at a press podium").
7. visualContext.layoutAndVisualCues: Briefly note objective visual cues relevant to authenticity—such as screenshot UI bars (Facebook/WhatsApp), watermarks ("Made with Canva", "PixelLab"), mismatched fonts, heavy compression, or visible photo cutouts.
8. coreClaimForVerification: Write one clean, neutral sentence summarizing the exact factual claim being made so it can be cross-checked against news articles.
9. If the image is NOT news-related at all (e.g., a random selfie or blank photo), set isNewsRelated to false.
        `.trim(),
            },
        ],
        config: {
            temperature: 0,
            responseMimeType: "application/json",
            responseSchema: photocardSchema,
        },
    });

    return JSON.parse(response.text!) as PhotocardExtraction;
}
