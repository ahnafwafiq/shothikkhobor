"use client";

import { ActionIcon, Box, LoadingOverlay, Menu, Progress, Text } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import { type ReactNode, useRef, useState } from "react";
import { FaCamera, FaFile, FaImages, FaRegImage } from "react-icons/fa";
import { useStorage } from "reactfire";
import styles from "./NewsCheckerInput.module.css";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const IMAGE_MIME_BY_EXTENSION: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
};
const SUPPORTED_IMAGE_MIME_TYPES = new Set(Object.values(IMAGE_MIME_BY_EXTENSION));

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

type ImageUploadProps = {
    mode: "factCheck" | "biasCheck";
    isEnabled: boolean;
    isAnalyzing: boolean;
    inputMode: "text" | "image";
    onImageSubmit: (imageUrl: string) => void;
    onUploadStateChange: (isEnabled: boolean) => void;
    onError: (message: string) => void;
    children: (imageSearchAction: ReactNode) => ReactNode;
};

export function ImageUpload({
    mode,
    isEnabled,
    isAnalyzing,
    inputMode,
    onImageSubmit,
    onUploadStateChange,
    onError,
    children,
}: ImageUploadProps) {
    const storage = useStorage();
    const isMobile = useMediaQuery("(max-width: 48em)");
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const photosInputRef = useRef<HTMLInputElement>(null);
    const filesInputRef = useRef<HTMLInputElement>(null);
    const [uploadPercentage, setUploadPercentage] = useState(0);
    const [isSelecting, setSelecting] = useState(false);
    const [isUploading, setUploading] = useState(false);

    const uploadImage = (file: File, contentType: string) => {
        onUploadStateChange(false);
        setUploading(true);
        setUploadPercentage(0);
        onError("");

        const safeFileName = file.name.replace(/[\\/]/g, "_");
        const imageRef = ref(
            storage,
            `image-searches/${Date.now()}-${crypto.randomUUID()}-${safeFileName}`,
        );
        const uploadTask = uploadBytesResumable(imageRef, file, { contentType });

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
                onError("Image upload failed. Please try again.");
                onUploadStateChange(true);
                setUploading(false);
                setUploadPercentage(0);
            },
            async () => {
                try {
                    const imageUrl = await getDownloadURL(uploadTask.snapshot.ref);
                    setUploadPercentage(100);
                    setUploading(false);
                    onImageSubmit(imageUrl);
                } catch (error) {
                    console.error("Could not retrieve the uploaded image URL:", error);
                    onError("Could not prepare the uploaded image. Please try again.");
                    onUploadStateChange(true);
                    setUploading(false);
                    setUploadPercentage(0);
                }
            },
        );
    };

    const handleSelectedFile = (file: File | undefined) => {
        setSelecting(false);
        if (!file) return;

        const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? "";
        const contentType = file.type
            ? file.type.toLowerCase()
            : IMAGE_MIME_BY_EXTENSION[extension];
        if (!contentType || !SUPPORTED_IMAGE_MIME_TYPES.has(contentType)) {
            onError("Please select a JPEG, PNG, or WebP image.");
            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            onError("The selected image must be 10 MB or smaller.");
            return;
        }

        uploadImage(file, contentType);
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        handleSelectedFile(file);
    };

    const openFilePicker = (input: HTMLInputElement | null) => {
        if (!input) return;
        onError("");
        setSelecting(true);
        window.addEventListener("focus", () => window.setTimeout(() => setSelecting(false), 0), {
            once: true,
        });
        input.click();
    };

    const openFilesPicker = async () => {
        onError("");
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
                            "image/jpeg": [".jpg", ".jpeg"],
                            "image/png": [".png"],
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
            onError("Could not open the file selector. Please try again.");
        }
    };

    const imageSearchAction =
        mode === "factCheck" ? (
            <ActionIcon
                className={styles.imagesearch}
                variant="default"
                size="lg"
                aria-label="Image Search"
                title="Upload image based news (Max 10MB)"
                disabled={!isEnabled || isSelecting || isAnalyzing}
                onClick={isMobile ? undefined : () => openFilePicker(filesInputRef.current)}
            >
                <Box component={FaRegImage} size={24} />
            </ActionIcon>
        ) : null;

    return (
        <>
            {children(
                isMobile && mode === "factCheck" ? (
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
                ),
            )}
            <input
                ref={cameraInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                capture="environment"
                aria-label="Take a photo"
                onChange={handleFileChange}
                hidden
            />
            <input
                ref={photosInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                aria-label="Choose a photo"
                onChange={handleFileChange}
                hidden
            />
            <input
                ref={filesInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                aria-label="Choose an image file"
                onChange={handleFileChange}
                hidden
            />
            <LoadingOverlay
                visible={isSelecting}
                zIndex={1000}
                overlayProps={{ radius: "sm", blur: 2 }}
            />
            {(isUploading || (!isEnabled && isAnalyzing && inputMode === "image")) && (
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
        </>
    );
}
