const InputField = ({ label, id, labelClass, ...props }) => {
  return (
    <>
      <label className={labelClass} htmlFor={id}>{label}</label>
      <input
        {...props}
      />
    </>
  );
};

export default InputField;
