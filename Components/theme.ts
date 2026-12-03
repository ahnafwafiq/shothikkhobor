import {
    createTheme,
    DEFAULT_THEME,
    type MantineColorScheme,
    type MantineColorsTuple,
} from "@mantine/core";

/**
 * Single source of truth for the app's colour scheme.
 *
 * Mantine derives every component colour (body, text, borders, hover states,
 * dimmed text, inputs, "default" variants…) from `white`, `black`, and the
 * `gray` / `dark` palettes. Defining the brand colours there keeps all Mantine
 * components in sync with both schemes. In custom CSS, use Mantine's variables
 * (e.g. var(--mantine-color-body), var(--mantine-color-text),
 * var(--mantine-color-default-border)) rather than hard-coded colours.
 */

const mint = "#cfeae0";
const navy = "#131b2b";

/**
 * Dark scheme palette (navy → mint).
 * Mantine uses: 0 text, 2 dimmed, 3 placeholder, 4 borders, 5 hover,
 * 6 default/inputs, 7 body.
 */
const dark: MantineColorsTuple = [
    mint,
    "#b3cbc5",
    "#7a8d8f",
    "#627277",
    "#3c4953",
    "#313c48",
    "#222c39",
    navy,
    "#0f1622",
    "#0b101a",
];

/**
 * Light scheme neutrals (mint → navy).
 * Mantine uses: 0 hover, 2 disabled, 4 borders, 5 placeholder, 6 dimmed.
 */
const gray: MantineColorsTuple = [
    "#c6e0d7",
    "#bcd5ce",
    "#b3cbc5",
    "#a9c1bc",
    "#9ab0ad",
    "#849798",
    "#6d7e82",
    "#57666c",
    "#404d56",
    "#2d3844",
];

/**
 * Fonts are loaded with next/font in app/layout.tsx. Geist has no Bengali
 * glyphs, so the browser falls through to Noto Sans Bengali for them.
 */
const fontFamily = `var(--font-geist-sans), var(--font-bengali), ${DEFAULT_THEME.fontFamily}`;

/** Used by both <ColorSchemeScript> and <MantineProvider>; they must match. */
export const defaultColorScheme: MantineColorScheme = "auto";

export const theme = createTheme({
    white: mint, // light body + default surfaces, dark-scheme bright text
    black: navy, // light-scheme text
    colors: { dark, gray },
    primaryColor: "teal", // closest built-in hue to the brand mint
    autoContrast: true, // pick navy/mint text on filled colours for readability
    fontFamily,
    fontFamilyMonospace: `var(--font-geist-mono), ${DEFAULT_THEME.fontFamilyMonospace}`,
    headings: { fontFamily },
});
