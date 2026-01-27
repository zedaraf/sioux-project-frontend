const TextareaField = ({ label, id, labelClass, ...props }) => {
  return (
    <>
      <label className={labelClass} htmlFor={id}>
        {label}
      </label>
      <textarea className="form-control" {...props}>{props.value}</textarea>
    </>
  );
};

export default TextareaField;
