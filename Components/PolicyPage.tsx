import { readFile } from "node:fs/promises";
import path from "node:path";
import { Container } from "@mantine/core";
import ReactMarkdown from "react-markdown";
import styles from "./PolicyPage.module.css";

type PolicyFile = "privacy.md" | "terms.md";

async function getPolicyContent(filename: PolicyFile): Promise<string> {
    "use cache";
    return readFile(path.join(process.cwd(), "public", filename), "utf8");
}

export async function PolicyPage({ filename }: { filename: PolicyFile }) {
    const markdown = await getPolicyContent(filename);

    return (
        <main className={styles.page}>
            <Container size="md">
                <article className={styles.document}>
                    <ReactMarkdown>{markdown}</ReactMarkdown>
                </article>
            </Container>
        </main>
    );
}
