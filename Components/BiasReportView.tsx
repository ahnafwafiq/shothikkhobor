"use client";

import {
    ActionIcon,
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
    Tooltip,
    Title,
} from "@mantine/core";
import { getToken } from "firebase/app-check";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FiCheck, FiExternalLink, FiShare2 } from "react-icons/fi";
import { checkArticleBiasAction, regenerateBiasReport } from "@/app/biasCheckAction";
import { BiasSpectrumGraph } from "./BiasSpectrumGraph";
import { BiasArticleModal } from "./BiasArticleModal";
import { getFirebaseAppCheck } from "./FirebaseWrapper";
import { ReportRating } from "./ReportRating";
import reportStyles from "./FactCheckReportView.module.css";
import type { ArticleBiasDetail, BiasReport, OutletPlacement } from "@/types/biasReport";

function formatCreatedAt(timestamp: number, timeZone: string): string {
    const date = new Date(timestamp);
    const formattedDate = new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone,
    }).format(date);
    const timeZoneName = new Intl.DateTimeFormat("en", {
        timeZone,
        timeZoneName: "short",
    })
        .formatToParts(date)
        .find((part) => part.type === "timeZoneName")?.value;

    return `${formattedDate} ${timeZoneName ?? timeZone}`;
}

export function BiasReportView({ report }: { report: BiasReport }) {
    const router = useRouter();
    // Local state mirror of cached articleDetails so repeat clicks stay instant
    const [cachedDetails, setCachedDetails] = useState<Record<string, ArticleBiasDetail>>(
        report.articleDetails || {},
    );

    const [selectedOutlet, setSelectedOutlet] = useState<OutletPlacement | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [loadingArticle, setLoadingArticle] = useState(false);
    const [articleError, setArticleError] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);
    const [shareError, setShareError] = useState("");
    const [isRegenerating, setRegenerating] = useState(false);
    const [canRegenerate, setCanRegenerate] = useState(false);
    const [actionError, setActionError] = useState("");
    const [localTimeZone, setLocalTimeZone] = useState<string | null>(null);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setCanRegenerate(Date.now() - report.createdAt >= 3 * 60 * 60 * 1000);
            setLocalTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [report.createdAt]);

    const accuracyColor =
        report.accuracyScore >= 75 ? "teal" : report.accuracyScore >= 45 ? "yellow" : "red";
    const orderedOutlets = [...report.outlets].sort(
        (a, b) => Number(Boolean(b.isProvidedArticle)) - Number(Boolean(a.isProvidedArticle)),
    );

    async function handleShare() {
        setShareError("");
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2200);
        } catch (error) {
            console.error("Could not copy the report URL:", error);
            setShareError("Could not copy the report link. Please copy the URL from your browser.");
        }
    }

    async function handleRegenerate() {
        setActionError("");
        setRegenerating(true);
        try {
            const { token } = await getToken(getFirebaseAppCheck());
            const result = await regenerateBiasReport(report.id, token);
            if (!result.success) {
                setActionError(result.errorMessage ?? "Could not regenerate this report.");
                return;
            }
            router.refresh();
        } catch (error) {
            console.error("Could not regenerate bias report:", error);
            setActionError("Could not regenerate this report. Please try again.");
        } finally {
            setRegenerating(false);
        }
    }

    async function handleCheckBias(outlet: OutletPlacement) {
        setSelectedOutlet(outlet);
        setArticleError(null);
        setModalOpen(true);

        // Instant load if already cached in memory/Firestore
        if (cachedDetails[outlet.id]) return;

        setLoadingArticle(true);
        try {
            const { token } = await getToken(getFirebaseAppCheck());
            const detail = await checkArticleBiasAction(report.id, outlet.id, token);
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
                <header className={reportStyles.reportHeader}>
                    <div className={reportStyles.reportHeading}>
                        <Badge variant="light" color="teal" w="fit-content">
                            Shothik Khobor · Bias Analysis
                        </Badge>
                        <Title order={1} className={reportStyles.reportTitle}>
                            {report.queryHeadline}
                        </Title>
                        <Text size="sm" c="dimmed">
                            Report generated{" "}
                            {localTimeZone ? formatCreatedAt(report.createdAt, localTimeZone) : "…"}
                        </Text>
                    </div>
                    <Group gap="xs" className={reportStyles.reportActions}>
                        {canRegenerate && (
                            <Button
                                variant="light"
                                color="teal"
                                loading={isRegenerating}
                                onClick={() => void handleRegenerate()}
                            >
                                Regenerate report
                            </Button>
                        )}
                        <Tooltip
                            label={copied ? "Link Copied to Clipboard" : "Copy report link"}
                            opened={copied ? true : undefined}
                            withArrow
                        >
                            <ActionIcon
                                variant="default"
                                size="lg"
                                aria-label={copied ? "Report link copied" : "Copy report link"}
                                onClick={() => void handleShare()}
                            >
                                {copied ? (
                                    <FiCheck aria-hidden="true" />
                                ) : (
                                    <FiShare2 aria-hidden="true" />
                                )}
                            </ActionIcon>
                        </Tooltip>
                    </Group>
                </header>
                {shareError && (
                    <Text role="alert" size="sm" c="red">
                        {shareError}
                    </Text>
                )}
                {actionError && (
                    <Text role="alert" size="sm" c="red">
                        {actionError}
                    </Text>
                )}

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

                                    <Group gap="xs" wrap="nowrap">
                                        <Button
                                            variant="light"
                                            radius="md"
                                            size="sm"
                                            onClick={() => handleCheckBias(outlet)}
                                        >
                                            Check Bias
                                        </Button>
                                        <ActionIcon
                                            component="a"
                                            href={outlet.rssLink}
                                            target="_blank"
                                            rel="noreferrer"
                                            variant="light"
                                            color="teal"
                                            size="lg"
                                            aria-label={`Open article from ${outlet.sourceName} in a new tab`}
                                            title="Open article in a new tab"
                                        >
                                            <FiExternalLink aria-hidden="true" />
                                        </ActionIcon>
                                    </Group>
                                </Group>
                            </Card>
                        );
                    })}
                </Stack>
                <ReportRating
                    key={report.id}
                    reportType="bias"
                    reportId={report.id}
                    queryHeadline={report.queryHeadline}
                />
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
