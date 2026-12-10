"use client";

import { Title, VisuallyHidden } from "@mantine/core";
import { useReducedMotion } from "@mantine/hooks";
import { useEffect, useState } from "react";
import classes from "./MainHeading.module.css";

/* ----------------------------------------------------------------------------
 * Content
 * ------------------------------------------------------------------------- */

const TEXT = {
    latin: "Shothik Khobor",
    bengali: "সঠিক খবর",
} as const;

const LANG = { latin: "en", bengali: "bn" } as const;

type Script = keyof typeof TEXT;

/**
 * Split into user-perceived characters (grapheme clusters) so Bengali
 * conjuncts / vowel signs (e.g. "ঠি") are typed and deleted as one unit,
 * like a real keyboard would render them.
 */
function graphemes(text: string): string[] {
    if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
        const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
        return Array.from(segmenter.segment(text), (s) => s.segment);
    }
    return Array.from(text);
}

const GLYPHS: Record<Script, string[]> = {
    latin: graphemes(TEXT.latin),
    bengali: graphemes(TEXT.bengali),
};

/* ----------------------------------------------------------------------------
 * Timing — tuned to feel like a person, not a metronome
 * ------------------------------------------------------------------------- */

const DEFAULT_INTERVAL_MS = 3000; // how long a finished word stays on screen
const PAUSE_BEFORE_TYPING_MS = 450; // beat between clearing and typing

/** Backspace taps start deliberate and speed up, with slight jitter. */
function backspaceDelay(index: number): number {
    return Math.max(50, 160 * 0.8 ** index) + Math.random() * 25;
}

/**
 * Typing: ~95–185ms per key with a bell-ish distribution, extra time for
 * shift (capitals), multi-keystroke Bengali clusters, and word boundaries.
 */
function typeDelay(glyph: string, previous: string | undefined): number {
    const jitter = ((Math.random() + Math.random()) / 2) * 90;
    let delay = 95 + jitter;
    if (glyph !== glyph.toLowerCase()) delay += 40;
    delay += (Array.from(glyph).length - 1) * 45;
    if (previous === " ") delay += 220;
    return delay;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(signal.reason);
            return;
        }

        const id = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(id);
            signal.removeEventListener("abort", onAbort);
            reject(signal.reason);
        };
        signal.addEventListener("abort", onAbort, { once: true });
    });
}

/* ----------------------------------------------------------------------------
 * Component
 * ------------------------------------------------------------------------- */

type Phase = "idle" | "typing";

interface TypingState {
    script: Script;
    count: number;
    phase: Phase;
}

const INITIAL_STATE: TypingState = {
    script: "latin",
    count: GLYPHS.latin.length,
    phase: "idle",
};

export interface MainHeadingProps {
    /** Milliseconds each fully typed version stays on screen before switching. */
    interval?: number;
    className?: string;
}

/**
 * Display heading that continuously alternates between "Shothik Khobor" and
 * "সঠিক খবর" by backspacing and retyping. Server-renders the full Latin text;
 * respects reduced motion.
 */
export function MainHeading({ interval = DEFAULT_INTERVAL_MS, className }: MainHeadingProps) {
    const reduceMotion = useReducedMotion();
    const [state, setState] = useState<TypingState>(INITIAL_STATE);

    useEffect(() => {
        if (reduceMotion) return;

        const controller = new AbortController();
        const { signal } = controller;

        async function run() {
            let current: Script = "latin";
            while (!signal.aborted) {
                await sleep(interval, signal);

                const from = GLYPHS[current];
                for (let i = 0; i < from.length; i++) {
                    await sleep(backspaceDelay(i), signal);
                    setState({ script: current, count: from.length - i - 1, phase: "typing" });
                }

                await sleep(PAUSE_BEFORE_TYPING_MS, signal);

                const next: Script = current === "latin" ? "bengali" : "latin";
                const to = GLYPHS[next];
                for (let i = 0; i < to.length; i++) {
                    await sleep(typeDelay(to[i], to[i - 1]), signal);
                    setState({ script: next, count: i + 1, phase: "typing" });
                }

                setState({ script: next, count: to.length, phase: "idle" });
                current = next;
            }
        }

        run().catch((error: unknown) => {
            if (!signal.aborted) throw error;
        });

        return () => controller.abort();
    }, [reduceMotion, interval]);

    const { script, count, phase } = reduceMotion ? INITIAL_STATE : state;
    const visibleText = GLYPHS[script].slice(0, count).join("");

    return (
        <Title order={1} size="clamp(3rem, 1.25rem + 8vw, 5rem)" fw={800} className={className}>
            <VisuallyHidden>{TEXT.latin}</VisuallyHidden>

            <span className={classes.stage} aria-hidden>
                {/* Invisible copies reserve the max width/height of both
                    scripts so the layout never shifts while typing. */}
                <span className={classes.ghost} lang={LANG.latin}>
                    {TEXT.latin}
                </span>
                <span className={classes.ghost} lang={LANG.bengali}>
                    {TEXT.bengali}
                </span>

                <span className={classes.text} lang={LANG[script]}>
                    {visibleText}
                    <span className={classes.caret} data-phase={phase} />
                </span>
            </span>
        </Title>
    );
}
