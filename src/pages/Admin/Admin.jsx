import "./Admin.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Header } from "../../sections/index.js";
import Spinner from "../../components/Spinner/Spinner";
import { useAuth } from "../../contexts/AuthContext";
import { confirmDialog } from "../../sweetAlert2/Helper.js";

const AdminPage = () => {
    const { user } = useAuth();
    const [users, setUsers] = useState([]);
    const [loadingUsers, setLoadingUsers] = useState(true);
    const [pageError, setPageError] = useState("");
    const [actionError, setActionError] = useState("");
    const [mutatingEmail, setMutatingEmail] = useState("");
    const [addDialogOpen, setAddDialogOpen] = useState(false);
    const [newUserEmail, setNewUserEmail] = useState("");
    const [addError, setAddError] = useState("");
    const [addSubmitting, setAddSubmitting] = useState(false);

    const apiBaseUrl = useMemo(() => {
        const base = import.meta.env.VITE_API_URL || "http://localhost:8080";
        return base.replace(/\/$/, "");
    }, []);

    const apiRequest = useCallback(
        async (path, { method = "GET", body } = {}) => {
            if (!user) {
                throw new Error("You must be signed in to perform this action.");
            }
            const token = await user.getIdToken();
            const headers = {
                Authorization: `Bearer ${token}`,
            };
            const options = { method, headers };
            if (body) {
                headers["Content-Type"] = "application/json";
                options.body = JSON.stringify(body);
            }
            const response = await fetch(`${apiBaseUrl}${path}`, options);
            let data = null;
            try {
                data = await response.json();
            } catch {
                data = null;
            }

            if (!response.ok) {
                const message = data?.msg || data?.message || "Request failed.";
                throw new Error(message);
            }
            return data;
        },
        [apiBaseUrl, user]
    );

    const loadUsers = useCallback(async () => {
        setLoadingUsers(true);
        setPageError("");
        setActionError("");
        try {
            const result = await apiRequest("/v1/admin/list_users");
            const payload = Array.isArray(result?.payload) ? result.payload : [];
            const sorted = payload.slice().sort((a, b) => {
                const emailA = (a.email || "").toLowerCase();
                const emailB = (b.email || "").toLowerCase();
                return emailA.localeCompare(emailB);
            });
            setUsers(sorted);
        } catch (err) {
            setUsers([]);
            setPageError(err.message || "Unable to load users right now.");
        } finally {
            setLoadingUsers(false);
        }
    }, [apiRequest]);

    useEffect(() => {
        if (!user) return;
        loadUsers();
    }, [user, loadUsers]);

    const openAddDialog = () => {
        setNewUserEmail("");
        setAddError("");
        setAddDialogOpen(true);
    };

    const closeAddDialog = () => {
        setAddDialogOpen(false);
        setNewUserEmail("");
        setAddError("");
    };

    const validateEmail = (value) => {
        const trimmed = value.trim().toLowerCase();
        if (!trimmed) {
            return "Email is required.";
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmed)) {
            return "Enter a valid email address.";
        }
        const alreadyExists = users.some(
            (existing) => (existing.email || "").toLowerCase() === trimmed
        );
        if (alreadyExists) {
            return "This email already exists in the user list.";
        }
        return null;
    };

    const handleAddUser = async (event) => {
        event.preventDefault();
        setAddError("");
        const error = validateEmail(newUserEmail);
        if (error) {
            setAddError(error);
            return;
        }

        const email = newUserEmail.trim().toLowerCase();
        const confirmed = await confirmDialog({
            title: "Create new user?",
            text: `An invite will be created for ${email}. Continue?`,
            confirmButtonText: "Create User",
        });
        if (!confirmed) return;

        setAddSubmitting(true);
        try {
            await apiRequest("/v1/admin/create_user", {
                method: "POST",
                body: { email },
            });
            closeAddDialog();
            await loadUsers();
        } catch (err) {
            setAddError(err.message || "Unable to create user right now.");
        } finally {
            setAddSubmitting(false);
        }
    };

    const handleRoleChange = async (targetUser, makeAdmin) => {
        if (!targetUser?.email || !user?.email) return;
        if (targetUser.email.toLowerCase() === user.email.toLowerCase()) return;

        const actionLabel = makeAdmin ? "Promote to Admin" : "Demote to Receptionist";
        const confirmed = await confirmDialog({
            title: actionLabel,
            text: `${actionLabel} for ${targetUser.email}?`,
            confirmButtonText: makeAdmin ? "Promote" : "Demote",
        });
        if (!confirmed) return;

        setMutatingEmail(targetUser.email);
        setActionError("");
        try {
            await apiRequest(makeAdmin ? "/v1/admin/promote_user" : "/v1/admin/demote_user", {
                method: "POST",
                body: { email: targetUser.email },
            });
            await loadUsers();
        } catch (err) {
            setActionError(err.message || `Unable to ${makeAdmin ? "promote" : "demote"} this user.`);
        } finally {
            setMutatingEmail("");
        }
    };

    const handleDeleteUser = async (targetUser) => {
        if (!targetUser?.email || !user?.email) return;
        if (targetUser.email.toLowerCase() === user.email.toLowerCase()) return;

        const confirmed = await confirmDialog({
            title: "Delete user?",
            text: `This will permanently delete ${targetUser.email}.`,
            confirmButtonText: "Delete User",
        });
        if (!confirmed) return;

        setMutatingEmail(targetUser.email);
        setActionError("");
        try {
            await apiRequest("/v1/admin/delete_user", {
                method: "POST",
                body: { email: targetUser.email },
            });
            await loadUsers();
        } catch (err) {
            setActionError(err.message || "Unable to delete user right now.");
        } finally {
            setMutatingEmail("");
        }
    };

    const formatTimestamp = (ts) => {
        if (!ts) return "—";
        try {
            const date = new Date(Number(ts));
            if (Number.isNaN(date.getTime())) return "—";
            return date.toLocaleString();
        } catch {
            return "—";
        }
    };

    const currentUserEmail = (user?.email || "").toLowerCase();

    const renderActions = (entry) => {
        const entryEmail = (entry.email || "").toLowerCase();
        const isCurrent = entryEmail === currentUserEmail;
        const isAdmin = entry?.customClaims?.admin === true;
        const busy = mutatingEmail === entry.email;

        if (isCurrent) {
            return <span className="admin-actions__self">This is you</span>;
        }

        return (
            <div className="admin-actions">
                <button
                    className="btn btn-gray"
                    onClick={() => handleRoleChange(entry, !isAdmin)}
                    disabled={busy}
                >
                    {busy ? "Working..." : isAdmin ? "Change role to receptionist" : "Change role to admin"}
                </button>
                <button
                    className="btn btn-red"
                    onClick={() => handleDeleteUser(entry)}
                    disabled={busy}
                >
                    {busy ? "Working..." : "Delete user"}
                </button>
            </div>
        );
    };

    return (
        <>
            <Header name="Admin" />
            <main className="admin-page">
                <section className="admin-toolbar">
                    <div>
                        <h2>User directory</h2>
                        <p>Manage roles, invitations, and access for your locker network.</p>
                    </div>
                    <button className="btn btn-blue" onClick={openAddDialog}>
                        + Add user
                    </button>
                </section>

                {pageError && <div className="admin-alert admin-alert--error">{pageError}</div>}
                {actionError && <div className="admin-alert admin-alert--warn">{actionError}</div>}

                <section className="admin-card">
                    {loadingUsers ? (
                        <div className="admin-loader">
                            <Spinner size={56} />
                        </div>
                    ) : users.length === 0 ? (
                        <div className="admin-empty">No users found. Add one to get started.</div>
                    ) : (
                        <div className="admin-table-wrap">
                            <table className="admin-table">
                                <thead>
                                    <tr>
                                        <th>Email</th>
                                        <th>Role</th>
                                        <th>Last active</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {users.map((entry) => {
                                        const isAdmin = entry?.customClaims?.admin === true;
                                        return (
                                            <tr key={entry.uid}>
                                                <td>
                                                    <div className="admin-user">
                                                        <span className="admin-user__email">{entry.email || "(no email)"}</span>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span className={`role-chip ${isAdmin ? "role-chip--admin" : "role-chip--reception"}`}>
                                                        {isAdmin ? "Admin" : "Receptionist"}
                                                    </span>
                                                </td>
                                                <td>{formatTimestamp(entry?.userMetadata?.lastSignInTimestamp)}</td>
                                                <td>{entry.disabled ? "Disabled" : "Active"}</td>
                                                <td>{renderActions(entry)}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </main>

            {addDialogOpen && (
                <div className="admin-modal" role="dialog" aria-modal="true">
                    <div className="admin-modal__card">
                        <h3>Add a new user</h3>
                        <p>Send an invitation by adding their email. Duplicates are blocked.</p>
                        <form onSubmit={handleAddUser}>
                            <label htmlFor="admin-new-email">User email</label>
                            <input
                                id="admin-new-email"
                                type="email"
                                value={newUserEmail}
                                onChange={(e) => setNewUserEmail(e.target.value)}
                                placeholder="name@example.com"
                                disabled={addSubmitting}
                            />
                            {addError && <span className="admin-error">{addError}</span>}
                            <div className="admin-modal__actions">
                                <button type="button" className="btn btn-gray" onClick={closeAddDialog} disabled={addSubmitting}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-blue" disabled={addSubmitting}>
                                    {addSubmitting ? "Creating..." : "Create user"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
};

export default AdminPage;
