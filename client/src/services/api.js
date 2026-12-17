import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
export const api = axios.create({ baseURL: API_URL, timeout: 30000 });

export function bearer(token) {
  return { headers: { Authorization: 'Bearer ' + token } };
}

export function errorMessage(error) {
  if (!axios.isAxiosError(error)) return error.message;
  return error.response?.data?.message ?? (error.response
    ? 'The request could not be completed.'
    : 'Could not reach the server. Please try again.');
}
