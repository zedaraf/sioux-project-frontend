import "./Home.css";
import { useState, useMemo } from "react";
import { Header, HomeFilter } from "../../sections/index";
import { Card } from "../../components/index";
import { FirestorePaths } from "../../constants/firestoreCollections";
import {
  GetProperties,
  DeleteLocker,
  FetchStationsLockers,
  FilterLockers,
} from "../../service/LockerService";
import { useFirestoreFetch } from "../../hooks/useFetchData.js";
import { useAuth } from "../../contexts/AuthContext";
import { FaBan } from "react-icons/fa";

const Home = () => {
  const { user, isAdmin } = useAuth();
  const {
    data: stations,
    loading,
    error,
  } = useFirestoreFetch({
    pathFn: FirestorePaths.stations,
    sortField: "createdOn",
  });
  const [selectedStation, setSelectedStation] = useState();
  const [lockers, setLockers] = useState();
  const [lockerCount, setLockerCount] = useState({
    total: 0,
    available: 0,
    occupied: 0,
  });

  function updateLockersCount(data) {
    const available = data.filter(
      (locker) => locker.lockerStatus.toLowerCase() == "available"
    ).length;
    const total = data.length;
    setLockerCount({
      total,
      available,
      occupied: total - available,
    });
  }

  const handleStationChange = async (e) => {
    setSelectedStation(e.target.value);
    const result = await FetchStationsLockers(e.target.value);
    updateLockersCount(result);
    if (!result) return setLockers(null);
    setLockers(result);
  };

  const handleFilterClick = async (e) => {
    const result = await FilterLockers(e, selectedStation);
    setLockers(result);
  };

  const filteredStations = useMemo(() => {
    if (!stations) return [];
    if (isAdmin) return stations;
    if (!user) return [];
    return stations.filter(s => s.receptionists && s.receptionists.includes(user.uid));
  }, [stations, isAdmin, user]);

  const getAllStations = () => {
    return filteredStations.map((d) => (
      <option key={d.id} value={d.id}>
        {d.name}
      </option>
    ));
  };

  const onDelete = async (e, lockerId, lockerNumber) => {
    const result = await DeleteLocker(
      e,
      selectedStation,
      lockerId,
      lockerNumber
    );
    if (result) {
      const updatedLockers = lockers.filter((locker) => locker.id !== lockerId);
      setLockers(updatedLockers);
      updateLockersCount(updatedLockers);
    }
  };

  const formatRemainingTime = (expiresAt) => {
    if (!expiresAt) return null;
    const h = Math.ceil((expiresAt.toDate() - new Date()) / 36e5); // hours
    if (h <= 0) return "0h";
    const d = Math.floor(h / 24);
    const r = h % 24;
    return d ? `${d}d${r ? ` ${r}h` : ""}` : `${r}h`;
  };

  return (
    <>
      <Header name="Locker" />

      <main className="locker-home">
        {!loading && filteredStations.length === 0 ? (
          <div className="centerd-text" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', marginTop: '2rem' }}>
            <FaBan size={48} color="#ccc" />
            <p>You don't have access to any stations.</p>
          </div>
        ) : (
          <>
            <HomeFilter
              onClick={handleFilterClick}
              onInput={handleStationChange}
              options={getAllStations()}
              total={lockerCount.total}
              occupiedCount={lockerCount.occupied}
              availableCount={lockerCount.available}
            />

            <section className="card-section">
              {lockers?.map((locker, i) => (
                <Card
                  key={i}
                  id={locker.lockerNumber}
                  color={GetProperties(locker.lockerStatus).color}
                  shape={GetProperties(locker.lockerStatus).shape}
                  expiresAt={formatRemainingTime(locker.package?.expiresAt)}
                  recipientName={
                    locker.package ? locker.package.recipientName : null
                  }
                  more={(e) => onDelete(e, locker.id, locker.lockerNumber)}
                />
              ))}
            </section>

            {!selectedStation && (
              <div className="centerd-text">
                Please select a station to see its lockers
              </div>
            )}

            {lockers?.length === 0 && (
              <div className="centerd-text">
                This station does not have any lockers
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
};

export default Home;
