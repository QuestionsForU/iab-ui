import { Navigate } from "react-router-dom";
import Layout from "../Layout";
import { isTokenExpired, useAuth } from "../provider/authProvider";

export const ProtectedRoute = () => {
  const { token } = useAuth();

  if (!token || isTokenExpired(token)) {
    return <Navigate to="/login" replace />;
  }

  return <Layout />;
};
