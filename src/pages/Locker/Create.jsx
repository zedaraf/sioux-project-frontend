import "./LockerForm.css";
import { Header } from "../../sections/index.js";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { CenteredContainer, InputField } from "../../components/index";
import { FirestorePaths } from "../../constants/firestoreCollections";
import { CreateLocker } from "../../service/LockerService";
import { useFirestoreFetch } from "../../hooks/useFetchData.js";

const Create = () => {
  const navigate = useNavigate();
  const [value, setValue] = useState();
  const { data, loading, error } = useFirestoreFetch({pathFn: FirestorePaths.stations, sortField: "createdOn"});

  const onSubmit = async (e) => {
    const result = await CreateLocker(e, value);
    result && navigate("/stations");
  };

  const handleInputChange = (e) => {
    setValue({ ...value, [e.target.name]: e.target.value });
  };

  return (
    <>
      <Header name="Create Locker" />

      <CenteredContainer>
        <form onSubmit={onSubmit}>
          <select
            defaultValue={"DEFAULT"}
            name="stationID"
            className="locker-form-element locker-form-input"
            onChange={handleInputChange}
            required
          >
            <option value="DEFAULT" disabled>
              Select a station for the new lockers
            </option>
            {data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <InputField
            name="count"
            id="count"
            label="Number of new lockers"
            labelClass="station-form-label"
            className="station-form-element station-form-input"
            placeholder="Number of lockers you want to add"
            type="number"
            min="1"
            max="50"
            onChange={handleInputChange}
            required
          />

          <button className="locker-form-element locker-form-button">
            Add Locker
          </button>
        </form>
      </CenteredContainer>
    </>
  );
};

export default Create;
