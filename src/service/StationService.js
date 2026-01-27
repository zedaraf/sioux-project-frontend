import { Request } from "../api/request";
import { alertDialog, confirmDialog } from "../sweetAlert2/Helper.js";
import { ShowLoading, HideLoading } from "./SharedService.js";

export const CreateStation = async (e, value) => {
  e.preventDefault();
  try {
    ShowLoading();
    await Request({ method: "POST", url: "/stations", data: value });
    alertDialog({ title: "Success", text: "Station added", icon: "success" });
    return true;
  } catch (err) {
    alertDialog({ text: err });
    return false;
  } finally {
    HideLoading();
  }
};

export const UpdateStation = async (e, id, value) => {
  e.preventDefault();
  try {
    ShowLoading();
    await Request({ method: "PUT", url: `/stations/${id}`, data: value });
    alertDialog({ title: "Success", text: "Station updated", icon: "success" });
    return true;
  } catch (err) {
    alertDialog({ text: err });
    return false;
  } finally {
    HideLoading();
  }
};

export const DeleteStation = async (e, id, lockersCount) => {
  e.preventDefault();

  const confirmed = await confirmDialog({ text: `The station will be permanently deleted along with its ${lockersCount} lockers.` });
  if (!confirmed) return;

  try {
    ShowLoading();
    await Request({ method: "DELETE", url: `/stations/${id}` });
    alertDialog({ title: "Success", text: "Station deleted", icon: "success" });
    return true;
  } catch (err) {
    alertDialog({ text: err });
    return false;
  } finally {
    HideLoading();
  }
};

export const AddReceptionist = async (stationId, uid) => {
  try {
    await Request({ method: "POST", url: `/stations/${stationId}/receptionists/${uid}` });
    return true;
  } catch (err) {
    console.error(`Failed to add receptionist ${uid}`, err);
    alertDialog({ text: `Failed to add receptionist: ${err}` });
    return false;
  }
};

export const RemoveReceptionist = async (stationId, uid) => {
  try {
    await Request({ method: "DELETE", url: `/stations/${stationId}/receptionists/${uid}` });
    return true;
  } catch (err) {
    console.error(`Failed to remove receptionist ${uid}`, err);
    alertDialog({ text: `Failed to remove receptionist: ${err}` });
    return false;
  }
};
