"use client";

import React from "react";
import {
    Alert,
    Anchor,
    Badge,
    Center,
    Divider,
    Group,
    Loader,
    Modal,
    Stack,
    Text,
    Title,
    Tooltip,
} from "@mantine/core";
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

function renderHighlightedParagraph(
    paragraph: string,
    phrases: LoadedPhrase[],
    sideAName: string,
    sideBName: string,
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
            <Tooltip
                key={idx}
                multiline
                w={260}
                withArrow
                label={
                    <Stack gap={2}>
                        <Text size="xs" fw={700}>
                            {sideLabel}
                        </Text>
                        <Text size="xs">{match.reason}</Text>
                    </Stack>
                }
            >
                <span className={`${classes.highlight} ${colorClass}`}>{part}</span>
            </Tooltip>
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
    return (
        <Modal
            opened={opened}
            onClose={onClose}
            size="lg"
            radius="lg"
            title={
                <Group gap="xs">
                    <Text fw={700}>{outlet?.sourceName ?? "Article Bias Check"}</Text>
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
                <Center py={56}>
                    <Stack align="center" gap="sm">
                        <Loader color="#223E59" />
                        <Text size="sm" c="dimmed">
                            Fetching full article & scanning for loaded phrases...
                        </Text>
                    </Stack>
                </Center>
            )}

            {!loading && error && (
                <Alert color="red" title="Could not analyze article">
                    {error}
                </Alert>
            )}

            {!loading && detail && (
                <Stack gap="md">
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
                            Red = {sideA.name} framing
                        </Badge>
                        <Badge color="blue" variant="light" size="sm">
                            Blue = {sideB.name} framing
                        </Badge>
                        <Badge color="yellow" variant="light" size="sm">
                            Amber = Sensational
                        </Badge>
                        <Text size="xs" c="dimmed" ml="auto">
                            Hover highlighted phrases to see why
                        </Text>
                    </Group>

                    <Divider />

                    {/* Article Body with Inline Highlighted Loaded Phrases */}
                    <Title order={4}>{detail.articleTitle}</Title>

                    <Stack gap="sm" className={classes.articleBody}>
                        {detail.paragraphs.map((p, i) => (
                            <Text key={i}>
                                {renderHighlightedParagraph(
                                    p,
                                    detail.loadedPhrases,
                                    sideA.name,
                                    sideB.name,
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
