import { isTokenExpired } from "./authProvider";

const createToken = (expiration) => {
  const payload = window.btoa(JSON.stringify({ exp: expiration }));
  return { accessToken: `header.${payload}.signature` };
};

describe("isTokenExpired", () => {
  const now = 1_000_000;

  test("accepts a token that has not expired", () => {
    expect(isTokenExpired(createToken(1_001), now)).toBe(false);
  });

  test("rejects an expired token", () => {
    expect(isTokenExpired(createToken(999), now)).toBe(true);
  });

  test("rejects tokens without a valid expiration claim", () => {
    expect(isTokenExpired({ accessToken: "not-a-jwt" }, now)).toBe(true);
    expect(isTokenExpired({}, now)).toBe(true);
  });
});
