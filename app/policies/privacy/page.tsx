import type { Metadata } from "next";
import { PolicyPage } from "@/Components/PolicyPage";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
    title: "Privacy Policy | Shothik Khobor",
    description: "Privacy policy for Shothik Khobor.",
};

export default function PrivacyPage() {
    return <PolicyPage filename="privacy.md" />;
}
