import { formatDate, formatDateTime, formatDateValue } from "./dateFormatting";

describe("date formatting", () => {
    it("formats date-time values as day/month/year and 12-hour time", () => {
        const date = new Date(2026, 10, 28, 16, 5);
        expect(formatDateTime(date)).toBe("28/11/2026 04:05 PM");
        expect(formatDateValue("2026-11-28T16:05")).toBe("28/11/2026 04:05 PM");
    });

    it("formats date-only values without adding a time", () => {
        expect(formatDate("2026-11-28")).toBe("28/11/2026");
        expect(formatDateValue("2026-11-28")).toBe("28/11/2026");
    });

    it("formats Firestore timestamps and leaves non-date values untouched", () => {
        const timestamp = { toDate: () => new Date(2026, 10, 28, 9, 7) };
        expect(formatDateValue(timestamp)).toBe("28/11/2026 09:07 AM");
        expect(formatDateValue("INV-20261128-001")).toBe("INV-20261128-001");
    });
});
