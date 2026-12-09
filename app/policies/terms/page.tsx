import type { Metadata } from "next";
import { PolicyPage } from "@/Components/PolicyPage";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
    title: "Terms & Conditions | Shothik Khobor",
    description: "Terms and conditions for using Shothik Khobor.",
};

export default function TermsPage() {
    return <PolicyPage filename="terms.md" />;
}
