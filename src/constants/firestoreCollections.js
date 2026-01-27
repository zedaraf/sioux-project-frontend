export class FirestoreCollections {
    static stations = "stations";
    static stationLockers = "lockers";
    static packages = "packages";
}

export class FirestorePaths {
  static stations = () => [FirestoreCollections.stations];

  static station = (stationId) => [FirestoreCollections.stations, stationId];

  static stationLockers = (stationId) => [...this.station(stationId), FirestoreCollections.stationLockers];

  static stationLocker = (stationId, lockerId) => [...this.stationLockers(stationId), lockerId];

  static packages = () => [FirestoreCollections.packages];

  static package = (packageId) => [FirestoreCollections.packages, packageId];
}
