import { Request } from "../api/request.js";
import { alertDialog, confirmDialog } from "../sweetAlert2/Helper.js";
import { ShowLoading, HideLoading } from "./SharedService.js";
import { collection, getDocs, query, where, documentId } from "firebase/firestore";
import { db } from "../firebase";

export const MarkPackageAsCollected = async (e, id) => {
  e.preventDefault();

  const confirmed = await confirmDialog({text: "The package will be marked as collected and the locker will be opened."});
  if (!confirmed) return;

  try {
    ShowLoading();
    await Request({ method: "PUT", url: `/v1/packages/return/${id}` });
    alertDialog({ title: "Success", text: "Package marked as collected and locker opened", icon: "success" });
    return true;
  } catch (err) {
    alertDialog({ text: err });
    return false;
  } finally {
    HideLoading();
  }
};

export const fetchStationsByIds = async (stationIds) => {
  if (!stationIds.length) return {};

  const q = query(
    collection(db, "stations"),
    where(documentId(), "in", stationIds.slice(0, 10)) // max 10 per query
  );

  const snap = await getDocs(q);

  const stationsMap = {};
  snap.docs.forEach(doc => {
    stationsMap[doc.id] = doc.data().name;
  });

  return stationsMap;
};
