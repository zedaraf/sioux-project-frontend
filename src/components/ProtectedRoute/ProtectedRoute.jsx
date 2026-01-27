import { Navigate, Outlet  } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import Spinner from "../Spinner/Spinner";

const ProtectedRoute = () => {
    const { user, loading } = useAuth();

    if (loading)
        return (
            <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>
                <Spinner size={64} />
            </div>
        );

    if (!user) return <Navigate to="/" replace />;

    return <Outlet />;
};

export default ProtectedRoute;
