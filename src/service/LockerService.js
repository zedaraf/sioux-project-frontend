import { Request } from "../api/request";
import { alertDialog, confirmDialog } from "../sweetAlert2/Helper.js";
import { ShowLoading, HideLoading, fetchCollection } from "./SharedService.js";
import { FirestorePaths } from "../constants/firestoreCollections";
import { getDocs, collection, query, where, documentId } from "firebase/firestore";
import { db } from "../firebase";

export const CreateLocker = async (e, value) => {
  e.preventDefault();
  try {
    ShowLoading();
    await Request({ method: "POST", url: "/lockers", data: value });
    alertDialog({ title: "Success", text: "Locker added", icon: "success" });
    return true;
  } catch (err) {
    alertDialog({ text: err });
    return false;
  } finally {
    HideLoading();
  }
};

export const DeleteLocker = async (e, stationID, lockerID, lockerNumber) => {
  e.preventDefault();
  const confirmed = await confirmDialog({
    text: `Locker ${lockerNumber} will be permanently deleted.`,
  });
  if (!confirmed) return;

  try {
    ShowLoading();
    await Request({
      method: "DELETE",
      url: `/lockers/${stationID}/${lockerID}`,
    });
    alertDialog({ title: "Success", text: "Locker deleted", icon: "success" });
    return true;
  } catch (err) {
    alertDialog({ text: err });
    return false;
  } finally {
    HideLoading();
  }
};

export const GetProperties = (status) => {
  const s = status?.toLowerCase();

  if (s == "available") return { color: "green", shape: "square" };
  if (["occupied", "reserved"].includes(s))
    return { color: "red", shape: "dot" };
  return { color: "blue", shape: "dot" };
};

const inActiveAllButtons = () => {
  document
    .querySelectorAll(".filter-button")
    .forEach((btn) => btn.classList.remove("filter-button-active"));
}

export const FetchStationsLockers = async (stationID) => {
  const lockers = await fetchCollection({
    pathFn: FirestorePaths.stationLockers,
    args: [stationID],
    sortField: "lockerNumber",
  });
  const packagesMap = await fetchLockerPackages(lockers);

  inActiveAllButtons();
  if(lockers.length > 0){
    document.getElementsByClassName("filter-button")[0].classList.add("filter-button-active");
  }

  return lockers.map(l => ({ ...l, package: packagesMap[l.assignedPackageId] || null }));
};

export const FilterLockers = async (e, stationID) => {
  const filter = e.currentTarget.textContent;

  inActiveAllButtons();
  e.currentTarget.classList.add("filter-button-active");

  let filterQuery = "AVAILABLE";
  switch (true) {
    case filter.includes("Occupied"):
      filterQuery = [["lockerStatus", "in", ["OCCUPIED", "RESERVED"]]];
      break;
    case filter.includes("Available"):
      filterQuery = [["lockerStatus", "==", "AVAILABLE"]];
      break;
    default:
      filterQuery = [];
      break;
  }

  const lockers = await fetchCollection({
    pathFn: FirestorePaths.stationLockers,
    args: [stationID],
    filters: filterQuery,
    sortField: "lockerNumber",
  });
  const packagesMap = await fetchLockerPackages(lockers);
  return lockers.map(l => ({ ...l, package: packagesMap[l.assignedPackageId] || null }));
};

const fetchLockerPackages = async (lockers) => {
  const packageIds = lockers
    .map((l) => l.assignedPackageId)
    .filter(Boolean);

  if (packageIds.length === 0) return {};

  const packagesQuery = query(
    collection(db, "packages"),
    where(documentId(), "in", packageIds.slice(0, 10)) // max 10 IDs per query
  );

  const snap = await getDocs(packagesQuery);

  return snap.docs.reduce((acc, doc) => {
    acc[doc.id] = { id: doc.id, ...doc.data() };
    return acc;
  }, {});
};

