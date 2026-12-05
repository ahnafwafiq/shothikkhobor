"use client";

import { ActionIcon, Group, Input, Notification } from "@mantine/core";
import { getToken } from "firebase/app-check";
import { useState } from "react";
import { FaSearch } from "react-icons/fa";
import { IoIosClose, IoIosSend } from "react-icons/io";
import { AnalyzingModal } from "./AnalyzingModal";
import { ImageUpload } from "./ImageUpload";
import { handleSearchSubmit } from "@/app/actions";
import { getFirebaseAppCheck } from "@/Components/FirebaseWrapper";
import { useRouter } from "next/navigation";

export function NewsCheckerInput({ mode }: { mode: "factCheck" | "biasCheck" }) {
    const router = useRouter();

    // State Variable(s)
    const [isEnabled, setEnabled] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [inputMode, setInputMode] = useState<"url" | "image">("url");
    const [inputText, setInputText] = useState("");

    async function handleFactCheckSubmit(payload: { text?: string; imageUrl?: string }) {
        setInputMode(payload.imageUrl ? "image" : "url");
        setErrorMessage("");
        setIsAnalyzing(true);

        try {
            const { token } = await getToken(getFirebaseAppCheck());
            const res = await handleSearchSubmit(payload.text, payload.imageUrl, token);
            if (res.error) {
                setErrorMessage(res.errorMessage ?? "Could not analyze the submitted news.");
                setIsAnalyzing(false);
                setEnabled(true);
                return;
            }
            router.push(`/report/${res.reportId}`);
            // Intentionally keep isAnalyzing = true until route transition unmounts this page
        } catch (error) {
            console.error("News analysis failed:", error);
            setErrorMessage("Could not analyze the submitted news. Please try again.");
            setIsAnalyzing(false);
            setEnabled(true);
        }
    }

    const handleTextSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const text = inputText.trim();
        if (!text || !isEnabled || isAnalyzing) return;
        void handleFactCheckSubmit({ text });
    };

    return (
        <ImageUpload
            mode={mode}
            isEnabled={isEnabled}
            isAnalyzing={isAnalyzing}
            inputMode={inputMode}
            onImageSubmit={(imageUrl) => void handleFactCheckSubmit({ imageUrl })}
            onUploadStateChange={setEnabled}
            onError={setErrorMessage}
        >
            {(imageSearchAction) => (
                <>
                    <form onSubmit={handleTextSubmit} style={{ width: "100%", maxWidth: 640 }}>
                        <Input
                            placeholder="Type a Headline, Link or Upload a Photo Card"
                            aria-label="Type a Headline, Link or Upload a Photo Card"
                            size="md"
                            leftSection={<FaSearch />}
                            rightSectionPointerEvents="all"
                            rightSectionWidth={inputText.trim() && mode === "factCheck" ? 80 : 40}
                            rightSection={
                                <Group gap={4} wrap="nowrap">
                                    {imageSearchAction}
                                    {inputText.trim() && (
                                        <ActionIcon
                                            type="submit"
                                            variant="default"
                                            size="lg"
                                            aria-label="Send news for analysis"
                                            title="Analyze news"
                                            disabled={!isEnabled || isAnalyzing}
                                        >
                                            <IoIosSend size={24} />
                                        </ActionIcon>
                                    )}
                                </Group>
                            }
                            value={inputText}
                            onChange={(event) => setInputText(event.currentTarget.value)}
                            w="100%"
                            disabled={!isEnabled || isAnalyzing}
                        />
                    </form>
                    <AnalyzingModal opened={isAnalyzing} mode={inputMode} />
                    {errorMessage && (
                        <Notification
                            onClose={() => setErrorMessage("")}
                            icon={<IoIosClose />}
                            color="red"
                            title="Something Went Wrong!"
                        >
                            {errorMessage}
                        </Notification>
                    )}
                </>
            )}
        </ImageUpload>
    );
}
