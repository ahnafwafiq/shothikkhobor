"use client";

import React, { useEffect, useState } from "react";
import { Modal, Stack, Text, Title } from "@mantine/core";
import { NewsScanAnimation, NewsScanColors, VerdictType } from "./NewsScanAnimation";

interface AnalyzingModalProps {
    opened: boolean;
    mode?: "text" | "image";
    colors?: NewsScanColors;
}

const STEPS_BY_MODE = {
    text: [
        "Reading submitted article...",
        "Cross-checking reputed Bangladeshi outlets...",
        "Analyzing factual corroboration & framing bias...",
        "Preparing your Shothik Khobor report...",
    ],
    image: [
        "Extracting text from uploaded news card...",
        "Matching claim against reputed media sources...",
        "Calculating accuracy & bias scores...",
        "Preparing your Shothik Khobor report...",
    ],
};

const VERDICT_PATTERN: VerdictType[] = ["check", "cross", "check"];

function AnalyzingModalContent({
    mode,
    colors,
}: {
    mode: "text" | "image";
    colors?: NewsScanColors;
}) {
    const [stepIdx, setStepIdx] = useState(0);
    const steps = STEPS_BY_MODE[mode];

    useEffect(() => {
        const timer = setInterval(() => {
            setStepIdx((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
        }, 2400);
        return () => clearInterval(timer);
    }, [steps.length]);

    return (
        <Stack align="center" gap="md" py="xs">
            <NewsScanAnimation
                size={220}
                checksPerCycle={3}
                verdictPattern={VERDICT_PATTERN}
                colors={colors}
            />

            <Stack align="center" gap={4}>
                <Title order={4} c="#223E59" ta="center">
                    Verifying News
                </Title>
                <Text size="sm" c="dimmed" ta="center" mih={22}>
                    {steps[stepIdx]}
                </Text>
            </Stack>
        </Stack>
    );
}

export function AnalyzingModal({ opened, mode = "text", colors }: AnalyzingModalProps) {
    return (
        <Modal
            opened={opened}
            onClose={() => {}}
            centered
            withCloseButton={false}
            closeOnClickOutside={false}
            closeOnEscape={false}
            radius="lg"
            size="sm"
            padding="xl"
            overlayProps={{
                backgroundOpacity: 0.55,
                blur: 4,
            }}
        >
            {opened && <AnalyzingModalContent mode={mode} colors={colors} />}
        </Modal>
    );
}
