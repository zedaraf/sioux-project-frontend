import {
  collection,
  getDocs,
  doc,
  query,
  where,
  orderBy,
  startAfter,
} from "firebase/firestore";

import { db } from "../firebase";

export async function fetchPreviousPackages(lastDoc = null) {
  try {
    const ref = collection(db, "packages");

    let q = query(
      ref,
      where("status", "in", ["EXPIRED", "CANCELLED","RETRIEVED","RETURNED"]),
    );

    const snapshot = await getDocs(q);

    let packages = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      _ref: doc,
    }));

    packages.sort((a, b) => {
      const dateA = a.expiresAt ? new Date(a.expiresAt) : new Date(0);
      const dateB = b.expiresAt ? new Date(b.expiresAt) : new Date(0);
      return dateB - dateA;
    });

    return { packages, lastDoc: null };
  } catch (err) {
    console.error("Firestore fetch error:", err);
    return { packages: [], lastDoc: null };
  }
}
