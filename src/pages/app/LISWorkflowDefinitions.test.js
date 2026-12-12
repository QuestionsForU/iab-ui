import { isRecentReceivedSample } from "../common/listSearch";
import {
    buildDoctorAuthorizationUpdate,
    buildDoctorRejectionUpdate,
    buildSampleWorkflowUpdate,
    buildTechnicianApprovalUpdate,
    buildTechnicianSampleRejectionUpdate,
    enrichTechnicianApprovalResult,
    getItemLabel,
    matchesQueue,
    workflowPages,
    buildResultReRunUpdate,
    buildSampleReRunUpdate,
} from "./LISWorkflowDefinitions";

describe("technician approval queue", () => {
    it("removes result-entered and later samples from Recent Samples", () => {
        const received = {
            receivingStatus: "Received",
            sampleReceivedDate: "2026-12-06T10:00:00.000Z",
            status: "Received",
        };

        expect(isRecentReceivedSample(received)).toBe(true);
        ["Result Entered", "ReportGenerated", "Reviewed", "Authorized", "Completed", "Rejected"]
            .forEach(status => expect(isRecentReceivedSample({ ...received, status })).toBe(false));
    });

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

    it("moves a technician-rejected sample to the rejected queue", () => {
        const rejectedSample = {
            id: "s1",
            ...buildTechnicianSampleRejectionUpdate(
                "tech@example.com",
                "  Invalid sample  ",
                new Date("2026-11-29T03:45:00.000Z")
            ),
        };

        expect(rejectedSample).toMatchObject({
            status: "Rejected",
            rejectionRemarks: "Invalid sample",
            rejectedBy: "tech@example.com",
            rejectedDate: "2026-11-29T03:45:00.000Z",
        });
        expect(matchesQueue(rejectedSample, "rejected")).toBe(true);
    });

    it("moves an authorized result from doctor approval to approved samples", () => {
        const update = buildDoctorAuthorizationUpdate(
            "doctor@example.com",
            new Date("2026-11-29T03:30:00.000Z")
        );
        const authorizedResult = {
            reviewedBy: "technician@example.com",
            ...update,
        };

        expect(authorizedResult).toMatchObject({
            status: "Authorized",
            authorizedBy: "doctor@example.com",
            authorizationDate: "2026-11-29T03:30:00.000Z",
        });
        expect(matchesQueue(authorizedResult, "doctor-approval")).toBe(false);
        expect(matchesQueue(authorizedResult, "approved")).toBe(true);
    });

    it("records doctor rejection without retaining the result in doctor approval", () => {
        const rejectedResult = {
            reviewedBy: "technician@example.com",
            ...buildDoctorRejectionUpdate(
                "doctor@example.com",
                new Date("2026-11-29T03:45:00.000Z")
            ),
        };

        expect(rejectedResult).toMatchObject({
            status: "Rejected",
            rejectedBy: "doctor@example.com",
            rejectedDate: "2026-11-29T03:45:00.000Z",
        });
        expect(matchesQueue(rejectedResult, "doctor-approval")).toBe(false);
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

    it("shows a test name on the approved samples list", () => {
        expect(workflowPages["/approvedsamples"].fields).toContainEqual(["testName", "Test"]);
        expect(getItemLabel({ hisTestName: "Creatinine, Serum" }, "testName")).toBe("Creatinine, Serum");
    });

    it("shows a test name on the doctor approvals list", () => {
        expect(workflowPages["/doctorapprovals"].fields).toContainEqual(["testName", "Test"]);
        expect(workflowPages["/doctorapprovals"].fields).toContainEqual(["sampleCollectionDate", "Collection Date"]);
        expect(workflowPages["/doctorapprovals"].fields).not.toContainEqual(["authorizedBy", "Authorized By"]);
        expect(getItemLabel({ hisTestName: "Creatinine, Serum" }, "testName")).toBe("Creatinine, Serum");
    });

    it("shows specimen name on the rejected samples list", () => {
        expect(workflowPages["/rejectedsamples"].fields).toContainEqual(["specimenName", "Specimen"]);
    });

    it("re-runs a rejected sample back into Recent Samples", () => {
        const rerunSample = {
            receivingStatus: "Received",
            sampleReceivedDate: "2026-12-06T10:00:00.000Z",
            status: "Rejected",
            ...buildSampleReRunUpdate(),
        };

        expect(rerunSample).toMatchObject({
            status: "Received",
            receivingStatus: "Received",
            rejectionRemarks: "",
            rejectedBy: "",
        });
        expect(isRecentReceivedSample(rerunSample)).toBe(true);

        expect(buildResultReRunUpdate()).toMatchObject({
            status: "ReportGenerated",
            reviewedBy: "",
            authorizedBy: "",
            rejectedBy: "",
        });
    });
});
