import "./Header.css";
import { LinkButton, Loading } from "../../components/index";
import { useAuth } from "../../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { FirestorePaths } from "../../constants/firestoreCollections";
import { useFirestoreFetch } from "../../hooks/useFetchData.js";

const Header = (props) => {
  const { user, logout, roleLabel, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef();

  const filters = !isAdmin && user ? [
    { field: "receptionists", op: "array-contains", value: user.uid }
  ] : [];

  // Only fetch if user is logged in and NOT an admin (admins see everything)
  // If user is null, we don't fetch.
  // If isAdmin is true, we don't need to fetch to check access (they have access).
  const shouldFetch = user && !isAdmin;

  const { data: stations } = useFirestoreFetch({
    pathFn: FirestorePaths.stations,
    filters: shouldFetch ? filters : [],
  });

  // Admin always has access.
  // Non-admin has access if they have at least one station.
  // We default to false if fetching is needed but data is not yet loaded.
  const hasAccess = isAdmin || (stations && stations.length > 0);

  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  const handleCopyJwt = async () => {
    if (!user) {
      alert("Not logged in: no JWT available");
      return;
    }
    try {
      // Firebase User object exposes getIdToken()
      const token = await user.getIdToken();
      if (!token) {
        alert("No token available");
        return;
      }
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // fallback: try to copy a stringified user object if available
      try {
        const fallback = JSON.stringify({ uid: user?.uid, email: user?.email });
        await navigator.clipboard.writeText(fallback);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err2) {
        console.error("Failed to copy JWT", err, err2);
        alert("Failed to copy JWT. See console for details.");
      }
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // ignore for now
    }
    navigate("/", { replace: true });
  };

  useEffect(() => {
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const profileInitial = user && user.email ? user.email.charAt(0).toUpperCase() : "U";

  return (
    <nav>
      <Loading />
      <img src="/Images/icon.png" alt="Icon" />
      <div className="header-actions">
        {hasAccess && <LinkButton to="/expiredpackages" class="btn btn-gray icon" name="Expired Packages" />}
        {hasAccess && <LinkButton to="/lockers" class="btn btn-gray icon" name="Lockers" />}
        {isAdmin && <LinkButton to="/admin" class="btn btn-gray icon" name="Admin" />}
        {isAdmin && <LinkButton to="/stations" class="btn btn-gray icon" name="Stations" />}
        {hasAccess && <LinkButton to="/packages" class="btn btn-gray" name="Package" />}
        {hasAccess && <LinkButton to="/addPackage" class="btn btn-blue" name="+ Add Package" />}

        <span className={`role-pill ${isAdmin ? "admin" : "reception"}`}>{roleLabel}</span>

        <div className="profile-wrap" ref={menuRef}>
          <button
            className="btn btn-user profile-circle"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="true"
            aria-expanded={open}
          >
            {profileInitial}
          </button>

          <div className={`profile-menu ${open ? "open" : ""}`}>
            <div className="profile-item">{user ? user.email : "Guest"}</div>
            {isLocalhost && (
              <button
                className="profile-item profile-action-btn"
                onClick={handleCopyJwt}
                title="Copy JWT to clipboard"
              >
                {copied ? "Copied JWT" : "Copy JWT"}
              </button>
            )}
            <button className="profile-item profile-action-btn logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Header;
