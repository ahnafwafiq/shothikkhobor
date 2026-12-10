"use client";

import { Card, Container, Grid, Group, Skeleton, Stack } from "@mantine/core";

export function FactCheckReportSkeleton() {
    return (
        <Container size="lg" py="xl" px="md" w="100%">
            <Stack gap="xl">
                <Stack gap="sm">
                    <Skeleton height={22} width={190} radius="xl" />
                    <Skeleton height={38} width="72%" />
                    <Skeleton height={14} width={220} />
                </Stack>

                <Card withBorder radius="lg" padding="lg">
                    <Stack gap="lg">
                        <Group justify="space-between">
                            <Stack gap="xs">
                                <Skeleton height={12} width={150} />
                                <Skeleton height={26} width={190} />
                            </Stack>
                            <Skeleton height={28} width={130} radius="xl" />
                        </Group>
                        <Grid align="center">
                            <Grid.Col span={{ base: 12, sm: 3 }}>
                                <Skeleton height={72} width={120} />
                            </Grid.Col>
                            <Grid.Col span={{ base: 12, sm: 9 }}>
                                <Skeleton height={14} />
                                <Skeleton height={14} mt="md" width="70%" />
                            </Grid.Col>
                        </Grid>
                        <Skeleton height={14} />
                        <Skeleton height={14} width="82%" />
                    </Stack>
                </Card>

                <Stack gap="sm">
                    <Skeleton height={26} width={230} />
                    {[0, 1, 2].map((item) => (
                        <Card key={item} withBorder radius="md" padding="md">
                            <Stack gap="sm">
                                <Group justify="space-between">
                                    <Skeleton height={18} width="48%" />
                                    <Skeleton height={20} width={100} radius="xl" />
                                </Group>
                                <Skeleton height={13} />
                                <Skeleton height={13} width="72%" />
                            </Stack>
                        </Card>
                    ))}
                </Stack>
            </Stack>
        </Container>
    );
}
