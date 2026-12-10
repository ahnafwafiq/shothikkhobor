import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import icon from "@/public/favicon.ico";
import { mantineHtmlProps } from "@mantine/core";
import MantineWrapper, { MantineColorSchemeScript } from "@Components/MantineWrappper";
import FirebaseWrapper from "@/Components/FirebaseWrapper";
import Footer from "@/Components/Footer";
import Navbar from "@/Components/Navbar";

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
});

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
});

const notoSansBengali = Noto_Sans_Bengali({
    variable: "--font-bengali",
    subsets: ["bengali"],
});

export const metadata: Metadata = {
    title: "Shothik Khobor",
    description: "Regain your trust in journalist by validating news and checking for bias!",
    icons: [icon.src],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
    return (
        <html
            lang="en"
            {...mantineHtmlProps}
            className={`${geistSans.variable} ${geistMono.variable} ${notoSansBengali.variable}`}
        >
            <head>
                <MantineColorSchemeScript />
            </head>
            <body>
                <FirebaseWrapper>
                    <MantineWrapper>
                        <Navbar />
                        {children}
                        <Footer />
                    </MantineWrapper>
                </FirebaseWrapper>
            </body>
        </html>
    );
}
