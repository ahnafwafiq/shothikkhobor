"use client";

import { Button, Card, Rating, Stack, Text, Textarea } from "@mantine/core";
import { getApp } from "firebase/app";
import { addDoc, collection, getFirestore, serverTimestamp } from "firebase/firestore";
import { type FormEvent, useCallback, useRef, useState, useSyncExternalStore } from "react";

type ReportType = "bias" | "factCheck";

interface StoredReview {
    reportType: ReportType;
    reportId: string;
    queryHeadline: string;
    rating: number;
    comment: string;
}

function subscribeToReview(storageKey: string, callback: () => void) {
    const localEventName = `review-storage:${storageKey}`;
    const handleStorage = (event: StorageEvent) => {
        if (event.key === storageKey || event.key === null) callback();
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(localEventName, callback);
    return () => {
        window.removeEventListener("storage", handleStorage);
        window.removeEventListener(localEventName, callback);
    };
}

function getReviewSnapshot(storageKey: string): string | null {
    try {
        return window.localStorage.getItem(storageKey);
    } catch {
        return null;
    }
}

function getServerReviewSnapshot(): null {
    return null;
}

function parseStoredReview(
    value: string | null,
    reportType: ReportType,
    reportId: string,
    queryHeadline: string,
): StoredReview | null {
    if (!value) return null;

    try {
        const parsed: unknown = JSON.parse(value);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;

        const review = parsed as Record<string, unknown>;
        if (
            review.reportType !== reportType ||
            review.reportId !== reportId ||
            review.queryHeadline !== queryHeadline ||
            typeof review.rating !== "number" ||
            !Number.isInteger(review.rating) ||
            review.rating < 1 ||
            review.rating > 5 ||
            typeof review.comment !== "string"
        ) {
            return null;
        }

        return {
            reportType,
            reportId,
            queryHeadline,
            rating: review.rating,
            comment: review.comment,
        };
    } catch {
        return null;
    }
}

export function ReportRating({
    reportType,
    reportId,
    queryHeadline,
}: {
    reportType: ReportType;
    reportId: string;
    queryHeadline: string;
}) {
    const storageKey = `report-review:${reportType}:${reportId}`;
    const subscribe = useCallback(
        (callback: () => void) => subscribeToReview(storageKey, callback),
        [storageKey],
    );
    const getSnapshot = useCallback(() => getReviewSnapshot(storageKey), [storageKey]);
    const storedReviewValue = useSyncExternalStore(subscribe, getSnapshot, getServerReviewSnapshot);
    const savedReview = parseStoredReview(storedReviewValue, reportType, reportId, queryHeadline);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const [status, setStatus] = useState<"idle" | "saving" | "submitted" | "error">("idle");
    const [errorMessage, setErrorMessage] = useState("");
    const submissionInProgress = useRef(false);

    const isSubmitted = Boolean(savedReview) || status === "submitted";
    const displayedRating = savedReview?.rating ?? rating;
    const displayedComment = savedReview?.comment ?? comment;

    async function saveReview(ratingValue: number, commentValue: string) {
        if (isSubmitted || submissionInProgress.current) return;

        submissionInProgress.current = true;
        setStatus("saving");
        setErrorMessage("");

        try {
            const savedReview = parseStoredReview(
                getReviewSnapshot(storageKey),
                reportType,
                reportId,
                queryHeadline,
            );
            if (savedReview) {
                setRating(savedReview.rating);
                setComment(savedReview.comment);
                setStatus("submitted");
                submissionInProgress.current = false;
                return;
            }
        } catch (error) {
            console.error("Could not check local storage for an existing report review:", error);
        }

        try {
            await addDoc(collection(getFirestore(getApp()), "reviews"), {
                reportType,
                reportId,
                queryHeadline,
                rating: ratingValue,
                comment: commentValue,
                createdAt: serverTimestamp(),
            });
            setStatus("submitted");
            setRating(ratingValue);
            setComment(commentValue);

            try {
                window.localStorage.setItem(
                    storageKey,
                    JSON.stringify({
                        reportType,
                        reportId,
                        queryHeadline,
                        rating: ratingValue,
                        comment: commentValue,
                    } satisfies StoredReview),
                );
                window.dispatchEvent(new Event(`review-storage:${storageKey}`));
            } catch (error) {
                console.error("Could not store report review locally:", error);
                setErrorMessage(
                    "Your review was sent, but this browser could not save it to prevent repeat reviews.",
                );
            }
        } catch (error) {
            console.error("Could not save report review:", error);
            setStatus("error");
            setErrorMessage("Could not send your rating. Please try again.");
        } finally {
            submissionInProgress.current = false;
        }
    }

    function handleRatingChange(value: number) {
        if (isSubmitted || status === "saving") return;

        setRating(value);
        setErrorMessage("");

        if (value === 5) {
            void saveReview(value, "");
        } else {
            setStatus("idle");
        }
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (rating < 1 || rating >= 5 || isSubmitted || status === "saving") return;
        void saveReview(rating, comment.trim());
    }

    return (
        <Card withBorder radius="lg" padding="lg">
            <Stack gap="md">
                <Text fw={600}>Rate this report</Text>
                <Rating
                    value={displayedRating}
                    count={5}
                    color="yellow"
                    getSymbolLabel={(value) => `${value} star${value === 1 ? "" : "s"}`}
                    onChange={handleRatingChange}
                    readOnly={isSubmitted || status === "saving"}
                    aria-label="Rate this report"
                />

                {status === "saving" && (
                    <Text size="sm" c="dimmed">
                        Sending your review...
                    </Text>
                )}
                {isSubmitted && (
                    <Text size="sm" c="green">
                        Thanks for your precious review!
                    </Text>
                )}
                {errorMessage && (
                    <Text size="sm" c="red" role="alert">
                        {errorMessage}
                    </Text>
                )}

                {displayedRating > 0 && displayedRating < 5 && !isSubmitted && (
                    <form onSubmit={handleSubmit}>
                        <Stack gap="sm">
                            <Textarea
                                placeholder="How can we improve?"
                                value={displayedComment}
                                onChange={(event) => setComment(event.currentTarget.value)}
                                maxLength={1000}
                                autosize
                                minRows={3}
                                maxRows={6}
                            />
                            <Button type="submit" loading={status === "saving"} w="fit-content">
                                Send
                            </Button>
                        </Stack>
                    </form>
                )}

                {rating === 5 && status === "error" && (
                    <Button variant="light" w="fit-content" onClick={() => void saveReview(5, "")}>
                        Try again
                    </Button>
                )}
            </Stack>
        </Card>
    );
}
