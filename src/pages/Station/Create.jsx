import { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./StationForm.css";
import { Header } from "../../sections/index.js";
import {
  CenteredContainer,
  InputField,
  TextareaField,
} from "../../components/index";
import { CreateStation } from "../../service/StationService";

const Create = () => {
  const navigate = useNavigate();
  const [value, setValue] = useState();

  const onSubmit = async (e) => {
    const result = await CreateStation(e, value);
    result && navigate("/stations");
  };

  const handleInputChange = (e) => {
    setValue({ ...value, [e.target.name]: e.target.value });
  };

  return (
    <>
      <Header name="Create Station" />

      <CenteredContainer>
        <form onSubmit={onSubmit}>
          <InputField
            name="name"
            id="name"
            label="Name"
            labelClass="station-form-label"
            className="station-form-element station-form-input"
            minLength={4}
            maxLength={30}
            placeholder="The name of the station"
            onChange={handleInputChange}
            required
          />

          <TextareaField
            name="description"
            id="description"
            label="Description"
            labelClass="station-form-label"
            className="station-form-element station-form-textarea"
            rows="5"
            maxLength={65535}
            placeholder="The description of the new station"
            onChange={handleInputChange}
            required
          />

          <button className="station-form-element station-form-button">
            Add Station
          </button>
        </form>
      </CenteredContainer>
    </>
  );
};

export default Create;
