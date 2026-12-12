import { filterByExactFields, filterBySearch, getSampleSpecimenId, isRecentReceivedSample, sortRecords } from "./listSearch";
import { Navigate } from "react-router-dom";
import { buildLisListSchema, LISModuleRoutes, lisListSearchInventory } from "../app/schema/LISModules";
import { patientListSchema } from "../app/schema/Patients";

jest.mock("react-router-dom", () => ({ Link: () => null, Navigate: () => null }));

describe("list search", () => {
    const records = [
        { id: "1", hisTestCodeDescription: "Complete Blood Count", hisTestCode: "T0000001" },
        { id: "2", hisTestCodeDescription: "Lipid Profile", hisTestCode: "T0000002" },
    ];

    it("matches part of a field without regard to case and clears back to the full list", () => {
        expect(filterBySearch(records, " blood ", [{ name: "hisTestCodeDescription" }]).map(item => item.id)).toEqual(["1"]);
        expect(filterBySearch(records, "t0000002", [{ name: "hisTestCode" }]).map(item => item.id)).toEqual(["2"]);
        expect(filterBySearch(records, "", [{ name: "hisTestCodeDescription" }])).toHaveLength(2);
    });

    it("filters records by exact fields without regard to case", () => {
        const samples = [
            { id: "received", status: "Received" },
            { id: "pending", status: "Pending" },
        ];

        expect(filterByExactFields(samples, [{ field: "status", value: "received" }]).map(item => item.id))
            .toEqual(["received"]);
        expect(filterByExactFields(samples)).toEqual(samples);
    });

    it("resolves a sample specimen from its linked test when the sample lacks one", () => {
        const tests = [{ id: "test-1", specimenId: "specimen-1" }];
        expect(getSampleSpecimenId({ testId: "test-1" }, tests)).toBe("specimen-1");
        expect(getSampleSpecimenId({ testId: "test-1", specimenId: "specimen-2" }, tests)).toBe("specimen-2");
    });

    it("sorts the current result by the selected column in either direction", () => {
        const rows = [
            { id: "a", hisTestCode: "T0000010", dateCreated: "2026-01-02" },
            { id: "b", hisTestCode: "T0000002", dateCreated: "2026-03-01" },
        ];
        expect(sortRecords(rows, "hisTestCode", "asc").map(item => item.id)).toEqual(["b", "a"]);
        expect(sortRecords(rows, "dateCreated", "desc").map(item => item.id)).toEqual(["b", "a"]);
        expect(sortRecords(rows).map(item => item.id)).toEqual(["b", "a"]);
    });

    it("matches a related parameter name from its id", () => {
        const ranges = [{ id: "r1", parameter: "p1", rangeCode: "R0000001" }];
        const matched = filterBySearch(ranges, "hemo", [{
            name: "parameter",
            lookup: { module: "hisParameter", displayField: "hisParamDescription", valueField: "id" },
        }], {
            hisParameter: [{ id: "p1", hisParamDescription: "Hemoglobin" }],
        });
        expect(matched).toHaveLength(1);
    });

    it("keeps only active received samples in Recent Samples", () => {
        const recentSample = {
            receivingStatus: "Received",
            sampleReceivedDate: "2026-12-06T10:00:00.000Z",
            status: "Received",
        };

        expect(isRecentReceivedSample(recentSample)).toBe(true);
        ["Result Entered", "ReportGenerated", "Reviewed", "Authorized", "Completed", "Rejected"]
            .forEach(status => expect(isRecentReceivedSample({ ...recentSample, status })).toBe(false));
    });
});

describe("LIS list search inventory", () => {
    it("disables sample creation and redirects its add paths to the list", () => {
        expect(buildLisListSchema("sample").adding).toBe(false);
        expect(buildLisListSchema("specimen").adding).toBe(true);

        ["/samples/add", "/samples/create"].forEach(path => {
            const route = LISModuleRoutes.find(item => item.path === path);
            expect(route.element.type).toBe(Navigate);
            expect(route.element.props.to).toBe("/samples");
        });
    });

    it("gives every generated master and transaction list a contains search", () => {
        const pages = lisListSearchInventory();
        expect(pages.length).toBeGreaterThan(20);
        pages.forEach(page => {
            const schema = buildLisListSchema(page.module);
            expect(schema.searching).toBe(true);
            expect(schema.searchMode).toBe("contains");
            expect(schema.fields.every(field => field.searching)).toBe(true);
            expect(schema.fields.map(field => field.field)).toEqual(page.searchFields);
        });
        expect(pages.map(page => page.title)).toEqual(expect.arrayContaining([
            "Test Master",
            "Parameter Master",
            "Specimens",
            "Test Rates",
            "Analyzer Parameter Mapping",
            "Sale Invoice",
        ]));
    });
});

describe("Patient Master list search", () => {
    it("uses contains search over the configured patient fields", () => {
        expect(patientListSchema.searching).toBe(true);
        expect(patientListSchema.searchMode).toBe("contains");

        const searchableFields = patientListSchema.fields
            .filter(field => field.searching)
            .map(field => ({ name: field.field }));

        const patients = [
            { id: "1", patientNo: "PAT000001", name: "Anita Das", phoneNumber: "9876543210", gender: "Female", age: 32 },
            { id: "2", patientNo: "PAT000002", name: "Rahul Sen", phoneNumber: "9123456780", gender: "Male", age: 45 },
        ];

        expect(filterBySearch(patients, "anita", searchableFields).map(item => item.id)).toEqual(["1"]);
        expect(filterBySearch(patients, "912345", searchableFields).map(item => item.id)).toEqual(["2"]);
        expect(filterBySearch(patients, "PAT000001", searchableFields).map(item => item.id)).toEqual(["1"]);
    });
});

describe("Sale Invoice list search", () => {
    it("uses text rendering for numeric sale invoice status fields", () => {
        const schema = buildLisListSchema("saleInvoice");
        expect(schema.fields.find(field => field.field === "invoiceStatus").type).toBe("text");
        expect(schema.fields.find(field => field.field === "paymentStatus").type).toBe("text");
    });
});
