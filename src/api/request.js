import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

api.interceptors.request.use((config) => {
  const accessToken = localStorage.getItem("accessToken");
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

export const Request = async ({ method, url, data = null }) => {
  try {
    const res = await api({ method, url, data });
    return res.data;
  } catch (error) {
    const errorData = error.response?.data;
    throw errorData?.errors?.[0] || errorData?.msg || "An error occurred";
  }
};
