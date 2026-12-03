import { ActionIcon, Box, Input } from "@mantine/core";
import { FaRegImage, FaSearch } from "react-icons/fa";
import styles from "./NewsCheckerInput.module.css";

export function NewsCheckerInput() {
    return (
        <Input
            placeholder="Paste a Link or Upload a Photo Card"
            aria-label="Paste a link or upload a photo card"
            size="md"
            leftSection={<FaSearch />}
            rightSectionPointerEvents="all"
            rightSection={
                <ActionIcon
                    className={styles.imagesearch}
                    variant="filled"
                    size="lg"
                    aria-label="Image Search"
                >
                    <Box component={FaRegImage} size={24} />
                </ActionIcon>
            }
            w="100%"
            maw={640}
        />
    );
}
