"use client";
import { Alert, Container, Group } from "@mantine/core";
import { ThemeToggle } from "@Components/ThemeToggle";
import { MainHeading } from "@Components/Typography/MainHeading";
import { NewsCheckerInput } from "@/Components/NewsCheckerInput";
import styles from "./page.module.css";
import { CiCircleInfo } from "react-icons/ci";
import Link from "next/link";

export default function Home() {
    return (
        <>
            <Group justify="flex-end" p="md">
                <ThemeToggle />
            </Group>
            <Container component="main" className={styles.main}>
                <MainHeading />
                <NewsCheckerInput />
                <Alert
                    variant="light"
                    title="Under Development"
                    icon={<CiCircleInfo />}
                >
                    Hey there, this project is currently being built for the ACC National Carnival's Project
                    Display (Non-Mechanical) segment by <Link href="https://instagram.com/ahnafwafiq">@ahnafwafiq</Link>. Please be patient for the final release. 
                </Alert>
            </Container>
        </>
    );
}
