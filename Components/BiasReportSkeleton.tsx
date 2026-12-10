"use client";

import { Card, Container, Grid, Group, RingProgress, Skeleton, Stack } from "@mantine/core";

export function BiasReportSkeleton() {
    return (
        <Container size="lg" py="xl" px="md" w="100%" style={{ minWidth: 0 }}>
            <Stack gap="xl" style={{ width: "100%", minWidth: 0 }}>
                <Stack gap="sm">
                    <Skeleton height={22} width={220} radius="xl" />
                    <Skeleton height={36} width="75%" />
                </Stack>

                <Grid align="stretch">
                    <Grid.Col span={{ base: 12, md: 8 }} style={{ minWidth: 0 }}>
                        <Card withBorder radius="lg" padding="lg" h="100%">
                            <Stack gap="md">
                                <Group justify="space-between" align="flex-start" wrap="nowrap">
                                    <Stack gap="xs" w="36%">
                                        <Skeleton height={24} width="85%" radius="xl" />
                                        <Skeleton height={12} />
                                        <Skeleton height={12} width="80%" />
                                    </Stack>
                                    <Stack gap="xs" align="center">
                                        <Skeleton height={24} width={90} radius="xl" />
                                        <Skeleton height={12} width={110} />
                                    </Stack>
                                    <Stack gap="xs" w="36%" align="flex-end">
                                        <Skeleton height={24} width="85%" radius="xl" />
                                        <Skeleton height={12} />
                                        <Skeleton height={12} width="80%" />
                                    </Stack>
                                </Group>
                                <Skeleton height={180} radius="md" />
                                <Skeleton height={24} radius="md" />
                            </Stack>
                        </Card>
                    </Grid.Col>
                    <Grid.Col span={{ base: 12, md: 4 }} style={{ minWidth: 0 }}>
                        <Card withBorder radius="lg" padding="lg" h="100%">
                            <Stack align="center" justify="center" gap="sm" h="100%">
                                <Skeleton height={14} width={120} />
                                <RingProgress
                                    size={150}
                                    thickness={14}
                                    sections={[{ value: 100, color: "gray.3" }]}
                                    label={<Skeleton height={24} width={60} mx="auto" />}
                                />
                                <Skeleton height={12} width="90%" />
                                <Skeleton height={12} width="70%" />
                            </Stack>
                        </Card>
                    </Grid.Col>
                </Grid>

                <Stack gap="sm">
                    <Skeleton height={26} width={260} />
                    {[0, 1, 2].map((item) => (
                        <Card key={item} withBorder radius="md" padding="md">
                            <Group wrap="nowrap" gap="md">
                                <Skeleton height={40} width={40} radius="md" />
                                <Stack gap="xs" style={{ flex: 1 }}>
                                    <Group gap="xs">
                                        <Skeleton height={14} width={120} />
                                        <Skeleton height={18} width={80} radius="xl" />
                                    </Group>
                                    <Skeleton height={14} width="85%" />
                                    <Skeleton height={12} width="60%" />
                                </Stack>
                                <Skeleton height={32} width={100} radius="md" />
                            </Group>
                        </Card>
                    ))}
                </Stack>
            </Stack>
        </Container>
    );
}
