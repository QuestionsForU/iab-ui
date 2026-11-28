import { getParameterRange, getReferenceRangeLabel, getResultFlag } from "./labResultHelpers";

describe("lab result parameter metadata", () => {
    const parameter = { id: "p1" };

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
