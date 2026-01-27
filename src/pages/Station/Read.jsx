import "./StationForm.css";
import { Header } from "../../sections/index.js";
import { useParams } from "react-router-dom";
import {
  CenteredContainer,
  InputField,
  TextareaField,
  LinkButton,
} from "../../components/index";
import { FirestorePaths } from "../../constants/firestoreCollections";
import { useFirestoreFetch } from "../../hooks/useFetchData.js";

const Read = () => {
  const { id } = useParams();

  const { data, loading, error } = useFirestoreFetch({
    pathFn: FirestorePaths.station,
    subCollections: ["lockers"],
    pathArgs: [id],
  });

  return (
    <>
      <Header name="Read Station" />

      <CenteredContainer>
        {data ? (
          <form>
            <InputField
              label="Name"
              labelClass="station-form-label"
              type="text"
              name="name"
              id="name"
              value={data.name}
              className="station-form-element station-form-input cursor-not-allowed"
              placeholder="The name of the station"
              readOnly
            />

            <TextareaField
              label="Description"
              labelClass="station-form-label"
              name="description"
              id="description"
              className="station-form-element station-form-textarea cursor-not-allowed"
              rows="5"
              value={data.description}
              placeholder="The description of the new station"
              readOnly
            />

            <InputField
              label="Number of lockers"
              labelClass="station-form-label"
              type="number"
              name="lockers"
              id="lockers"
              value={data.lockersCount}
              className="station-form-element station-form-input cursor-not-allowed"
              placeholder="The number of lockers in this station"
              readOnly
            />

            <LinkButton
              to={`/stations/update/${id}`}
              class="station-form-element station-form-button"
              name="Edit"
            />
          </form>
        ) : (
          <center>No station found with this id</center>
        )}
      </CenteredContainer>
    </>
  );
};

export default Read;
