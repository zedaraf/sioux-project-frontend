import "./CenteredContainer.css";

const CenteredContainer = (props) => {
  return (
    <main className="centerd-container">
      <div className="centerd-container-div">{props.children}</div>
    </main>
  );
};

export default CenteredContainer;
