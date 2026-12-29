import {apiFetch} from './session.js';
const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || 'http://localhost:5000').replace(/\/$/, '');

export async function authPost(path, body) {
  let response;
  try {
    response = await apiFetch(`${API_ORIGIN}/api/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new Error('Cannot reach the CivicPulse server. Check that your backend is running.',{cause:err});
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Request failed. Please try again.');
    error.code = data.code;
    error.status = response.status;
    throw error;
  }
  return data;
}

export const byteLength = value => new TextEncoder().encode(value).length;
