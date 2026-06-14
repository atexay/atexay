const jsonHeaders = {
  'Content-Type': 'application/json'
};

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      ...(options.body ? jsonHeaders : {}),
      ...options.headers
    }
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const message = payload.error?.message || `Request failed: ${response.status}`;
    throw new Error(message);
  }

  return response.json();
}

export const api = {
  health: () => request('/api/health'),
  products: (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.query) params.set('query', filters.query);
    if (filters.category && filters.category !== 'Все') params.set('category', filters.category);
    return request(`/api/products?${params.toString()}`);
  },
  suppliers: () => request('/api/suppliers'),
  operations: (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.set(key, value);
    });
    return request(`/api/operations?${params.toString()}`);
  },
  stocks: () => request('/api/stocks'),
  createOperation: (payload) =>
    request('/api/operations', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  createProduct: (payload, adminPin) =>
    request('/api/products', {
      method: 'POST',
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify(payload)
    }),
  settings: () => request('/api/settings'),
  updateSettings: (payload, adminPin) =>
    request('/api/settings', {
      method: 'PATCH',
      headers: { 'x-admin-pin': adminPin },
      body: JSON.stringify(payload)
    })
};
