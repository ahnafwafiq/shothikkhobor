"use client";

import { ActionIcon, Box, useMantineColorScheme } from "@mantine/core";
import { TbMoon, TbSun } from "react-icons/tb";

export function ThemeToggle() {
    // toggleColorScheme resolves "auto" against the OS preference before flipping.
    const { toggleColorScheme } = useMantineColorScheme();

    // Both icons are rendered and hidden with CSS based on the
    // `data-mantine-color-scheme` attribute, so the correct icon shows on first
    // paint with no hydration mismatch or flash.
    return (
        <ActionIcon
            onClick={toggleColorScheme}
            variant="default"
            size="lg"
            aria-label="Toggle color scheme"
        >
            <Box component={TbMoon} size={18} darkHidden />
            <Box component={TbSun} size={18} lightHidden />
        </ActionIcon>
    );
}
