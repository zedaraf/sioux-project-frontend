import { useState, useEffect } from "react";
import {
  getDoc,
  getDocs,
  collection,
  doc,
  getCountFromServer,
  query,
  orderBy,
  where,
} from "firebase/firestore";
import { db } from "../firebase";

export const useFirestoreFetch = ({
  pathFn,
  pathArgs = [],
  subCollections = [],
  sortField = null,
  sortDirection = "asc",
  filters = [],
}) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);

    try {
      const pathArray = pathFn(...pathArgs);

      const fetchCounts = async (ref) => {
        const counts = {};
        for (const subCol of subCollections) {
          const subColRef = collection(ref, subCol);
          const countSnap = await getCountFromServer(subColRef);
          counts[`${subCol}Count`] = countSnap.data().count;
        }
        return counts;
      };

      // DOCUMENT FETCH
      if (pathArray.length % 2 === 0) {
        const docRef = doc(db, ...pathArray);
        const snap = await getDoc(docRef);

        setData(
          snap.exists()
            ? {
                id: snap.id,
                ...snap.data(),
                ...(await fetchCounts(docRef)),
              }
            : null
        );
        return;
      }

      // COLLECTION FETCH
      let colRef = collection(db, ...pathArray);

      // where-filters
      const firebaseFilters = filters.map(f =>
        where(f.field, f.op, f.value)
      );

      // sort + filters
      if (sortField && firebaseFilters.length > 0) {
        colRef = query(
          colRef,
          orderBy(sortField, sortDirection),
          ...firebaseFilters
        );
      } else if (sortField) {
        colRef = query(colRef, orderBy(sortField, sortDirection));
      } else if (firebaseFilters.length > 0) {
        colRef = query(colRef, ...firebaseFilters);
      }

      const snaps = await getDocs(colRef);

      setData(
        await Promise.all(
          snaps.docs.map(async (d) => ({
            id: d.id,
            ...d.data(),
            ...(await fetchCounts(doc(db, ...pathArray, d.id))),
          }))
        )
      );
    } catch (err) {
      console.error(err);
      setError(err);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return { data, setData, loading, error, refetch: fetchData };
};
