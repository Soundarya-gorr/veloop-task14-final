
import { useEffect, useState } from "react";
import {
  getAdminDashboard,
  getAdminUsers,
  getAdminUserDetails,
  adjustUserRewards,
  getAdminTransactions,
  getAdminWithdrawals,
  getAdminWithdrawalDetails,
  updateAdminWithdrawal,
  getAdminReferrals,
  getAdminAuditLogs,
  getAdminLevels,
  updateAdminLevel,
  updateAdminUserStatus,
  updateAdminUserProfile,
  adjustUserXp,
  getAdminAchievementDefinitions,
  createAdminAchievementDefinition,
  updateAdminAchievementDefinition,
  deactivateAdminAchievementDefinition,
  updateAdminReferral,
} from "./api";

const tabs = [
  "Dashboard",
  "Users",
  "Transactions",
  "Withdrawals",
  "Referrals",
  "Audit Logs",
  "Levels",
  "Achievement Catalog",
];

export default function AdminPanel({ token }) {
  const [tab, setTab] = useState("Dashboard");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState("All");
  const [userPage, setUserPage] = useState(1);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userProfileEdit, setUserProfileEdit] = useState("");
  const [savingUserProfile, setSavingUserProfile] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState(null);
  const [reward, setReward] = useState({
    balance_type: "ve_balance",
    amount: "",
    description: "",
  });
  const [message, setMessage] = useState("");
  const [savingReward, setSavingReward] = useState(false);
  const [levelEdits, setLevelEdits] = useState({});
  const [savingLevel, setSavingLevel] = useState(null);
  const [xpAdjustment, setXpAdjustment] = useState({ amount: "", reason: "" });
  const [savingXp, setSavingXp] = useState(false);
  const [achievementForm, setAchievementForm] = useState({ title: "", description: "", icon: "trophy", required_xp: "" });
  const [achievementEdits, setAchievementEdits] = useState({});
  const [savingAchievement, setSavingAchievement] = useState(null);

  async function loadData() {
    setLoading(true);
    setError("");
    setMessage("");
    setSelectedUser(null);
    setSelectedWithdrawal(null);

    try {
      let result;

      switch (tab) {
        case "Dashboard":
          result = await getAdminDashboard(token);
          break;
        case "Users":
          result = await getAdminUsers(token, search, userStatusFilter, userPage, 20);
          break;
        case "Transactions":
          result = await getAdminTransactions(token);
          break;
        case "Withdrawals":
          result = await getAdminWithdrawals(token);
          break;
        case "Referrals":
          result = await getAdminReferrals(token);
          break;
        case "Audit Logs":
          result = await getAdminAuditLogs(token);
          break;
        case "Levels":
          result = await getAdminLevels(token);
          setLevelEdits({});
          break;
        case "Achievement Catalog":
          result = await getAdminAchievementDefinitions(token);
          setAchievementEdits({});
          break;
        default:
          result = {};
      }

      setData(result);
      if (tab === "Levels") {
        setLevelEdits(Object.fromEntries((result.levels || []).map((level) => [level.id, {
          name: level.name, min_xp: String(level.min_xp), is_active: level.is_active, badge_color: level.badge_color
        }])));
      }
      if (tab === "Achievement Catalog") {
        setAchievementEdits(Object.fromEntries((result.definitions || []).map((item) => [item.id, {
          title: item.title, description: item.description, icon: item.icon,
          required_xp: String(item.required_xp), is_active: item.is_active
        }])));
      }
    } catch (err) {
      setError(err.message || "Unable to load admin data.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [tab, token]);

  async function searchUsers(page = 1) {
    setLoading(true); setError(""); setMessage(""); setSelectedUser(null);
    try {
      const result = await getAdminUsers(token, search, userStatusFilter, page, 20);
      setData(result);
      setUserPage(page);
    } catch (err) {
      setError(err.message || "Unable to search users.");
    } finally { setLoading(false); }
  }

  async function openUser(userId) {
    setError("");
    setMessage("");
    try {
      const result = await getAdminUserDetails(token, userId);
      setSelectedUser(result);
      setUserProfileEdit(result.user?.name || "");
    } catch (err) {
      setError(err.message || "Unable to load user details.");
    }
  }

  async function saveUserProfile(e) {
    e.preventDefault();
    if (!selectedUser || savingUserProfile) return;
    const reason = window.prompt("Reason for this administrative display-name change:");
    if (reason === null) return;
    if (!reason.trim()) { setError("A reason is required."); return; }
    setSavingUserProfile(true); setError(""); setMessage("");
    try {
      await updateAdminUserProfile(token, selectedUser.user.id, {
        name: userProfileEdit.trim(), reason: reason.trim()
      });
      await openUser(selectedUser.user.id);
      setMessage("User display name updated and audit logged.");
    } catch (err) {
      setError(err.message || "Unable to update user profile.");
    } finally {
      setSavingUserProfile(false);
    }
  }

  async function openWithdrawal(withdrawalId) {
    setError("");
    try {
      const result = await getAdminWithdrawalDetails(token, withdrawalId);
      setSelectedWithdrawal(result);
    } catch (err) {
      setError(err.message || "Unable to load withdrawal details.");
    }
  }
async function submitReward(e) {
  e.preventDefault();

  if (!selectedUser || savingReward) return;

  setSavingReward(true);
  setError("");
  setMessage("");

  try {
    const user = selectedUser.user;

    await adjustUserRewards(token, user.id, {
      ...reward,
      amount: Number(reward.amount),
    });

    setReward({
      balance_type: "ve_balance",
      amount: "",
      description: "",
    });

    await openUser(user.id);
    setMessage("Reward balance updated successfully.");
  } catch (err) {
    setError(err.message || "Unable to update rewards.");
  } finally {
    setSavingReward(false);
  }
}
  

  async function submitXpAdjustment(e) {
    e.preventDefault();
    if (!selectedUser || savingXp) return;
    if (!xpAdjustment.reason.trim() || !xpAdjustment.amount || Number(xpAdjustment.amount) === 0) {
      setError("Enter a non-zero XP amount and a reason."); return;
    }
    setSavingXp(true); setError(""); setMessage("");
    try {
      await adjustUserXp(token, selectedUser.user.id, { amount: Number(xpAdjustment.amount), reason: xpAdjustment.reason.trim() });
      setXpAdjustment({ amount: "", reason: "" });
      await openUser(selectedUser.user.id);
      setMessage("XP balance updated successfully.");
    } catch (err) { setError(err.message || "Unable to update XP."); }
    finally { setSavingXp(false); }
  }

  async function changeUserStatus(user) {
    const nextStatus = user.account_status === "Suspended" ? "Active" : "Suspended";
    const reason = window.prompt(`Reason to set this account to ${nextStatus.toLowerCase()}:`);
    if (reason === null) return;
    if (!reason.trim()) { setError("A reason is required."); return; }
    setError(""); setMessage("");
    try {
      await updateAdminUserStatus(token, user.id, { status: nextStatus, reason: reason.trim() });
      await loadData();
      setMessage(`User account ${nextStatus.toLowerCase()}.`);
    } catch (err) { setError(err.message || "Unable to update user status."); }
  }

  async function saveLevel(levelId) {
    if (savingLevel === levelId) return;
    const edit = levelEdits[levelId];
    if (!edit || !edit.name.trim() || edit.min_xp === "") {
      setError("Level name and XP threshold are required.");
      return;
    }
    setSavingLevel(levelId);
    setError("");
    setMessage("");
    try {
      await updateAdminLevel(token, levelId, {
        ...edit, min_xp: Number(edit.min_xp)
      });
      setMessage("Level configuration saved.");
      const result = await getAdminLevels(token);
      setData(result);
      setLevelEdits(Object.fromEntries((result.levels || []).map((level) => [level.id, {
        name: level.name, min_xp: String(level.min_xp), is_active: level.is_active, badge_color: level.badge_color
      }])));
    } catch (err) {
      setError(err.message || "Unable to save level.");
    } finally {
      setSavingLevel(null);
    }
  }

  async function createAchievement(e) {
    e.preventDefault();
    if (!achievementForm.title.trim() || !achievementForm.description.trim() || achievementForm.required_xp === "") {
      setError("Enter an achievement title, description and required XP.");
      return;
    }
    setSavingAchievement("new"); setError(""); setMessage("");
    try {
      await createAdminAchievementDefinition(token, {
        ...achievementForm, required_xp: Number(achievementForm.required_xp)
      });
      setAchievementForm({ title: "", description: "", icon: "trophy", required_xp: "" });
      await loadData();
      setMessage("Achievement definition created.");
    } catch (err) { setError(err.message || "Unable to create achievement."); }
    finally { setSavingAchievement(null); }
  }

  async function saveAchievement(definitionId) {
    const edit = achievementEdits[definitionId];
    if (!edit || !edit.title.trim() || !edit.description.trim() || edit.required_xp === "") {
      setError("Achievement title, description and required XP are required."); return;
    }
    setSavingAchievement(definitionId); setError(""); setMessage("");
    try {
      await updateAdminAchievementDefinition(token, definitionId, {
        ...edit, required_xp: Number(edit.required_xp)
      });
      const result = await getAdminAchievementDefinitions(token);
      setData(result);
      setAchievementEdits(Object.fromEntries((result.definitions || []).map((item) => [item.id, {
        title: item.title, description: item.description, icon: item.icon,
        required_xp: String(item.required_xp), is_active: item.is_active
      }])));
      setMessage("Achievement definition saved.");
    } catch (err) { setError(err.message || "Unable to save achievement."); }
    finally { setSavingAchievement(null); }
  }

  async function deactivateAchievement(definitionId) {
    if (!window.confirm("Deactivate this achievement definition? Existing user history will remain.")) return;
    setSavingAchievement(definitionId); setError(""); setMessage("");
    try {
      await deactivateAdminAchievementDefinition(token, definitionId);
      await loadData();
      setMessage("Achievement definition deactivated.");
    } catch (err) { setError(err.message || "Unable to deactivate achievement."); }
    finally { setSavingAchievement(null); }
  }

  async function handleReferral(item, status) {
    const reason = window.prompt(`Reason to mark referral #${item.id} ${status.toLowerCase()}:`);
    if (reason === null) return;
    if (!reason.trim()) { setError("A reason is required."); return; }
    let rewardAmount = 0;
    if (status === "Successful") {
      const answer = window.prompt("VE reward to credit to the referrer (enter 0 for no reward):", "0");
      if (answer === null) return;
      rewardAmount = Number(answer);
      if (!Number.isSafeInteger(rewardAmount) || rewardAmount < 0) { setError("Reward must be a non-negative whole number."); return; }
    }
    setError(""); setMessage("");
    try {
      await updateAdminReferral(token, item.id, { status, reason: reason.trim(), reward_amount: rewardAmount });
      await loadData();
      setMessage(`Referral #${item.id} marked ${status.toLowerCase()}.`);
    } catch (err) { setError(err.message || "Unable to update referral."); }
  }

  async function handleWithdrawal(id, status) {
    const note = window.prompt(
      `Optional note for ${status.toLowerCase()} withdrawal:`
    );
    if (note === null) return;
    if (status === "Rejected" && !note.trim()) {
      setError("A rejection reason is required.");
      return;
    }

    try {
      await updateAdminWithdrawal(token, id, {
        status,
        admin_note: note,
      });
      await loadData();
      setMessage(`Withdrawal ${status.toLowerCase()} successfully.`);
    } catch (err) {
      setError(err.message || "Unable to update withdrawal.");
    }
  }

  const stats = data?.stats || {};

 const cardStyle = {
  background: "#1e293b",
  border: "1px solid #38415a",
  borderRadius: "12px",
  padding: "20px",
  color: "#f8fafc",
};

  const buttonStyle = {
    padding: "9px 14px",
    border: "1px solid #d1d5db",
    borderRadius: "8px",
    cursor: "pointer",
    background: "#fff",
  };

  function renderTable(headers, rows) {
    return (
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", color: "#e9e7f5", background: "#171827" }}>
          <thead>
            <tr>
              {headers.map((header) => (
                <th
                  key={header}
                  style={{
                    textAlign: "left",
                    padding: "12px",
                    borderBottom: "1px solid #36384c",
                    color: "#c7c4d7",
                    background: "#202238",
                    fontSize: "12px",
                  }}
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={headers.length} style={{ padding: "16px" }}>
                  No records found.
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr key={row.id ?? index}>
                  {row.cells.map((cell, i) => (
                    <td
                      key={i}
                      style={{
                        padding: "12px",
                        borderBottom: "1px solid #2d3042",
                        color: "#e8e5f4",
                        fontSize: "12px",
                        verticalAlign: "top",
                      }}
                    >
                      {cell ?? "-"}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <section style={{ padding: "20px", width: "100%" }}>
      <h2 style={{ color: "#f8fafc", fontSize: "24px", fontWeight: "700" }}>
  Admin Panel
</h2>
      <p>Manage users, rewards, withdrawals and platform activity.</p>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          margin: "20px 0",
        }}
      >
        {tabs.map((item) => (
          <button
            key={item}
            onClick={() => setTab(item)}
            style={{
              ...buttonStyle,
              background: tab === item ? "#24245b" : "#fff",
              color: tab === item ? "#fff" : "#222",
            }}
          >
            {item}
          </button>
        ))}
      </div>

      {error && <p style={{ color: "red" }}>{error}</p>}
      {message && <p style={{ color: "green" }}>{message}</p>}
      {loading && <p>Loading {tab.toLowerCase()}...</p>}

      {!loading && tab === "Dashboard" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: "14px",
          }}
        >
          {[
            ["Total Users", stats.total_users],
            ["Active Users", stats.active_users],
            ["Suspended Users", stats.suspended_users],
            ["Administrators", stats.total_admins],
            ["Reward Balance Records", stats.total_reward_balances],
            ["User Achievements", stats.total_achievements],
            ["Achievement Definitions", stats.achievement_definitions],
            ["Total XP", stats.total_xp],
            ["Pending Withdrawals", stats.pending_withdrawals],
            ["Approved Withdrawals", stats.approved_withdrawals],
            ["Total Withdrawals", stats.total_withdrawals],
            ["Total Referrals", stats.total_referrals],
            ["Successful Referrals", stats.successful_referrals],
        ].map(([label, value]) => (
  <div key={label} style={cardStyle}>
    <p style={{ color: "#cbd5e1", fontSize: "14px" }}>
      {label}
    </p>
    <h2
      style={{
        color: "#ffffff",
        fontSize: "28px",
        fontWeight: "700",
        margin: "8px 0 0",
      }}
    >
      {value ?? 0}
    </h2>
  </div>
))}
        </div>
      )}

      {!loading && tab === "Dashboard" && (
        <div style={{ ...cardStyle, marginTop: "16px" }}>
          <h3 style={{ color: "#f8fafc", marginTop: 0 }}>Aggregate wallet balances</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: "10px" }}>
            {[["VEs", stats.wallet_totals?.ve_balance], ["SVEs", stats.wallet_totals?.sve_balance], ["Gems", stats.wallet_totals?.gems], ["Tokens", stats.wallet_totals?.tokens]].map(([label, value]) => (
              <div key={label} style={{ background: "#111827", borderRadius: "9px", padding: "12px" }}>
                <small style={{ color: "#aeb5c7" }}>{label}</small>
                <strong style={{ display: "block", color: "#fff", fontSize: "20px", marginTop: "5px" }}>{Number(value || 0).toLocaleString("en-IN")}</strong>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && tab === "Users" && (
        <>
          <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap" }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users..."
              style={{ padding: "10px", flex: 1, minWidth: 0 }}
            />
            <select value={userStatusFilter} onChange={(e) => setUserStatusFilter(e.target.value)} aria-label="Filter users by account status">
              <option value="All">All statuses</option>
              <option value="Active">Active</option>
              <option value="Suspended">Suspended</option>
            </select>
            <button onClick={() => searchUsers(1)} style={buttonStyle} disabled={loading}>Search</button>
          </div>

          {renderTable(
            ["ID", "Name", "Email", "Role", "Status", "Action"],
            (data?.users || []).map((user) => ({
              id: user.id,
              cells: [
                user.id,
                user.name,
                user.email,
                user.role,
                user.account_status || "Active",
                <div key="actions" style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  <button style={buttonStyle} onClick={() => openUser(user.id)}>View</button>
                  {user.role !== "admin" && <button style={buttonStyle} onClick={() => changeUserStatus(user)}>{user.account_status === "Suspended" ? "Restore" : "Suspend"}</button>}
                </div>,
              ],
            }))
          )}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", marginTop: "12px", color: "#cbd5e1", fontSize: "12px" }}>
            <span>{data?.total ?? 0} users · Page {data?.page ?? userPage}</span>
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="button" style={buttonStyle} disabled={loading || (data?.page ?? userPage) <= 1} onClick={() => searchUsers((data?.page ?? userPage) - 1)}>Previous</button>
              <button type="button" style={buttonStyle} disabled={loading || (data?.page ?? userPage) * (data?.limit ?? 20) >= (data?.total ?? 0)} onClick={() => searchUsers((data?.page ?? userPage) + 1)}>Next</button>
            </div>
          </div>

          {selectedUser && (
            <div style={{ ...cardStyle, marginTop: "20px" }}>
<h3>User Details</h3>
<p>Name: {selectedUser.user?.name}</p>
<p>Email: {selectedUser.user?.email}</p>
<p>Role: {selectedUser.user?.role}</p>
<p>Account status: {selectedUser.profile?.account_status || "Active"}</p>
<p>Referral code: {selectedUser.profile?.referral_code || "Not assigned"}</p>
{selectedUser.user?.role !== "admin" && (
  <form onSubmit={saveUserProfile} style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", margin: "12px 0" }}>
    <label style={{ color: "#cbd5e1", fontSize: "12px" }}>Update display name
      <input value={userProfileEdit} maxLength={100} onChange={(e) => setUserProfileEdit(e.target.value)} required />
    </label>
    <button type="submit" style={buttonStyle} disabled={savingUserProfile}>{savingUserProfile ? "Saving…" : "Save profile name"}</button>
  </form>
)}
<p>XP: {selectedUser.progress?.xp ?? 0}</p>
<p>Withdrawals: {selectedUser.withdrawal_count ?? 0} · Referrals: {selectedUser.referral_count ?? 0}</p>

<h3>Reward Balances</h3>

<div style={{
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "12px",
  marginBottom: "20px"
}}>
  {[
    ["VE Balance", selectedUser.rewards?.ve_balance],
    ["SVE Balance", selectedUser.rewards?.sve_balance],
    ["Gems", selectedUser.rewards?.gems],
    ["Tokens", selectedUser.rewards?.tokens],
  ].map(([label, value]) => (
    <div key={label} style={{
      background: "#24213d",
      color: "#ffffff",
      padding: "14px",
      borderRadius: "10px"
    }}>
      <p>{label}</p>
      <h3>{value ?? 0}</h3>
    </div>
  ))}
</div>

              <h3>Adjust Reward Balance</h3>
              <form
                onSubmit={submitReward}
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <select
                  value={reward.balance_type}
                  onChange={(e) =>
                    setReward({ ...reward, balance_type: e.target.value })
                  }
                >
                  <option value="ve_balance">VE Balance</option>
                  <option value="sve_balance">SVE Balance</option>
                  <option value="gems">Gems</option>
                  <option value="tokens">Tokens</option>
                </select>

                <input
                  type="number"
                  required
                  value={reward.amount}
                  placeholder="Amount (+ or -)"
                  onChange={(e) =>
                    setReward({ ...reward, amount: e.target.value })
                  }
                />

                <input
                  required
                  value={reward.description}
                  placeholder="Reason"
                  onChange={(e) =>
                    setReward({ ...reward, description: e.target.value })
                  }
                />

                <button
  type="submit"
  style={buttonStyle}
  disabled={savingReward}
>
  {savingReward ? "Updating..." : "Update Rewards"}
</button>
              </form>

              <h3 style={{ marginTop: "22px" }}>Adjust XP</h3>
              <form onSubmit={submitXpAdjustment} style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                <input type="number" required value={xpAdjustment.amount} placeholder="XP (+ or -)" onChange={(e) => setXpAdjustment({ ...xpAdjustment, amount: e.target.value })} />
                <input required value={xpAdjustment.reason} placeholder="Reason" onChange={(e) => setXpAdjustment({ ...xpAdjustment, reason: e.target.value })} />
                <button type="submit" style={buttonStyle} disabled={savingXp}>{savingXp ? "Updating…" : "Update XP"}</button>
              </form>
            </div>
          )}
        </>
      )}

      {!loading && tab === "Transactions" &&
        renderTable(
          ["ID", "User", "Type", "Amount", "Description", "Date"],
          (data?.transactions || []).map((item) => ({
            id: item.id,
            cells: [
              item.id,
              item.user_name || item.user_id,
              item.transaction_type || item.type,
              item.amount,
              item.description,
              item.created_at,
            ],
          }))
        )}

      {!loading && tab === "Withdrawals" && (
        <div style={{ display: "grid", gap: "14px" }}>
          {selectedWithdrawal && (
            <div style={cardStyle}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <h3 style={{ color: "#fff", margin: 0 }}>Withdrawal #{selectedWithdrawal.withdrawal?.id} details</h3>
                <button type="button" style={buttonStyle} onClick={() => setSelectedWithdrawal(null)}>Close details</button>
              </div>
              <p style={{ color: "#d5d7e3" }}>User: {selectedWithdrawal.withdrawal?.user_name} · {selectedWithdrawal.withdrawal?.amount} {selectedWithdrawal.withdrawal?.currency} · Status: {selectedWithdrawal.withdrawal?.status}</p>
              <h4 style={{ color: "#fff" }}>Status history</h4>
              {(selectedWithdrawal.status_history || []).length ? (selectedWithdrawal.status_history || []).map((entry) => (
                <p key={entry.id} style={{ color: "#cbd5e1", margin: "6px 0" }}>
                  {entry.from_status ? `${entry.from_status} → ` : ""}{entry.to_status} · {entry.actor_name} ({entry.actor_role}) · {entry.created_at}{entry.note ? ` · ${entry.note}` : ""}
                </p>
              )) : <p style={{ color: "#a7a4bd" }}>No status history recorded.</p>}
              <h4 style={{ color: "#fff", marginTop: "14px" }}>Related wallet transactions</h4>
              {(selectedWithdrawal.related_transactions || []).filter((row) => String(row.description || "").includes(`#${selectedWithdrawal.withdrawal?.id}`)).length ? (selectedWithdrawal.related_transactions || []).filter((row) => String(row.description || "").includes(`#${selectedWithdrawal.withdrawal?.id}`)).map((row) => (
                <p key={row.id} style={{ color: "#cbd5e1", margin: "6px 0" }}>{row.transaction_type}: {row.amount > 0 ? "+" : ""}{row.amount} {row.balance_type} · {row.description}</p>
              )) : <p style={{ color: "#a7a4bd" }}>No related ledger entries found for this request.</p>}
            </div>
          )}
          {renderTable(
            ["ID", "User", "Amount", "Currency", "Status", "Created", "Action"],
            (data?.withdrawals || []).map((item) => ({
              id: item.id,
              cells: [
                item.id,
                item.user_name || item.user_email,
                item.amount,
                item.currency,
                item.status,
                item.created_at,
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button style={buttonStyle} onClick={() => openWithdrawal(item.id)}>View</button>
                  {item.status === "Pending" ? <>
                    <button style={buttonStyle} onClick={() => handleWithdrawal(item.id, "Approved")}>Approve</button>
                    <button style={{ ...buttonStyle, background: "#4a2632", color: "#fff" }} onClick={() => handleWithdrawal(item.id, "Rejected")}>Reject</button>
                  </> : null}
                </div>,
              ],
            }))
          )}
        </div>
      )}

      {!loading && tab === "Levels" && (
        <div style={{ display: "grid", gap: "12px" }}>
          <p style={{ color: "#a7a4bd", fontSize: "13px" }}>Configure server-side XP thresholds. Changes are validated and recorded in audit logs.</p>
          {(data?.levels || []).map((level) => {
            const edit = levelEdits[level.id] || { name: level.name, min_xp: String(level.min_xp), is_active: level.is_active, badge_color: level.badge_color };
            return (
              <div key={level.id} style={{ ...cardStyle, display: "grid", gridTemplateColumns: "70px minmax(130px,1fr) minmax(100px,140px) minmax(90px,120px) auto", alignItems: "end", gap: "10px" }}>
                <div><small style={{ color: "#b5b1c9" }}>Level</small><strong style={{ display: "block", color: "#fff", paddingTop: "10px" }}>{level.level}</strong></div>
                <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Level name<input value={edit.name} onChange={(e) => setLevelEdits((old) => ({ ...old, [level.id]: { ...edit, name: e.target.value } }))} /></label>
                <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Minimum XP<input type="number" min="0" value={edit.min_xp} onChange={(e) => setLevelEdits((old) => ({ ...old, [level.id]: { ...edit, min_xp: e.target.value } }))} /></label>
                <label style={{ display: "flex", alignItems: "center", gap: "7px", color: "#c9c5d9", fontSize: "11px", paddingBottom: "10px" }}><input type="checkbox" checked={Boolean(edit.is_active)} onChange={(e) => setLevelEdits((old) => ({ ...old, [level.id]: { ...edit, is_active: e.target.checked } }))} /> Active</label>
                <button style={buttonStyle} disabled={savingLevel === level.id} onClick={() => saveLevel(level.id)}>{savingLevel === level.id ? "Saving…" : "Save"}</button>
              </div>
            );
          })}
          {(!data?.levels || data.levels.length === 0) && <p>No level configuration found.</p>}
        </div>
      )}

      {!loading && tab === "Achievement Catalog" && (
        <div style={{ display: "grid", gap: "14px" }}>
          <p style={{ color: "#a7a4bd", fontSize: "13px" }}>Manage achievement definitions. Unlocks must still be based on verified backend progress; creating a definition does not grant it to a user.</p>
          <form onSubmit={createAchievement} style={{ ...cardStyle, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
            <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Title<input value={achievementForm.title} maxLength={100} onChange={(e) => setAchievementForm((old) => ({ ...old, title: e.target.value }))} required /></label>
            <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Required XP<input type="number" min="1" max="10000000" value={achievementForm.required_xp} onChange={(e) => setAchievementForm((old) => ({ ...old, required_xp: e.target.value }))} required /></label>
            <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Description<input value={achievementForm.description} maxLength={250} onChange={(e) => setAchievementForm((old) => ({ ...old, description: e.target.value }))} required /></label>
            <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Icon<select value={achievementForm.icon} onChange={(e) => setAchievementForm((old) => ({ ...old, icon: e.target.value }))}><option value="trophy">Trophy</option><option value="star">Star</option><option value="zap">XP</option><option value="users">Referrals</option><option value="gem">Gem</option><option value="coins">Coins</option></select></label>
            <button type="submit" style={buttonStyle} disabled={savingAchievement === "new"}>{savingAchievement === "new" ? "Creating…" : "Create achievement"}</button>
          </form>
          {(data?.definitions || []).map((item) => {
            const edit = achievementEdits[item.id] || { title: item.title, description: item.description, icon: item.icon, required_xp: String(item.required_xp), is_active: item.is_active };
            return <div key={item.id} style={{ ...cardStyle, display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "10px" }}>
              <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Title<input value={edit.title} onChange={(e) => setAchievementEdits((old) => ({ ...old, [item.id]: { ...edit, title: e.target.value } }))} /></label>
              <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Required XP<input type="number" min="1" value={edit.required_xp} onChange={(e) => setAchievementEdits((old) => ({ ...old, [item.id]: { ...edit, required_xp: e.target.value } }))} /></label>
              <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Description<input value={edit.description} onChange={(e) => setAchievementEdits((old) => ({ ...old, [item.id]: { ...edit, description: e.target.value } }))} /></label>
              <label style={{ display: "grid", gap: "5px", color: "#c9c5d9", fontSize: "11px" }}>Icon<select value={edit.icon} onChange={(e) => setAchievementEdits((old) => ({ ...old, [item.id]: { ...edit, icon: e.target.value } }))}><option value="trophy">Trophy</option><option value="star">Star</option><option value="zap">XP</option><option value="users">Referrals</option><option value="gem">Gem</option><option value="coins">Coins</option></select></label>
              <label style={{ display: "flex", alignItems: "center", gap: "7px", color: "#c9c5d9", fontSize: "11px" }}><input type="checkbox" checked={Boolean(edit.is_active)} onChange={(e) => setAchievementEdits((old) => ({ ...old, [item.id]: { ...edit, is_active: e.target.checked } }))} /> Active</label>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}><button type="button" style={buttonStyle} disabled={savingAchievement === item.id} onClick={() => saveAchievement(item.id)}>{savingAchievement === item.id ? "Saving…" : "Save changes"}</button><button type="button" style={{ ...buttonStyle, background: "#4a2632" }} disabled={savingAchievement === item.id || !item.is_active} onClick={() => deactivateAchievement(item.id)}>Deactivate</button></div>
            </div>;
          })}
          {(!data?.definitions || data.definitions.length === 0) && <p style={{ color: "#b8b4ca" }}>No achievement definitions yet. Create the first one above.</p>}
        </div>
      )}

      {!loading && tab === "Referrals" &&
        renderTable(
          ["ID", "Referrer", "Referred User", "Code", "Status", "Reward (VE)", "Action"],
          (data?.referrals || []).map((item) => ({
            id: item.id,
            cells: [
              item.id,
              item.referrer_name,
              item.referred_user_name,
              item.referral_code,
              item.status,
              item.reward_amount,
              item.status === "Pending" ? (
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  <button style={buttonStyle} onClick={() => handleReferral(item, "Successful")}>Approve</button>
                  <button style={{ ...buttonStyle, background: "#4a2632" }} onClick={() => handleReferral(item, "Rejected")}>Reject</button>
                </div>
              ) : "-",
            ],
          }))
        )}

      {!loading && tab === "Audit Logs" &&
        renderTable(
          ["ID", "Administrator", "Action", "Target", "Details", "Date"],
          (data?.logs || []).map((item) => ({
            id: item.id,
            cells: [
              item.id,
              item.admin_name,
              item.action,
              `${item.target_type || ""} ${item.target_id || ""}`,
              item.details,
              item.created_at,
            ],
          }))
        )}
    </section>
  );
}
