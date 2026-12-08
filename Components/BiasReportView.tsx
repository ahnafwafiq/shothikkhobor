"use client";

import { useState } from "react";
import {
    Avatar,
    Badge,
    Button,
    Card,
    Container,
    Grid,
    Group,
    RingProgress,
    Stack,
    Text,
    Title,
} from "@mantine/core";
import { checkArticleBiasAction } from "@/app/biasCheckAction";
import { BiasSpectrumGraph } from "./BiasSpectrumGraph";
import { BiasArticleModal } from "./BiasArticleModal";
import type { ArticleBiasDetail, BiasReport, OutletPlacement } from "@/types/biasReport";

export function BiasReportView({ report }: { report: BiasReport }) {
    // Local state mirror of cached articleDetails so repeat clicks stay instant
    const [cachedDetails, setCachedDetails] = useState<Record<string, ArticleBiasDetail>>(
        report.articleDetails || {},
    );

    const [selectedOutlet, setSelectedOutlet] = useState<OutletPlacement | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [loadingArticle, setLoadingArticle] = useState(false);
    const [articleError, setArticleError] = useState<string | null>(null);

    const accuracyColor =
        report.accuracyScore >= 75 ? "teal" : report.accuracyScore >= 45 ? "yellow" : "red";
    const orderedOutlets = [...report.outlets].sort(
        (a, b) => Number(Boolean(b.isProvidedArticle)) - Number(Boolean(a.isProvidedArticle)),
    );

    async function handleCheckBias(outlet: OutletPlacement) {
        setSelectedOutlet(outlet);
        setArticleError(null);
        setModalOpen(true);

        // Instant load if already cached in memory/Firestore
        if (cachedDetails[outlet.id]) return;

        setLoadingArticle(true);
        try {
            const detail = await checkArticleBiasAction(report.id, outlet.id);
            setCachedDetails((prev) => ({ ...prev, [outlet.id]: detail }));
        } catch (err: unknown) {
            setArticleError(
                err instanceof Error ? err.message : "Failed to load article bias analysis.",
            );
        } finally {
            setLoadingArticle(false);
        }
    }

    return (
        <Container size="lg" py="xl" px="md" w="100%" style={{ minWidth: 0 }}>
            <Stack gap="xl" style={{ width: "100%", minWidth: 0 }}>
                {/* 1. Headline on Top */}
                <Stack gap={6}>
                    <Badge variant="light" w="fit-content">
                        Shothik Khobor · Bias Analysis
                    </Badge>
                    <Title order={2}>{report.queryHeadline}</Title>
                </Stack>

                {/* 2. Bias Graph + Accuracy Meter */}
                <Grid align="stretch" style={{ width: "100%", minWidth: 0 }}>
                    <Grid.Col span={{ base: 12, md: 8 }} style={{ minWidth: 0 }}>
                        <BiasSpectrumGraph
                            sideA={report.sideA}
                            sideB={report.sideB}
                            outlets={report.outlets}
                            onSelectOutlet={handleCheckBias}
                        />
                    </Grid.Col>

                    <Grid.Col span={{ base: 12, md: 4 }} style={{ minWidth: 0 }}>
                        <Card
                            withBorder
                            radius="lg"
                            padding="lg"
                            h="100%"
                            w="100%"
                            style={{ minWidth: 0 }}
                        >
                            <Stack align="center" justify="center" gap="sm" h="100%">
                                <Text fw={700} size="sm" c="dimmed" tt="uppercase">
                                    News Accuracy
                                </Text>
                                <RingProgress
                                    size={150}
                                    thickness={14}
                                    roundCaps
                                    sections={[
                                        { value: report.accuracyScore, color: accuracyColor },
                                    ]}
                                    label={
                                        <Text ta="center" fw={800} size="xl">
                                            {report.accuracyScore}%
                                        </Text>
                                    }
                                />
                                <Text size="sm" ta="center" c="dimmed">
                                    {report.accuracySummary}
                                </Text>
                            </Stack>
                        </Card>
                    </Grid.Col>
                </Grid>

                {/* 3. Outlet Coverage List with Lazy "Check Bias" Button */}
                <Stack gap="sm" style={{ minWidth: 0 }}>
                    <Title order={3}>Media Coverage ({report.outlets.length} Outlets)</Title>

                    {orderedOutlets.map((outlet) => {
                        const sideLabel =
                            outlet.side === "sideA"
                                ? report.sideA.name
                                : outlet.side === "sideB"
                                  ? report.sideB.name
                                  : "Neutral";

                        const sideColor =
                            outlet.side === "sideA"
                                ? "red"
                                : outlet.side === "sideB"
                                  ? "blue"
                                  : "gray";

                        return (
                            <Card
                                key={outlet.id}
                                withBorder
                                radius="md"
                                padding="md"
                                w="100%"
                                style={{ minWidth: 0 }}
                            >
                                <Group
                                    justify="space-between"
                                    align="center"
                                    wrap="nowrap"
                                    gap="md"
                                >
                                    <Group
                                        align="flex-start"
                                        wrap="nowrap"
                                        gap="md"
                                        style={{ flex: 1, minWidth: 0 }}
                                    >
                                        <Avatar
                                            src={outlet.sourceLogoUrl}
                                            name={outlet.sourceName}
                                            radius="md"
                                            size="md"
                                        />
                                        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
                                            <Group gap="xs">
                                                <Text fw={700} size="sm">
                                                    {outlet.sourceName}
                                                </Text>
                                                {outlet.isProvidedArticle && (
                                                    <Badge size="xs" color="green" variant="light">
                                                        Provided Article
                                                    </Badge>
                                                )}
                                                <Badge
                                                    size="xs"
                                                    color={sideColor}
                                                    variant="light"
                                                    styles={{
                                                        root: {
                                                            height: "auto",
                                                            minHeight: "var(--badge-height)",
                                                            maxWidth: "100%",
                                                            paddingBlock: 4,
                                                            lineHeight: 1.3,
                                                            whiteSpace: "normal",
                                                            overflow: "visible",
                                                        },
                                                        label: {
                                                            whiteSpace: "normal",
                                                            overflow: "visible",
                                                            overflowWrap: "anywhere",
                                                            textOverflow: "clip",
                                                        },
                                                    }}
                                                >
                                                    {sideLabel}
                                                </Badge>
                                                {outlet.isReputed && (
                                                    <Badge size="xs" color="teal" variant="outline">
                                                        Reputed
                                                    </Badge>
                                                )}
                                            </Group>
                                            <Text fw={500} size="sm">
                                                {outlet.title}
                                            </Text>
                                            <Text size="xs" c="dimmed">
                                                {outlet.shortReason}
                                            </Text>
                                        </Stack>
                                    </Group>

                                    <Button
                                        variant="light"
                                        radius="md"
                                        size="sm"
                                        onClick={() => handleCheckBias(outlet)}
                                    >
                                        Check Bias
                                    </Button>
                                </Group>
                            </Card>
                        );
                    })}
                </Stack>
            </Stack>

            {/* Lazy-Loaded Highlighted Article Modal */}
            <BiasArticleModal
                opened={modalOpen}
                onClose={() => setModalOpen(false)}
                outlet={selectedOutlet}
                detail={selectedOutlet ? (cachedDetails[selectedOutlet.id] ?? null) : null}
                loading={loadingArticle}
                error={articleError}
                sideA={report.sideA}
                sideB={report.sideB}
            />
        </Container>
    );
}
