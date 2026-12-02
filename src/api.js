import axios from "axios"

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "https://usher-booking-platform-backend.onrender.com/api",
  headers: { "Content-Type": "application/json" },
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("elite-token")
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export function getMessage(error) {
  return error.response?.data?.message || error.message || "Something went wrong. Please try again."
}

export async function fetchList(url, config) {
  try {
    const response = await api.get(url, config)
    return response.data.data || []
  } catch (error) {
    if (error.response?.status === 404) return []
    throw error
  }
}

export default api
