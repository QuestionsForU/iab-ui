import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Alert, Badge, Button, Form, Modal, Table } from "react-bootstrap";
import { addData, editData, getData } from "../../store/api-db";
import { formatDateValue } from "../common/dateFormatting";
import {
    buildSampleWorkflowUpdate,
    buildTechnicianApprovalUpdate,
    buildTechnicianSampleRejectionUpdate,
    enrichTechnicianApprovalResult,
    getItemLabel,
    matchesQueue,
    buildDoctorAuthorizationUpdate,
    buildDoctorRejectionUpdate,
    buildResultReRunUpdate,
    buildSampleReRunUpdate,
    radiologyPaths,
    reportRoutes,
    workflowPages,
} from "./LISWorkflowDefinitions";
import {
    getParameterRange,
    getReferenceRangeLabel,
    getRejectedSampleDetails,
    getResultDepartment,
    getResultFlag,
    getSampleSpecimenName,
} from "./labResultHelpers";
import { missingCollectionSamples } from "./saleInvoiceBilling";


const EMPTY_ITEMS = [];
const ALL_RECORDS_OPTIONS = {
    recordPerPage: 0,
    search: "",
    searchCondition: null,
    searchMode: null,
    searchFields: null,
    filters: null,
};

const SampleWorkflow = ({ config, items, loading, error }) => {
    const isCollection = config.sampleWorkflow === "collection";
    const dispatch = useDispatch();
    const loggedInUser = useSelector(state => state.api.loggedInUser);
    const [remarks, setRemarks] = useState("");
    const [filters, setFilters] = useState({});
    const [appliedFilters, setAppliedFilters] = useState({});
    const [selectedIds, setSelectedIds] = useState([]);
    const [modal, setModal] = useState(null);
    const [actionDateTime, setActionDateTime] = useState("");
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");

    const getLocalDateTime = () => {
        const now = new Date();
        const offset = now.getTimezoneOffset() * 60000;
        return new Date(now.getTime() - offset).toISOString().slice(0, 16);
    };

    const visibleItems = useMemo(() => {
        const filtered = (items || []).filter(item => matchesQueue(item, config.queue));
        const searchTerm = String(appliedFilters.search || "").trim().toLowerCase();
        return filtered.filter(item => {
            const matchesFields = Object.entries(appliedFilters)
                .filter(([field]) => field !== "search")
                .every(([field, value]) =>
                    !value || String(getItemLabel(item, field)).toLowerCase().includes(value.toLowerCase())
                );
            const matchesSearch = !searchTerm || [
                "barcode", "sampleNo", "hisRequestNo", "patientName", "patientId", "testName",
                "hisTestName", "hisTestCode", "department", "status", "collectionStatus", "receivingStatus",
            ].some(field => String(getItemLabel(item, field)).toLowerCase().includes(searchTerm));
            return matchesFields && matchesSearch;
        });
    }, [appliedFilters, config.queue, items]);
    const allSelected = visibleItems.length > 0 && visibleItems.every(item => selectedIds.includes(item.id));
    const toggleSelected = (id, selected) => {
        setSelectedIds(current => selected
            ? [...new Set([...current, id])]
            : current.filter(selectedId => selectedId !== id));
    };
    const openModal = (action, item = null) => {
        setActionDateTime(getLocalDateTime());
        setRemarks("");
        setSaveError("");
        setModal({ action, item });
    };
    const closeModal = () => {
        setModal(null);
        setActionDateTime("");
        setRemarks("");
        setSaveError("");
    };
    const saveAction = async () => {
        const targets = modal?.item
            ? [modal.item]
            : visibleItems.filter(item => selectedIds.includes(item.id));
        if (!targets.length) {
            setSaveError("Select at least one sample.");
            return;
        }

        setSaving(true);
        setSaveError("");
        try {
            const operator = loggedInUser?.email || loggedInUser?.user || loggedInUser?.name || "";
            const updates = buildSampleWorkflowUpdate({
                action: modal.action,
                isCollection,
                actionDateTime,
                remarks,
                operator,
            });
            await Promise.all(targets.map(item =>
                dispatch(editData({ module: "sample", data: { ...item, ...updates } })).unwrap()
            ));
            await dispatch(getData({ module: "sample", options: ALL_RECORDS_OPTIONS })).unwrap();
            setSelectedIds(current => current.filter(id => !targets.some(item => item.id === id)));
            closeModal();
        } catch (saveError) {
            setSaveError(saveError.message || "Unable to update the sample.");
        } finally {
            setSaving(false);
        }
    };
    const filterFields = isCollection
        ? [
            ["barcode", "Barcode"],
            ["orderNumber", "Order No."],
            ["patientName", "Patient Name"],
            ["orderDate", "Order Date", "date"],
            ["search", "Search"],
        ]
        : [
            ["barcode", "Barcode No"],
            ["orderNumber", "Order No."],
            ["patientName", "Patient Name"],
            ["search", "Search"],
        ];
    const columns = isCollection
        ? [
            ["barcode", "Barcode"],
            ["orderNumber", "Order No."],
            ["hisPatientId", "Patient ID"],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["department", "Department"],
            ["status", "Status"],
        ]
        : [
            ["barcode", "Barcode"],
            ["orderNumber", "Order"],
            ["patientName", "Patient"],
            ["testName", "Test"],
            ["collectedBy", "Collected By"],
            ["sampleCollectionDate", "Collection Date"],
            ["status", "Status"],
        ];
    const resetFilters = () => {
        setFilters({});
        setAppliedFilters({});
    };
    const submitAction = event => {
        event?.preventDefault();
        setAppliedFilters(filters);
    };

    return (
        <>
            <div className="main-card mb-3 card">
                <div className="card-body">
                    <h3>{config.title}</h3>
                    <p className="text-muted">
                        {isCollection
                            ? "Pending collection queue for confirmed invoices — search, collect, or reject."
                            : "Search collected samples awaiting lab receiving."}
                    </p>
                    <Form onSubmit={submitAction}>
                        <div className="row g-3">
                            {filterFields.map(([field, label, type]) => (
                                <Form.Group key={field} className={type === "date" ? "col-md-2" : "col-md-2"}>
                                    <Form.Label>{label}</Form.Label>
                                    <Form.Control
                                        type={type || "text"}
                                        value={filters[field] || ""}
                                        onChange={event => setFilters(current => ({ ...current, [field]: event.target.value }))}
                                        onKeyDown={event => {
                                            if (event.key === "Enter") {
                                                event.preventDefault();
                                                setAppliedFilters(filters);
                                            }
                                        }}
                                    />
                                </Form.Group>
                            ))}
                        </div>
                    </Form>
                    {loading && <p className="mt-3" role="status">Loading records...</p>}
                    {error &&
                        <Alert variant="danger" className="mt-3">Unable to load samples: {error}</Alert>
                    }
                    <div className="d-flex gap-2 mt-3">
                        <Button size="sm" onClick={submitAction}>Search</Button>
                        <Button size="sm" variant="outline-secondary" onClick={resetFilters}>Reset</Button>
                        <Button
                            size="sm"
                            variant="success"
                            disabled={!selectedIds.some(id => visibleItems.some(item => item.id === id))}
                            onClick={() => openModal(isCollection ? "Collect Selected Samples" : "Receive Selected Samples")}
                        >
                            {isCollection ? "Collect Selected" : "Receive Selected"}
                        </Button>
                    </div>
                    <Table responsive hover className="mt-3">
                        <thead>
                            <tr>
                                <th>
                                    <Form.Check
                                        aria-label="Select all"
                                        checked={allSelected}
                                        onChange={event => {
                                            const ids = visibleItems.map(item => item.id);
                                            setSelectedIds(current => event.target.checked
                                                ? [...new Set([...current, ...ids])]
                                                : current.filter(id => !ids.includes(id)));
                                        }}
                                    />
                                </th>
                                {columns.map(([, label]) => <th key={label}>{label}</th>)}
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleItems.map(item => (
                                <tr key={item.id}>
                                    <td>
                                        <Form.Check
                                            aria-label={`Select ${getItemLabel(item, "barcode") || item.id}`}
                                            checked={selectedIds.includes(item.id)}
                                            onChange={event => toggleSelected(item.id, event.target.checked)}
                                        />
                                    </td>
                                    {columns.map(([field]) => (
                                        <td key={field}>{getItemLabel(item, field) || "—"}</td>
                                    ))}
                                    <td className="d-flex gap-1">
                                        <Button size="sm" variant="success" onClick={() => openModal(isCollection ? "Collect Sample" : "Receive Sample", item)}>
                                            {isCollection ? "Collect" : "Receive"}
                                        </Button>
                                        <Button size="sm" variant="warning" onClick={() => openModal("Reject Sample", item)}>Reject</Button>
                                        {isCollection && <Button size="sm" variant="outline-secondary" onClick={() => openModal("Recollect Sample", item)}>Recollect</Button>}
                                    </td>
                                </tr>
                            ))}
                            {!loading && !visibleItems.length &&
                                <tr><td colSpan={columns.length + 2} className="text-center text-muted">No pending samples found.</td></tr>
                            }
                        </tbody>
                    </Table>
                    <Alert variant="info" className="mb-0">
                        Collect, receive, recollect, and reject save the sample status for the next step in the workflow.
                    </Alert>
                </div>
            </div>
            <Modal show={Boolean(modal)} onHide={closeModal}>
                <Modal.Header closeButton>
                    <Modal.Title>{modal?.action}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    {saveError && <Alert variant="danger">{saveError}</Alert>}
                    {modal?.item && <p className="text-muted">Sample: {getItemLabel(modal.item, "barcode") || "—"}</p>}
                    {modal?.action?.includes("Reject") && (
                        <Form.Group className="mb-3">
                            <Form.Label>Reason</Form.Label>
                            <Form.Control as="textarea" rows={3} value={remarks} onChange={event => setRemarks(event.target.value)} />
                        </Form.Group>
                    )}
                    {!modal?.action?.includes("Reject") && (
                        <>
                            <Form.Group className="mb-3">
                                <Form.Label>{isCollection ? "Collection Date/Time" : "Received Date/Time"}</Form.Label>
                                <Form.Control
                                    type="datetime-local"
                                    value={actionDateTime}
                                    onChange={event => setActionDateTime(event.target.value)}
                                />
                            </Form.Group>
                            <Form.Group>
                                <Form.Label>Remarks</Form.Label>
                                <Form.Control as="textarea" rows={2} value={remarks} onChange={event => setRemarks(event.target.value)} />
                            </Form.Group>
                        </>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="outline-secondary" onClick={closeModal}>Cancel</Button>
                    <Button
                        variant="primary"
                        disabled={saving || (!modal?.item && !selectedIds.some(id => visibleItems.some(item => item.id === id)))}
                        onClick={saveAction}
                    >
                        {saving ? "Saving..." : modal?.action?.includes("Reject") ? "Reject" : "Save"}
                    </Button>
                </Modal.Footer>
            </Modal>
        </>
    );
};

export const LISWorkflowPage = () => {
    const location = useLocation();
    const dispatch = useDispatch();
    const config = workflowPages[location.pathname];
    const dataSet = useSelector(state => state.api[config.module]);
    const invoices = useSelector(state => state.api.saleInvoice);
    const samples = useSelector(state => state.api.sample?.items || EMPTY_ITEMS);
    const specimens = useSelector(state => state.api.specimen?.items || EMPTY_ITEMS);
    const [search, setSearch] = useState("");
    const reconciling = useRef(false);

    useEffect(() => {
        dispatch(getData({
            module: config.module,
            options: {
                recordPerPage: 0,
                search: "",
                searchCondition: null,
                searchMode: null,
                searchFields: null,
                filters: null,
            },
        }));
        if (config.sampleWorkflow === "collection") {
            dispatch(getData({
                module: "saleInvoice",
                options: { recordPerPage: 0, search: "", searchCondition: null, searchMode: null, searchFields: null },
            }));
        }
        if (config.queue === "technician-approval") {
            dispatch(getData({ module: "sample", options: ALL_RECORDS_OPTIONS }));
        }
        if (config.queue === "rejected") {
            dispatch(getData({ module: "specimen", options: ALL_RECORDS_OPTIONS }));
        }
    }, [config.module, config.queue, config.sampleWorkflow, dispatch]);

    useEffect(() => {
        if (config.sampleWorkflow !== "collection" || reconciling.current) {
            return;
        }
        if (dataSet?.status !== "succeeded" || invoices?.status !== "succeeded") {
            return;
        }
        const missing = missingCollectionSamples(invoices.items, dataSet.items);
        if (missing.length === 0) {
            return;
        }
        reconciling.current = true;
        Promise.all(missing.map(sample => dispatch(addData({ module: "sample", data: sample })).unwrap()))
            .then(() => dispatch(getData({
                module: "sample",
                options: { recordPerPage: 0, search: "", searchCondition: null, searchMode: null, searchFields: null },
            })).unwrap())
            .finally(() => {
                reconciling.current = false;
            });
    }, [config.sampleWorkflow, dataSet, dispatch, invoices]);

    const rows = useMemo(() => {
        const items = (dataSet?.items || [])
            .filter(item => matchesQueue(item, config.queue))
            .map(item => {
                if (config.queue === "technician-approval") {
                    return enrichTechnicianApprovalResult(item, samples);
                }
                if (config.queue === "rejected") {
                    return {
                        ...item,
                        specimenName: getSampleSpecimenName(item, null, null, specimens)
                            || item.specimenCode
                            || item.specimenId,
                    };
                }
                return item;
            });
        const term = search.trim().toLowerCase();
        if (!term) {
            return items;
        }
        return items.filter(item => config.fields.some(([field]) =>
            String(getItemLabel(item, field)).toLowerCase().includes(term)
        ));
    }, [config.fields, config.queue, dataSet?.items, samples, search, specimens]);
    const detailPath = config.detailPath || `/${config.module}s`;

    if (config.sampleWorkflow) {
        return (
            <SampleWorkflow
                config={config}
                items={dataSet?.items}
                loading={!dataSet || dataSet.status === "loading"}
                error={dataSet?.status === "error" ? dataSet.message : ""}
            />
        );
    }

    return (
        <>
            <div className="app-page-title">
                <div className="page-title-heading">{config.title}</div>
            </div>
            <div className="main-card mb-3 card">
                <div className="card-body">
                    <p className="text-muted">{config.description}</p>
                    <Form className="mb-3" onSubmit={event => event.preventDefault()}>
                        <Form.Control
                            aria-label={`Search ${config.title}`}
                            placeholder="Search"
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                        />
                    </Form>
                    {dataSet?.status === "error" &&
                        <Alert variant="danger">Unable to load records: {dataSet.message}</Alert>
                    }
                    {dataSet?.status === "loading" &&
                        <p role="status">Loading records...</p>
                    }
                    <Table responsive hover>
                        <thead>
                            <tr>
                                {config.fields.map(([, label]) => <th key={label}>{label}</th>)}
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(item => (
                                <tr key={item.id}>
                                    {config.fields.map(([field, label], index) => (
                                        <td key={field}>
                                            {index === 0
                                                ? <Link to={`${detailPath}/${item.id}`}>{getItemLabel(item, field) || "—"}</Link>
                                                : getItemLabel(item, field) || "—"}
                                        </td>
                                    ))}
                                    <td>
                                        <Button
                                            as={Link}
                                            to={`${detailPath}/${item.id}`}
                                            size="sm"
                                            variant="outline-primary"
                                        >
                                            {config.action}
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                            {!rows.length && dataSet && dataSet.status !== "loading" &&
                                <tr>
                                    <td colSpan={config.fields.length + 1} className="text-center text-muted">
                                        No records found.
                                    </td>
                                </tr>
                            }
                        </tbody>
                    </Table>
                </div>
            </div>
        </>
    );
};

export const LISResultDetailPage = () => {
    const location = useLocation();
    const { id } = useParams();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const loggedInUser = useSelector(state => state.api.loggedInUser);
    const isQuality = location.pathname.startsWith("/quality-controls/");
    const isRejected = location.pathname.startsWith("/rejected-samples/");
    const isApproved = location.pathname.startsWith("/approved-samples/");
    const isDoctorApproval = location.pathname.startsWith("/doctor-samples/");
    const isTechnicianApproval = location.pathname.startsWith("/technicianapprovals/")
        || location.pathname.startsWith("/technician-samples/");
    const module = isQuality ? "controlResult" : isRejected ? "sample" : "testResult";
    const dataSet = useSelector(state => state.api[module]);
    const detailsData = useSelector(state => state.api[isQuality ? "controlResultDetail" : "testResultDetail"]);
    const patients = useSelector(state => state.api.patient?.items || EMPTY_ITEMS);
    const requests = useSelector(state => state.api.testRequest?.items || EMPTY_ITEMS);
    const samples = useSelector(state => state.api.sample?.items || EMPTY_ITEMS);
    const testResults = useSelector(state => state.api.testResult?.items || EMPTY_ITEMS);
    const tests = useSelector(state => state.api.hisTest?.items || EMPTY_ITEMS);
    const specimens = useSelector(state => state.api.specimen?.items || EMPTY_ITEMS);
    const departments = useSelector(state => state.api.department?.items || EMPTY_ITEMS);
    const controlDetails = useSelector(state => state.api.controlResultDetail?.items || EMPTY_ITEMS);
    const result = dataSet?.items?.find(item => item.id === id);

    useEffect(() => {
        dispatch(getData({ module, options: { recordPerPage: 0 } }));
        if (!isQuality) {
            dispatch(getData({ module: "patient", options: { recordPerPage: 0 } }));
        }
        if (isTechnicianApproval) {
            ["sample", "hisTest", "specimen"].forEach(relatedModule =>
                dispatch(getData({ module: relatedModule, options: ALL_RECORDS_OPTIONS }))
            );
        } else if (isApproved || isDoctorApproval) {
            ["sample", "hisTest", "department"].forEach(relatedModule =>
                dispatch(getData({ module: relatedModule, options: ALL_RECORDS_OPTIONS }))
            );
        } else if (isRejected) {
            dispatch(getData({ module: "testResult", options: ALL_RECORDS_OPTIONS }));
        }
        if (isQuality) {
            dispatch(getData({ module: "controlResultDetail", options: { recordPerPage: 0 } }));
        } else if (!isRejected) {
            dispatch(getData({ module: "testResultDetail", options: { recordPerPage: 0 } }));
            dispatch(getData({ module: "testRequest", options: { recordPerPage: 0 } }));
        }
    }, [dispatch, isApproved, isDoctorApproval, isQuality, isRejected, isTechnicianApproval, module]);

    const patient = patients.find(item => item.id === result?.patientId);
    const request = requests.find(item => item.id === result?.testRequestId);
    const sample = samples.find(item => item.id === result?.sampleId
        || (result?.sampleNo && item.sampleNo === result.sampleNo));
    const linkedTestResult = isRejected
        ? testResults.find(item => item.sampleId === result?.id
            || (result?.sampleNo && item.sampleNo === result.sampleNo))
        : null;
    const rejectedSampleDetails = getRejectedSampleDetails(result, linkedTestResult);
    const testId = sample?.testId || sample?.lisTestId || request?.lisTestId || request?.testId;
    const test = tests.find(item => item.id === testId);
    const departmentName = getResultDepartment(result, request, sample, test, departments);
    const specimenName = getSampleSpecimenName(sample, request, test, specimens)
        || result?.specimenName
        || result?.specimenCode;
    const resultDetails = isQuality
        ? controlDetails.filter(item => item.controlResultId === id)
        : isRejected
            ? EMPTY_ITEMS
            : (detailsData?.items || EMPTY_ITEMS).filter(item => item.testResultId === id);
    const [savingAction, setSavingAction] = useState("");
    const [approvalError, setApprovalError] = useState("");
    const [approvalMessage, setApprovalMessage] = useState("");
    const [reviewNote, setReviewNote] = useState("");
    const approvalSaving = Boolean(savingAction);
    const canApprove = Boolean(result && !result.reviewedBy && matchesQueue(result, "technician-approval"));
    const canReject = canApprove && !approvalSaving;
    const canAuthorize = Boolean(result && matchesQueue(result, "doctor-approval"));
    const canRejectAsDoctor = canAuthorize && !approvalSaving;
    const noteField = isDoctorApproval ? "doctorNote" : "technicianNote";
    const savedReviewNote = result?.[noteField] || "";
    const reviewer = loggedInUser?.email
        || loggedInUser?.user
        || loggedInUser?.name
        || [loggedInUser?.firstName, loggedInUser?.lastName].filter(Boolean).join(" ");
    useEffect(() => {
        setReviewNote(savedReviewNote);
    }, [id, noteField, savedReviewNote]);
    const approveResult = async () => {
        if (!canApprove || approvalSaving) {
            return;
        }

        setApprovalError("");
        setApprovalMessage("");
        setSavingAction("approve");
        try {
            await dispatch(editData({
                module: "testResult",
                data: {
                    ...result,
                    ...buildTechnicianApprovalUpdate(reviewer),
                },
            })).unwrap();
            await dispatch(getData({ module: "testResult", options: ALL_RECORDS_OPTIONS })).unwrap();
            setApprovalMessage("Result approved and moved to Doctor Approval.");
        } catch (error) {
            setApprovalError(error.message || "Unable to approve this result.");
        } finally {
            setSavingAction("");
        }
    };
    const saveReviewNote = async () => {
        if ((!isTechnicianApproval && !isDoctorApproval) || !result || approvalSaving) {
            return;
        }

        setApprovalError("");
        setApprovalMessage("");
        setSavingAction("note");
        try {
            await dispatch(editData({
                module: "testResult",
                data: { ...result, [noteField]: reviewNote },
            })).unwrap();
            await dispatch(getData({ module: "testResult", options: ALL_RECORDS_OPTIONS })).unwrap();
            setApprovalMessage(`${isDoctorApproval ? "Doctor" : "Technician"} note saved.`);
        } catch (error) {
            setApprovalError(error.message || `Unable to save the ${isDoctorApproval ? "doctor" : "technician"} note.`);
        } finally {
            setSavingAction("");
        }
    };
    const rejectResult = async () => {
        if (!canReject) {
            return;
        }

        setApprovalError("");
        setApprovalMessage("");
        setSavingAction("reject");
        try {
            if (!sample?.id) {
                throw new Error("Unable to find the sample associated with this result.");
            }
            const rejectedAt = new Date();
            const technicianUpdate = buildTechnicianApprovalUpdate(reviewer, rejectedAt);
            const sampleRejectionUpdate = buildTechnicianSampleRejectionUpdate(reviewer, reviewNote, rejectedAt);

            await dispatch(editData({
                module: "sample",
                data: { ...sample, ...sampleRejectionUpdate },
            })).unwrap();
            await dispatch(editData({
                module: "testResult",
                data: {
                    ...result,
                    ...technicianUpdate,
                    status: "Rejected",
                    rejectedBy: reviewer,
                    rejectedDate: rejectedAt.toISOString(),
                    technicianNote: reviewNote,
                },
            })).unwrap();
            await Promise.all(["sample", "testResult"].map(module =>
                dispatch(getData({ module, options: ALL_RECORDS_OPTIONS })).unwrap()
            ));
            setApprovalMessage("Sample rejected and moved to Rejected Samples.");
        } catch (error) {
            setApprovalError(error.message || "Unable to reject this result.");
        } finally {
            setSavingAction("");
        }
    };
    const authorizeResult = async () => {
        if (!canAuthorize || approvalSaving) {
            return;
        }

        setApprovalError("");
        setApprovalMessage("");
        setSavingAction("authorize");
        try {
            await dispatch(editData({
                module: "testResult",
                data: {
                    ...result,
                    ...buildDoctorAuthorizationUpdate(reviewer),
                },
            })).unwrap();
            await dispatch(getData({ module: "testResult", options: ALL_RECORDS_OPTIONS })).unwrap();
            setApprovalMessage("Result authorized and moved to Approved Samples.");
        } catch (error) {
            setApprovalError(error.message || "Unable to authorize this result.");
        } finally {
            setSavingAction("");
        }
    };
    const rejectAsDoctor = async () => {
        if (!canRejectAsDoctor) {
            return;
        }

        setApprovalError("");
        setApprovalMessage("");
        setSavingAction("doctor-reject");
        try {
            await dispatch(editData({
                module: "testResult",
                data: {
                    ...result,
                    ...buildDoctorRejectionUpdate(reviewer),
                    doctorNote: reviewNote,
                },
            })).unwrap();
            await dispatch(getData({ module: "testResult", options: ALL_RECORDS_OPTIONS })).unwrap();
            setApprovalMessage("Result rejected and removed from Doctor Approval.");
        } catch (error) {
            setApprovalError(error.message || "Unable to reject this result.");
        } finally {
            setSavingAction("");
        }
    };
    const reRunSample = async () => {
        if (!isRejected || !result || approvalSaving) {
            return;
        }

        setApprovalError("");
        setApprovalMessage("");
        setSavingAction("rerun");
        try {
            await dispatch(editData({
                module: "sample",
                data: { ...result, ...buildSampleReRunUpdate() },
            })).unwrap();

            if (linkedTestResult?.id) {
                await dispatch(editData({
                    module: "testResult",
                    data: { ...linkedTestResult, ...buildResultReRunUpdate() },
                })).unwrap();
            }

            await Promise.all(["sample", "testResult"].map(module =>
                dispatch(getData({ module, options: ALL_RECORDS_OPTIONS })).unwrap()
            ));
            navigate("/samples");
        } catch (error) {
            setApprovalError(error.message || "Unable to re-run this sample.");
        } finally {
            setSavingAction("");
        }
    };
    const backPath = isQuality
        ? "/quality-controls"
        : isRejected
            ? "/rejectedsamples"
            : isApproved
                ? "/approvedsamples"
                : isDoctorApproval
                    ? "/doctorapprovals"
                    : isTechnicianApproval
                        ? "/technicianapprovals"
                        : "/edit-test-results";
    const title = isQuality
        ? `Quality Control Report Details - ${result?.controlNo || "—"}`
        : isRejected
            ? `Rejected Report Details - ${result?.sampleNo || "—"}`
            : isApproved
                ? `Approved Report Details - ${result?.sampleNo || "—"}`
                : isDoctorApproval
                    ? `Doctor Approval - ${result?.sampleNo || "—"}`
                    : isTechnicianApproval
                        ? `Technician Approval - ${result?.sampleNo || "—"}`
                        : `Test Result - ${result?.sampleNo || "—"}`;

    return (
        <>
            <div className="app-page-title">
                <div className="page-title-heading">{title}</div>
            </div>
            {!result ? (
                <Alert variant={dataSet?.status === "error" ? "danger" : "warning"}>
                    {dataSet?.status === "error"
                        ? `Unable to load record: ${dataSet.message}`
                        : dataSet?.status === "loading" || !dataSet
                            ? "Loading record..."
                            : "Record not found."}
                </Alert>
            ) : (
                <div className="main-card mb-3 card">
                    <div className="card-body">
                        <section className="border rounded p-3 mb-4">
                            <h4 className="mb-3">{isQuality ? "Control Details" : "Patient Information"}</h4>
                            <div className="row">
                                {isQuality ? (
                                    <>
                                        <DetailValue label="Control Number" value={result.controlNo} />
                                        <DetailValue label="Equipment Name" value={result.equipmentName || result.equipmentId} />
                                        <DetailValue label="Control Period" value={result.monthName || result.resultDate} />
                                    </>
                                ) : (
                                    isTechnicianApproval ? (
                                        <>
                                            <DetailValue label="Sample No." value={sample?.sampleNo || result.sampleNo} />
                                            <DetailValue label="Barcode" value={sample?.barcode || result.barcode} />
                                            <DetailValue label="Patient ID" value={patient?.hisPatientId || sample?.patientId || result.patientId} />
                                            <DetailValue label="Patient Name" value={patient?.name || sample?.patientName || result.patientName} />
                                            <DetailValue label="Age / Gender" value={patient
                                                ? `${patient.age || "—"} / ${patient.gender || "—"}`
                                                : sample?.ageGender || result.ageGender} />
                                            <DetailValue label="Test Name" value={request?.hisTestName || sample?.hisTestName || result.hisTestName || request?.hisTestCode || sample?.lisTestName || result.hisTestCode} />
                                            <DetailValue label="Specimen" value={specimenName} />
                                            <DetailValue label="Collection Date" value={sample?.sampleCollectionDate || result.sampleCollectionDate} />
                                        </>
                                    ) : (
                                        <>
                                            <DetailValue label="MR No." value={patient?.mrNo || result.mrNo} />
                                            <DetailValue label="Patient ID" value={patient?.hisPatientId || result.patientId} />
                                            <DetailValue label="Patient Name" value={patient?.name || result.patientName} />
                                            <DetailValue label="Age" value={patient?.age || result.age} />
                                            <DetailValue label="Gender" value={patient?.gender || result.gender} />
                                            <DetailValue label="Department" value={departmentName} />
                                            <DetailValue label="Test Name" value={result.hisTestName || result.hisTestCode || request?.hisTestName} />
                                            <DetailValue label="Specimen" value={specimenName} />
                                            <DetailValue label="Barcode" value={result.barcode || result.sampleNo} />
                                            <DetailValue label="Sample Collection Date" value={result.sampleCollectionDate} />
                                            <DetailValue label="Report Date & Time" value={rejectedSampleDetails.reportDate} />
                                            <DetailValue label="Technician" value={rejectedSampleDetails.technician} />
                                            {isRejected && <DetailValue label="Rejection Reason" value={rejectedSampleDetails.rejectionReason} />}
                                            {isRejected && <DetailValue label="Rejected By" value={rejectedSampleDetails.rejectedBy} />}
                                            {isRejected && <DetailValue label="Rejected On" value={rejectedSampleDetails.rejectedOn} />}
                                        </>
                                    )
                                )}
                            </div>
                        </section>
                        {!isRejected && <section className="border rounded p-3 mb-4">
                            <h4 className="mb-3">Test Parameters</h4>
                            <Table responsive bordered>
                                <thead>
                                    <tr>
                                        {isQuality
                                            ? <><th>Parameter</th><th>Result</th><th>Mean</th><th>SD</th><th>CV</th><th>Status</th></>
                                            : <><th>Parameter</th><th>Result</th><th>Unit</th><th>Reference Range</th><th>Status</th></>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {resultDetails.map((row, index) => (
                                        <tr key={row.id || index}>
                                            <td>{row.parameterName || "—"}</td>
                                            <td>{row.result ?? "—"}</td>
                                            {isQuality
                                                ? <><td>{row.mean ?? "—"}</td><td>{row.sd ?? "—"}</td><td>{row.cv ?? "—"}</td></>
                                                : <><td>{row.unit || "—"}</td><td>{row.referenceRange || "—"}</td></>}
                                            <td>{row.status ? <ResultStatusBadge status={row.status} /> : <Badge bg="primary">New</Badge>}</td>
                                        </tr>
                                    ))}
                                    {!resultDetails.length &&
                                        <tr><td colSpan={isQuality ? 6 : 5} className="text-center text-muted">No result detail records found.</td></tr>
                                    }
                                </tbody>
                            </Table>
                        </section>}
                        {(isTechnicianApproval || isDoctorApproval) && (
                            <Form.Group className="mb-3">
                                <Form.Label htmlFor="review-note">{isDoctorApproval ? "Doctor Note" : "Technician Note"}</Form.Label>
                                <Form.Control
                                    id="review-note"
                                    as="textarea"
                                    rows={3}
                                    value={reviewNote}
                                    onChange={event => setReviewNote(event.target.value)}
                                />
                            </Form.Group>
                        )}
                        <div className="d-flex gap-2">
                            <Button as={Link} to={backPath} variant="outline-secondary">Back to List</Button>
                            {!isQuality && !isRejected && !isApproved && !isTechnicianApproval && !isDoctorApproval && <Button disabled>Save Note</Button>}
                            {isTechnicianApproval && <>
                                <Button variant="primary" disabled={!result || approvalSaving} onClick={saveReviewNote}>
                                    {savingAction === "note" ? "Saving..." : "Save Note"}
                                </Button>
                                <Button variant="success" disabled={!canApprove || approvalSaving} onClick={approveResult}>
                                    {savingAction === "approve" ? "Approving..." : "Approve"}
                                </Button>
                                <Button variant="danger" disabled={!canReject} onClick={rejectResult}>
                                    {savingAction === "reject" ? "Rejecting..." : "Reject"}
                                </Button>
                            </>}
                            {isDoctorApproval && <>
                                <Button variant="primary" disabled={!result || approvalSaving} onClick={saveReviewNote}>
                                    {savingAction === "note" ? "Saving..." : "Save Note"}
                                </Button>
                                <Button variant="success" disabled={!canAuthorize || approvalSaving} onClick={authorizeResult}>
                                    {savingAction === "authorize" ? "Authorizing..." : "Authorize"}
                                </Button>
                                <Button variant="danger" disabled={!canRejectAsDoctor} onClick={rejectAsDoctor}>
                                    {savingAction === "doctor-reject" ? "Rejecting..." : "Reject"}
                                </Button>
                            </>}
                            {isRejected && <Button variant="primary" disabled={savingAction === "rerun"} onClick={reRunSample}>
                                {savingAction === "rerun" ? "Re-running..." : "Re-Run Sample"}
                            </Button>}
                        </div>
                        {approvalError && <Alert variant="danger" className="mt-3 mb-0">{approvalError}</Alert>}
                        {approvalMessage && <Alert variant="success" className="mt-3 mb-0">{approvalMessage}</Alert>}
                        <Alert variant="info" className="mt-3 mb-0">
                            {isTechnicianApproval
                                ? "Approving sends the result to Doctor Approval. Rejecting removes it from the Technician Approval queue."
                                : isDoctorApproval
                                    ? "Authorizing moves the result to Approved Samples. Rejecting removes it from Doctor Approval."
                                    : "Result review and authorization controls are presentational only and do not change Firestore records."}
                        </Alert>
                    </div>
                </div>
            )}
        </>
    );
};

const DetailValue = ({ label, value }) => (
    <div className="col-sm-6 col-lg-3 mb-3">
        <strong>{label}</strong>
        <div>{formatValue(value) || "—"}</div>
    </div>
);

const formatValue = value => {
    const formattedValue = formatDateValue(value);
    if (formattedValue !== value) {
        return formattedValue;
    }
    if (value && typeof value === "object") {
        return value.name || value.text || value.id || "";
    }
    return value == null ? "" : String(value);
};

export const LISRadiologyPage = () => {
    const location = useLocation();
    const dispatch = useDispatch();
    const isApproval = location.pathname === "/radiology-doctor-approvals";
    const isApproved = location.pathname === "/radiology-approved-reports";
    const results = useSelector(state => state.api.radiologyResult);
    const requests = useSelector(state => state.api.radiologyRequest?.items || EMPTY_ITEMS);
    const patients = useSelector(state => state.api.patient?.items || EMPTY_ITEMS);
    const [search, setSearch] = useState("");
    const [modality, setModality] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [appliedModality, setAppliedModality] = useState("");
    const [selected, setSelected] = useState(null);
    const [report, setReport] = useState({});

    useEffect(() => {
        dispatch(getData({ module: "radiologyResult", options: { recordPerPage: 0 } }));
        dispatch(getData({ module: "radiologyRequest", options: { recordPerPage: 0 } }));
        dispatch(getData({ module: "patient", options: { recordPerPage: 0 } }));
    }, [dispatch]);

    const rows = useMemo(() => {
        const allRows = (results?.items || []).map(result => {
            const request = requests.find(item => item.id === result.radiologyRequestId) || {};
            const patient = patients.find(item => item.id === request.patientId) || {};
            return {
                ...result,
                accessionNo: result.accessionNo || request.requestNo || request.invoiceNo || result.radiologyRequestId,
                patientName: result.patientName || patient.name || request.patientName || request.patientId,
                testName: result.testName || request.examType || request.testName,
                modality: result.modality || request.modality || request.examType,
                clinicalHistory: result.clinicalHistory || request.comments,
            };
        });
        const term = appliedSearch.trim().toLowerCase();
        const modalityTerm = appliedModality.trim().toLowerCase();
        return allRows.filter(row => {
            const matchesSearch = !term || [
                row.accessionNo, row.patientName, row.testName, row.modality, row.status,
            ].some(value => String(value || "").toLowerCase().includes(term));
            const matchesModality = !modalityTerm || String(row.modality || "").toLowerCase().includes(modalityTerm);
            if (!matchesSearch || !matchesModality) {
                return false;
            }
            const status = String(row.status || "").toLowerCase();
            if (isApproval) {
                return ["submitted", "pending approval", "pending"].includes(status);
            }
            if (isApproved) {
                return ["authorized", "approved", "released"].includes(status);
            }
            return !["finalized", "cancelled"].includes(status);
        });
    }, [appliedModality, appliedSearch, isApproval, isApproved, patients, requests, results?.items]);

    const openRecord = row => {
        setSelected(row);
        setReport({
            clinicalHistory: row.clinicalHistory || "",
            findings: row.findings || "",
            impression: row.impression || "",
            recommendation: row.recommendation || "",
        });
    };
    const updateReport = field => event => setReport(current => ({ ...current, [field]: event.target.value }));
    const title = isApproval ? "Radiology Doctor Approval" : isApproved ? "Approved Radiology Reports" : "Radiology Report Entry";

    return (
        <>
            <div className="app-page-title">
                <div className="page-title-heading">{title}</div>
            </div>
            {!selected ? (
                <div className="main-card mb-3 card">
                    <div className="card-body">
                        <p className="text-muted">
                            {isApproval
                                ? "Review radiology reports submitted for doctor approval."
                                : isApproved
                                    ? "Radiology reports available for review."
                                    : "Enter and submit radiology findings for doctor approval."}
                        </p>
                        <Form onSubmit={event => {
                            event.preventDefault();
                            setAppliedSearch(search);
                            setAppliedModality(modality);
                        }}>
                            <div className="row g-3 align-items-end">
                                <Form.Group className="col-md-4" controlId="radiologySearch">
                                    <Form.Label>Search</Form.Label>
                                    <Form.Control value={search} onChange={event => setSearch(event.target.value)} />
                                </Form.Group>
                                <Form.Group className="col-md-3" controlId="radiologyModality">
                                    <Form.Label>Modality</Form.Label>
                                    <Form.Control value={modality} onChange={event => setModality(event.target.value)} />
                                </Form.Group>
                                <div className="col-md-2"><Button type="submit">Search</Button></div>
                            </div>
                        </Form>
                        {results?.status === "error" &&
                            <Alert variant="danger" className="mt-3">Unable to load radiology cases: {results.message}</Alert>
                        }
                        {(!results || results.status === "loading") && <p role="status">Loading radiology cases...</p>}
                        <Table responsive hover className="mt-3">
                            <thead>
                                <tr><th>Accession</th><th>Patient</th><th>Test</th><th>Modality</th><th>Status</th><th></th></tr>
                            </thead>
                            <tbody>
                                {rows.map(row => (
                                    <tr key={row.id}>
                                        <td>{row.accessionNo || "—"}</td>
                                        <td>{row.patientName || "—"}</td>
                                        <td>{row.testName || "—"}</td>
                                        <td>{row.modality || "—"}</td>
                                        <td>{row.status || "Pending"}</td>
                                        <td>
                                            <Button size="sm" variant={isApproval ? "success" : "primary"} onClick={() => openRecord(row)}>
                                                {isApproval ? "Review" : isApproved ? "View" : "Entry"}
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                                {!rows.length && results && results.status !== "loading" &&
                                    <tr><td colSpan={6} className="text-center text-muted">No radiology cases in the queue.</td></tr>
                                }
                            </tbody>
                        </Table>
                        <Alert variant="info" className="mb-0">
                            Report entry and authorization are UI-only. Saving and releasing reports require the Angular
                            application's radiology services.
                        </Alert>
                    </div>
                </div>
            ) : (
                <div className="main-card mb-3 card">
                    <div className="card-header d-flex justify-content-between align-items-center">
                        <span><strong>{selected.testName || "Radiology Report"}</strong> — {selected.modality || "—"} ({selected.status || "Pending"})</span>
                        <Button size="sm" variant="outline-secondary" onClick={() => setSelected(null)}>Back</Button>
                    </div>
                    <div className="card-body">
                        <div className="border rounded p-3 mb-3">
                            <h5>Patient Details</h5>
                            <div className="row">
                                <p className="col-md-3"><strong>Patient Name</strong><br />{selected.patientName || "—"}</p>
                                <p className="col-md-3"><strong>Accession</strong><br />{selected.accessionNo || "—"}</p>
                                <p className="col-md-3"><strong>Age / Gender</strong><br />{selected.age || "—"} / {selected.gender || "—"}</p>
                                <p className="col-md-3"><strong>Result Date</strong><br />{selected.reportDateTime || "—"}</p>
                            </div>
                        </div>
                        {[
                            ["clinicalHistory", "Clinical History", 2],
                            ["findings", "Findings", 4],
                            ["impression", "Impression", 3],
                            ["recommendation", "Recommendation", 2],
                        ].map(([field, label, rowsCount]) => (
                            <Form.Group key={field} className="mb-3">
                                <Form.Label>{label}{["findings", "impression"].includes(field) && !isApproval && !isApproved ? " *" : ""}</Form.Label>
                                <Form.Control
                                    as="textarea"
                                    rows={rowsCount}
                                    value={report[field] || ""}
                                    onChange={updateReport(field)}
                                    readOnly={isApproval || isApproved}
                                />
                            </Form.Group>
                        ))}
                        <div className="d-flex gap-2">
                            {!isApproval && !isApproved && <Button disabled>Save Draft</Button>}
                            {!isApproval && !isApproved && <Button variant="primary" disabled>Submit for Doctor Approval</Button>}
                            {isApproval && <Button variant="success" disabled>Authorize</Button>}
                            {isApproval && <Button variant="info" disabled>Authorize &amp; Release</Button>}
                        </div>
                        <Alert variant="info" className="mt-3 mb-0">
                            This detail view is a UI placeholder. Report changes and authorization are not saved.
                        </Alert>
                    </div>
                </div>
            )}
        </>
    );
};

const ResultStatusBadge = ({ status }) => {
    const normalized = String(status || "").trim().toLowerCase();
    if (!normalized) {
        return <Badge bg="secondary">New</Badge>;
    }
    if (["abnormal", "high", "low", "h", "l"].includes(normalized)) {
        return <Badge bg="danger">Abnormal</Badge>;
    }
    if (["normal"].includes(normalized)) {
        return <Badge bg="success">Normal</Badge>;
    }
    if (["new", "draft", "pending", "not entered"].includes(normalized)) {
        return <Badge bg="primary">New</Badge>;
    }
    return <Badge bg="secondary">{status}</Badge>;
};

export const LISReportPage = () => {
    const location = useLocation();
    const title = reportRoutes[location.pathname] || "Reports";
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    return (
        <>
            <div className="app-page-title">
                <div className="page-title-heading">{title}</div>
            </div>
            <div className="main-card mb-3 card">
                <div className="card-body">
                    <Form>
                        <div className="row g-3 align-items-end">
                            <Form.Group className="col-md-3" controlId="reportFromDate">
                                <Form.Label>From Date</Form.Label>
                                <Form.Control type="date" value={fromDate} onChange={event => setFromDate(event.target.value)} />
                            </Form.Group>
                            <Form.Group className="col-md-3" controlId="reportToDate">
                                <Form.Label>To Date</Form.Label>
                                <Form.Control type="date" value={toDate} onChange={event => setToDate(event.target.value)} />
                            </Form.Group>
                            <div className="col-md-3">
                                <Button type="button" disabled>Generate Report</Button>
                            </div>
                        </div>
                    </Form>
                    <hr />
                    <Alert variant="info" className="mb-0">
                        The report layout is available, but generating or exporting this report requires the Angular
                        application's report services, which are not part of this UI-only port.
                    </Alert>
                </div>
            </div>
        </>
    );
};

export const LISCommissionPage = () => {
    const [recipientType, setRecipientType] = useState("doctor");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    return (
        <>
            <div className="app-page-title">
                <div className="page-title-heading">Commission Payout</div>
            </div>
            <div className="main-card mb-3 card">
                <div className="card-body">
                    <p className="text-muted">
                        Set a recipient and payout period to preview eligible invoices. The payout calculation and
                        confirmation depend on the Angular application's commission service.
                    </p>
                    <Form>
                        <div className="row g-3 align-items-end">
                            <Form.Group className="col-md-3" controlId="commissionRecipientType">
                                <Form.Label>Recipient</Form.Label>
                                <Form.Select value={recipientType} onChange={event => setRecipientType(event.target.value)}>
                                    <option value="doctor">Referral Doctor</option>
                                    <option value="collector">Sample Collector</option>
                                </Form.Select>
                            </Form.Group>
                            <Form.Group className="col-md-3" controlId="commissionRecipient">
                                <Form.Label>Name</Form.Label>
                                <Form.Select defaultValue="">
                                    <option value="">-- Select --</option>
                                </Form.Select>
                            </Form.Group>
                            <Form.Group className="col-md-2" controlId="commissionFromDate">
                                <Form.Label>From Date</Form.Label>
                                <Form.Control type="date" value={fromDate} onChange={event => setFromDate(event.target.value)} />
                            </Form.Group>
                            <Form.Group className="col-md-2" controlId="commissionToDate">
                                <Form.Label>To Date</Form.Label>
                                <Form.Control type="date" value={toDate} onChange={event => setToDate(event.target.value)} />
                            </Form.Group>
                            <div className="col-md-2">
                                <Button disabled>Preview</Button>
                            </div>
                        </div>
                    </Form>
                </div>
            </div>
            <div className="main-card mb-3 card">
                <div className="card-header">History</div>
                <div className="card-body">
                    <Table responsive>
                        <thead>
                            <tr><th>Payout No.</th><th>Recipient</th><th>From</th><th>To</th><th>Amount</th><th></th></tr>
                        </thead>
                        <tbody>
                            <tr>
                                <td colSpan={6} className="text-center text-muted">Payout history requires the commission service.</td>
                            </tr>
                        </tbody>
                    </Table>
                </div>
            </div>
            <Alert variant="info">
                Preview, confirmation, and payout memo generation are not connected in this UI-only port.
            </Alert>
        </>
    );
};

export const LabResultEntryPage = () => {
    const { id } = useParams();
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const samples = useSelector(state => state.api.sample?.items || EMPTY_ITEMS);
    const patients = useSelector(state => state.api.patient?.items || EMPTY_ITEMS);
    const requests = useSelector(state => state.api.testRequest?.items || EMPTY_ITEMS);
    const tests = useSelector(state => state.api.hisTest?.items || EMPTY_ITEMS);
    const specimens = useSelector(state => state.api.specimen?.items || EMPTY_ITEMS);
    const mappings = useSelector(state => state.api.testParameter?.items || EMPTY_ITEMS);
    const parameters = useSelector(state => state.api.hisParameter?.items || EMPTY_ITEMS);
    const units = useSelector(state => state.api.unit?.items || EMPTY_ITEMS);
    const methods = useSelector(state => state.api.method?.items || EMPTY_ITEMS);
    const parameterRanges = useSelector(state => state.api.parameterRange?.items || EMPTY_ITEMS);
    const existingResults = useSelector(state => state.api.testResult?.items || EMPTY_ITEMS);
    const resultDetails = useSelector(state => state.api.testResultDetail?.items || EMPTY_ITEMS);
    const [values, setValues] = useState({});
    const [createdResultId, setCreatedResultId] = useState("");
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    const [saveMessage, setSaveMessage] = useState("");

    useEffect(() => {
        ["sample", "patient", "testRequest", "hisTest", "specimen", "testParameter", "hisParameter", "unit", "method", "parameterRange", "testResult", "testResultDetail"]
            .forEach(module => dispatch(getData({ module, options: ALL_RECORDS_OPTIONS })));
    }, [dispatch]);

    useEffect(() => {
        setValues({});
        setCreatedResultId("");
        setSaveError("");
        setSaveMessage("");
    }, [id]);

    const sample = samples.find(item => item.id === id);
    const patient = patients.find(item => item.id === sample?.patientId);
    const request = requests.find(item => item.id === (sample?.testRequestId || sample?.requestId));
    const testId = sample?.testId || sample?.lisTestId || request?.lisTestId || request?.testId;
    const test = tests.find(item => item.id === testId);
    const specimenName = getSampleSpecimenName(sample, request, test, specimens);
    const testMappings = useMemo(() => mappings
        .filter(item => item.isActive !== false && item.isActive !== "No")
        .filter(item => !testId || !item.testId || item.testId === testId)
        .sort((a, b) => Number(a.sequence || 0) - Number(b.sequence || 0)), [mappings, testId]);

    const existingResult = existingResults.find(item =>
        item.sampleId === id
        || (sample?.sampleNo && item.sampleNo === sample.sampleNo)
        || ((sample?.testRequestId || sample?.requestId) && item.testRequestId === (sample.testRequestId || sample.requestId))
    );

    useEffect(() => {
        if (!resultDetails.length && !testMappings.length) return;
        setValues(current => {
            const next = { ...current };
            testMappings.forEach((mapping, index) => {
                const parameter = parameters.find(item => item.id === mapping.parameterId);
                const detail = resultDetails.find(item =>
                    item.testResultId === existingResult?.id
                    && (item.parameterCode === parameter?.hisParamCode || item.parameterName === parameter?.hisParamDescription)
                );
                const key = mapping.parameterId || mapping.id || String(index);
                if (next[key] === undefined) next[key] = detail?.result ?? "";
            });
            return next;
        });
    }, [existingResult?.id, parameters, resultDetails, testMappings]);

    const saveResults = async event => {
        event.preventDefault();
        setSaving(true);
        setSaveError("");
        setSaveMessage("");
        try {
            if (!sample) {
                throw new Error("The sample is not loaded yet. Please try again.");
            }
            if (!testMappings.length) {
                throw new Error("No test parameters are mapped for this test.");
            }
            const patientId = sample.patientId || patient?.id;
            if (!patientId) {
                throw new Error("This sample is missing its patient.");
            }

            const testRequestId = request?.id || sample.testRequestId || sample.requestId;
            const resultData = Object.fromEntries(Object.entries({
                sampleId: id,
                sampleNo: sample.sampleNo,
                barcode: sample.barcode,
                patientId,
                patientName: patient?.name || sample.patientName,
                ageGender: patient
                    ? `${patient.age || "—"} / ${patient.gender || "—"}`
                    : sample.ageGender,
                testRequestId,
                hisTestCode: request?.hisTestCode || sample.hisTestCode,
                hisTestName: request?.hisTestName || sample.hisTestName || sample.lisTestName,
                testName: sample.testName || request?.hisTestName || sample.hisTestName || sample.lisTestName,
                lisTestCode: sample.lisTestCode,
                specimenCode: sample.specimenCode || request?.specimenCode,
                specimenName: specimenName || sample.specimenName || request?.specimenName,
                resultDate: new Date().toISOString(),
                sampleCollectionDate: sample.sampleCollectionDate,
                sampleReceivedDate: sample.sampleReceivedDate,
            }).filter(([, value]) => value !== undefined && value !== null && value !== ""));

            let testResultId = existingResult?.id || createdResultId;
            if (!testResultId) {
                const result = await dispatch(addData({
                    module: "testResult",
                    data: { ...resultData, status: "Draft" },
                })).unwrap();
                testResultId = result.data;
                if (!testResultId) {
                    throw new Error("The test result record was not created.");
                }
                setCreatedResultId(testResultId);
            }

            const detailsResponse = await dispatch(getData({
                module: "testResultDetail",
                options: ALL_RECORDS_OPTIONS,
            })).unwrap();
            const currentDetails = detailsResponse.data.items;
            await Promise.all(testMappings.map(async (mapping, index) => {
                const parameter = parameters.find(item => item.id === mapping.parameterId);
                const key = mapping.parameterId || mapping.id || String(index);
                const range = getParameterRange(parameter, parameterRanges, patient || sample);
                const { status: resultStatus } = getResultFlag(values[key], range);
                const payload = {
                    testResultId,
                    parameterCode: parameter?.hisParamCode || "",
                    parameterName: parameter?.hisParamDescription || parameter?.name || "",
                    result: values[key] ?? "",
                    unit: units.find(item => item.id === parameter?.unitId)?.name || parameter?.unit || "",
                    referenceRange: getReferenceRangeLabel(range),
                    status: resultStatus,
                };
                const detail = currentDetails.find(item => item.testResultId === testResultId
                    && (item.parameterCode === payload.parameterCode || item.parameterName === payload.parameterName));
                if (detail?.id) {
                    await dispatch(editData({ module: "testResultDetail", data: { ...detail, ...payload } })).unwrap();
                } else {
                    await dispatch(addData({ module: "testResultDetail", data: payload })).unwrap();
                }
            }));

            await dispatch(editData({
                module: "testResult",
                data: {
                    ...(existingResult || {}),
                    ...resultData,
                    id: testResultId,
                    status: "ReportGenerated",
                    reviewedBy: "",
                    reviewDate: "",
                    authorizedBy: "",
                    authorizationDate: "",
                },
            })).unwrap();
            await dispatch(editData({
                module: "sample",
                data: {
                    ...sample,
                    status: "ReportGenerated",
                    receivingStatus: "Received",
                    ...(sample.sampleReceivedDate ? { sampleReceivedDate: sample.sampleReceivedDate } : {}),
                },
            })).unwrap();

            await Promise.all(["testResult", "testResultDetail"].map(module =>
                dispatch(getData({ module, options: ALL_RECORDS_OPTIONS })).unwrap()
            ));
            await dispatch(getData({ module: "sample", options: ALL_RECORDS_OPTIONS })).unwrap();
            navigate(`/technicianapprovals/${testResultId}`);
        } catch (error) {
            setSaveError(error.message || "Unable to save results.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <div className="app-page-title"><div className="page-title-heading">Lab Result Entry</div></div>
            <div className="main-card mb-3 card">
                <div className="card-body">
                    <Form onSubmit={saveResults}>
                        {saveError && <Alert variant="danger">{saveError}</Alert>}
                        {saveMessage && <Alert variant="success">{saveMessage}</Alert>}
                        <section className="border rounded p-3 mb-4">
                            <h4 className="mb-3">Patient Information</h4>
                            <div className="row">
                                <DetailValue label="Sample No." value={sample?.sampleNo} />
                                <DetailValue label="Barcode" value={sample?.barcode} />
                                <DetailValue label="Patient ID" value={patient?.hisPatientId || sample?.patientId} />
                                <DetailValue label="Patient Name" value={patient?.name || sample?.patientName} />
                                <DetailValue label="Age / Gender" value={patient ? `${patient.age || "—"} / ${patient.gender || "—"}` : sample?.ageGender} />
                                <DetailValue label="Test Name" value={request?.hisTestName || sample?.hisTestName || request?.hisTestCode || sample?.lisTestName} />
                                <DetailValue label="Specimen" value={specimenName} />
                                <DetailValue label="Collection Date" value={sample?.sampleCollectionDate} />
                            </div>
                        </section>
                        <section className="border rounded p-3 mb-4">
                            <h4 className="mb-3">Test Parameters</h4>
                            <Table responsive bordered>
                                <thead><tr><th>Parameter Code</th><th>Parameter Name</th><th>Result Value</th><th>Unit</th><th>Reference Range</th><th>Flag</th><th>Method</th></tr></thead>
                                <tbody>
                                    {testMappings.map((mapping, index) => {
                                        const parameter = parameters.find(item => item.id === mapping.parameterId);
                                        const key = mapping.parameterId || mapping.id || String(index);
                                        const range = getParameterRange(parameter, parameterRanges, patient || sample);
                                        const { status: resultStatus } = getResultFlag(values[key], range);
                                        return (
                                            <tr key={key}><td>{parameter?.hisParamCode || "—"}</td><td>{parameter?.hisParamDescription || parameter?.name || "—"}</td>
                                                <td><Form.Control aria-label={`Result for ${parameter?.hisParamDescription || parameter?.hisParamCode || "parameter"}`} value={values[key] ?? ""} onChange={event => setValues(current => ({ ...current, [key]: event.target.value }))} /></td>
                                                <td>{units.find(item => item.id === parameter?.unitId)?.name || parameter?.unit || "—"}</td>
                                                <td>{getReferenceRangeLabel(range) || "—"}</td><td>{resultStatus ? <ResultStatusBadge status={resultStatus} /> : <Badge bg="primary">New</Badge>}</td>
                                                <td>{methods.find(item => item.id === parameter?.methodId)?.name || parameter?.method || "—"}</td>
                                            </tr>
                                        );
                                    })}
                                    {!testMappings.length && <tr><td colSpan="7" className="text-center text-muted">No test parameters are mapped for this test.</td></tr>}
                                </tbody>
                            </Table>
                        </section>
                        <div className="d-flex gap-2 mt-3"><Button type="submit" variant="primary" disabled={saving}>{saving ? "Saving..." : "Save Results"}</Button><Button as={Link} to="/samples" variant="outline-secondary">Cancel</Button></div>
                    </Form>
                </div>
            </div>
        </>
    );
};

export const LISWorkflowRoutes = [
    ...Object.keys(workflowPages)
        .filter(path => !radiologyPaths.includes(path))
        .map(path => ({ path, element: <LISWorkflowPage /> })),
    ...radiologyPaths.map(path => ({ path, element: <LISRadiologyPage /> })),
    ...[
        "/technicianapprovals/:id",
        "/technician-samples/:id",
        "/doctor-samples/:id",
        "/approved-samples/:id",
        "/rejected-samples/:id",
        "/quality-controls/:id",
        "/edit-test-results/:id",
    ].map(path => ({ path, element: <LISResultDetailPage /> })),
];
