import { Suspense } from "react";

async function FactCheckReportContent({ params }: { params: Promise<{ reportId: string }> }) {
    await params;
    return <div></div>;
}

export default function FactCheckReportPage({ params }: { params: Promise<{ reportId: string }> }) {
    return (
        <Suspense fallback={null}>
            <FactCheckReportContent params={params} />
        </Suspense>
    );
}
