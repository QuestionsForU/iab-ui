import {
    buildSampleWorkflowUpdate,
    buildTechnicianApprovalUpdate,
    enrichTechnicianApprovalResult,
    getItemLabel,
    matchesQueue,
    workflowPages,
} from "./LISWorkflowDefinitions";

describe("technician approval queue", () => {
    it("includes generated reports and excludes drafts", () => {
        expect(matchesQueue({ status: "ReportGenerated" }, "technician-approval")).toBe(true);
        expect(matchesQueue({ status: "Result Entered" }, "technician-approval")).toBe(true);
        expect(matchesQueue({ status: "Draft" }, "technician-approval")).toBe(false);
        expect(matchesQueue({ status: "ReportGenerated", reviewedBy: "tech@example.com" }, "technician-approval")).toBe(false);
    });

    describe("sample workflow updates", () => {
        it("marks collection complete with date, remarks, and collector", () => {
            const update = buildSampleWorkflowUpdate({
                action: "Collect Sample",
                isCollection: true,
                actionDateTime: "2026-11-29T08:23",
                remarks: "Collected at reception",
                operator: "collector@example.com",
            });

            expect(update).toMatchObject({
                status: "Collected",
                collectionStatus: "Collected",
                sampleCollectionDate: new Date("2026-11-29T08:23").toISOString(),
                sampleCollectionRemarks: "Collected at reception",
                collectedBy: "collector@example.com",
            });
        });

        it("marks a received sample rejected and saves the reason", () => {
            expect(buildSampleWorkflowUpdate({
                action: "Reject Sample",
                isCollection: false,
                remarks: "Insufficient volume",
            })).toEqual({
                status: "Rejected",
                receivingStatus: "Rejected",
                rejectionRemarks: "Insufficient volume",
            });
        });
    });

    it("keeps legacy unreviewed records visible and displays their status", () => {
        const legacyResult = { status: "new", reviewedBy: "" };
        expect(matchesQueue(legacyResult, "technician-approval")).toBe(true);
        expect(getItemLabel({ status: "ReportGenerated" }, "status")).toBe("ReportGenerated");
    });

    it("moves an approved result from technician review to doctor approval", () => {
        const update = buildTechnicianApprovalUpdate(
            "technician@example.com",
            new Date("2026-11-29T03:00:00.000Z")
        );
        const reviewedResult = { status: "ReportGenerated", ...update };

        expect(update).toEqual({
            status: "Reviewed",
            reviewedBy: "technician@example.com",
            reviewDate: "2026-11-29T03:00:00.000Z",
        });
        expect(matchesQueue(reviewedResult, "technician-approval")).toBe(false);
        expect(matchesQueue(reviewedResult, "doctor-approval")).toBe(true);
    });

    it("does not send rejected results to doctor approval", () => {
        expect(matchesQueue({
            status: "Rejected",
            reviewedBy: "technician@example.com",
        }, "doctor-approval")).toBe(false);
    });

    it("requires a reviewer identity when approving a result", () => {
        expect(() => buildTechnicianApprovalUpdate(" ")).toThrow(
            "Unable to identify the technician approving this result."
        );
    });

    it("uses the sample test name and collection date without a status column", () => {
        const result = enrichTechnicianApprovalResult(
            { sampleId: "s1", hisTestCode: "T1" },
            [{ id: "s1", testName: "Creatinine, Serum", sampleCollectionDate: "2026-11-25T10:14" }]
        );
        expect(result).toMatchObject({
            testName: "Creatinine, Serum",
            sampleCollectionDate: "2026-11-25T10:14",
        });
        expect(workflowPages["/technicianapprovals"].fields).toEqual([
            ["sampleNo", "Sample No."],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["sampleCollectionDate", "Collection Date"],
            ["resultDate", "Result Date"],
        ]);
    });
});
