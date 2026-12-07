"use client";

import React from "react";
import {
    Alert,
    Anchor,
    Avatar,
    Badge,
    Divider,
    Group,
    Modal,
    Popover,
    Skeleton,
    Stack,
    Text,
    Title,
    Tooltip,
} from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import type {
    ArticleBiasDetail,
    BiasCategory,
    LoadedPhrase,
    OutletPlacement,
} from "@/types/biasReport";
import classes from "./BiasArticleModal.module.css";

interface BiasArticleModalProps {
    opened: boolean;
    onClose: () => void;
    outlet: OutletPlacement | null;
    detail: ArticleBiasDetail | null;
    loading: boolean;
    error: string | null;
    sideA: BiasCategory;
    sideB: BiasCategory;
}

function escapeRegExp(str: string) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatPublishedDate(value: string | null | undefined) {
    if (!value) return "Publication date unavailable";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;

    return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeZone: "UTC",
    }).format(date);
}

interface HighlightedPhraseProps {
    text: string;
    className: string;
    label: React.ReactNode;
    isMobile: boolean;
}

function HighlightedPhrase({ text, className, label, isMobile }: HighlightedPhraseProps) {
    const handleKeyDown = (event: React.KeyboardEvent<HTMLSpanElement>) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            event.currentTarget.click();
        }
    };

    if (isMobile) {
        return (
            <Popover position="top" width={260} withArrow middlewares={{ inline: true }}>
                <Popover.Target>
                    <span
                        className={className}
                        role="button"
                        tabIndex={0}
                        onKeyDown={handleKeyDown}
                    >
                        {text}
                    </span>
                </Popover.Target>
                <Popover.Dropdown>
                    <Stack gap={2}>{label}</Stack>
                </Popover.Dropdown>
            </Popover>
        );
    }

    return (
        <Tooltip
            inline
            events={{ hover: true, focus: true, touch: false }}
            multiline
            w={260}
            withArrow
            label={label}
        >
            <span className={className} tabIndex={0}>
                {text}
            </span>
        </Tooltip>
    );
}

function renderHighlightedParagraph(
    paragraph: string,
    phrases: LoadedPhrase[],
    sideAName: string,
    sideBName: string,
    isMobile: boolean,
) {
    if (!phrases.length) return paragraph;

    // Sort longest phrases first so shorter phrases don't break longer matches
    const sorted = [...phrases]
        .filter((p) => p.phrase.trim().length > 0)
        .sort((a, b) => b.phrase.length - a.phrase.length);

    const phraseLookup = new Map(sorted.map((p) => [p.phrase.trim(), p]));
    const pattern = new RegExp(
        `(${sorted.map((p) => escapeRegExp(p.phrase.trim())).join("|")})`,
        "g",
    );

    const parts = paragraph.split(pattern);

    return parts.map((part, idx) => {
        const match = phraseLookup.get(part);
        if (!match) return <React.Fragment key={idx}>{part}</React.Fragment>;

        const colorClass =
            match.favors === "sideA"
                ? classes.highlightSideA
                : match.favors === "sideB"
                  ? classes.highlightSideB
                  : classes.highlightNeutral;

        const sideLabel =
            match.favors === "sideA"
                ? `Favors ${sideAName}`
                : match.favors === "sideB"
                  ? `Favors ${sideBName}`
                  : "Sensational / Loaded";

        return (
            <HighlightedPhrase
                key={idx}
                text={part}
                className={`${classes.highlight} ${colorClass}`}
                isMobile={isMobile}
                label={
                    <>
                        <Text size="xs" fw={700}>
                            {sideLabel}
                        </Text>
                        <Text size="xs">{match.reason}</Text>
                    </>
                }
            />
        );
    });
}

export function BiasArticleModal({
    opened,
    onClose,
    outlet,
    detail,
    loading,
    error,
    sideA,
    sideB,
}: BiasArticleModalProps) {
    const isMobile = useMediaQuery("(max-width: 48em)");

    return (
        <Modal
            opened={opened}
            onClose={onClose}
            size="lg"
            radius={isMobile ? 0 : "lg"}
            fullScreen={isMobile}
            title={
                <Group gap="xs">
                    <Text fw={700}>Article Bias Check</Text>
                    {detail && (
                        <Badge
                            variant="light"
                            color={
                                detail.refinedSide === "sideA"
                                    ? "red"
                                    : detail.refinedSide === "sideB"
                                      ? "blue"
                                      : "gray"
                            }
                        >
                            {detail.refinedSide === "sideA"
                                ? `Leans ${sideA.name}`
                                : detail.refinedSide === "sideB"
                                  ? `Leans ${sideB.name}`
                                  : "Neutral Framing"}
                        </Badge>
                    )}
                </Group>
            }
        >
            {loading && (
                <Stack gap="md">
                    <Skeleton height={32} width="82%" />

                    <Group justify="space-between" align="center" wrap="nowrap">
                        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                            <Skeleton circle height={36} width={36} />
                            <Skeleton height={14} width={132} />
                        </Group>
                        <Skeleton height={14} width={112} />
                    </Group>

                    <Alert color="blue" variant="light" title="Framing Summary">
                        <Stack gap="xs">
                            <Skeleton height={12} />
                            <Skeleton height={12} width="92%" />
                        </Stack>
                    </Alert>

                    <Group gap="xs">
                        <Skeleton height={22} width={118} radius="xl" />
                        <Skeleton height={22} width={118} radius="xl" />
                        <Skeleton height={22} width={106} radius="xl" />
                        <Skeleton height={12} width={176} ml="auto" />
                    </Group>

                    <Divider />

                    <Stack gap="sm" className={classes.articleBody}>
                        {[0, 1, 2].map((paragraph) => (
                            <Stack gap="xs" key={paragraph}>
                                <Skeleton height={14} />
                                <Skeleton height={14} width="94%" />
                                <Skeleton height={14} width={paragraph === 2 ? "58%" : "86%"} />
                            </Stack>
                        ))}
                    </Stack>

                    <Divider />

                    <Group justify="space-between">
                        <Skeleton height={12} width={164} />
                        <Skeleton height={14} width={118} />
                    </Group>
                </Stack>
            )}

            {!loading && error && (
                <Alert color="red" title="Could not analyze article">
                    {error}
                </Alert>
            )}

            {!loading && detail && (
                <Stack gap="md">
                    <Title order={2}>{detail.articleTitle}</Title>

                    <Group justify="space-between" align="center" wrap="nowrap">
                        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
                            <Avatar
                                src={outlet?.sourceLogoUrl}
                                name={outlet?.sourceName}
                                size="sm"
                                radius="xl"
                            />
                            <Text fw={600} size="sm" style={{ overflowWrap: "anywhere" }}>
                                {outlet?.sourceName ?? "Unknown outlet"}
                            </Text>
                        </Group>
                        <Text size="sm" c="dimmed" ta="right" style={{ flexShrink: 0 }}>
                            {formatPublishedDate(detail.publishedDate ?? outlet?.pubDate)}
                        </Text>
                    </Group>

                    {detail.fetchBlocked && (
                        <Alert color="yellow" variant="light">
                            This publisher blocked automated article fetching. Showing
                            headline-level analysis instead—you can still{" "}
                            <Anchor href={detail.decodedUrl} target="_blank" fw={600}>
                                open the original article
                            </Anchor>
                            .
                        </Alert>
                    )}

                    {/* AI Bias Summary + Highlight Legend */}
                    <Alert color="blue" variant="light" title="Framing Summary">
                        <Text size="sm">{detail.overallSummary}</Text>
                    </Alert>

                    <Group gap="xs">
                        <Badge color="red" variant="light" size="sm">
                            Red: {sideA.name} framing
                        </Badge>
                        <Badge color="blue" variant="light" size="sm">
                            Blue: {sideB.name} framing
                        </Badge>
                        <Badge color="yellow" variant="light" size="sm">
                            Yellow: Sensational
                        </Badge>
                        <Text size="xs" c="dimmed" ml="auto">
                            {isMobile
                                ? "Tap highlighted phrases to see why"
                                : "Hover highlighted phrases to see why"}
                        </Text>
                    </Group>

                    <Divider />

                    {/* Article Body with Inline Highlighted Loaded Phrases */}
                    <Stack gap="sm" className={classes.articleBody}>
                        {detail.paragraphs.map((p, i) => (
                            <Text key={i}>
                                {renderHighlightedParagraph(
                                    p,
                                    detail.loadedPhrases,
                                    sideA.name,
                                    sideB.name,
                                    isMobile,
                                )}
                            </Text>
                        ))}
                    </Stack>

                    <Divider />

                    <Group justify="space-between">
                        <Text size="xs" c="dimmed">
                            {detail.loadedPhrases.length} loaded phrase(s) detected
                        </Text>
                        <Anchor href={detail.decodedUrl} target="_blank" size="sm">
                            Read on {outlet?.sourceName} ↗
                        </Anchor>
                    </Group>
                </Stack>
            )}
        </Modal>
    );
}
