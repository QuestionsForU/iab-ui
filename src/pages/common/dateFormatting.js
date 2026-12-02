const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2}[T ]/;

const parseDate = value => {
    if (value instanceof Date) {
        return value;
    }
    if (value && typeof value.toDate === "function") {
        return value.toDate();
    }
    if (typeof value !== "string") {
        return null;
    }

    const dateOnly = value.match(DATE_ONLY_PATTERN);
    if (dateOnly) {
        return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    }
    return DATE_TIME_PATTERN.test(value) ? new Date(value) : null;
};

const twoDigits = value => String(value).padStart(2, "0");

export const formatDate = value => {
    const date = parseDate(value);
    if (!date || Number.isNaN(date.getTime())) {
        return value;
    }
    return `${twoDigits(date.getDate())}/${twoDigits(date.getMonth() + 1)}/${date.getFullYear()}`;
};

export const formatDateTime = value => {
    const date = parseDate(value);
    if (!date || Number.isNaN(date.getTime())) {
        return value;
    }
    const hours = date.getHours();
    return `${formatDate(date)} ${twoDigits(hours % 12 || 12)}:${twoDigits(date.getMinutes())} ${hours < 12 ? "AM" : "PM"}`;
};

export const formatDateValue = value => {
    if (typeof value === "string" && DATE_ONLY_PATTERN.test(value)) {
        return formatDate(value);
    }
    if (value instanceof Date || (value && typeof value.toDate === "function")) {
        return formatDateTime(value);
    }
    return typeof value === "string" && DATE_TIME_PATTERN.test(value)
        ? formatDateTime(value)
        : value;
};
