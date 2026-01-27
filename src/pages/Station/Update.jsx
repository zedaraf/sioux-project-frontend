import "./StationForm.css";
import { Header } from "../../sections/index.js";
import { useNavigate, useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import {
  CenteredContainer,
  InputField,
  TextareaField,
} from "../../components/index";
import { FirestorePaths } from "../../constants/firestoreCollections";
import { UpdateStation, AddReceptionist, RemoveReceptionist } from "../../service/StationService";
import { ShowLoading, HideLoading } from "../../service/SharedService";
import { useFirestoreFetch } from "../../hooks/useFetchData.js";
import { Request } from "../../api/request";

const Update = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [allUsers, setAllUsers] = useState([]);
  const [initialReceptionists, setInitialReceptionists] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data, setData, loading, error } = useFirestoreFetch({
    pathFn: FirestorePaths.station,
    subCollections: ["lockers"],
    pathArgs: [id],
  });

  useEffect(() => {
    if (data && initialReceptionists === null) {
      setInitialReceptionists(data.receptionists || []);
    }
  }, [data, initialReceptionists]);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const res = await Request({ method: "GET", url: "/v1/admin/list_users" });
        if (res && res.payload) {
          setAllUsers(res.payload);
        }
      } catch (err) {
        console.error("Failed to fetch users", err);
      }
    };
    fetchUsers();
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    ShowLoading();

    try {
      const currentReceptionists = data.receptionists || [];
      const original = initialReceptionists || [];

      const added = currentReceptionists.filter(uid => !original.includes(uid));
      const removed = original.filter(uid => !currentReceptionists.includes(uid));

      for (const uid of added) {
        await AddReceptionist(id, uid);
      }

      for (const uid of removed) {
        await RemoveReceptionist(id, uid);
      }

      const payload = {
        name: data.name,
        description: data.description
      };

      const result = await UpdateStation(e, id, payload);
      result && navigate("/stations");
    } catch (error) {
      console.error("Error updating station:", error);
      HideLoading();
    }
  };

  const handleInputChange = (e) => {
    setData({ ...data, [e.target.name]: e.target.value });
  };

  const handleReceptionistChange = (uid) => {
    const currentReceptionists = data.receptionists || [];
    let newReceptionists;
    if (currentReceptionists.includes(uid)) {
      newReceptionists = currentReceptionists.filter((id) => id !== uid);
    } else {
      newReceptionists = [...currentReceptionists, uid];
    }
    setData({ ...data, receptionists: newReceptionists });
  };

  return (
    <>
      <Header name="Update Station" />

      <CenteredContainer>
        {data ? (
          <form onSubmit={onSubmit}>
            <InputField
              label="Name"
              labelClass="station-form-label"
              type="text"
              name="name"
              id="name"
              value={data?.name}
              minLength={4}
              maxLength={30}
              onChange={handleInputChange}
              className="station-form-element station-form-input"
              placeholder="The name of the station"
            />

            <TextareaField
              label="Description"
              labelClass="station-form-label"
              name="description"
              id="description"
              className="station-form-element station-form-textarea"
              rows="5"
              maxLength={65535}
              value={data?.description}
              onChange={handleInputChange}
              placeholder="The description of the new station"
            />

            <label className="station-form-label" style={{ display: 'block', marginBottom: '0.5rem' }}>Receptionists</label>
            <input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="station-form-element station-form-input"
              style={{ marginBottom: '10px' }}
            />
            <div className="station-form-element station-form-input" style={{ height: 'auto', maxHeight: '200px', overflowY: 'auto', padding: '10px' }}>
              {allUsers.length > 0 ? (
                allUsers
                  .filter(user => !user.customClaims?.admin)
                  .filter(user => user.email.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((user) => (
                    <div key={user.uid} style={{ display: 'flex', alignItems: 'center', marginBottom: '5px' }}>
                      <input
                        type="checkbox"
                        id={`rec-${user.uid}`}
                        checked={data.receptionists?.includes(user.uid) || false}
                        onChange={() => handleReceptionistChange(user.uid)}
                        style={{ marginRight: '10px' }}
                      />
                      <label htmlFor={`rec-${user.uid}`}>{user.email}</label>
                    </div>
                  ))
              ) : (
                <div>Loading users...</div>
              )}
            </div>

            <button className="station-form-element station-form-button">
              Update
            </button>
          </form>
        ) : (
          <center>No station found with this id</center>
        )}
      </CenteredContainer>
    </>
  );
};

export default Update;
