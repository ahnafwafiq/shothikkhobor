"use client";

import React, { memo, useEffect, useId, useRef } from "react";

export type VerdictType = "check" | "cross";

export interface NewsScanColors {
    cardBackground?: string;
    cardHeaderAccent?: string;
    cardLines?: string;
    glassRim?: string;
    glassHandle?: string;
    glassTint?: string;
    checkColor?: string;
    checkBgColor?: string;
    crossColor?: string;
    crossBgColor?: string;
}

export interface NewsScanAnimationProps {
    /** Width & height in px (maintains 260:220 aspect ratio) */
    size?: number;
    /** Number of inspection stops per cycle before disappearing and repeating */
    checksPerCycle?: number;
    /** Optical zoom multiplier inside the magnifying glass lens */
    magnification?: number;
    /** Speed multiplier (1 = default, 1.25 = faster, 0.8 = slower) */
    speed?: number;
    /** Sequence of ticks/crosses shown across checks */
    verdictPattern?: VerdictType[];
    /** Custom color overrides (defaults to Shothik Khobor brand palette) */
    colors?: NewsScanColors;
    className?: string;
}

const DEFAULT_COLORS: Required<NewsScanColors> = {
    cardBackground: "#223E59",
    cardHeaderAccent: "#35587A",
    cardLines: "#FFFFFF",
    glassRim: "#598B9C",
    glassHandle: "#598B9C",
    glassTint: "rgba(232, 246, 240, 0.22)",
    checkColor: "#16A34A",
    checkBgColor: "#E8F6F0",
    crossColor: "#DC2626",
    crossBgColor: "#FEE2E2",
};

const DEFAULT_VERDICT_PATTERN: VerdictType[] = ["check", "cross", "check"];
const FALLBACK_VERDICT_PATTERN: VerdictType[] = ["check", "cross"];

// Inspection anchor points over the news card (thumbnail, headline, body lines)
const SCAN_SPOTS: Array<{ x: number; y: number }> = [
    { x: 84, y: 105 },
    { x: 162, y: 98 },
    { x: 128, y: 146 },
    { x: 112, y: 62 },
];

const GLASS_REST_POS = { x: 214, y: 50 };
const LENS_RADIUS = 28;

// Easing helpers
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t: number) => {
    const c1 = 1.55;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface Segment {
    kind:
        | "card-in"
        | "glass-in"
        | "glide"
        | "hover"
        | "verdict-in"
        | "verdict-hold"
        | "verdict-out"
        | "glass-out"
        | "card-out"
        | "pause";
    duration: number;
    stepIndex: number;
}

function buildTimeline(checksPerCycle: number): {
    segments: Segment[];
    totalDuration: number;
} {
    const segments: Segment[] = [
        { kind: "card-in", duration: 520, stepIndex: 0 },
        { kind: "glass-in", duration: 460, stepIndex: 0 },
    ];

    for (let i = 0; i < checksPerCycle; i++) {
        if (i > 0) {
            segments.push({ kind: "glide", duration: 500, stepIndex: i });
        }
        segments.push({ kind: "hover", duration: 560, stepIndex: i });
        segments.push({ kind: "verdict-in", duration: 300, stepIndex: i });
        segments.push({ kind: "verdict-hold", duration: 620, stepIndex: i });
        segments.push({ kind: "verdict-out", duration: 240, stepIndex: i });
    }

    segments.push({
        kind: "glass-out",
        duration: 460,
        stepIndex: checksPerCycle - 1,
    });
    segments.push({ kind: "card-out", duration: 520, stepIndex: 0 });
    segments.push({ kind: "pause", duration: 300, stepIndex: 0 });

    const totalDuration = segments.reduce((sum, s) => sum + s.duration, 0);
    return { segments, totalDuration };
}

function NewsCardArtwork({ palette }: { palette: Required<NewsScanColors> }) {
    return (
        <g>
            {/* Main rectangular news card */}
            <rect x="40" y="36" width="180" height="136" rx="14" fill={palette.cardBackground} />
            {/* Top masthead bar & date pill */}
            <rect
                x="56"
                y="52"
                width="64"
                height="10"
                rx="4"
                fill={palette.cardLines}
                opacity="0.92"
            />
            <rect x="174" y="52" width="30" height="10" rx="4" fill={palette.cardHeaderAccent} />
            {/* Subtle divider */}
            <rect
                x="56"
                y="71"
                width="148"
                height="2.5"
                rx="1.25"
                fill={palette.cardHeaderAccent}
            />
            {/* Left photo thumbnail */}
            <rect x="56" y="82" width="56" height="46" rx="7" fill={palette.cardLines} />
            {/* Minimal picture silhouette inside thumbnail (looks great magnified) */}
            <circle cx="71" cy="96" r="5" fill={palette.cardHeaderAccent} />
            <path
                d="M62 122 L76 106 L88 117 L96 109 L106 122 Z"
                fill={palette.cardBackground}
                opacity="0.75"
            />
            {/* Right headline & subheadline bars */}
            <rect x="122" y="84" width="82" height="10" rx="4" fill={palette.cardLines} />
            <rect
                x="122"
                y="101"
                width="68"
                height="8"
                rx="4"
                fill={palette.cardLines}
                opacity="0.82"
            />
            <rect
                x="122"
                y="116"
                width="50"
                height="8"
                rx="4"
                fill={palette.cardLines}
                opacity="0.65"
            />
            {/* Bottom article paragraph lines */}
            <rect
                x="56"
                y="139"
                width="148"
                height="8"
                rx="4"
                fill={palette.cardLines}
                opacity="0.9"
            />
            <rect
                x="56"
                y="153"
                width="108"
                height="8"
                rx="4"
                fill={palette.cardLines}
                opacity="0.72"
            />
        </g>
    );
}

const NewsScanAnimationComponent = ({
    size = 240,
    checksPerCycle = 3,
    magnification = 1.24,
    speed = 1,
    verdictPattern = DEFAULT_VERDICT_PATTERN,
    colors,
    className,
}: NewsScanAnimationProps) => {
    const uniqueId = useId();
    const clipId = `news-lens-clip-${uniqueId.replace(/:/g, "")}`;

    const palette: Required<NewsScanColors> = {
        ...DEFAULT_COLORS,
        ...colors,
    };

    // Direct DOM refs for zero-overhead 60fps animation
    const cardGroupRef = useRef<SVGGElement>(null);
    const magLayerRef = useRef<SVGGElement>(null);
    const magTransformRef = useRef<SVGGElement>(null);
    const clipCircleRef = useRef<SVGCircleElement>(null);
    const glassGroupRef = useRef<SVGGElement>(null);
    const verdictBgRef = useRef<SVGCircleElement>(null);
    const tickPathRef = useRef<SVGPathElement>(null);
    const crossLine1Ref = useRef<SVGPathElement>(null);
    const crossLine2Ref = useRef<SVGPathElement>(null);

    useEffect(() => {
        const safeChecks = Math.max(1, checksPerCycle);
        const { segments, totalDuration } = buildTimeline(safeChecks);
        let rafId = 0;
        let startTime: number | null = null;

        const getSpot = (idx: number) => SCAN_SPOTS[idx % SCAN_SPOTS.length];
        const getVerdict = (cycleNum: number, idx: number): VerdictType => {
            const list = verdictPattern.length > 0 ? verdictPattern : FALLBACK_VERDICT_PATTERN;
            return list[(cycleNum * safeChecks + idx) % list.length];
        };

        const tick = (now: number) => {
            if (startTime === null) startTime = now;
            const elapsed = (now - startTime) * Math.max(0.2, speed);
            const cycleNum = Math.floor(elapsed / totalDuration);
            let cursor = elapsed % totalDuration;

            // Find active segment
            let active = segments[0];
            for (const seg of segments) {
                if (cursor <= seg.duration) {
                    active = seg;
                    break;
                }
                cursor -= seg.duration;
            }

            const p = clamp01(cursor / active.duration);

            // Default frame values
            let cardOpacity = 1;
            let cardScale = 1;
            let cardY = 0;

            let glassOpacity = 1;
            let glassScale = 1;
            let gx = getSpot(active.stepIndex).x;
            let gy = getSpot(active.stepIndex).y;

            const verdictType: VerdictType = getVerdict(cycleNum, active.stepIndex);
            let verdictBgOpacity = 0;
            let verdictStrokeOpacity = 0;
            let verdictDraw = 0;

            switch (active.kind) {
                case "card-in": {
                    const eBack = easeOutBack(p);
                    cardScale = 0.78 + 0.22 * eBack;
                    cardY = 20 * (1 - easeOutCubic(p));
                    cardOpacity = clamp01(p * 1.45);
                    glassOpacity = 0;
                    break;
                }
                case "glass-in": {
                    const e = easeOutCubic(p);
                    const target = getSpot(0);
                    gx = lerp(GLASS_REST_POS.x, target.x, e);
                    gy = lerp(GLASS_REST_POS.y, target.y, e);
                    glassScale = lerp(0.72, 1, e);
                    glassOpacity = clamp01(p * 1.6);
                    break;
                }
                case "glide": {
                    const e = easeInOutCubic(p);
                    const from = getSpot(active.stepIndex - 1);
                    const to = getSpot(active.stepIndex);
                    gx = lerp(from.x, to.x, e);
                    gy = lerp(from.y, to.y, e);
                    break;
                }
                case "hover": {
                    // Gentle static breathing hover while inspecting magnified area
                    const spot = getSpot(active.stepIndex);
                    gx = spot.x;
                    gy = spot.y + Math.sin(p * Math.PI * 2) * 1.25;
                    break;
                }
                case "verdict-in": {
                    const e = easeOutCubic(p);
                    verdictBgOpacity = e * 0.94;
                    verdictStrokeOpacity = 1;
                    verdictDraw = e;
                    break;
                }
                case "verdict-hold": {
                    verdictBgOpacity = 0.94;
                    verdictStrokeOpacity = 1;
                    verdictDraw = 1;
                    break;
                }
                case "verdict-out": {
                    const fade = 1 - easeOutCubic(p);
                    verdictBgOpacity = fade * 0.94;
                    verdictStrokeOpacity = fade;
                    verdictDraw = 1;
                    break;
                }
                case "glass-out": {
                    // Exact mirror of glass-in
                    const r = 1 - p;
                    const e = easeOutCubic(r);
                    const from = getSpot(active.stepIndex);
                    gx = lerp(GLASS_REST_POS.x, from.x, e);
                    gy = lerp(GLASS_REST_POS.y, from.y, e);
                    glassScale = lerp(0.72, 1, e);
                    glassOpacity = clamp01(r * 1.6);
                    break;
                }
                case "card-out": {
                    // Exact opposite of card-in
                    const r = 1 - p;
                    const eBack = easeOutBack(r);
                    cardScale = 0.78 + 0.22 * eBack;
                    cardY = 20 * (1 - easeOutCubic(r));
                    cardOpacity = clamp01(r * 1.45);
                    glassOpacity = 0;
                    break;
                }
                case "pause": {
                    cardOpacity = 0;
                    glassOpacity = 0;
                    break;
                }
            }

            // 1. Apply news card entrance / exit transform
            if (cardGroupRef.current) {
                cardGroupRef.current.style.opacity = String(cardOpacity);
                cardGroupRef.current.setAttribute(
                    "transform",
                    `translate(130 ${104 + cardY}) scale(${cardScale}) translate(-130 -104)`,
                );
            }

            // 2. Sync optical lens clip & magnified news layer
            if (clipCircleRef.current && magTransformRef.current && magLayerRef.current) {
                clipCircleRef.current.setAttribute("cx", String(gx));
                clipCircleRef.current.setAttribute("cy", String(gy));
                clipCircleRef.current.setAttribute("r", String(LENS_RADIUS * glassScale));
                magLayerRef.current.style.opacity = String(glassOpacity);
                magTransformRef.current.setAttribute(
                    "transform",
                    `translate(${gx} ${gy}) scale(${magnification}) translate(${-gx} ${-gy})`,
                );
            }

            // 3. Position magnifying glass
            if (glassGroupRef.current) {
                glassGroupRef.current.style.opacity = String(glassOpacity);
                glassGroupRef.current.setAttribute(
                    "transform",
                    `translate(${gx} ${gy}) scale(${glassScale})`,
                );
            }

            // 4. Update verdict tint & stroke draw
            if (verdictBgRef.current) {
                verdictBgRef.current.setAttribute(
                    "fill",
                    verdictType === "check" ? palette.checkBgColor : palette.crossBgColor,
                );
                verdictBgRef.current.style.opacity = String(verdictBgOpacity);
            }

            if (tickPathRef.current) {
                if (verdictType === "check" && verdictStrokeOpacity > 0) {
                    const tickLen = 36;
                    tickPathRef.current.style.opacity = String(verdictStrokeOpacity);
                    tickPathRef.current.setAttribute(
                        "stroke-dashoffset",
                        String(tickLen * (1 - verdictDraw)),
                    );
                } else {
                    tickPathRef.current.style.opacity = "0";
                }
            }

            if (crossLine1Ref.current && crossLine2Ref.current) {
                if (verdictType === "cross" && verdictStrokeOpacity > 0) {
                    const lineLen = 28;
                    const p1 = clamp01(verdictDraw / 0.55);
                    const p2 = clamp01((verdictDraw - 0.35) / 0.65);

                    crossLine1Ref.current.style.opacity = String(verdictStrokeOpacity);
                    crossLine1Ref.current.setAttribute(
                        "stroke-dashoffset",
                        String(lineLen * (1 - p1)),
                    );

                    crossLine2Ref.current.style.opacity = String(p2 > 0 ? verdictStrokeOpacity : 0);
                    crossLine2Ref.current.setAttribute(
                        "stroke-dashoffset",
                        String(lineLen * (1 - p2)),
                    );
                } else {
                    crossLine1Ref.current.style.opacity = "0";
                    crossLine2Ref.current.style.opacity = "0";
                }
            }

            rafId = requestAnimationFrame(tick);
        };

        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, [
        checksPerCycle,
        magnification,
        speed,
        verdictPattern,
        palette.checkBgColor,
        palette.crossBgColor,
    ]);

    const height = Math.round((size * 220) / 260);

    return (
        <svg
            width={size}
            height={height}
            viewBox="0 0 260 220"
            fill="none"
            role="img"
            aria-label="Scanning news accuracy"
            className={className}
            style={{ display: "block", overflow: "visible" }}
        >
            <defs>
                <clipPath id={clipId}>
                    <circle
                        ref={clipCircleRef}
                        cx={GLASS_REST_POS.x}
                        cy={GLASS_REST_POS.y}
                        r={LENS_RADIUS}
                    />
                </clipPath>
            </defs>

            {/* Base News Card + Clipped Real-Time Magnified Layer */}
            <g ref={cardGroupRef} style={{ opacity: 0 }}>
                <NewsCardArtwork palette={palette} />

                {/* Magnified copy strictly clipped inside the lens circle */}
                <g ref={magLayerRef} clipPath={`url(#${clipId})`} style={{ opacity: 0 }}>
                    <g ref={magTransformRef}>
                        <NewsCardArtwork palette={palette} />
                    </g>
                </g>
            </g>

            {/* Magnifying Glass Overlay */}
            <g ref={glassGroupRef} style={{ opacity: 0 }}>
                {/* Handle angled bottom-left to match Shothik Khobor logo */}
                <g transform="rotate(44)">
                    <rect x="-5" y="29" width="10" height="14" fill={palette.glassHandle} />
                    <rect x="-8" y="38" width="16" height="34" rx="8" fill={palette.glassHandle} />
                </g>

                {/* Translucent lens glass tint while scanning */}
                <circle cx="0" cy="0" r={LENS_RADIUS} fill={palette.glassTint} />

                {/* Subtle curved glass glare highlight */}
                <path
                    d="M -16 -12 A 20 20 0 0 1 -4 -20"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                    opacity="0.55"
                />

                {/* Verdict colored lens fill (fades in during tick/cross) */}
                <circle
                    ref={verdictBgRef}
                    cx="0"
                    cy="0"
                    r={LENS_RADIUS}
                    fill={palette.checkBgColor}
                    style={{ opacity: 0 }}
                />

                {/* Outer magnifying glass rim */}
                <circle
                    cx="0"
                    cy="0"
                    r={LENS_RADIUS + 3.5}
                    stroke={palette.glassRim}
                    strokeWidth="7.5"
                    fill="none"
                />

                {/* Animated Checkmark (✓) */}
                <path
                    ref={tickPathRef}
                    d="M -11 1 L -3 9 L 12 -8"
                    stroke={palette.checkColor}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="36"
                    strokeDashoffset="36"
                    style={{ opacity: 0 }}
                />

                {/* Animated Cross (✕) */}
                <path
                    ref={crossLine1Ref}
                    d="M -9 -9 L 9 9"
                    stroke={palette.crossColor}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray="28"
                    strokeDashoffset="28"
                    style={{ opacity: 0 }}
                />
                <path
                    ref={crossLine2Ref}
                    d="M 9 -9 L -9 9"
                    stroke={palette.crossColor}
                    strokeWidth="5.5"
                    strokeLinecap="round"
                    strokeDasharray="28"
                    strokeDashoffset="28"
                    style={{ opacity: 0 }}
                />
            </g>
        </svg>
    );
};

export const NewsScanAnimation = memo(NewsScanAnimationComponent);
