import "./Home.css";
import { Header } from "../../sections/index.js";
import { LinkButton } from "../../components/index";
import { FirestorePaths } from "../../constants/firestoreCollections";
import { DeleteStation } from "../../service/StationService";
import { useFirestoreFetch } from "../../hooks/useFetchData.js";
import { useAuth } from "../../contexts/AuthContext";
import { FaEdit, FaTrash } from "react-icons/fa";
import { Link } from "react-router-dom";

const Home = () => {
  const { user, isAdmin } = useAuth();

  const filters = !isAdmin && user ? [
    { field: "receptionists", op: "array-contains", value: user.uid }
  ] : [];

  const { data, loading, error, refetch } = useFirestoreFetch({
    pathFn: FirestorePaths.stations,
    subCollections: ["lockers"],
    sortField: "createdOn",
    filters: filters
  });

  const onDelete = async (e, id, lockersCount) => {
    const result = await DeleteStation(e, id, lockersCount);
    result && refetch();
  };

  return (
    <>
      <Header name="Stations" />

      <div className="station-container">
        <div className="station-table-container">
          <div className="station-mode-container">
            <LinkButton
              to="/stations/create"
              class="station-mode-btn active"
              name="Add Station"
            />
            <LinkButton
              to="/lockers/create"
              class="station-mode-btn"
              name="Add Locker"
            />
          </div>

          <table className="station-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Lockers</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data && data.length > 0 ? (
                data.map((d) => (
                  <tr key={d.id}>
                    <td>{d.name}</td>
                    <td>{`${d.description.substring(0, 20)} ......`}</td>
                    <td>{d.lockersCount}</td>
                    <td className="flex gap-2 justify-center">
                      <Link
                        to={`/stations/update/${d.id}`}
                        className="station-button flex items-center justify-center gap-2 px-3 py-2"
                        title="Update"
                      >
                        <FaEdit /> Edit
                      </Link>
                      <button
                        className="station-button flex items-center justify-center gap-2 px-3 py-2"
                        onClick={(e) => onDelete(e, d.id, d.lockersCount)}
                        title="Delete"
                      >
                        <FaTrash /> Delete
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4">
                    <center>
                      {!isAdmin && user
                        ? "You don't have access to any stations."
                        : "No Stations found"}
                    </center>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
};

export default Home;
