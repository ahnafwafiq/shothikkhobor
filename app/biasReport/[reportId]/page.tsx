import { BiasReportView } from "@/Components/BiasReportView";
import { adminDb } from "@/lib/firebase-admin";
import { BiasReport } from "@/types/biasReport";

export default async function BiasReportPage({
    params,
}: {
    params: Promise<{ reportId: string }>;
}) {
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
