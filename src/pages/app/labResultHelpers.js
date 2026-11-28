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
