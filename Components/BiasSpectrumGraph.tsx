"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar, Badge, Card, Progress, Stack, Text, Tooltip } from "@mantine/core";
import type { BiasCategory, OutletPlacement } from "@/types/biasReport";
import classes from "./BiasSpectrumGraph.module.css";

interface BiasSpectrumGraphProps {
    sideA: BiasCategory;
    sideB: BiasCategory;
    outlets: OutletPlacement[];
    onSelectOutlet: (outlet: OutletPlacement) => void;
}

const PIN_DIAMETER = 47;
const PIN_SPACING = PIN_DIAMETER + 10;
const CLUSTER_ZONE_RADIUS = 12;

export function BiasSpectrumGraph({
    sideA,
    sideB,
    outlets,
    onSelectOutlet,
}: BiasSpectrumGraphProps) {
    const plotRef = useRef<HTMLDivElement>(null);
    const [plotWidth, setPlotWidth] = useState(0);

    useEffect(() => {
        const plot = plotRef.current;
        if (!plot) {
            return;
        }

        const observer = new ResizeObserver(([entry]) => {
            setPlotWidth(entry.contentRect.width);
        });

        observer.observe(plot);
        return () => observer.disconnect();
    }, []);

    const { positioned, totalRows } = useMemo(() => {
        const sorted = [...outlets].sort((a, b) => a.biasScore - b.biasScore);
        const rows: number[][] = [];
        const items: { outlet: OutletPlacement; xPct: number; row: number }[] = [];
        const edgeInsetPct = plotWidth > 0 ? Math.min(50, (PIN_DIAMETER / 2 / plotWidth) * 100) : 0;
        const spacingPct = plotWidth > 0 ? (PIN_SPACING / plotWidth) * 100 : 0;
        const minX = edgeInsetPct;
        const maxX = 100 - edgeInsetPct;
        const clampX = (xPct: number) => Math.max(minX, Math.min(maxX, xPct));

        const occupiesSpace = (row: number[], xPct: number) =>
            plotWidth > 0 &&
            row.some((occupiedX) => Math.abs(occupiedX - xPct) * (plotWidth / 100) < PIN_SPACING);

        for (let index = 0; index < sorted.length;) {
            const cluster = [sorted[index]];
            let nextIndex = index + 1;

            while (
                nextIndex < sorted.length &&
                sorted[nextIndex].side === cluster[0].side &&
                sorted[nextIndex].biasScore - cluster[0].biasScore <= 3
            ) {
                cluster.push(sorted[nextIndex]);
                nextIndex += 1;
            }

            const baseX = clampX(
                cluster.reduce((sum, outlet) => sum + ((outlet.biasScore + 100) / 200) * 100, 0) /
                    cluster.length,
            );
            const zoneMin = Math.max(minX, baseX - CLUSTER_ZONE_RADIUS);
            const zoneMax = Math.min(maxX, baseX + CLUSTER_ZONE_RADIUS);
            const zoneWidth = zoneMax - zoneMin;
            const slotsPerRow =
                spacingPct > 0
                    ? Math.max(1, Math.floor(zoneWidth / spacingPct) + 1)
                    : cluster.length;

            for (
                let clusterOffset = 0;
                clusterOffset < cluster.length;
                clusterOffset += slotsPerRow
            ) {
                const members = cluster.slice(clusterOffset, clusterOffset + slotsPerRow);
                const rowSpan = (members.length - 1) * spacingPct;
                const rowStart = Math.max(
                    zoneMin,
                    Math.min(zoneMax - rowSpan, baseX - rowSpan / 2),
                );
                const candidateXs = members.map((_, slot) => rowStart + slot * spacingPct);

                for (const [memberIndex, outlet] of members.entries()) {
                    let placement: { xPct: number; row: number } | undefined;
                    const preferredX = candidateXs[memberIndex];
                    const alternatives = [
                        preferredX,
                        ...candidateXs.filter((candidate) => candidate !== preferredX),
                    ];

                    for (let rowIndex = 0; rowIndex <= rows.length && !placement; rowIndex += 1) {
                        const row = rows[rowIndex] ?? [];
                        const xPct =
                            members.length > 1
                                ? alternatives.find((candidate) => !occupiesSpace(row, candidate))
                                : baseX;

                        if (xPct !== undefined && !occupiesSpace(row, xPct)) {
                            placement = { xPct, row: rowIndex };
                            if (!rows[rowIndex]) {
                                rows[rowIndex] = [];
                            }
                            rows[rowIndex].push(xPct);
                        }
                    }

                    if (!placement) {
                        const row = rows.length;
                        rows.push([baseX]);
                        placement = { xPct: baseX, row };
                    }

                    items.push({ outlet, ...placement });
                }
            }

            index = nextIndex;
        }

        return {
            positioned: items,
            totalRows: Math.max(1, rows.length),
        };
    }, [outlets, plotWidth]);

    const outletsBySide = useMemo(
        () => ({
            sideA: outlets
                .filter((outlet) => outlet.side === "sideA")
                .sort((a, b) => a.biasScore - b.biasScore),
            neutral: outlets
                .filter((outlet) => outlet.side === "neutral")
                .sort((a, b) => a.biasScore - b.biasScore),
            sideB: outlets
                .filter((outlet) => outlet.side === "sideB")
                .sort((a, b) => a.biasScore - b.biasScore),
        }),
        [outlets],
    );

    const mobileScoreColumns = useMemo(() => {
        const columns: OutletPlacement[][] = Array.from({ length: 7 }, () => []);
        const sorted = [...outlets].sort((a, b) => a.biasScore - b.biasScore);

        for (const outlet of sorted) {
            const score = Math.max(-100, Math.min(100, outlet.biasScore));
            const column =
                score <= -72
                    ? 0
                    : score <= -43
                      ? 1
                      : score <= -15
                        ? 2
                        : score <= 14
                          ? 3
                          : score <= 42
                            ? 4
                            : score <= 71
                              ? 5
                              : 6;

            columns[column].push(outlet);
        }

        return columns;
    }, [outlets]);

    const total = Math.max(1, outlets.length);
    const countA = outletsBySide.sideA.length;
    const countN = outletsBySide.neutral.length;
    const countB = outletsBySide.sideB.length;
    const pctA = Math.round((countA / total) * 100);
    const pctN = Math.round((countN / total) * 100);
    const pctB = 100 - pctA - pctN;

    const rowHeight = 52;
    const plotHeight = Math.max(108, totalRows * rowHeight + 16);
    const mobileColumnHeight = Math.max(
        220,
        ...mobileScoreColumns.map((column) => column.length * 48 + 16),
    );
    const scoreBandLabels = [
        "Strong Side A",
        "Moderate Side A",
        "Leaning Side A",
        "Neutral",
        "Leaning Side B",
        "Moderate Side B",
        "Strong Side B",
    ];
    const scoreBandClasses = [
        classes.mobileSpectrumSideAStrong,
        classes.mobileSpectrumSideAModerate,
        classes.mobileSpectrumSideALeaning,
        classes.mobileSpectrumNeutral,
        classes.mobileSpectrumSideBLeaning,
        classes.mobileSpectrumSideBModerate,
        classes.mobileSpectrumSideBStrong,
    ];

    const renderDistributionBar = () => (
        <Progress.Root size="xl" radius="md">
            {pctA > 0 && (
                <Progress.Section value={pctA} color="red.6">
                    {pctA >= 12 && <Progress.Label>{pctA}%</Progress.Label>}
                </Progress.Section>
            )}
            {pctN > 0 && (
                <Progress.Section value={pctN} color="gray.5">
                    {pctN >= 12 && <Progress.Label>{pctN}%</Progress.Label>}
                </Progress.Section>
            )}
            {pctB > 0 && (
                <Progress.Section value={pctB} color="blue.6">
                    {pctB >= 12 && <Progress.Label>{pctB}%</Progress.Label>}
                </Progress.Section>
            )}
        </Progress.Root>
    );

    const renderOutletPin = (outlet: OutletPlacement, position: { xPct: number; row: number }) => {
        const pinClass =
            outlet.side === "sideA"
                ? classes.pinSideA
                : outlet.side === "sideB"
                  ? classes.pinSideB
                  : classes.pinNeutral;
        const button = (
            <button
                type="button"
                onClick={() => onSelectOutlet(outlet)}
                className={`${classes.outletPin} ${pinClass}`}
                style={{
                    left: `${position.xPct}%`,
                    top: `${position.row * rowHeight + 32}px`,
                }}
                aria-label={`Inspect bias for ${outlet.sourceName}`}
            >
                <Avatar src={outlet.sourceLogoUrl} name={outlet.sourceName} size={36} radius="xl" />
            </button>
        );

        return (
            <Tooltip
                key={outlet.id}
                multiline
                w={240}
                withArrow
                label={
                    <Stack gap={2}>
                        <Text size="xs" fw={700}>
                            {outlet.sourceName}
                        </Text>
                        <Text size="xs">{outlet.shortReason}</Text>
                    </Stack>
                }
            >
                {button}
            </Tooltip>
        );
    };

    const renderMobileZone = (
        key: string,
        title: string,
        description: string,
        count: number,
        color: "red" | "gray" | "blue",
        zoneClass: string,
    ) => (
        <section key={key} className={`${classes.mobileZone} ${zoneClass}`}>
            <Stack gap={4} mb="sm">
                <Badge
                    color={color}
                    variant="light"
                    size="md"
                    classNames={{
                        root: classes.categoryBadge,
                        label: classes.categoryBadgeLabel,
                    }}
                >
                    {title} ({count})
                </Badge>
                <Text size="sm" c="dimmed">
                    {description}
                </Text>
            </Stack>
        </section>
    );

    return (
        <Card withBorder radius="lg" padding="lg">
            <Stack gap="md">
                <div className={classes.desktopHeaderGrid}>
                    <Stack gap={2}>
                        <Badge
                            color="red"
                            variant="light"
                            size="md"
                            classNames={{
                                root: classes.categoryBadge,
                                label: classes.categoryBadgeLabel,
                            }}
                        >
                            {sideA.name} ({countA})
                        </Badge>
                        <Tooltip label={sideA.description} multiline w={240} withArrow>
                            <Text size="xs" c="dimmed" lineClamp={3}>
                                {sideA.description}
                            </Text>
                        </Tooltip>
                    </Stack>

                    <Stack gap={2} align="center">
                        <Badge
                            color="gray"
                            variant="light"
                            size="md"
                            classNames={{
                                root: classes.categoryBadge,
                                label: classes.categoryBadgeLabel,
                            }}
                        >
                            Neutral ({countN})
                        </Badge>
                        <Text size="xs" c="dimmed" ta="center" lineClamp={3}>
                            Balanced framing
                        </Text>
                    </Stack>

                    <Stack gap={2} align="flex-end">
                        <Badge
                            color="blue"
                            variant="light"
                            size="md"
                            classNames={{
                                root: classes.categoryBadge,
                                label: classes.categoryBadgeLabel,
                            }}
                        >
                            {sideB.name} ({countB})
                        </Badge>
                        <Tooltip label={sideB.description} multiline w={240} withArrow>
                            <Text size="xs" c="dimmed" ta="right" lineClamp={3}>
                                {sideB.description}
                            </Text>
                        </Tooltip>
                    </Stack>
                </div>

                <div className={classes.mobileZones}>
                    {renderMobileZone(
                        "sideA",
                        sideA.name,
                        sideA.description,
                        countA,
                        "red",
                        classes.mobileZoneSideA,
                    )}
                    {renderMobileZone(
                        "neutral",
                        "Neutral",
                        "Balanced framing",
                        countN,
                        "gray",
                        classes.mobileZoneNeutral,
                    )}
                    {renderMobileZone(
                        "sideB",
                        sideB.name,
                        sideB.description,
                        countB,
                        "blue",
                        classes.mobileZoneSideB,
                    )}
                </div>

                <div className={classes.mobileSpectrum}>
                    <Text size="lg" fw={700} mb="xs">
                        Bias Distribution
                    </Text>
                    {renderDistributionBar()}
                    <div
                        className={classes.mobileSpectrumScroll}
                        role="region"
                        aria-label="Scroll through outlet bias score groups"
                        tabIndex={0}
                    >
                        <div
                            className={classes.mobileSpectrumColumns}
                            role="group"
                            aria-label="Outlet bias distribution"
                        >
                            {mobileScoreColumns.map((column, index) => (
                                <div
                                    key={scoreBandLabels[index]}
                                    className={`${classes.mobileSpectrumColumn} ${scoreBandClasses[index]}`}
                                    style={{ height: mobileColumnHeight }}
                                    role="group"
                                    aria-label={`${scoreBandLabels[index]}: ${column.length} outlets`}
                                >
                                    {column.map((outlet) => (
                                        <button
                                            key={outlet.id}
                                            type="button"
                                            onClick={() => onSelectOutlet(outlet)}
                                            className={classes.mobileSpectrumPin}
                                            aria-label={`Inspect bias for ${outlet.sourceName}`}
                                        >
                                            <Avatar
                                                src={outlet.sourceLogoUrl}
                                                name={outlet.sourceName}
                                                size={32}
                                                radius="xl"
                                            />
                                        </button>
                                    ))}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className={classes.trackWrapper}>
                    <div className={classes.centerAxis} />
                    <div ref={plotRef} className={classes.plotArea} style={{ height: plotHeight }}>
                        {positioned.map(({ outlet, ...position }) =>
                            renderOutletPin(outlet, position),
                        )}
                    </div>
                </div>

                <div className={classes.desktopDistribution}>{renderDistributionBar()}</div>
            </Stack>
        </Card>
    );
}
