"use client";

import Image from "next/image";
import {
    Accordion,
    ActionIcon,
    Avatar,
    Badge,
    Button,
    Card,
    Container,
    Group,
    Stack,
    Text,
    Tooltip,
    Title,
} from "@mantine/core";
import { getToken } from "firebase/app-check";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FiAlertTriangle, FiArrowUpRight, FiCheck, FiExternalLink, FiShare2 } from "react-icons/fi";
import { regenerateFactCheckReport } from "@/app/factCheckAction";
import { getFirebaseAppCheck } from "@/Components/FirebaseWrapper";
import { ReportRating } from "@/Components/ReportRating";
import type {
    FactCheckClaimStatus,
    FactCheckReport,
    FactCheckVerdict,
} from "@/types/factCheckReport";
import styles from "./FactCheckReportView.module.css";

const verdictLabels: Record<FactCheckVerdict, string> = {
    verified: "Well supported",
    mostly_accurate: "Mostly accurate",
    mixed: "Mixed evidence",
    mostly_inaccurate: "Mostly inaccurate",
    false: "Contradicted",
    unverified: "Unverified",
};

const verdictColors: Record<FactCheckVerdict, string> = {
    verified: "teal",
    mostly_accurate: "teal",
    mixed: "yellow",
    mostly_inaccurate: "orange",
    false: "red",
    unverified: "gray",
};

const findingLabels: Record<FactCheckClaimStatus, string> = {
    supported: "Supported",
    partly_supported: "Partly supported",
    contradicted: "Contradicted",
    unverified: "Unverified",
};

const findingColors: Record<FactCheckClaimStatus, string> = {
    supported: "teal",
    partly_supported: "yellow",
    contradicted: "red",
    unverified: "gray",
};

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

export function FactCheckReportView({ report }: { report: FactCheckReport }) {
    const router = useRouter();
    const [copied, setCopied] = useState(false);
    const [isRegenerating, setRegenerating] = useState(false);
    const [canRegenerate, setCanRegenerate] = useState(false);
    const [localTimeZone, setLocalTimeZone] = useState<string | null>(null);
    const [actionError, setActionError] = useState("");

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setCanRegenerate(Date.now() - report.createdAt >= 3 * 60 * 60 * 1000);
            setLocalTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
        }, 0);
        return () => window.clearTimeout(timer);
    }, [report.createdAt]);

    async function handleShare() {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2200);
        } catch (error) {
            console.error("Could not copy the report URL:", error);
            setActionError(
                "Could not copy the report link. Please copy the URL from your browser.",
            );
        }
    }

    async function handleRegenerate() {
        setActionError("");
        setRegenerating(true);
        try {
            const { token } = await getToken(getFirebaseAppCheck());
            const result = await regenerateFactCheckReport(report.id, token);
            if (!result.success) {
                setActionError(result.errorMessage ?? "Could not regenerate this report.");
                return;
            }
            router.refresh();
        } catch (error) {
            console.error("Could not regenerate fact-check report:", error);
            setActionError("Could not regenerate this report. Please try again.");
        } finally {
            setRegenerating(false);
        }
    }

    const orderedArticles = [...report.articles].sort(
        (a, b) => Number(Boolean(b.isProvidedArticle)) - Number(Boolean(a.isProvidedArticle)),
    );
    const sourcePreviewUrl = report.articleUrl ?? report.sourceInput;
    const scoreColor =
        report.accuracyScore >= 50
            ? `color-mix(in srgb, var(--mantine-color-teal-6) ${report.accuracyScore * 2 - 100}%, var(--mantine-color-yellow-6))`
            : `color-mix(in srgb, var(--mantine-color-red-6) ${100 - report.accuracyScore * 2}%, var(--mantine-color-yellow-6))`;

    return (
        <Container size="lg" py="xl" px="md" w="100%" style={{ minWidth: 0 }}>
            <Stack gap="xl" style={{ width: "100%", minWidth: 0 }}>
                <header className={styles.reportHeader}>
                    <div className={styles.reportHeading}>
                        <Badge variant="light" color="teal" w="fit-content">
                            Shothik Khobor · Fact Check
                        </Badge>
                        <Title order={1} className={styles.reportTitle}>
                            {report.queryHeadline}
                        </Title>
                        <Text size="sm" c="dimmed">
                            Report generated{" "}
                            {localTimeZone ? formatCreatedAt(report.createdAt, localTimeZone) : "…"}
                        </Text>
                    </div>
                    <Group gap="xs" className={styles.reportActions}>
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

                {actionError && (
                    <div className={styles.actionError} role="alert">
                        <FiAlertTriangle aria-hidden="true" />
                        <span>{actionError}</span>
                    </div>
                )}

                {report.inputType === "article" && (
                    <Card
                        withBorder
                        radius="lg"
                        padding="md"
                        className={`${styles.previewCard} ${report.articlePreviewImageUrl ? styles.articlePreviewCard : ""}`}
                    >
                        {report.articlePreviewImageUrl && (
                            <Image
                                src={report.articlePreviewImageUrl}
                                alt=""
                                width={240}
                                height={150}
                                unoptimized
                                className={styles.articlePreviewImage}
                            />
                        )}
                        <div className={styles.previewContent}>
                            <Badge variant="light" color="gray">
                                Provided article
                            </Badge>
                            <Text fw={700} mt="xs" w="100%">
                                {report.queryHeadline}
                            </Text>
                            <a
                                className={styles.previewLink}
                                href={sourcePreviewUrl}
                                target="_blank"
                                rel="noreferrer"
                            >
                                Open original article <FiExternalLink aria-hidden="true" />
                            </a>
                        </div>
                    </Card>
                )}

                {report.inputType === "image" && report.inputImageUrl && (
                    <Card withBorder radius="lg" padding="md" className={styles.previewCard}>
                        <Image
                            src={report.inputImageUrl}
                            alt="Submitted news image"
                            width={240}
                            height={180}
                            unoptimized
                            className={styles.submittedImage}
                        />
                        <div className={styles.previewContent}>
                            <Badge variant="light" color="teal">
                                Image analyzed
                            </Badge>
                            <Text fw={700} mt="xs">
                                {report.queryHeadline}
                            </Text>
                            <Text size="sm" c="dimmed">
                                The image was included with the fact-checking analysis.
                            </Text>
                        </div>
                    </Card>
                )}

                {(report.articleFetchBlocked || report.articleTextTruncated) && (
                    <div className={styles.fetchWarning} role="status">
                        <FiAlertTriangle aria-hidden="true" />
                        <div>
                            <Text fw={700}>
                                {report.articleFetchBlocked
                                    ? "The full article could not be fetched"
                                    : "The article was too long to analyze in full"}
                            </Text>
                            <Text size="sm">
                                {report.articleFetchBlocked
                                    ? (report.articleFetchNote ??
                                      "This report is based on the headline and independent web search.")
                                    : "The report uses the headline, web search, and the beginning of the extracted article."}
                            </Text>
                        </div>
                    </div>
                )}

                <section className={styles.accuracyCard} aria-labelledby="accuracy-heading">
                    <div className={styles.accuracyTopline}>
                        <div>
                            <h2 id="accuracy-heading">News accuracy</h2>
                        </div>
                        <Badge
                            size="lg"
                            variant="light"
                            color={verdictColors[report.verdict]}
                            className={styles.verdictBadge}
                        >
                            {verdictLabels[report.verdict]}
                        </Badge>
                    </div>
                    <div className={styles.accuracyBody}>
                        <div className={styles.scoreBlock}>
                            <span className={styles.scoreValue} style={{ color: scoreColor }}>
                                {report.accuracyScore}
                            </span>
                            <span className={styles.scoreUnit}>/ 100</span>
                            <span className={styles.scoreCaption}>evidence support</span>
                        </div>
                        <div className={styles.meterBlock}>
                            <div
                                className={styles.meter}
                                role="img"
                                aria-label={`Evidence support score: ${report.accuracyScore} out of 100`}
                            >
                                <span
                                    className={styles.meterMarker}
                                    style={{
                                        left: `${Math.min(99, Math.max(1, report.accuracyScore))}%`,
                                    }}
                                />
                            </div>
                            <div className={styles.meterLabels}>
                                <span>Limited support</span>
                                <span>Mixed evidence</span>
                                <span>Strong support</span>
                            </div>
                            <div className={styles.evidenceStrength}>
                                <span>Evidence strength</span>
                                <Badge
                                    variant="dot"
                                    color={
                                        report.evidenceStrength === "strong"
                                            ? "teal"
                                            : report.evidenceStrength === "moderate"
                                              ? "yellow"
                                              : "gray"
                                    }
                                >
                                    {report.evidenceStrength}
                                </Badge>
                            </div>
                        </div>
                    </div>
                    <p className={styles.summary}>{report.summary}</p>
                    <p className={styles.scoreDisclaimer}>
                        This score reflects the available evidence, not the importance of the story.
                    </p>
                </section>

                {report.findings.length > 0 && (
                    <section className={styles.section} aria-labelledby="findings-heading">
                        <div className={styles.sectionHeading}>
                            <div>
                                <Title order={2} id="findings-heading">
                                    What the evidence says
                                </Title>
                            </div>
                            <Badge variant="light" color="gray">
                                {report.findings.length} findings
                            </Badge>
                        </div>
                        <div className={styles.findings}>
                            {report.findings.map((finding, index) => (
                                <Card
                                    key={`${finding.claim}-${index}`}
                                    withBorder
                                    radius="md"
                                    padding="lg"
                                >
                                    <Group justify="space-between" align="flex-start" mb="sm">
                                        <Text fw={700} className={styles.claimText}>
                                            {finding.claim}
                                        </Text>
                                        <Badge
                                            color={findingColors[finding.status]}
                                            variant="light"
                                        >
                                            {findingLabels[finding.status]}
                                        </Badge>
                                    </Group>
                                    <Text size="sm" lh={1.7}>
                                        {finding.explanation}
                                    </Text>
                                    {finding.evidence && (
                                        <Text size="sm" c="dimmed" mt="sm" lh={1.65}>
                                            <strong>Evidence:</strong> {finding.evidence}
                                        </Text>
                                    )}
                                </Card>
                            ))}
                        </div>
                    </section>
                )}

                {report.groundedSources.length > 0 && (
                    <section className={styles.section} aria-labelledby="sources-heading">
                        <Accordion variant="default" radius="md">
                            <Accordion.Item value="google-search-sources">
                                <Accordion.Control>
                                    <Group gap="sm">
                                        <Text id="sources-heading" fw={600} size="sm">
                                            Sources found with Google Search
                                        </Text>
                                        <Badge variant="light" color="gray" size="sm">
                                            {report.groundedSources.length}
                                        </Badge>
                                    </Group>
                                </Accordion.Control>
                                <Accordion.Panel>
                                    <div className={styles.sourceGrid}>
                                        {report.groundedSources.map(
                                            (source: { url: string; title: string }) => (
                                                <a
                                                    key={source.url}
                                                    className={styles.groundedSource}
                                                    href={source.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    <span>
                                                        <strong>{source.title}</strong>
                                                    </span>
                                                    <FiArrowUpRight aria-hidden="true" />
                                                </a>
                                            ),
                                        )}
                                    </div>
                                </Accordion.Panel>
                            </Accordion.Item>
                        </Accordion>
                    </section>
                )}

                {orderedArticles.length > 0 && (
                    <section className={styles.section} aria-labelledby="coverage-heading">
                        <div className={styles.sectionHeading}>
                            <div>
                                <Title order={2} id="coverage-heading">
                                    Related coverage ({orderedArticles.length})
                                </Title>
                            </div>
                        </div>
                        <Stack gap="sm">
                            {orderedArticles.map((article, index) => (
                                <Card
                                    key={`${article.link}-${index}`}
                                    withBorder
                                    radius="md"
                                    padding="md"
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
                                            className={styles.articleInfo}
                                        >
                                            <Avatar
                                                src={article.sourceLogoUrl}
                                                name={article.sourceName}
                                                radius="md"
                                                size="md"
                                            />
                                            <div className={styles.articleText}>
                                                <Group gap="xs" wrap="wrap">
                                                    <Text fw={700} size="sm">
                                                        {article.sourceName}
                                                    </Text>
                                                    {article.isProvidedArticle && (
                                                        <Badge
                                                            size="xs"
                                                            variant="light"
                                                            color="teal"
                                                        >
                                                            Provided article
                                                        </Badge>
                                                    )}
                                                    {article.isReputed && (
                                                        <Badge
                                                            size="xs"
                                                            variant="outline"
                                                            color="teal"
                                                        >
                                                            Reputed outlet
                                                        </Badge>
                                                    )}
                                                </Group>
                                                <Text fw={500} size="sm" mt={4}>
                                                    {article.title}
                                                </Text>
                                                {article.pubDate && (
                                                    <Text size="xs" c="dimmed" mt={4}>
                                                        {article.pubDate}
                                                    </Text>
                                                )}
                                            </div>
                                        </Group>
                                        <ActionIcon
                                            component="a"
                                            href={article.link}
                                            target="_blank"
                                            rel="noreferrer"
                                            variant="light"
                                            color="teal"
                                            size="lg"
                                            aria-label={`Open article from ${article.sourceName} in a new tab`}
                                            title="Open article in a new tab"
                                        >
                                            <FiExternalLink aria-hidden="true" />
                                        </ActionIcon>
                                    </Group>
                                </Card>
                            ))}
                        </Stack>
                    </section>
                )}
                <ReportRating
                    key={report.id}
                    reportType="factCheck"
                    reportId={report.id}
                    queryHeadline={report.queryHeadline}
                />
            </Stack>
        </Container>
    );
}
