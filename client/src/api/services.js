import api from './client';

export const dashboardApi = {
  getSummary: (month) => api.get('/dashboard/summary', { params: { month } }).then((r) => r.data.data),
  getMonthly: (month, months = 6) =>
    api.get('/dashboard/monthly', { params: { month, months } }).then((r) => r.data.data),
  getCategories: (month, type = 'expense') =>
    api.get('/dashboard/categories', { params: { month, type } }).then((r) => r.data.data),
};

export const transactionApi = {
  list: (params) => api.get('/transactions', { params }).then((r) => r.data.data),
  create: (payload) => api.post('/transactions', payload).then((r) => r.data.data.transaction),
  update: (id, payload) =>
    api.patch(`/transactions/${id}`, payload).then((r) => r.data.data.transaction),
  remove: (id) => api.delete(`/transactions/${id}`).then((r) => r.data),
};

export const categoryApi = {
  list: (type) =>
    api.get('/categories', { params: type ? { type } : {} }).then((r) => r.data.data.items),
  create: (payload) => api.post('/categories', payload).then((r) => r.data.data.category),
  update: (id, payload) => api.patch(`/categories/${id}`, payload).then((r) => r.data.data.category),
  remove: (id, reassignTo) =>
    api
      .delete(`/categories/${id}`, { params: reassignTo ? { reassignTo } : {} })
      .then((r) => r.data),
};

export const budgetApi = {
  list: (month) =>
    api.get('/budgets', { params: month ? { month } : {} }).then((r) => r.data.data.items),
  create: (payload) => api.post('/budgets', payload).then((r) => r.data.data.budget),
  update: (id, payload) => api.patch(`/budgets/${id}`, payload).then((r) => r.data.data.budget),
  remove: (id) => api.delete(`/budgets/${id}`).then((r) => r.data),
};

export const userApi = {
  getProfile: () => api.get('/users/profile').then((r) => r.data.data.user),
  updateProfile: (payload) => api.patch('/users/profile', payload).then((r) => r.data.data.user),
  changePassword: (payload) => api.patch('/users/password', payload).then((r) => r.data),
  deleteAccount: (password) =>
    api.delete('/users/account', { data: { password } }).then((r) => r.data),
};
