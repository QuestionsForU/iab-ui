import {
    getParameterRange,
    getReferenceRangeLabel,
    getRejectedSampleDetails,
    getResultDepartment,
    getResultFlag,
    getSampleSpecimenName,
} from "./labResultHelpers";

describe("lab result parameter metadata", () => {
    const parameter = { id: "p1" };

    it("resolves specimen name from the sample or linked test", () => {
        const specimens = [{ id: "sp1", specimenName: "Serum" }];
        expect(getSampleSpecimenName(
            { specimenId: "sp1" },
            {},
            { specimenId: "sp1" },
            specimens
        )).toBe("Serum");
        expect(getSampleSpecimenName(
            { specimenName: "Plasma" },
            {},
            { specimenId: "sp1" },
            specimens
        )).toBe("Plasma");
    });

    it("resolves department from the linked sample's test and department code", () => {
        expect(getResultDepartment(
            {},
            {},
            { testId: "t1", department: "HEM" },
            { id: "t1", departmentCode: "HEM" },
            [{ id: "d1", departmentCode: "HEM", departmentName: "Hematology" }]
        )).toBe("Hematology");
        expect(getResultDepartment(
            {},
            { departmentName: "Biochemistry" },
            {},
            {},
            []
        )).toBe("Biochemistry");
        expect(getResultDepartment(
            { department: {} },
            {},
            {},
            {},
            [{ id: "d1", departmentName: "Hematology" }]
        )).toBe("");
    });

    it("fills rejected sample details from its linked test result", () => {
        expect(getRejectedSampleDetails(
            { id: "s1", rejectionRemarks: "Sample issue" },
            {
                sampleId: "s1",
                status: "Rejected",
                resultDate: "2026-12-01T10:00:00.000Z",
                reviewedBy: "tech@example.com",
                reviewDate: "2026-12-01T10:30:00.000Z",
                technicianNote: "Sample issue",
            }
        )).toEqual({
            reportDate: "2026-12-01T10:00:00.000Z",
            technician: "tech@example.com",
            rejectionReason: "Sample issue",
            rejectedBy: "tech@example.com",
            rejectedOn: "2026-12-01T10:30:00.000Z",
        });
    });

    it("selects the range matching the patient's gender and age", () => {
        const ranges = [
            { parameter: "p1", gender: "Both", rangeValue: "0 - 20", ageFrom: 0, ageTo: 10 },
            { parameter: "p1", gender: "Female", rangeValue: "10 - 30", ageFrom: 11, ageTo: 50 },
        ];

        expect(getParameterRange(parameter, ranges, { age: 45, gender: "Female" })).toBe(ranges[1]);
        expect(getReferenceRangeLabel(ranges[1])).toBe("10 - 30");
    });

    it("formats numeric bounds and flags results outside those bounds", () => {
        const range = { minValue: 4, maxValue: 10 };
        expect(getReferenceRangeLabel(range)).toBe("4 - 10");
        expect(getResultFlag("3.9", range)).toEqual({ flag: "L", status: "Abnormal" });
        expect(getResultFlag("11", range)).toEqual({ flag: "H", status: "Abnormal" });
        expect(getResultFlag("7", range)).toEqual({ flag: "—", status: "Normal" });
    });
});
