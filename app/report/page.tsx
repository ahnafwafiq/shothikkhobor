import { searchTopicArticles } from "@/lib/newsRSS";
import { Avatar, Text, Card, Group, RingProgress } from "@mantine/core";
import Link from "next/link";

export default async function ShowReport() {
    const news = await searchTopicArticles("Sheikh Hasina Died in India");
    console.log(news);
    return (
        <Group>
            <h1>Extracted Articles on "Sheikh Hasina's Death in India"</h1>;
            {news.articles.map((article) => (
                <Card display="flex">
                    <Group>
                        <Group>
                            <Avatar
                                name={article.sourceName}
                                radius="sm"
                                size="sm"
                                src={article.sourceLogoUrl}
                            />
                            <b>{article.sourceName}</b>
                        </Group>
                        <Text my={20} >{article.title}</Text>
                        <Group>
                            <em>{article.pubDate}</em>
                            <Link href={article.link} target="_blank" rel="noopener noreferrer">
                                Read Full Article
                            </Link>
                        </Group>
                    </Group>
                    <Group justify="flex-end">
                        <RingProgress
                            label={
                                <Text size="xs" ta="center">
                                    Relevance: {article.relevanceScore}%
                                </Text>
                            }
                            sections={[{ value: article.relevanceScore, color: "teal" }]}
                        />
                    </Group>
                </Card>
            ))}
        </Group>
    );
}
