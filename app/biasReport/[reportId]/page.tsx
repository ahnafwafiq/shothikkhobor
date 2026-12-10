import { Suspense } from "react";
import { io } from "next/cache";
import { BiasReportView } from "@/Components/BiasReportView";
import { BiasReportSkeleton } from "@/Components/BiasReportSkeleton";
import { adminDb } from "@/lib/firebase-admin";
import type { BiasReport } from "@/types/biasReport";

async function BiasReportContent({ params }: { params: Promise<{ reportId: string }> }) {
    await io();
    const { reportId } = await params;
    const reportRef = adminDb.collection("biasReports").doc(reportId);
    const reportSnap = await reportRef.get();

    if (!reportSnap.exists) throw new Error("Report not found.");
    const report: BiasReport = {
        id: reportSnap.id,
        ...(reportSnap.data() as Omit<BiasReport, "id">),
    };

    return <BiasReportView report={report} />;
}

export default function BiasReportPage({ params }: { params: Promise<{ reportId: string }> }) {
    return (
        <Suspense fallback={<BiasReportSkeleton />}>
            <BiasReportContent params={params} />
        </Suspense>
    );
}
