import Swal from "sweetalert2";

export const confirmDialog = async ({
  title = "Are you sure?",
  text = "You won't be able to revert this!",
  confirmButtonText = "Yes",
  cancelButtonText = "Cancel"
} = {}) => {
  const result = await Swal.fire({
    title,
    text,
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#3085d6",
    cancelButtonColor: "#d33",
    confirmButtonText,
    cancelButtonText,
  });

  return result.isConfirmed;
};

export const alertDialog = ({
  title = "Something went wrong",
  text,
  icon = "error",
}) => {
  Swal.fire({
    title,
    text,
    icon,
  });
};
