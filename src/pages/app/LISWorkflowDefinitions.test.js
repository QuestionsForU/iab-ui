import {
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
    });

    it("keeps legacy unreviewed records visible and displays their status", () => {
        const legacyResult = { status: "new", reviewedBy: "" };
        expect(matchesQueue(legacyResult, "technician-approval")).toBe(true);
        expect(getItemLabel({ status: "ReportGenerated" }, "status")).toBe("ReportGenerated");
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
