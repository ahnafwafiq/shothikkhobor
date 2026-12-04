"use client";
import { Alert, Container, Group } from "@mantine/core";
import { ThemeToggle } from "@Components/ThemeToggle";
import { MainHeading } from "@Components/Typography/MainHeading";
import { NewsCheckerInput } from "@/Components/NewsCheckerInput";
import styles from "./page.module.css";

export default function Home() {

    return (
        <>
            <Group justify="flex-end" p="md">
                <ThemeToggle />
            </Group>
            <Container component="main" className={styles.main}>
                <MainHeading />
                <NewsCheckerInput />
            </Container>
        </>
    );
}
