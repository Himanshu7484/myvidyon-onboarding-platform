const API_URL = 'http://localhost:5001/api';

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  const isFormData = body instanceof FormData;

  // JSON bodies need this header. For files the browser sets it by itself.
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    // The server sent no JSON, so we keep the empty object
  }

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong');
  }

  return data;
}