const API_URL = import.meta.env.VITE_API_URL || "https://veloop-task14-final-veloop-backend.up.railway.app";

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.token
        ? { Authorization: `Bearer ${options.token}` }
        : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || data.message || "Something went wrong. Please try again."
    );
  }

  return data;
}

export function registerUser(userData) {
  return apiRequest("/register", {
    method: "POST",
    body: JSON.stringify(userData),
  });
}

export function loginUser(userData) {
  return apiRequest("/login", {
    method: "POST",
    body: JSON.stringify(userData),
  });
}

export function getCurrentUser(token) {
  return apiRequest("/me", {
    method: "GET",
    token,
  });
}

export function updateCurrentUser(token, profileData) {
  return apiRequest("/me", {
    method: "PUT",
    token,
    body: JSON.stringify(profileData),
  });
}
export function getRewards(token) {
  return apiRequest("/rewards", {
    method: "GET",
    token,
  });
}

export function getRewardActivity(token) {
  return apiRequest("/reward-activity", {
    method: "GET",
    token,
  });
}

export function getAchievements(token) {
  return apiRequest("/profile/achievements", {
    method: "GET",
    token,
  });
}

export function getProfileSummary(token) {
  return apiRequest("/profile/summary", {
    method: "GET",
    token,
  });
}


function adminRequest(token, endpoint, options = {}) {
  return apiRequest(`/admin${endpoint}`, {
    ...options,
    token,
  });
}

export function getAdminDashboard(token) {
  return adminRequest(token, "/dashboard");
}

export function getAdminUsers(token, search = "", status = "", page = 1, limit = 20) {
  const params = new URLSearchParams({ q: search, page: String(page), limit: String(limit) });
  if (status && status !== "All") params.set("status", status);
  return adminRequest(token, `/users?${params.toString()}`);
}

export function getAdminUserDetails(token, userId) {
  return adminRequest(token, `/users/${userId}`);
}

export function adjustUserRewards(token, userId, data) {
  return adminRequest(token, `/users/${userId}/rewards`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getAdminTransactions(token) {
  return adminRequest(token, "/wallet/transactions?limit=100");
}

export function getAdminWithdrawals(token) {
  return adminRequest(token, "/withdrawals");
}

export function getAdminWithdrawalDetails(token, withdrawalId) {
  return adminRequest(token, `/withdrawals/${withdrawalId}`);
}

export function updateAdminWithdrawal(token, withdrawalId, data) {
  return adminRequest(token, `/withdrawals/${withdrawalId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function getAdminReferrals(token) {
  return adminRequest(token, "/referrals");
}

export function getAdminAuditLogs(token) {
  return adminRequest(token, "/audit-logs?limit=100");
}

export function getAdminLevels(token) {
  return adminRequest(token, "/levels");
}

export function updateAdminLevel(token, levelId, data) {
  return adminRequest(token, `/levels/${levelId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function updateAdminUserProfile(token, userId, data) {
  return adminRequest(token, `/users/${userId}/profile`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function updateAdminUserStatus(token, userId, data) {
  return adminRequest(token, `/users/${userId}/status`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export function adjustUserXp(token, userId, data) {
  return adminRequest(token, `/users/${userId}/xp`, {
    method: "POST",
    body: JSON.stringify(data),
  });
}


export function getUserWalletTransactions(token, page = 1, limit = 50) {
  return apiRequest(`/profile/wallet/transactions?page=${page}&limit=${limit}`, { token });
}

export function getUserWithdrawals(token) {
  return apiRequest("/profile/withdrawals", { token });
}

export function createUserWithdrawal(token, data) {
  return apiRequest("/profile/withdrawals", {
    method: "POST", token, body: JSON.stringify(data),
  });
}

export function getUserReferrals(token) {
  return apiRequest("/profile/referrals", { token });
}

export function getAdminAchievementDefinitions(token) {
  return adminRequest(token, "/achievement-definitions");
}

export function createAdminAchievementDefinition(token, data) {
  return adminRequest(token, "/achievement-definitions", {
    method: "POST", body: JSON.stringify(data),
  });
}

export function updateAdminAchievementDefinition(token, definitionId, data) {
  return adminRequest(token, `/achievement-definitions/${definitionId}`, {
    method: "PATCH", body: JSON.stringify(data),
  });
}

export function deactivateAdminAchievementDefinition(token, definitionId) {
  return adminRequest(token, `/achievement-definitions/${definitionId}`, { method: "DELETE" });
}

export function updateAdminReferral(token, referralId, data) {
  return adminRequest(token, `/referrals/${referralId}`, {
    method: "PATCH", body: JSON.stringify(data),
  });
}
