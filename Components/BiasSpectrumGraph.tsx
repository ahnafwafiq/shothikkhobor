"use client";

import { useMemo } from "react";
import { Avatar, Badge, Card, Group, Progress, Stack, Text, Tooltip } from "@mantine/core";
import type { BiasCategory, OutletPlacement } from "@/types/biasReport";
import classes from "./BiasSpectrumGraph.module.css";

interface BiasSpectrumGraphProps {
  sideA: BiasCategory;
  sideB: BiasCategory;
  outlets: OutletPlacement[];
  onSelectOutlet: (outlet: OutletPlacement) => void;
}

export function BiasSpectrumGraph({
  sideA,
  sideB,
  outlets,
  onSelectOutlet,
}: BiasSpectrumGraphProps) {
  // Compute non-overlapping (x%, row) coordinates for every outlet pin
  const { positioned, totalRows } = useMemo(() => {
    const sorted = [...outlets].sort((a, b) => a.biasScore - b.biasScore);
    const rowLastX: number[] = [];

    const items = sorted.map((outlet) => {
      // Clamp visually between 6% and 94% so edge logos stay inside the track
      const xPct = Math.max(6, Math.min(94, ((outlet.biasScore + 100) / 200) * 100));
      let row = rowLastX.findIndex((lastX) => xPct - lastX >= 8.5);
      if (row === -1) {
        row = rowLastX.length;
        rowLastX.push(xPct);
      } else {
        rowLastX[row] = xPct;
      }
      return { outlet, xPct, row };
    });

    return { positioned: items, totalRows: Math.max(1, rowLastX.length) };
  }, [outlets]);

  const total = Math.max(1, outlets.length);
  const countA = outlets.filter((o) => o.side === "sideA").length;
  const countN = outlets.filter((o) => o.side === "neutral").length;
  const countB = outlets.filter((o) => o.side === "sideB").length;

  const pctA = Math.round((countA / total) * 100);
  const pctN = Math.round((countN / total) * 100);
  const pctB = 100 - pctA - pctN;

  const rowHeight = 52;
  const plotHeight = Math.max(108, totalRows * rowHeight + 16);

  return (
    <Card withBorder radius="lg" padding="lg">
      <Stack gap="md">
        {/* Dynamic Category Labels */}
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Stack gap={2} maw="36%">
            <Badge color="red" variant="light" size="md">
              {sideA.name} ({countA})
            </Badge>
            <Text size="xs" c="dimmed">
              {sideA.description}
            </Text>
          </Stack>

          <Stack gap={2} align="center">
            <Badge color="gray" variant="light" size="md">
              Neutral ({countN})
            </Badge>
            <Text size="xs" c="dimmed" ta="center">
              Balanced framing
            </Text>
          </Stack>

          <Stack gap={2} align="flex-end" maw="36%">
            <Badge color="blue" variant="light" size="md">
              {sideB.name} ({countB})
            </Badge>
            <Text size="xs" c="dimmed" ta="right">
              {sideB.description}
            </Text>
          </Stack>
        </Group>

        {/* Visual Spectrum Scatter Track */}
        <div className={classes.trackWrapper}>
          <div className={classes.centerAxis} />
          <div className={classes.plotArea} style={{ height: plotHeight }}>
            {positioned.map(({ outlet, xPct, row }) => {
              const pinClass =
                outlet.side === "sideA"
                  ? classes.pinSideA
                  : outlet.side === "sideB"
                  ? classes.pinSideB
                  : classes.pinNeutral;

              return (
                <Tooltip
                  key={outlet.id}
                  multiline
                  w={240}
                  withArrow
                  label={
                    <Stack gap={2}>
                      <Text size="xs" fw={700}>
                        {outlet.sourceName} ({outlet.biasScore > 0 ? `+${outlet.biasScore}` : outlet.biasScore})
                      </Text>
                      <Text size="xs">{outlet.shortReason}</Text>
                      <Text size="xs" c="gray.4">
                        Click to inspect loaded phrases
                      </Text>
                    </Stack>
                  }
                >
                  <button
                    type="button"
                    onClick={() => onSelectOutlet(outlet)}
                    className={`${classes.outletPin} ${pinClass}`}
                    style={{
                      left: `${xPct}%`,
                      top: `${row * rowHeight + 32}px`,
                    }}
                    aria-label={`Inspect bias for ${outlet.sourceName}`}
                  >
                    <Avatar
                      src={outlet.sourceLogoUrl}
                      name={outlet.sourceName}
                      size={36}
                      radius="xl"
                    />
                  </button>
                </Tooltip>
              );
            })}
          </div>
        </div>

        {/* Summary Proportion Bar */}
        <Progress.Root size="xl" radius="md">
          {pctA > 0 && (
            <Progress.Section value={pctA} color="red.6">
              <Progress.Label>{pctA}%</Progress.Label>
            </Progress.Section>
          )}
          {pctN > 0 && (
            <Progress.Section value={pctN} color="gray.5">
              <Progress.Label>{pctN}%</Progress.Label>
            </Progress.Section>
          )}
          {pctB > 0 && (
            <Progress.Section value={pctB} color="blue.6">
              <Progress.Label>{pctB}%</Progress.Label>
            </Progress.Section>
          )}
        </Progress.Root>
      </Stack>
    </Card>
  );
}