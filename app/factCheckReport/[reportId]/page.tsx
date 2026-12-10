import { Suspense } from "react";
import { io } from "next/cache";
import { FactCheckReportSkeleton } from "@/Components/FactCheckReportSkeleton";
import { FactCheckReportView } from "@/Components/FactCheckReportView";
import { adminDb } from "@/lib/firebase-admin";
import type { FactCheckReport } from "@/types/factCheckReport";

async function FactCheckReportContent({ params }: { params: Promise<{ reportId: string }> }) {
    await io();
    const { reportId } = await params;
    const reportRef = adminDb.collection("factCheckReports").doc(reportId);
    const reportSnap = await reportRef.get();

    if (!reportSnap.exists) throw new Error("Fact-check report not found.");
    const report: FactCheckReport = {
        id: reportSnap.id,
        ...(reportSnap.data() as Omit<FactCheckReport, "id">),
    };

    return <FactCheckReportView report={report} />;
}

export default function FactCheckReportPage({ params }: { params: Promise<{ reportId: string }> }) {
    return (
        <Suspense fallback={<FactCheckReportSkeleton />}>
            <FactCheckReportContent params={params} />
        </Suspense>
    );
}
