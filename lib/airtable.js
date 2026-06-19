const BASE_URL = "https://api.airtable.com/v0";

async function airtableFetch(token, path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || "Airtable request failed");
  }

  return data;
}

module.exports = { airtableFetch };
