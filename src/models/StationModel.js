export class StationModel {
    constructor({
        id,
        name,
        description,
        receptionists = [],
        lockerIds = [],
        createdOn = null,
        updatedOn = null,
        lockerCount = lockerIds?.length ?? 0,
    }) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.receptionists = receptionists;
        this.lockerIds = lockerIds;
        this.createdOn = createdOn;
        this.updatedOn = updatedOn;
        this.lockerCount = lockerCount;
    }

    static fromFirestore(docSnap) {
        const data = docSnap?.data?.() ?? docSnap;
        if (!data) {
            throw new Error("StationModel requires document data");
        }

        return new StationModel({
            id: data.id ?? docSnap.id,
            name: data.name ?? "",
            description: data.description ?? "",
            receptionists: Array.isArray(data.receptionists) ? data.receptionists : [],
            lockerIds: Array.isArray(data.lockerIds) ? data.lockerIds : [],
            createdOn: data.createdOn ?? null,
            updatedOn: data.updatedOn ?? null,
            lockerCount: data.lockerCount ?? data.lockerIds?.length ?? 0,
        });
    }

    withLockerCount(lockerCount) {
        return new StationModel({ ...this, lockerCount });
    }
}
