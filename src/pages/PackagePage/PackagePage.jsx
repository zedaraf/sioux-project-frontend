import "./PackagePage.css";
import { useEffect, useState } from "react";
import { Header } from "../../sections/index.js";
import { collection, getDocs, doc, getDoc, query, where, orderBy, limit } from "firebase/firestore";
import { db } from "../../firebase";
import { fetchPreviousPackages } from "../../data/previousPackages";

const pickField = (obj, candidates) => {
  if (!obj) return undefined;
  for (const k of candidates) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
};

const fmtDate = (d) => {
  if (!d) return "-";
  if (typeof d?.toDate === "function") {
    return d.toDate().toLocaleString();
  }
  const dt = new Date(d);
  return isNaN(dt) ? "-" : dt.toLocaleString();
};

export default function CombinedPackagesPage() {
  const [activeTab, setActiveTab] = useState("current");

  const [packages, setPackages] = useState([]);
  const [stations, setStations] = useState([]);
  const [selectedStation, setSelectedStation] = useState("ALL");

  const [rows, setRows] = useState([]);
  const [loadingPrev, setLoadingPrev] = useState(false);
  const [errorPrev, setErrorPrev] = useState("");
  const [lastDoc, setLastDoc] = useState(null);

  /* -------- Fetch Stations -------- */
  useEffect(() => {
    const fetchStations = async () => {
      try {
        const snap = await getDocs(collection(db, "stations"));
        const list = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: data?.name?.trim() || d.id,
              createdOn: data?.createdOn,
            };
          })
          .sort((a, b) => {
            if (!a.createdOn) return 1;
            if (!b.createdOn) return -1;
            return a.createdOn.toDate() - b.createdOn.toDate();
          });
        setStations(list);
      } catch (err) {
        console.error("Error fetching stations:", err);
      }
    };
    fetchStations();
  }, []);

  /* -------- Fetch CURRENT packages -------- */
  useEffect(() => {
    const fetchPackages = async () => {
      try {
        const result = [];
        const stationIds =
          selectedStation === "ALL"
            ? stations.map((s) => s.id)
            : [selectedStation];

        for (const stationId of stationIds) {
          const lockersRef = collection(db, "stations", stationId, "lockers");
          const lockersSnap = await getDocs(lockersRef);
          if (lockersSnap.empty) continue;

          for (const lockerDoc of lockersSnap.docs) {
            const lockerData = lockerDoc.data() || {};
            const lockerNumber = lockerData.lockerNumber ?? "-";

            const stationName =
              (lockerData.stationId
                ? stations.find((s) => s.id === lockerData.stationId)?.name
                : stations.find((s) => s.id === stationId)?.name) ||
              stationId;

            const currentPackageId = pickField(lockerData, ["assignedPackageId"]);
            if (!currentPackageId) continue;

            const pkgRef = doc(db, "packages", currentPackageId);
            const pkgSnap = await getDoc(pkgRef);
            if (!pkgSnap.exists()) continue;

            const pkg = pkgSnap.data();
            const pkgStatus = pkg.status;

            // Current packages: alleen actieve pakketten (niet RETRIEVED/RETURNED/EXPIRED)
            if (["EXPIRED", "CANCELLED", "RETRIEVED", "RETURNED", "READY_FOR_RETURN"].includes(pkgStatus)) {
              continue;
            }

            result.push({
              id: pkgSnap.id,
              recipient: pkg.recipientName || "-",
              created: fmtDate(pkg.createdAt),
              expires: fmtDate(pkg.expiresAt),
              locker: lockerNumber,
              station: stationName,
              status: pkgStatus,
            });
          }
        }

        setPackages(result);
      } catch (err) {
        console.error("Error fetching current packages:", err);
      }
    };

    if (stations.length > 0) fetchPackages();
  }, [stations, selectedStation]);

  /* -------- Previous packages -------- */
  async function loadMorePrev(first = false) {
    if (loadingPrev) return;
    setLoadingPrev(true);

    try {
      // 1️⃣ fetch normale previous packages via bestaande functie
      const res = await fetchPreviousPackages(first ? null : lastDoc);
      const mapped = res.packages.map((pkg) => {
        let stationName = pkg.station || pkg.stationName || "-";
        if (stationName === "-" && pkg.stationId) {
          stationName =
            stations.find((s) => s.id === pkg.stationId)?.name || pkg.stationId;
        }
        return {
          id: pkg.id,
          recipient: pkg.recipientName || "-",
          created: fmtDate(pkg.createdAt),
          expires: fmtDate(pkg.expiresAt),
          locker: pkg.lockerNumber || "-",
          station: stationName,
          status: pkg.status || "-",
        };
      });

      // 2️⃣ fetch alle READY_FOR_RETURN pakketten
const returnQuery = query(
  collection(db, "packages"),
  where("status", "==", "READY_FOR_RETURN")
);

const returnSnap = await getDocs(returnQuery);
console.log("READY_FOR_RETURN pakketten:", returnSnap.size);

const readyForReturn = returnSnap.docs.map((pkgDoc) => {
  const pkg = pkgDoc.data();
  return {
    id: pkgDoc.id,
    recipient: pkg.recipientName || "-",
    created: fmtDate(pkg.createdAt),
    expires: fmtDate(pkg.expiresAt),
    locker: "-",
    station: stations.find((s) => s.id === pkg.stationId)?.name || pkg.stationId || "-",
    status: pkg.status,
  };
});

setRows(first ? [...mapped, ...readyForReturn] : [...rows, ...mapped, ...readyForReturn]);


      // 3️⃣ Combineer beide arrays
      const combined = first ? [...mapped, ...readyForReturn] : [...rows, ...mapped, ...readyForReturn];

      setRows(combined);
      setLastDoc(res.lastDoc || null);
    } catch (err) {
      console.error("Error loading previous packages:", err);
      setErrorPrev("Failed to load previous packages.");
    } finally {
      setLoadingPrev(false);
    }
  }

  useEffect(() => {
    if (activeTab === "previous" && rows.length === 0) {
      loadMorePrev(true);
    }
  }, [activeTab]);

  /* ------------------ UI ------------------ */
  return (
    <>
      <Header name="Packages" />

      <div className="combined-container">
        <div className="tabs">
          <button
            className={activeTab === "current" ? "active" : ""}
            onClick={() => setActiveTab("current")}
          >
            Current Packages
          </button>

          <button
            className={activeTab === "previous" ? "active" : ""}
            onClick={() => setActiveTab("previous")}
          >
            Previous Packages
          </button>
        </div>

        <div className="filter-bar">
          <label>Select station:</label>
          <select
            value={selectedStation}
            onChange={(e) => setSelectedStation(e.target.value)}
          >
            <option value="ALL">All Stations</option>
            {stations.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <table>
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Recipient</th>
              <th>Created</th>
              <th>Expires</th>
              <th>Locker</th>
              <th>Station</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {activeTab === "current" &&
              (packages.length === 0 ? (
                <tr>
                  <td colSpan="7">No active packages</td>
                </tr>
              ) : (
                packages.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.recipient}</td>
                    <td>{p.created}</td>
                    <td>{p.expires}</td>
                    <td>{p.locker}</td>
                    <td>{p.station}</td>
                    <td>{p.status}</td>
                  </tr>
                ))
              ))}

            {activeTab === "previous" &&
              (rows.length === 0 ? (
                <tr>
                  <td colSpan="7">No previous packages</td>
                </tr>
              ) : (
                rows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.recipient}</td>
                    <td>{p.created}</td>
                    <td>{p.expires}</td>
                    <td>{p.locker}</td>
                    <td>{p.station}</td>
                    <td>{p.status}</td>
                  </tr>
                ))
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
