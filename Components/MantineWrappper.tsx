"use client";
import { ColorSchemeScript, MantineProvider } from "@mantine/core";
import "@mantine/core/styles.css";
import "@mantine/dropzone/styles.css";
import { ReactNode } from "react";
import { IconContext } from "react-icons";
import { defaultColorScheme, theme } from "../lib/theme";

const iconContextValue = {
    className: "react-icon",
};

/**
 * Wraps Mantine's ColorSchemeScript with `type="text/javascript"` on the server
 * and `type="text/plain"` on the client, per Next.js's preventing-flash guide.
 * The script still runs synchronously during initial HTML parsing, while React
 * 19's Strict Mode remount in dev treats it as a data block and stays quiet.
 */
export function MantineColorSchemeScript() {
    return (
        <ColorSchemeScript
            defaultColorScheme={defaultColorScheme}
            type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
            suppressHydrationWarning
        />
    );
}

export default function MantineWrapper({ children }: { children: ReactNode }) {
    return (
        <MantineProvider theme={theme} defaultColorScheme={defaultColorScheme}>
            <IconContext.Provider value={iconContextValue}>{children}</IconContext.Provider>
        </MantineProvider>
    );
}
