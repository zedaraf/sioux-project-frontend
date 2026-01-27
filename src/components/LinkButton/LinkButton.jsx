import { Link } from "react-router-dom";

const LinkButton = (props) => {
  return (
    <Link to={props.to}><button className={props.class}>{props.name}</button></Link>
  )
}

export default LinkButton