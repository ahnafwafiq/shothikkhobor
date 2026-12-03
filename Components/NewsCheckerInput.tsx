"use client";

import { ActionIcon, Box, Input, LoadingOverlay, Menu, Progress, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { ref, uploadBytesResumable } from "firebase/storage";
import { useRef, useState } from "react";
import { FaCamera, FaFile, FaImages, FaRegImage, FaSearch } from "react-icons/fa";
import { useStorage } from "reactfire";
import styles from "./NewsCheckerInput.module.css";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

type ImageFileHandle = {
    getFile: () => Promise<File>;
};

type ImageFilePickerWindow = Window & {
    showOpenFilePicker?: (options: {
        excludeAcceptAllOption: boolean;
        multiple: false;
        types: {
            accept: Record<string, string[]>;
            description: string;
        }[];
    }) => Promise<ImageFileHandle[]>;
};

export function NewsCheckerInput() {
    const storage = useStorage();
    const isMobile = useMediaQuery("(max-width: 48em)");
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const photosInputRef = useRef<HTMLInputElement>(null);
    const filesInputRef = useRef<HTMLInputElement>(null);
    const [uploadPercentage, setUploadPercentage] = useState(0);
    const [isEnabled, setEnabled] = useState(true);
    const [isSelecting, setSelecting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    const uploadImage = (file: File) => {
        setEnabled(false);
        setUploadPercentage(0);
        setErrorMessage("");

        const safeFileName = file.name.replace(/[\\/]/g, "_");
        const imageRef = ref(
            storage,
            `image-searches/${Date.now()}-${crypto.randomUUID()}-${safeFileName}`,
        );
        const uploadTask = uploadBytesResumable(imageRef, file);

        uploadTask.on(
            "state_changed",
            (snapshot) => {
                const percentage = Math.round(
                    (snapshot.bytesTransferred / snapshot.totalBytes) * 100,
                );
                setUploadPercentage((current) => (current === percentage ? current : percentage));
            },
            (error) => {
                console.error("Image upload failed:", error);
                setErrorMessage("Image upload failed. Please try again.");
                setEnabled(true);
                setUploadPercentage(0);
            },
            () => setUploadPercentage(100),
        );
    };

    const handleSelectedFile = (file: File | undefined) => {
        setSelecting(false);
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setErrorMessage("Please select an image file.");
            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            setErrorMessage("The selected image must be 10 MB or smaller.");
            return;
        }

        uploadImage(file);
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        handleSelectedFile(file);
    };

    const openFilePicker = (input: HTMLInputElement | null) => {
        if (!input) return;
        setErrorMessage("");
        setSelecting(true);
        window.addEventListener("focus", () => window.setTimeout(() => setSelecting(false), 0), {
            once: true,
        });
        input.click();
    };

    const openFilesPicker = async () => {
        setErrorMessage("");
        const showOpenFilePicker = (window as ImageFilePickerWindow).showOpenFilePicker;

        if (!showOpenFilePicker) {
            openFilePicker(filesInputRef.current);
            return;
        }

        setSelecting(true);
        try {
            const [fileHandle] = await showOpenFilePicker.call(window, {
                excludeAcceptAllOption: true,
                multiple: false,
                types: [
                    {
                        description: "Images",
                        accept: {
                            "image/avif": [".avif"],
                            "image/bmp": [".bmp"],
                            "image/gif": [".gif"],
                            "image/heic": [".heic"],
                            "image/heif": [".heif"],
                            "image/jpeg": [".jpg", ".jpeg"],
                            "image/png": [".png"],
                            "image/svg+xml": [".svg"],
                            "image/tiff": [".tif", ".tiff"],
                            "image/webp": [".webp"],
                        },
                    },
                ],
            });
            handleSelectedFile(await fileHandle?.getFile());
        } catch (error) {
            setSelecting(false);
            if (error instanceof DOMException && error.name === "AbortError") return;

            console.error("Could not open the image file selector:", error);
            setErrorMessage("Could not open the file selector. Please try again.");
        }
    };

    const imageSearchAction = (
        <ActionIcon
            className={styles.imagesearch}
            variant="default"
            size="lg"
            aria-label="Image Search"
            title="Upload image based news (Max 10MB)"
            disabled={!isEnabled || isSelecting}
            onClick={isMobile ? undefined : () => openFilePicker(filesInputRef.current)}
        >
            <Box component={FaRegImage} size={24} />
        </ActionIcon>
    );

    return (
        <>
            <Input
                placeholder="Paste a Link or Upload a Photo Card"
                aria-label="Paste a link or upload a photo card"
                size="md"
                leftSection={<FaSearch />}
                rightSectionPointerEvents="all"
                rightSection={
                    isMobile ? (
                        <Menu position="bottom-end">
                            <Menu.Target>{imageSearchAction}</Menu.Target>
                            <Menu.Dropdown>
                                <Menu.Item
                                    leftSection={<FaCamera aria-hidden="true" />}
                                    onClick={() => openFilePicker(cameraInputRef.current)}
                                >
                                    Camera
                                </Menu.Item>
                                <Menu.Item
                                    leftSection={<FaImages aria-hidden="true" />}
                                    onClick={() => openFilePicker(photosInputRef.current)}
                                >
                                    Photos
                                </Menu.Item>
                                <Menu.Item
                                    leftSection={<FaFile aria-hidden="true" />}
                                    onClick={() => void openFilesPicker()}
                                >
                                    Files
                                </Menu.Item>
                            </Menu.Dropdown>
                        </Menu>
                    ) : (
                        imageSearchAction
                    )
                }
                w="100%"
                maw={640}
                disabled={!isEnabled}
            />
            <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                aria-label="Take a photo"
                onChange={handleFileChange}
                hidden
            />
            <input
                ref={photosInputRef}
                type="file"
                accept="image/*"
                aria-label="Choose a photo"
                onChange={handleFileChange}
                hidden
            />
            <input
                ref={filesInputRef}
                type="file"
                accept="image/*"
                aria-label="Choose an image file"
                onChange={handleFileChange}
                hidden
            />

            <LoadingOverlay
                visible={isSelecting}
                zIndex={1000}
                overlayProps={{ radius: "sm", blur: 2 }}
            />

            {!isEnabled && (
                <Box mt="xs" w="100%" className={styles.centeredbox}>
                    <Text size="sm" role="status" aria-live="polite">
                        {uploadPercentage === 100
                            ? "Image uploaded."
                            : `Uploading image: ${uploadPercentage}%`}
                    </Text>
                    <Progress
                        value={uploadPercentage}
                        mt={4}
                        aria-label={`Upload progress: ${uploadPercentage}%`}
                        size="md"
                        w="100%"
                        maw={640}
                    />
                </Box>
            )}
            {errorMessage && (
                <Text size="sm" c="red" role="alert" mt="xs">
                    {errorMessage}
                </Text>
            )}
        </>
    );
}
