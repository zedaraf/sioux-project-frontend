export class PackageModel {
    constructor({
        id,
        recipientId,
        lockerId = null,
        pickupCode = null,
        pickedUpOn = null,
        createdOn,
        expiresOn,
        status,
    }) {
        this.id = id;
        this.recipientId = recipientId;
        this.lockerId = lockerId;
        this.pickupCode = pickupCode;
        this.pickedUpOn = pickedUpOn;
        this.createdOn = createdOn;
        this.expiresOn = expiresOn;
        this.status = status;
    }

    static fromFirestore(docSnap) {
        const data = docSnap?.data?.() ?? docSnap;
        if (!data) {
            throw new Error("PackageModel requires document data");
        }

        return new PackageModel({
            id: data.id ?? docSnap.id,
            recipientId: data.recipientId,
            lockerId: data.lockerId ?? null,
            pickupCode: data.pickupCode ?? null,
            pickedUpOn: data.pickedUpOn ?? null,
            createdOn: data.createdOn,
            expiresOn: data.expiresOn,
            status: data.status,
        });
    }
}
