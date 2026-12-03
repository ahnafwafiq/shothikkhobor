import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

// Mantine CSS Imports

// core styles are required for all packages
import "@mantine/core/styles.css";
import "@mantine/dropzone/styles.css";
// import '@mantine/dates/styles.css';
// import '@mantine/code-highlight/styles.css';

import { createTheme, MantineProvider } from "@mantine/core";
import { ColorSchemeScript, mantineHtmlProps } from "@mantine/core";

const theme = createTheme({
  /** Put your mantine theme override here */
});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Shothik Khobor",
  description:
    "Regain your trust in journalist by validating news and checking for bias!",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      {...mantineHtmlProps}
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <ColorSchemeScript />
      </head>
      <body>
        <MantineProvider theme={theme}>{children}</MantineProvider>
      </body>
    </html>
  );
}
