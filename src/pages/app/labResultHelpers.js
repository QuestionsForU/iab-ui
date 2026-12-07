const numericValue = value => {
    if (value === undefined || value === null || value === "") {
        return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
};

const getPatientDemographics = patient => {
    const [ageText, genderText] = String(patient?.ageGender || "").split("/");
    return {
        age: numericValue(patient?.age) ?? numericValue(ageText?.trim()),
        gender: patient?.gender || genderText?.trim() || "",
    };
};

const ageInRangeUnits = (age, ageType) => {
    if (age === null) {
        return null;
    }
    if (ageType === "Month") {
        return age * 12;
    }
    if (ageType === "Day") {
        return age * 365;
    }
    return age;
};

export const getSampleSpecimenName = (sample, request, test, specimens) => {
    if (sample?.specimenName) {
        return sample.specimenName;
    }

    const specimenId = sample?.specimenId || test?.specimenId || request?.specimenId;
    const specimen = specimens.find(item =>
        String(item.id) === String(specimenId) || item.specimenName === specimenId
    );
    return specimen?.specimenName || request?.specimenName || test?.specimenName || "";
};

export const getResultDepartment = (result, request, sample, test, departments = []) => {
    const namedDepartment = [
        result?.departmentName,
        request?.departmentName,
        sample?.departmentName,
        test?.departmentName,
    ].find(value => value);
    if (namedDepartment) {
        return namedDepartment;
    }

    const departmentReferences = [
        result?.department,
        result?.departmentId,
        result?.departmentCode,
        request?.department,
        request?.departmentId,
        request?.departmentCode,
        sample?.department,
        sample?.departmentId,
        sample?.departmentCode,
        test?.departmentCode,
    ].filter(value => value !== undefined && value !== null && value !== "");
    const department = departments.find(item => departmentReferences.some(reference => {
        const referenceId = typeof reference === "object"
            ? reference.departmentCode || reference.id
            : reference;
        if (referenceId === undefined || referenceId === null || referenceId === "") {
            return false;
        }
        return [item.id, item.departmentCode]
            .some(departmentId => departmentId !== undefined
                && departmentId !== null
                && String(referenceId) === String(departmentId));
    }));
    if (department?.departmentName) {
        return department.departmentName;
    }

    const directDepartment = departmentReferences.find(value =>
        typeof value === "string" || typeof value === "number"
    );
    if (directDepartment) {
        return directDepartment;
    }
    const objectDepartment = departmentReferences.find(value => typeof value === "object");
    return objectDepartment?.departmentName || objectDepartment?.name || objectDepartment?.text || "";
};

export const getRejectedSampleDetails = (sample, testResult) => {
    const resultWasRejected = String(testResult?.status || "").toLowerCase() === "rejected";
    return {
        reportDate: sample?.resultDate || testResult?.resultDate,
        technician: sample?.reviewedBy || sample?.technicianName
            || testResult?.reviewedBy || testResult?.technicianName,
        rejectionReason: sample?.rejectionReason || sample?.rejectionRemarks || sample?.rejectionReasonId
            || testResult?.rejectionReason || testResult?.technicianNote,
        rejectedBy: sample?.rejectedBy || testResult?.rejectedBy
            || (resultWasRejected ? testResult?.reviewedBy : ""),
        rejectedOn: sample?.rejectedDate || sample?.rejectedOn
            || testResult?.rejectedDate || testResult?.rejectedOn
            || (resultWasRejected ? testResult?.reviewDate : ""),
    };
};

export const getParameterRange = (parameter, ranges, patient) => {
    if (!parameter?.id) {
        return null;
    }
    const matchingRanges = ranges.filter(range =>
        String(range.parameter || range.parameterId) === String(parameter?.id)
    );
    if (!matchingRanges.length) {
        return null;
    }

    const demographics = getPatientDemographics(patient);
    const genderMatches = matchingRanges.filter(range =>
        !demographics.gender || !range.gender || range.gender === "Both"
        || range.gender.toLowerCase() === demographics.gender.toLowerCase()
    );
    const candidates = genderMatches.length ? genderMatches : matchingRanges;
    const ageMatches = candidates.filter(range => {
        if (demographics.age === null) {
            return true;
        }
        const age = ageInRangeUnits(demographics.age, range.ageType);
        const minAge = numericValue(range.ageFrom);
        const maxAge = numericValue(range.ageTo);
        return (minAge === null || age >= minAge) && (maxAge === null || age <= maxAge);
    });
    const eligibleRanges = ageMatches.length ? ageMatches : candidates;

    return eligibleRanges.find(range => range.gender === demographics.gender)
        || eligibleRanges.find(range => range.gender === "Both")
        || eligibleRanges[0];
};

export const getReferenceRangeLabel = range => {
    if (!range) {
        return "";
    }
    if (range.rangeValue) {
        return range.rangeValue;
    }
    const min = numericValue(range.minValue);
    const max = numericValue(range.maxValue);
    if (min !== null && max !== null) {
        return `${min} - ${max}`;
    }
    if (min !== null) {
        return `>= ${min}`;
    }
    if (max !== null) {
        return `<= ${max}`;
    }
    return "";
};

export const getResultFlag = (value, range) => {
    const result = numericValue(value);
    const min = numericValue(range?.minValue);
    const max = numericValue(range?.maxValue);
    if (result === null || (min === null && max === null)) {
        return { flag: "—", status: "" };
    }
    if (min !== null && result < min) {
        return { flag: "L", status: "Abnormal" };
    }
    if (max !== null && result > max) {
        return { flag: "H", status: "Abnormal" };
    }
    return { flag: "—", status: "Normal" };
};
