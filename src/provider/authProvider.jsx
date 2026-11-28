import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { clearLoggedInUser } from "../store/api-db";

const AuthContext = createContext();

const getTokenExpiration = (token) => {
  if (!token?.accessToken || token.logout) {
    return null;
  }

  try {
    const payload = token.accessToken.split(".")[1];
    if (!payload) {
      return null;
    }

    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const paddedBase64 = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const claims = JSON.parse(window.atob(paddedBase64));

    return Number.isFinite(claims.exp) ? claims.exp * 1000 : null;
  } catch {
    return null;
  }
};

export const isTokenExpired = (token, now = Date.now()) => {
  const expiration = getTokenExpiration(token);
  return expiration === null || expiration <= now;
};

const clearStoredAuth = () => {
  sessionStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
};

const readStoredToken = () => {
  const storedToken = sessionStorage.getItem("token");
  if (!storedToken) {
    return null;
  }

  try {
    const token = JSON.parse(storedToken);
    if (!isTokenExpired(token)) {
      return token;
    }
  } catch {
    // Discard malformed persisted auth data.
  }

  clearStoredAuth();
  return null;
};

const AuthProvider = ({ children }) => {
  const dispatch = useDispatch();
  const [token, setToken_] = useState(readStoredToken);
  const [isAuthInitialized, setIsAuthInitialized] = useState(false);

  const setToken = (newToken) => {
    setToken_(newToken && !isTokenExpired(newToken) ? newToken : null);
  };

  useEffect(() => {
    if (token) {
      sessionStorage.setItem("token", JSON.stringify(token));
      if (token.refreshToken) {
        localStorage.setItem("refreshToken", token.refreshToken);
      } else {
        localStorage.removeItem("refreshToken");
      }
    } else {
      clearStoredAuth();
      dispatch(clearLoggedInUser());
    }

    setIsAuthInitialized(true);
  }, [dispatch, token]);

  const contextValue = useMemo(
    () => ({
      token,
      setToken,
      isAuthInitialized,
    }),
    [token, isAuthInitialized]
  );

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => {
  return useContext(AuthContext);
};

export default AuthProvider;
