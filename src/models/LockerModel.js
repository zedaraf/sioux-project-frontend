export class LockerModel {
    constructor({
        id,
        stationId,
        lockerNumber,
        doorStatus,
        lockerStatus,
        assignedPackageId = null,
        createdOn = null,
        updatedOn = null,
    }) {
        this.id = id;
        this.stationId = stationId;
        this.lockerNumber = lockerNumber;
        this.doorStatus = doorStatus;
        this.lockerStatus = lockerStatus;
        this.assignedPackageId = assignedPackageId;
        this.createdOn = createdOn;
        this.updatedOn = updatedOn;
    }

    static fromFirestore(docSnap) {
        const data = docSnap?.data?.() ?? docSnap;
        if (!data) {
            throw new Error("LockerModel requires document data");
        }

        return new LockerModel({
            id: data.id ?? docSnap.id,
            stationId: data.stationId ?? "",
            lockerNumber: data.lockerNumber ?? null,
            doorStatus: data.doorStatus ?? "UNKNOWN",
            lockerStatus: data.lockerStatus ?? "UNKNOWN",
            assignedPackageId: data.assignedPackageId ?? null,
            createdOn: data.createdOn ?? null,
            updatedOn: data.updatedOn ?? null,
        });
    }

    get isAvailable() {
        return (this.lockerStatus ?? "").toLowerCase() === "available";
    }
}
