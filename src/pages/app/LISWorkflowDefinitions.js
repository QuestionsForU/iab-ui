import { formatDateValue } from "../common/dateFormatting";

const workflowPages = {
    "/sample-collection": {
        title: "Sample Collection",
        description: "Pending collection queue for confirmed invoices.",
        module: "sample",
        fields: [
            ["barcode", "Barcode"],
            ["sampleNo", "Order No."],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["department", "Status"],
            ["collectionStatus", "Status"],
        ],
        queue: "collection",
        sampleWorkflow: "collection",
        action: "Collect",
    },
    "/sample-receiving": {
        title: "Sample Receiving",
        description: "Collected samples awaiting laboratory receiving.",
        module: "sample",
        fields: [
            ["barcode", "Barcode"],
            ["sampleNo", "Order No."],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["collectedBy", "Collected By"],
            ["sampleCollectionDate", "Collection Date"],
            ["receivingStatus", "Status"],
        ],
        queue: "receiving",
        sampleWorkflow: "receiving",
        action: "Receive",
    },
    "/radiology-report-entry": {
        title: "Radiology Report Entry",
        description: "Radiology cases ready for findings and impression entry.",
        module: "radiologyResult",
        fields: [
            ["accessionNo", "Accession"],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["modality", "Modality"],
            ["status", "Status"],
        ],
        queue: "radiology-entry",
        action: "Open",
    },
    "/radiology-doctor-approvals": {
        title: "Radiology Doctor Approval",
        description: "Review radiology reports submitted for doctor approval.",
        module: "radiologyResult",
        fields: [
            ["accessionNo", "Accession"],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["modality", "Modality"],
            ["status", "Status"],
        ],
        queue: "radiology-approval",
        action: "Review",
    },
    "/radiology-approved-reports": {
        title: "Approved Radiology Reports",
        description: "Radiology reports available for review.",
        module: "radiologyResult",
        fields: [
            ["accessionNo", "Accession"],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["modality", "Modality"],
            ["status", "Status"],
        ],
        queue: "radiology-approved",
        action: "View",
    },
    "/technicianapprovals": {
        title: "Technician's Approval",
        description: "Test results awaiting technician review.",
        module: "testResult",
        fields: [
            ["sampleNo", "Sample No."],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["sampleCollectionDate", "Collection Date"],
            ["resultDate", "Result Date"],
        ],
        queue: "technician-approval",
        detailPath: "/technicianapprovals",
        action: "Review",
    },
    "/edit-test-results": {
        title: "Test Result Edit",
        description: "Review and open test result records.",
        module: "testResult",
        fields: [
            ["sampleNo", "Sample No."],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["resultDate", "Result Date"],
            ["authorizedBy", "Authorized By"],
        ],
        queue: "all",
        detailPath: "/edit-test-results",
        action: "Open",
    },
    "/doctorapprovals": {
        title: "Doctor's Approval",
        description: "Test results awaiting doctor approval.",
        module: "testResult",
        fields: [
            ["sampleNo", "Sample No."],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["sampleCollectionDate", "Collection Date"],
            ["resultDate", "Result Date"],
        ],
        queue: "doctor-approval",
        detailPath: "/doctor-samples",
        action: "Review",
    },
    "/approvedsamples": {
        title: "Approved Samples",
        description: "Samples with authorized test results.",
        module: "testResult",
        fields: [
            ["sampleNo", "Sample No."],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["resultDate", "Result Date"],
            ["authorizedBy", "Authorized By"],
        ],
        queue: "approved",
        detailPath: "/approved-samples",
        action: "View",
    },
    "/rejectedsamples": {
        title: "Rejected Samples",
        description: "Samples with rejected or incomplete results.",
        module: "sample",
        fields: [
            ["sampleNo", "Sample No."],
            ["patientName", "Patient"],
            ["barcode", "Barcode"],
            ["specimenName", "Specimen"],
            ["status", "Status"],
        ],
        queue: "rejected",
        detailPath: "/rejected-samples",
        action: "View",
    },
    "/quality-controls": {
        title: "Quality Controls",
        description: "Quality control result records.",
        module: "controlResult",
        fields: [
            ["controlNo", "Control No."],
            ["testName", "Test"],
            ["controlLevel", "Control Level"],
            ["resultDate", "Result Date"],
            ["status", "Status"],
        ],
        detailPath: "/quality-controls",
        action: "View",
    },
};

const getItemLabel = (item, field) => {
    const fallbackFields = {
        barcode: item.barcode || item.sampleNo,
        orderNumber: item.invoiceNo || item.hisRequestNo || item.sampleNo,
        orderDate: item.orderDate || item.orderDateTime || item.sampleCollectionDate || item.dateCreated,
        patientName: item.patientName || item.patientId,
        hisPatientId: item.patientNo || item.patientId,
        testName: item.testName || item.hisTestName || item.hisTestCode || item.lisTestCode,
        accessionNo: item.requestNo || item.radiologyRequestId,
        department: item.department || item.departmentName,
        status: item.collectionStatus || item.receivingStatus,
    };
    const value = item[field] ?? fallbackFields[field];
    const formattedValue = formatDateValue(value);
    if (formattedValue !== value) {
        return formattedValue;
    }
    if (value && typeof value === "object") {
        return value.name || value.text || value.id || "";
    }
    if (typeof value === "string" || typeof value === "number") {
        return value;
    }
    return "";
};

const enrichTechnicianApprovalResult = (result, samples) => {
    const sample = samples.find(item => item.id === result.sampleId
        || (result.sampleNo && item.sampleNo === result.sampleNo));
    return {
        ...result,
        testName: sample?.testName || result.testName || result.hisTestName || result.hisTestCode || result.lisTestCode,
        sampleCollectionDate: sample?.sampleCollectionDate || result.sampleCollectionDate,
    };
};

const buildSampleWorkflowUpdate = ({ action, isCollection, actionDateTime, remarks = "", operator = "" }) => {
    const note = String(remarks).trim();
    if (action.includes("Recollect") && isCollection) {
        return {
            status: "Pending",
            collectionStatus: "Pending",
            receivingStatus: "Pending",
            sampleCollectionDate: "",
            collectedBy: "",
            recollectRemarks: note,
            recollectedAt: actionDateTime ? new Date(actionDateTime).toISOString() : new Date().toISOString(),
        };
    }
    if (action.includes("Reject")) {
        return {
            status: "Rejected",
            rejectionRemarks: note,
            ...(isCollection ? { collectionStatus: "Rejected" } : { receivingStatus: "Rejected" }),
        };
    }

    const actionDate = new Date(actionDateTime);
    if (!actionDateTime || Number.isNaN(actionDate.getTime())) {
        throw new Error("Enter a valid collection or receiving date and time.");
    }

    if (isCollection) {
        return {
            status: "Collected",
            collectionStatus: "Collected",
            sampleCollectionDate: actionDate.toISOString(),
            sampleCollectionRemarks: note,
            ...(operator ? { collectedBy: operator } : {}),
        };
    }

    return {
        status: "Received",
        receivingStatus: "Received",
        sampleReceivedDate: actionDate.toISOString(),
        sampleReceivingRemarks: note,
        ...(operator ? { receivedBy: operator } : {}),
    };
};

const buildSampleReRunUpdate = () => ({
    status: "Received",
    receivingStatus: "Received",
    rejectionRemarks: "",
    rejectionReason: "",
    rejectedBy: "",
    rejectedDate: "",
});

const buildResultReRunUpdate = () => ({
    status: "ReportGenerated",
    reviewedBy: "",
    reviewDate: "",
    authorizedBy: "",
    authorizationDate: "",
    rejectedBy: "",
    rejectedDate: "",
    technicianNote: "",
    doctorNote: "",
});

const buildTechnicianApprovalUpdate = (reviewer, reviewedAt = new Date()) => {
    const reviewerName = String(reviewer || "").trim();
    if (!reviewerName) {
        throw new Error("Unable to identify the technician approving this result.");
    }

    return {
        status: "Reviewed",
        reviewedBy: reviewerName,
        reviewDate: reviewedAt.toISOString(),
    };
};

const buildTechnicianSampleRejectionUpdate = (reviewer, remarks = "", rejectedAt = new Date()) => {
    const reviewerName = String(reviewer || "").trim();
    if (!reviewerName) {
        throw new Error("Unable to identify the technician rejecting this sample.");
    }

    return {
        status: "Rejected",
        rejectionRemarks: String(remarks).trim(),
        rejectedBy: reviewerName,
        rejectedDate: rejectedAt.toISOString(),
    };
};

const buildDoctorAuthorizationUpdate = (reviewer, authorizedAt = new Date()) => {
    const reviewerName = String(reviewer || "").trim();
    if (!reviewerName) {
        throw new Error("Unable to identify the doctor authorizing this result.");
    }

    return {
        status: "Authorized",
        authorizedBy: reviewerName,
        authorizationDate: authorizedAt.toISOString(),
    };
};

const buildDoctorRejectionUpdate = (reviewer, rejectedAt = new Date()) => {
    const reviewerName = String(reviewer || "").trim();
    if (!reviewerName) {
        throw new Error("Unable to identify the doctor rejecting this result.");
    }

    return {
        status: "Rejected",
        rejectedBy: reviewerName,
        rejectedDate: rejectedAt.toISOString(),
    };
};

const matchesQueue = (item, queue) => {
    const status = String(item.status || "").toLowerCase();
    const collectionStatus = String(item.collectionStatus || "").toLowerCase();
    const receivingStatus = String(item.receivingStatus || "").toLowerCase();
    if (queue === "collection") {
        return !["collected", "rejected"].includes(collectionStatus) && status !== "rejected";
    }
    if (queue === "receiving") {
        return (collectionStatus === "collected" || Boolean(item.sampleCollectionDate))
            && !["received", "rejected"].includes(receivingStatus)
            && status !== "rejected";
    }
    if (queue === "radiology-entry") {
        return !["finalized", "cancelled"].includes(status);
    }
    if (queue === "radiology-approval") {
        return ["submitted", "pending approval", "pending"].includes(status);
    }
    if (queue === "radiology-approved") {
        return ["authorized", "approved", "released"].includes(status);
    }
    if (queue === "technician-approval") {
        return !item.reviewedBy && (
            ["reportgenerated", "result entered"].includes(status)
            || ["", "new", "pending"].includes(status)
        );
    }
    if (queue === "doctor-approval") {
        return Boolean(item.reviewedBy) && !item.authorizedBy && status !== "rejected";
    }
    if (queue === "approved") {
        return Boolean(item.authorizedBy);
    }
    if (queue === "rejected") {
        return status === "rejected" || collectionStatus === "rejected" || receivingStatus === "rejected";
    }
    return true;
};

const radiologyPaths = [
    "/radiology-report-entry",
    "/radiology-doctor-approvals",
    "/radiology-approved-reports",
];

const reportRoutes = {
    "/reports/sale-invoice-register": "Sale Invoice Register",
    "/reports/test-booking-register": "Test Booking Register",
    "/reports/test-report": "Diagnostic Report",
    "/reports/radiology-report": "Radiology Report Print",
    "/reports/collection-summary": "Collection Summary",
    "/reports/collector-wise": "Collector Wise Report",
    "/reports/pending-collection": "Pending Collection",
    "/reports/recollection": "Recollection Report",
    "/reports/received-samples": "Received Samples",
    "/reports/rejected-samples": "Rejected Samples",
    "/reports/sample-turnaround": "Turnaround Time",
    "/reports/radiology/pending": "Pending Radiology Cases",
    "/reports/radiology/authorized": "Authorized Radiology",
    "/reports/radiology/modality-stats": "Modality Statistics",
    "/reports/radiology/productivity": "Radiologist Productivity",
    "/reports/doctor-commission": "Doctor Commission",
    "/reports/collector-commission": "Collector Commission",
};

export {
    buildDoctorAuthorizationUpdate,
    buildDoctorRejectionUpdate,
    buildResultReRunUpdate,
    buildSampleReRunUpdate,
    buildSampleWorkflowUpdate,
    buildTechnicianApprovalUpdate,
    buildTechnicianSampleRejectionUpdate,
    enrichTechnicianApprovalResult,
    getItemLabel,
    matchesQueue,
    radiologyPaths,
    reportRoutes,
    workflowPages,
};
