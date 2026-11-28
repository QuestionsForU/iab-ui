import { getItemLabel, matchesQueue } from "./LISWorkflowDefinitions";

describe("technician approval queue", () => {
    it("includes result-entered records and excludes drafts", () => {
        expect(matchesQueue({ status: "Result Entered" }, "technician-approval")).toBe(true);
        expect(matchesQueue({ status: "Draft" }, "technician-approval")).toBe(false);
    });

    it("keeps legacy unreviewed records visible and displays their status", () => {
        const legacyResult = { status: "new", reviewedBy: "" };
        expect(matchesQueue(legacyResult, "technician-approval")).toBe(true);
        expect(getItemLabel({ status: "Result Entered" }, "status")).toBe("Result Entered");
    });
});
