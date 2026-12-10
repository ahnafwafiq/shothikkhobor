"use client";
import { Container, Group, SegmentedControl } from "@mantine/core";
import { ThemeToggle } from "@Components/ThemeToggle";
import { MainHeading } from "@Components/Typography/MainHeading";
import { NewsCheckerInput } from "@/Components/NewsCheckerInput";
import styles from "./page.module.css";
import { useState } from "react";

export default function Home() {
    const [searchType, setSearchType] = useState<"factCheck" | "biasCheck">("biasCheck")
    const [isInputBusy, setInputBusy] = useState(false)

    return (
        <>
            <Container component="main" className={styles.main}>
                <MainHeading />
                <SegmentedControl
                    value={searchType}
                    onChange={setSearchType}
                    disabled={isInputBusy}
                    data={[
                        { label: "Compare Bias", value: "biasCheck" },
                        { label: "Fact Checker", value: "factCheck" },
                    ]}
                />
                <NewsCheckerInput mode={searchType} onBusyChange={setInputBusy} />
            </Container>
        </>
    );
}
