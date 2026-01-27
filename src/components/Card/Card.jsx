import "./Card.css";
import { GrMoreVertical } from "react-icons/gr";
import { AiOutlineUnlock } from "react-icons/ai";

const Card = (props) => {
  return (
    <div className="card">
      <div className="flex-btw top">
        <span className="number">{props.id}</span>
        <span
          className={props.shape}
          style={{ backgroundColor: props.color }}
        ></span>
      </div>
      <div className="middle">
        {props.expiresAt != null && props.recipientName != null && (
          <>
            <div className="flex-btw">
              <span>Must be picked up in: {props.expiresAt}</span>
            </div>
            <div className="flex-btw">
              <span>Package for: {props.recipientName}</span>
            </div>
          </>
        )}
      </div>
      <div className="bottom">
        <button onClick={props.unlock}>
          <AiOutlineUnlock className="icon" />
          Unlock
        </button>
        <button onClick={props.more}>
          <GrMoreVertical className="icon" />
          Delete
        </button>
      </div>
    </div>
  );
};

export default Card;
