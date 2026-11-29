export const calculateAgeFromDateOfBirth = (dateOfBirth, referenceDate = new Date()) => {
    if (!dateOfBirth) return "";

    const birthDate = parseLocalDate(dateOfBirth);
    if (!birthDate || Number.isNaN(birthDate.getTime()) || birthDate > referenceDate) return "";

    let age = referenceDate.getFullYear() - birthDate.getFullYear();
    const beforeBirthday =
        referenceDate.getMonth() < birthDate.getMonth() ||
        (referenceDate.getMonth() === birthDate.getMonth() && referenceDate.getDate() < birthDate.getDate());

    if (beforeBirthday) age -= 1;
    return String(Math.max(0, age));
};

export const calculateDateOfBirthFromAge = (age, referenceDate = new Date()) => {
    if (age === "" || age === null || age === undefined) return "";

    const numericAge = Number(age);
    if (!Number.isInteger(numericAge) || numericAge < 0) return "";

    const year = referenceDate.getFullYear() - numericAge;
    const month = referenceDate.getMonth();
    const day = Math.min(referenceDate.getDate(), daysInMonth(year, month));

    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
};

const parseLocalDate = (value) => {
    if (typeof value !== "string") return null;
    const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})/.exec(value);
    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const date = new Date(year, month, day);

    if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return null;
    return date;
};

const daysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
