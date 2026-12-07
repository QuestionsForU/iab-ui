import { lisModuleDefinitions } from "./lisModuleDefinitions";

const definition = (module) => lisModuleDefinitions.find(item => item.module === module);
const fieldNames = (module) => definition(module).fields.map(field => field.field);

describe("LIS master forms from the bug list", () => {
    it("adds processing category to departments", () => {
        const category = definition("department").fields.find(field => field.field === "processingCategory");
        expect(category.required).toBe(true);
        expect(category.schema.items.map(item => item.name)).toEqual(["Laboratory", "Radiology"]);
    });

    it("uses a specimen dropdown on test master and drops specimen code", () => {
        expect(fieldNames("hisTest")).toEqual(["hisTestCode", "hisTestCodeDescription", "specimenId", "departmentCode", "isActive"]);
        expect(definition("hisTest").addTitle).toBe("Add Test");
        expect(definition("hisTest").fields.find(field => field.field === "specimenId").schema.module).toBe("specimen");
        expect(definition("hisTest").fields.find(field => field.field === "hisTestCode").labelAlign).toBe("left");
        expect(definition("hisTest").fields.find(field => field.field === "hisTestCodeDescription").labelAlign).toBe("left");
    });

    it("includes profile tests on the test profile form", () => {
        expect(definition("testProfile").fields.map(field => field.type)).toContain("profile-tests");
    });

    it("shows emergency rate and discount on test rates without hospital or LIS test", () => {
        expect(fieldNames("testRate")).toEqual(["rate", "emergencyRate", "discount", "effectiveFrom", "effectiveTo", "isActive", "testId", "rateType"]);
    });

    it("makes parameter comments rich text and removes reference ranges", () => {
        const parameter = definition("hisParameter");
        expect(fieldNames("hisParameter")).toEqual(["hisParamCode", "hisParamDescription", "unitId", "methodId", "comment", "isActive"]);
        expect(parameter.fields.find(field => field.field === "comment").type).toBe("richtext");
        expect(parameter.fields.find(field => field.field === "unitId").schema.module).toBe("unit");
        expect(parameter.fields.find(field => field.field === "methodId").schema.module).toBe("method");
    });

    it("maps tests to parameters by sequence", () => {
        expect(definition("testParameter").title).toBe("Test Parameter Mapping");
        expect(fieldNames("testParameter")).toEqual(["sequence", "isActive", "testId", "parameterId"]);
    });

    it("allows results to link directly to a sample when there is no test request", () => {
        const result = definition("testResult");
        expect(result.fields.find(field => field.field === "testRequestId").required).toBe(false);
        expect(result.fields.find(field => field.field === "sampleId").schema.module).toBe("sample");
        expect(result.fields.find(field => field.field === "status").schema.items.map(item => item.name))
            .toContain("ReportGenerated");
        expect(definition("sample").fields.find(field => field.field === "status").schema.items.map(item => item.name))
            .toContain("ReportGenerated");
    });

    it("reduces analyzer mapping to code, description, parameter, and equipment", () => {
        const mapping = definition("testMapping");
        expect(mapping.title).toBe("Analyzer Parameter Mapping");
        expect(fieldNames("testMapping")).toEqual(["lisParamCode", "lisParamDescription", "isActive", "parameterId", "equipmentId"]);
        expect(mapping.fields.find(field => field.field === "parameterId").schema.searchable).toBe(true);
    });

    it("keeps the equipment access key read-only so the form can generate it", () => {
        const accessKey = definition("equipment").fields.find(field => field.field === "accessKey");
        expect(accessKey.readonly).toBe(true);
        expect(accessKey.required).toBe(true);
    });

    it("keeps every listed column backed by a form field", () => {
        lisModuleDefinitions.forEach(item => {
            item.listFields.forEach(fieldName => {
                expect(item.fields.some(field => field.field === fieldName)).toBe(true);
            });
        });
    });

    it("shows net amount, invoice status, and payment status on sale invoice list", () => {
        const saleInvoice = definition("saleInvoice");
        expect(saleInvoice.listFields).toEqual([
            "invoiceNo", "patientId", "invoiceDate", "netAmount", "invoiceStatus", "paymentStatus"
        ]);
    });

    it("shows test name after patient in the recent samples list", () => {
        expect(definition("sample").listFields).toEqual([
            "sampleNo", "patientId", "testName", "specimenId", "sampleCollectionDate"
        ]);
        expect(definition("sample").fields.find(field => field.field === "testName").text).toBe("Test Name");
        expect(definition("sample").fields.find(field => field.field === "sampleCollectionDate").text).toBe("Collection Date");
    });

    it("renders every sample form field at half width", () => {
        expect(definition("sample").fields.every(field => field.width === 6)).toBe(true);
    });

    it("renders numeric sale invoice status fields as text labels", () => {
        const saleInvoice = definition("saleInvoice");
        const invoiceStatus = saleInvoice.fields.find(field => field.field === "invoiceStatus");
        const paymentStatus = saleInvoice.fields.find(field => field.field === "paymentStatus");

        expect(invoiceStatus.schema.items.map(item => item.name)).toEqual(["Draft", "Confirmed", "Cancelled"]);
        expect(paymentStatus.schema.items.map(item => item.name)).toEqual(["Unpaid", "Partially Paid", "Paid"]);
    });

    it("shows all recent sample records", () => {
        expect(definition("sample").filters).toBeUndefined();
    });

    it("shows only received samples in Recent Samples", () => {
        expect(definition("sample").filters).toEqual([
            { name: "receivingStatus", value: "Received" }
        ]);
    });
});