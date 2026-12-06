import React, { useState, useEffect, useRef } from 'react';
import { getData } from '../../store/api-db';
import { useDispatch, useSelector } from 'react-redux'
import { Link } from "react-router-dom";
import Pagination from 'react-bootstrap/Pagination';
import * as Icon from 'react-bootstrap-icons';
import Table from 'react-bootstrap/Table';
import { Button, Col, Row } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import IUIModuleMessage from './shared/IUIModuleMessage';
import IUILookUp from '../common/shared/IUILookUp'
import { getSampleSpecimenId } from "./listSearch";
import { formatDate, formatDateTime, formatDateValue } from "./dateFormatting";

const searchFieldsFor = (schema) => (schema?.fields || [])
    .filter(field => field.searching)
    .map(field => ({
        name: field.field,
        lookup: field.type === "lookup" && field.schema?.module ? {
            module: field.schema.module,
            displayField: field.schema.displayField,
            displayFields: field.schema.displayFields,
            valueField: field.schema.valueField || "id",
        } : undefined,
    }));

const IUIList = (props) => {
    const schema = props.schema;
    const module = schema.module;
    const modulePath = schema.routePath || `/${module}s`;
    const dataSet = useSelector((state) => state.api[module])
    const tests = useSelector((state) => state.api.hisTest?.items || []);
    const defaultPageLength = schema.pageSize ?? 10;
    const dataSetRef = useRef(dataSet);
    dataSetRef.current = dataSet;
    const [search, setSearch] = useState(useSelector((state) => state.api[module])?.options?.search);
    const loggedInUser = useSelector((state) => state.api.loggedInUser)
    const [privileges, setPrivileges] = useState({});
    const dispatch = useDispatch();
    const navigate = useNavigate();

    useEffect(() => {
        const options = dataSetRef.current?.options;
        const persistedPageSize = options?.recordPerPage ?? defaultPageLength;
        const pageOptions = {
            ...options,
            currentPage: 1,
            recordPerPage: persistedPageSize,
            filters: schema.filters || null,
            ...(module === "sample" ? {
                search: "",
                searchCondition: null,
                searchMode: "contains",
                searchFields: searchFieldsFor(schema),
            } : {}),
        };
        dispatch(getData({ module: module, options: pageOptions }));
    }, [defaultPageLength, dispatch, module, schema]);

    useEffect(() => {
        if (module === "sample") {
            dispatch(getData({
                module: "hisTest",
                options: { recordPerPage: 0, search: "", searchCondition: null, searchMode: null, searchFields: null },
            }));
        }
    }, [dispatch, module]);

    useEffect(() => {
        const modulePrivileges = loggedInUser?.privileges?.filter(p => p.module === module)?.map(p => p.name);
        if (modulePrivileges) {
            let access = {};
            modulePrivileges.forEach(p => {
                access = { ...access, ...{ [p]: true } }
            })
            setPrivileges(access)
        }
    }, [loggedInUser, module]);

    const canAdd = Object.keys(privileges).length === 0 || privileges?.add === true;
    const canEdit = Object.keys(privileges).length === 0 || privileges?.edit === true;

    const pageChanges = async (e) => {
        e.preventDefault();
        const pageOptions = {
            currentPage: e.target.text
        }
        dispatch(getData({ module: module, options: pageOptions }));
    };

    const handleShowMore = async (e) => {
        e.preventDefault();
        const nextPageSize = (dataSet?.options?.recordPerPage ?? defaultPageLength) + (schema.showMoreStep ?? 10);
        const pageOptions = {
            currentPage: 1,
            recordPerPage: nextPageSize,
        }
        dispatch(getData({ module: module, options: pageOptions }));
    };

    const sortData = async (e, field) => {
        e.preventDefault();
        const currentDirection = dataSet?.options?.sortDirection;
        const isDescending = currentDirection === "desc" || currentDirection === false;
        const sortOptions = {
            sortColumnName: field,
            sortDirection: isDescending,
        }

        dispatch(getData({ module: module, options: sortOptions }));
    }

    const handleSearchChange = async (e) => {
        setSearch(e.target.value);
    }

    const handleSearch = async (e) => {
        e.preventDefault();
        if (schema.searchMode === "contains") {
            dispatch(getData({
                module: module,
                options: {
                    currentPage: 1,
                    search: search || "",
                    searchMode: "contains",
                    searchFields: searchFieldsFor(schema),
                    searchCondition: null,
                },
            }));
            return;
        }
        if (search) {
            const searchFields = schema.fields
                .filter(fld => fld.searching)
                .map(fld => ({ name: fld.field, value: search, operator: 'likelihood' }));


            for (let i = 1; i < searchFields.length; i++) {
                searchFields[i] = { ...searchFields[i], or: searchFields[i - 1] }
            }

            let condition = searchFields[searchFields.length - 1];

            const searchOptions = {
                currentPage: 1,
                search: search,
                searchCondition: condition
            }
            dispatch(getData({ module: module, options: searchOptions }));
        }
        else {
            const searchOptions = {
                currentPage: 1,
                search: search,
                searchCondition: null
            }
            dispatch(getData({ module: module, options: searchOptions }));
        }
    };

    const formatListValue = (fld, item) => {
        if (module === "saleInvoice" && fld.field === "netAmount") {
            const amount = Number(item.netAmount);
            return Number.isFinite(amount) ? `₹${amount.toFixed(2)}` : "—";
        }
        if (module === "saleInvoice" && fld.field === "invoiceStatus") {
            return ["Draft", "Confirmed", "Cancelled"][Number(item.invoiceStatus)]
                || item.invoiceStatus
                || "—";
        }
        if (module === "saleInvoice" && fld.field === "paymentStatus") {
            return ["Unpaid", "Partially Paid", "Paid"][Number(item.paymentStatus)]
                || item.paymentStatus
                || "—";
        }
        return formatDateValue(item[fld.field]);
    };

    return (
        <>
            <div className="app-page-title">
                <div className="page-title-heading"> {schema?.title}</div>

            </div>
            <div className="tab-content">
                <div className="tabs-animation">
                    <div className="row">
                        <div className="col-md-12">
                            <div className="main-card mb-3 card">
                                <div className="card-body">
                                    <Row>
                                        <Col md={8} className='mb-3'>
                                            {schema.adding && canAdd &&
                                                <Button
                                                    variant="contained"
                                                    className="btn-wide btn-pill btn-shadow btn-hover-shine btn btn-primary btn-sm"
                                                    onClick={() => navigate(`${modulePath}/add`)}
                                                >
                                                    Add New
                                                </Button>
                                            }
                                            <IUIModuleMessage schema={props.schema} />
                                        </Col>
                                        <Col md={4}>
                                            {schema.searching &&
                                                <div className="input-group mb-2 justify-content-end " data-mdb-input-init>

                                                    <input className="form-control"
                                                        type="text"
                                                        placeholder="Search"
                                                        id="search"
                                                        value={search}
                                                        onChange={handleSearchChange}
                                                    />

                                                    <button
                                                        type="submit"
                                                        onClick={handleSearch}
                                                        className="btn btn-primary" data-mdb-ripple-init
                                                    >
                                                        Search
                                                    </button>
                                                </div>
                                            }
                                        </Col>
                                    </Row >
                                    <Row>
                                        <Col>
                                            <Table responsive>
                                                <thead>
                                                    <tr>
                                                        {schema?.editing &&
                                                            <th>
                                                                <button type="submit" className="btn btn-link text-white p-0">#</button>
                                                            </th>
                                                        }
                                                        {schema?.fields?.map((fld, f) => (
                                                            <th
                                                                key={f}
                                                                className={fld.hiddenOnMobile ? 'd-none d-md-table-cell' : ''}
                                                            >
                                                                {fld.sorting &&
                                                                    <button
                                                                        type="submit"
                                                                        className="btn btn-link text-white p-0"
                                                                        onClick={(e) => sortData(e, fld.field)}
                                                                    >
                                                                        {dataSet?.options && fld.field === dataSet?.options.sortColumnName && dataSet?.options?.sortDirection ? <Icon.SortUp /> : <Icon.SortDown />} {dataSet?.options?.sortDirection}
                                                                        {fld.text}
                                                                    </button>
                                                                }
                                                                {!fld.sorting &&
                                                                    <button
                                                                        type="submit"
                                                                        className="btn btn-link text-white p-0"
                                                                    >
                                                                        {fld.text}
                                                                    </button>}
                                                            </th>
                                                        ))}
                                                        {schema?.actionColumn && <th>{schema.actionColumn.label}</th>}
                                                        {module === "reportTemplateConfiguration" && <th>Designer</th>}
                                                    </tr>
                                                </thead>
                                                {
                                                    <tbody>

                                                        {
                                                            dataSet?.items?.map((item, i) => (
                                                                <tr key={i}>
                                                                    {schema?.editing &&
                                                                        <>
                                                                            <td width={10}>
                                                                                {canEdit &&
                                                                                    <Link to={`${item.id}/edit`}><i className="fa-solid fa-pencil"></i></Link>
                                                                                }
                                                                            </td>
                                                                        </>
                                                                    }
                                                                    {schema?.fields?.map((fld, f) => (
                                                                        <td
                                                                            key={f}
                                                                            className={fld.hiddenOnMobile ? 'd-none d-md-table-cell' : ''}
                                                                        >
                                                                            {fld.type === 'link' &&
                                                                                <Link to={`${item.id}`}>
                                                                                    {fld.schema
                                                                                        ? <IUILookUp value={item[fld.field]} schema={fld.schema} readonly={true} textonly={true} />
                                                                                        : formatDateValue(item[fld.field])}
                                                                                </Link>
                                                                            }
                                                                            {(!fld.type || fld.type === 'text' || fld.type === 'number') && formatListValue(fld, item)}
                                                                            {fld.type === 'date' && formatDate(item[fld.field])}
                                                                            {fld.type === 'datetime' && formatDateTime(item[fld.field])}
                                                                            {(fld.type === 'lookup') &&
                                                                                <IUILookUp
                                                                                    value={module === "sample" && fld.field === "specimenId"
                                                                                        ? getSampleSpecimenId(item, tests)
                                                                                        : item[fld.field]}
                                                                                    schema={fld.schema}
                                                                                    readonly={true}
                                                                                    textonly={true}
                                                                                />
                                                                            }
                                                                        </td>
                                                                    ))}
                                                                    {schema?.actionColumn &&
                                                                        <td>
                                                                            <Link to={`${schema.actionColumn.path}/${item.id}`}>
                                                                                {schema.actionColumn.text}
                                                                            </Link>
                                                                        </td>
                                                                    }
                                                                    {module === "reportTemplateConfiguration" &&
                                                                        <td>
                                                                            <Link to={`${modulePath}/design/${item.id}`}>Design</Link>
                                                                        </td>
                                                                    }
                                                                </tr>
                                                            ))
                                                        }
                                                    </tbody>
                                                }
                                                {schema.paging &&
                                                    <tfoot>
                                                        <tr>
                                                            <td colSpan={schema?.fields.length}>
                                                                <div className="d-flex justify-content-between align-items-center">
                                                                    <Pagination size="sm" onClick={pageChanges}>
                                                                        {[...Array(dataSet?.totalPages)].map((e, i) => {
                                                                            return <Pagination.Item key={i}
                                                                                className="paginate_button"
                                                                                active={(`${dataSet?.options?.currentPage}` === `${i + 1}`)}
                                                                            >{i + 1}</Pagination.Item>
                                                                        })}
                                                                    </Pagination>

                                                                    {(dataSet?.totalRecords ?? 0) > (dataSet?.options?.recordPerPage ?? defaultPageLength) && (
                                                                        <Button
                                                                            variant="secondary"
                                                                            className="btn-sm"
                                                                            onClick={handleShowMore}
                                                                        >
                                                                            Show more
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            {schema?.editing &&
                                                                <td>
                                                                </td>
                                                            }
                                                        </tr>
                                                    </tfoot>

                                                }

                                            </Table>
                                        </Col>
                                    </Row>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div >
        </>

    )
}

export default IUIList;