import { getDocs, collection, query, where, orderBy } from "firebase/firestore";
import { db } from "../firebase";

export const ShowLoading = () => {
  document.getElementById("loader").style.display = "block";
};

export const HideLoading = () => {
  document.getElementById("loader").style.display = "none";
};

export const fetchCollection = async ({
  pathFn,
  args = [],
  filters = [],
  sortField = null,
  sortDirection = "asc",
}) => {
  try {
    const pathArray = pathFn(...args); // ['stations', 'station123', 'lockers']
    const colRef = collection(db, ...pathArray);

    let q = colRef; // [["status", "==", "available"], ["type", "==", "large"]]

    // Filters
    if (filters.length > 0) {
      q = query(colRef, ...filters.map((f) => where(...f)));
    }

    // Sorteren
    if (sortField) {
      q = query(q, orderBy(sortField, sortDirection));
    }

    const querySnap = await getDocs(q);
    return querySnap.docs.map((docItem) => ({
      id: docItem.id,
      ...docItem.data(),
    }));
  } catch (e) {
    console.error(e);
    return [];
  }
};
