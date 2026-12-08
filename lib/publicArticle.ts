import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const BLOCKED_SOCIAL_HOSTS = [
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

export class PublicArticleError extends Error {}

export function getArticleUrl(input: string): URL | null {
    const trimmed = input.trim();
    if (/^(?:file|javascript|data|ftp):/i.test(trimmed)) {
        throw new PublicArticleError("Please provide a valid public article link.");
    }

    const looksLikeUrl =
        /^(?:[a-z][a-z0-9+.-]*:\/\/|www\.)/i.test(trimmed) ||
        (!/\s/.test(trimmed) &&
            /^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s]*)?$/i.test(trimmed));
    if (!looksLikeUrl) return null;

    try {
        const url = new URL(
            /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
        );
        if (url.protocol !== "http:" && url.protocol !== "https:") {
            throw new PublicArticleError("Please provide a valid public article link.");
        }
        if (url.username || url.password) {
            throw new PublicArticleError("Please provide a valid public article link.");
        }
        return url;
    } catch (error) {
        if (error instanceof PublicArticleError) throw error;
        throw new PublicArticleError("Please provide a valid public article link.");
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
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) {
        throw new PublicArticleError("Please provide a valid public article link.");
    }
    if (url.port && url.port !== "80" && url.port !== "443") {
        throw new PublicArticleError(
            "Please provide a public article link using its standard web address.",
        );
    }

    const hostname = url.hostname
        .toLowerCase()
        .replace(/^\[|\]$/g, "")
        .replace(/\.$/, "");
    if (
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname.endsWith(".local") ||
        hostname.endsWith(".internal")
    ) {
        throw new PublicArticleError("Please provide a publicly accessible news article link.");
    }

    if (BLOCKED_SOCIAL_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`))) {
        throw new PublicArticleError(
            "This social media site does not allow automated article access. Paste the news headline instead.",
        );
    }

    const addresses = isIP(hostname)
        ? [{ address: hostname }]
        : await lookup(hostname, { all: true, verbatim: true });

    if (addresses.length === 0 || addresses.some(({ address }) => !isPublicIpAddress(address))) {
        throw new PublicArticleError("Please provide a publicly accessible news article link.");
    }
}

export async function fetchPublicArticleHtml(startUrl: URL): Promise<{ url: URL; html: string }> {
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
                throw new PublicArticleError(
                    "We couldn't access that article. Check the link or paste the news headline instead.",
                );
            }

            const contentType = response.headers.get("content-type") ?? "";
            if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
                await response.body?.cancel();
                throw new PublicArticleError(
                    "That link does not appear to be a news article webpage.",
                );
            }

            if (Number(response.headers.get("content-length")) > 4_000_000) {
                await response.body?.cancel();
                throw new PublicArticleError("That article page is too large to analyze.");
            }

            const reader = response.body?.getReader();
            if (!reader) {
                throw new PublicArticleError("We couldn't read the article at that link.");
            }

            const chunks: Uint8Array[] = [];
            let totalBytes = 0;
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                totalBytes += value.byteLength;
                if (totalBytes > 4_000_000) {
                    await reader.cancel();
                    throw new PublicArticleError("That article page is too large to analyze.");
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

        throw new PublicArticleError(
            "We couldn't access that article. Check the link or paste the news headline instead.",
        );
    } catch (error) {
        if (error instanceof PublicArticleError) throw error;
        throw new PublicArticleError(
            "We couldn't access that article. Check the link or paste the news headline instead.",
        );
    } finally {
        clearTimeout(timeout);
    }
}
