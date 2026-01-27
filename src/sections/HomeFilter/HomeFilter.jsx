import "./HomeFilter.css";

const HomeFilter = (props) => {
  return (
    <section className="filter-section">
      <div className="filer">
        <h2>Filter</h2>
        <button className="filter-button" onClick={props.onClick}>
          All<span className="filter-badge">{props.total}</span>
        </button>
        <button className="filter-button" onClick={props.onClick}>
          Occupied<span className="filter-badge">{props.occupiedCount}</span>
        </button>
        <button className="filter-button" onClick={props.onClick}>
          Available<span className="filter-badge">{props.availableCount}</span>
        </button>
      </div>

      <div>
        <select defaultValue={'DEFAULT'} onInput={props.onInput} className="selectOption">
          <option value="DEFAULT" disabled>Select a station</option>
          {props.options}
        </select>
      </div>

      <div className="legend">
        <span>
          <span className="square"></span> Available
        </span>
        <span>
          <span className="dot"></span> Occupied
        </span>
      </div>
    </section>
  );
};

export default HomeFilter;
