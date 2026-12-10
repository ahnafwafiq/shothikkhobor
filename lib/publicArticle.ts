import "server-only";

import { request as httpRequest, type IncomingMessage } from "node:http";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpsRequest } from "node:https";
import type { LookupAddress } from "node:dns";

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

function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(signal.reason);
            return;
        }

        const onAbort = () => {
            signal.removeEventListener("abort", onAbort);
            reject(signal.reason);
        };
        signal.addEventListener("abort", onAbort, { once: true });

        promise.then(
            (value) => {
                signal.removeEventListener("abort", onAbort);
                resolve(value);
            },
            (error: unknown) => {
                signal.removeEventListener("abort", onAbort);
                reject(error);
            },
        );
    });
}

async function validatePublicArticleUrl(url: URL, signal: AbortSignal): Promise<LookupAddress[]> {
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

    const ipVersion = isIP(hostname);
    const addresses: LookupAddress[] = ipVersion
        ? [{ address: hostname, family: ipVersion }]
        : await raceWithAbort(lookup(hostname, { all: true, verbatim: true }), signal);

    if (addresses.length === 0 || addresses.some(({ address }) => !isPublicIpAddress(address))) {
        throw new PublicArticleError("Please provide a publicly accessible news article link.");
    }

    return addresses;
}

export async function fetchPublicArticleHtml(startUrl: URL): Promise<{ url: URL; html: string }> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    try {
        let currentUrl = startUrl;

        for (let redirectCount = 0; redirectCount <= 5; redirectCount += 1) {
            const resolvedAddress = await validatePublicArticleUrl(currentUrl, controller.signal);
            const request = currentUrl.protocol === "https:" ? httpsRequest : httpRequest;
            const response = await new Promise<IncomingMessage>((resolve, reject) => {
                const requestOperation = request(currentUrl, {
                    signal: controller.signal,
                    headers: {
                        "User-Agent":
                            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
                        Accept: "text/html,application/xhtml+xml",
                        "Accept-Language": "bn-BD,bn;q=0.9,en-US;q=0.8,en;q=0.7",
                    },
                    lookup: (_hostname, options, callback) => {
                        if (options.all) {
                            callback(null, resolvedAddress);
                        } else {
                            const address = resolvedAddress[0];
                            callback(null, address.address, address.family);
                        }
                    },
                });
                requestOperation.once("response", resolve);
                requestOperation.once("error", reject);
                requestOperation.end();
            });

            const status = response.statusCode ?? 0;
            if (status >= 300 && status < 400) {
                const location = response.headers.location;
                response.resume();
                if (!location || redirectCount === 5) break;
                currentUrl = new URL(location, currentUrl);
                continue;
            }

            if (status < 200 || status >= 300) {
                response.resume();
                throw new PublicArticleError(
                    "We couldn't access that article. Check the link or paste the news headline instead.",
                );
            }

            const contentType = String(response.headers["content-type"] ?? "");
            if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
                response.resume();
                throw new PublicArticleError(
                    "That link does not appear to be a news article webpage.",
                );
            }

            if (Number(response.headers["content-length"]) > 4_000_000) {
                response.resume();
                throw new PublicArticleError("That article page is too large to analyze.");
            }

            const chunks: Buffer[] = [];
            let totalBytes = 0;
            for await (const chunk of response) {
                const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
                totalBytes += bytes.byteLength;
                if (totalBytes > 4_000_000) {
                    response.destroy();
                    throw new PublicArticleError("That article page is too large to analyze.");
                }
                chunks.push(bytes);
            }

            return { url: currentUrl, html: Buffer.concat(chunks, totalBytes).toString("utf8") };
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
