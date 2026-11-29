import { calculateAgeFromDateOfBirth, calculateDateOfBirthFromAge } from "./patientAge";

describe("patient age and date of birth calculations", () => {
    const today = new Date(2026, 10, 29);

    it("calculates age from date of birth", () => {
        expect(calculateAgeFromDateOfBirth("2000-11-30", today)).toBe("25");
        expect(calculateAgeFromDateOfBirth("2000-11-28", today)).toBe("26");
    });

    it("calculates date of birth from age", () => {
        expect(calculateDateOfBirthFromAge("26", today)).toBe("2000-11-29");
    });

    it("does not calculate from invalid or future values", () => {
        expect(calculateAgeFromDateOfBirth("2027-01-01", today)).toBe("");
        expect(calculateAgeFromDateOfBirth("not-a-date", today)).toBe("");
        expect(calculateDateOfBirthFromAge("-1", today)).toBe("");
    });
});
