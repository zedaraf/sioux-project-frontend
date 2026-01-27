import "./Home.css";
import { useEffect, useState } from "react";
import { Header } from "../../sections/index.js";
import { FirestorePaths } from "../../constants/firestoreCollections";
import { useFirestoreFetch } from "../../hooks/useFetchData.js";
import { MarkPackageAsCollected, fetchStationsByIds } from "../../service/ExpiredPackageService.js";

const Home = () => {
  const [newData, setNewData] = useState([]);

  const filters = [
    { field: "status", op: "==", value: "EXPIRED" },
    // { field: "stationId", op: "in", value: ["0HHD3J3wUFlxHPWb9b4l", "2"] },
  ];

  const { data, setData, loading, error, refetch } = useFirestoreFetch({
    pathFn: FirestorePaths.packages,
    sortField: "createdAt",
    filters: filters,
  });

useEffect(() => {
  const fetchStationNames = async () => {
    if (!data) return;

    const stationIds = [...new Set(data.map(pkg => pkg.stationId))];
    const stationsMap = await fetchStationsByIds(stationIds);

    const packagesWithStationName = data.map(pkg => ({
      ...pkg,
      stationName: stationsMap[pkg.stationId] || "Unknown",
    }));

    setNewData(packagesWithStationName);
  };

  fetchStationNames();
}, [data]);


  const markAsCollected = async (e, id) => {
    const result = await MarkPackageAsCollected(e, id);
    result && refetch();
  };

  return (
    <>
      <Header name="Expired Packages" />

      <div className="station-container">
        <div className="station-table-container">
          <table className="station-table">
            <thead>
              <tr>
                <th>Station</th>
                <th>Locker</th>
                <th>Expired at</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {newData && newData.length > 0 ? (
                newData.map((d) => (
                  <tr key={d.id}>
                    <td>{d.stationName}</td>
                    <td>{d.lockerNumber}</td>
                    <td>{d.expiresAt.toDate().toLocaleDateString()}</td>
                    <td>
                      <button
                        className="station-button"
                        onClick={(e) => markAsCollected(e, d.id)}
                      >
                        Open and mark as collected
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4">
                    <center>
                      No Expired Packages found come back tomorrow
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
