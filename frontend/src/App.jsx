
import { useState, useEffect } from 'react'
import AuthPage from './AuthPage'
import AdminPanel from './AdminPanel'

import {
  getCurrentUser,
  updateCurrentUser,
  getRewards,
  getRewardActivity,
  getAchievements,
  getProfileSummary,
  getUserWalletTransactions,
  getUserWithdrawals,
  createUserWithdrawal,
  getUserReferrals
} from './api'
import {
  LayoutDashboard, UserRound, Gift, Trophy, Wallet,
  Users, Settings, Bell, Search, ChevronDown,
  Eye, EyeOff, ArrowUpRight, Sparkles, Zap,
  Menu, X, CircleHelp, Activity, Star, Gem, Coins,
  ShieldCheck, CalendarDays, Mail, Hash, Clock, Copy, Check,
  Medal, TrendingUp, Info, Clock3
} from 'lucide-react'

import './App.css'


// Sidebar navigation
const navigation = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'My Profile', icon: UserRound },
  { label: 'Rewards', icon: Gift },
  { label: 'Achievements', icon: Trophy },
  { label: 'Wallet', icon: Wallet },
  { label: 'Referrals', icon: Users },
]


const routeToPage = {
  '/': 'Overview', '/user-profile': 'My Profile', '/rewards': 'Rewards',
  '/achievements': 'Achievements', '/wallet': 'Wallet', '/referrals': 'Referrals',
  '/settings': 'Settings', '/admin/login': 'Admin', '/admin/dashboard': 'Admin'
}
const pageToRoute = Object.fromEntries(Object.entries(routeToPage).map(([path, page]) => [page, path]))

function App() {
  console.log('VELoop App component rendered')
  const [rewardBalances, setRewardBalances] = useState(null)
  const [rewardsLoading, setRewardsLoading] = useState(false)
  const [rewardsError, setRewardsError] = useState('')
  const [activities, setActivities] = useState([])
  const [activitiesLoading, setActivitiesLoading] = useState(false)
  const [activitiesError, setActivitiesError] = useState('')
  const [achievements, setAchievements] = useState([])
  const [achievementsLoading, setAchievementsLoading] = useState(false)
  const [achievementsError, setAchievementsError] = useState('')
  const [profileSummary, setProfileSummary] = useState(null)
  const [profileSummaryLoading, setProfileSummaryLoading] = useState(false)
  const [profileSummaryError, setProfileSummaryError] = useState('')
  const [profileRetry, setProfileRetry] = useState(0)
  const [walletTransactions, setWalletTransactions] = useState([])
  const [userWithdrawals, setUserWithdrawals] = useState([])
  const [userReferrals, setUserReferrals] = useState([])
  const [featureLoading, setFeatureLoading] = useState(false)
  const [featureError, setFeatureError] = useState('')
  const [featureRetry, setFeatureRetry] = useState(0)
  const [featureFeedback, setFeatureFeedback] = useState('')
  const [withdrawalForm, setWithdrawalForm] = useState({ amount: '', currency: 'VE' })
  const [withdrawalBusy, setWithdrawalBusy] = useState(false)
  const [mobileMenu, setMobileMenu] = useState(false)

  const [token, setToken] = useState(() =>
    localStorage.getItem('veloop_token')
  )
  const [active, setActive] = useState(() => routeToPage[window.location.pathname] || 'Overview')
  const [balanceVisible, setBalanceVisible] = useState(true)
  const [notificationsOpen, setNotificationsOpen] = useState(false)

  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [profileName, setProfileName] = useState('')
  const [profileEmail, setProfileEmail] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  useEffect(() => {
    const syncRoute = () => setActive(routeToPage[window.location.pathname] || 'Overview')
    window.addEventListener('popstate', syncRoute)
    return () => window.removeEventListener('popstate', syncRoute)
  }, [])

  useEffect(() => {
    async function loadUser() {
      if (!token) {
        setUser(null)
        setAuthLoading(false)
        return
      }

      try {
        const data = await getCurrentUser(token)

        setUser(data.user)
        setProfileName(data.user.name)
        setProfileEmail(data.user.email)
      } catch (error) {
        localStorage.removeItem('veloop_token')
        setToken(null)
        setUser(null)
      } finally {
        setAuthLoading(false)
      }
    }


    loadUser()
  }, [token])

  useEffect(() => {
    if (user && active === 'Admin' && user.role !== 'admin') {
      setActive('Overview')
      window.history.replaceState({}, '', '/')
    }
  }, [user, active])

  useEffect(() => {
    let cancelled = false

    async function loadRewards() {
      if (!token || !user) {
        setRewardBalances(null)
        return
      }

      setRewardsLoading(true)
      setRewardsError('')

      try {
        const data = await getRewards(token)

        if (!cancelled) {
          setRewardBalances(data.rewards)
        }
      } catch (error) {
        if (!cancelled) {
          setRewardsError(error.message)
        }
      } finally {
        if (!cancelled) {
          setRewardsLoading(false)
        }
      }
    }

    loadRewards()

    return () => {
      cancelled = true
    }
  }, [token, user])
  useEffect(() => {
    let cancelled = false

    async function loadActivities() {
      if (!token || !user) {
        setActivities([])
        return
      }

      setActivitiesLoading(true)
      setActivitiesError('')

      try {
        const data = await getRewardActivity(token)

        if (!cancelled) {
          setActivities(data.activities || [])
        }
      } catch (error) {
        if (!cancelled) {
          setActivitiesError(error.message)
        }
      } finally {
        if (!cancelled) {
          setActivitiesLoading(false)
        }
      }
    }

    loadActivities()

    return () => {
      cancelled = true
    }
  }, [token, user, profileRetry])
  useEffect(() => {
    let cancelled = false

    async function loadAchievements() {
      if (!token || !user) {
        setAchievements([])
        return
      }

      setAchievementsLoading(true)
      setAchievementsError('')

      try {
        const data = await getAchievements(token)

        if (!cancelled) {
          setAchievements(data.achievements || [])
        }
      } catch (error) {
        if (!cancelled) {
          setAchievementsError(error.message)
        }
      } finally {
        if (!cancelled) {
          setAchievementsLoading(false)
        }
      }
    }

    loadAchievements()

    return () => {
      cancelled = true
    }
  }, [token, user, profileRetry])

  useEffect(() => {
    let cancelled = false
    async function loadProfileSummary() {
      if (!token || !user) {
        setProfileSummary(null)
        setProfileSummaryLoading(false)
        return
      }
      setProfileSummaryLoading(true)
      setProfileSummaryError('')
      try {
        const data = await getProfileSummary(token)
        if (!cancelled) setProfileSummary(data)
      } catch (error) {
        if (!cancelled) setProfileSummaryError(error.message || 'Unable to load profile details.')
      } finally {
        if (!cancelled) setProfileSummaryLoading(false)
      }
    }
    loadProfileSummary()
    return () => { cancelled = true }
  }, [token, user, profileRetry])

  useEffect(() => {
    let cancelled = false
    async function loadFeatureData() {
      if (!token || !user || !['Wallet', 'Referrals'].includes(active)) return
      setFeatureLoading(true)
      setFeatureError('')
      try {
        if (active === 'Wallet') {
          const [transactionsResult, withdrawalsResult] = await Promise.all([
            getUserWalletTransactions(token),
            getUserWithdrawals(token),
          ])
          if (!cancelled) {
            setWalletTransactions(transactionsResult.transactions || [])
            setUserWithdrawals(withdrawalsResult.withdrawals || [])
          }
        }
        if (active === 'Referrals') {
          const result = await getUserReferrals(token)
          if (!cancelled) setUserReferrals(result.referrals || [])
        }
      } catch (error) {
        if (!cancelled) setFeatureError(error.message || 'Unable to load this section.')
      } finally {
        if (!cancelled) setFeatureLoading(false)
      }
    }
    loadFeatureData()
    return () => { cancelled = true }
  }, [token, user, active, featureRetry])

  async function handleWithdrawalSubmit(event) {
    event.preventDefault()
    if (withdrawalBusy) return
    const amount = Number(withdrawalForm.amount)
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setFeatureFeedback('Enter a positive whole-number amount.')
      return
    }
    setWithdrawalBusy(true)
    setFeatureFeedback('')
    setFeatureError('')
    try {
      const result = await createUserWithdrawal(token, {
        amount,
        currency: withdrawalForm.currency,
      })
      setFeatureFeedback(result.message || 'Withdrawal request submitted for review.')
      const latestRewards = await getRewards(token)
      setRewardBalances(latestRewards.rewards)
      setWithdrawalForm({ amount: '', currency: 'VE' })
      setFeatureRetry((value) => value + 1)
      setProfileRetry((value) => value + 1)
    } catch (error) {
      setFeatureError(error.message || 'Unable to submit withdrawal request.')
    } finally {
      setWithdrawalBusy(false)
    }
  }

  async function copyReferralCode() {
    const code = profileSummary?.referrals?.referral_code || profileSummary?.profile?.referral_code
    if (!code) return
    try {
      await navigator.clipboard.writeText(code)
      setFeatureFeedback('Referral code copied.')
    } catch {
      setFeatureFeedback(`Referral code: ${code}`)
    }
  }

  const handleLogin = (data) => {
    if (!data.token) {
      alert('Login response did not contain an authentication token.')
      return
    }

    localStorage.setItem('veloop_token', data.token)
    setAuthLoading(true)
    setToken(data.token)
  }

  const handleLogout = () => {
    window.history.replaceState({}, '', '/')
    localStorage.removeItem('veloop_token')
    setToken(null)
    setUser(null)
    setActive('Overview')
    setIsEditingProfile(false)
  }
  const handleSaveProfile = async () => {
    setProfileError('')

    if (!profileName.trim() || !profileEmail.trim()) {
      setProfileError('Name and email are required.')
      return
    }

    setProfileSaving(true)

    try {
      const data = await updateCurrentUser(token, {
        name: profileName.trim(),
        email: profileEmail.trim()
      })

      setUser(data.user)
      setProfileSummary((current) => current ? {
        ...current, profile: { ...current.profile, ...data.user }
      } : current)
      setProfileName(data.user.name)
      setProfileEmail(data.user.email)
      setIsEditingProfile(false)

      alert('Profile updated successfully!')
    } catch (error) {
      setProfileError(error.message)
    } finally {
      setProfileSaving(false)
    }
  }
  const masked = '••••'

  // Reward asset presentation metadata; balances are loaded from the backend.
  const rewards = [
    {
      name: 'VE Balance',
      key: 've_balance',
      unit: 'VE',
      icon: Coins,
      color: 'purple',
    },
    {
      name: 'SVE Balance',
      key: 'sve_balance',
      unit: 'SVE',
      icon: Gem,
      color: 'blue',
    },
    {
      name: 'Gems',
      key: 'gems',
      unit: 'Gems',
      icon: Sparkles,
      color: 'pink',
    },
    {
      name: 'Tokens',
      key: 'tokens',
      unit: 'Tokens',
      icon: Wallet,
      color: 'orange',
    },
  ]
  const handleNavigation = (page) => {
    setActive(page)
    const nextPath = pageToRoute[page] || '/'
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath)
    setMobileMenu(false)
    setNotificationsOpen(false)
  }

  // Reusable reward cards
  const RewardCards = () => (
    <>
      <div className="section-heading">
        <div>
          <h2>Your rewards</h2>
          <p>Keep track of everything you've earned.</p>
        </div>

        <button
          className="text-action"
          onClick={() => setBalanceVisible(!balanceVisible)}
        >
          {balanceVisible
            ? <EyeOff size={16} />
            : <Eye size={16} />
          }
          {balanceVisible ? 'Hide balances' : 'Show balances'}
        </button>
      </div>

      {rewardsLoading && (
        <p>Loading your rewards...</p>
      )}

      {rewardsError && (
        <p style={{ color: '#ff6b81' }}>
          {rewardsError}
        </p>
      )}

      {!rewardsLoading && !rewardsError && rewardBalances && (
        <div className="rewards-grid">
          {rewards.map(reward => {
            const Icon = reward.icon

            return (
              <article className="reward-card" key={reward.key}>
                <div className="reward-card-top">
                  <div className={`reward-icon ${reward.color}`}>
                    <Icon size={20} />
                  </div>

                </div>

                <p>{reward.name}</p>

                <div className="reward-value">
                  {balanceVisible
                    ? Number(rewardBalances[reward.key]).toLocaleString('en-IN')
                    : masked}
                  <span>{reward.unit}</span>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
  // Reusable activity list
  const ActivityList = () => {
    const activityIcons = {
      zap: Zap,
      trophy: Trophy,
      users: Users,
    }

    if (activitiesLoading) {
      return <p>Loading reward activity...</p>
    }

    if (activitiesError) {
      return (
        <p style={{ color: '#ff6b81' }} role="alert">
          {activitiesError}{' '}
          <button type="button" onClick={() => setProfileRetry((value) => value + 1)}>Retry</button>
        </p>
      )
    }

    if (activities.length === 0) {
      return <p>No reward activity yet.</p>
    }

    return (
      <div className="activity-list">
        {activities.map((activity) => {
          const Icon = activityIcons[activity.icon] || Activity

          return (
            <div className="activity-row" key={activity.id}>
              <div className="activity-icon">
                <Icon size={18} />
              </div>

              <div className="activity-description">
                <strong>{activity.title}</strong>
                <span>{activity.detail}</span>
              </div>

              <div className="activity-amount">
                {activity.amount}
              </div>

              <span className="activity-status">
                {activity.status}
              </span>
            </div>
          )
        })}
      </div>
    )
  }
  // Overview page
  const OverviewPage = () => (
    <>
      <section className="level-banner">
        <div className="level-content">
          <div className="level-label">
            <span className="level-star">
              <Star size={13} fill="currentColor" />
            </span>
            YOUR CURRENT JOURNEY
          </div>

          <h2>{profileSummary?.level_progress?.configured
            ? `Level ${profileSummary.level_progress.current_level} — ${profileSummary.level_progress.current_level_name}`
            : 'Your rewards journey'}</h2>

          <p>
            Your progress is calculated from your saved account data.
          </p>

          {profileSummary?.level_progress?.configured ? (
            <>
              <div className="xp-line">
                <div className="xp-track">
                  <div className="xp-fill" style={{ width: `${profileSummary.level_progress.progress_percent}%` }} />
                </div>
                <span>{Number(profileSummary.level_progress.current_xp).toLocaleString('en-IN')} XP</span>
              </div>
              <div className="xp-footnote">
                {profileSummary.level_progress.is_max_level
                  ? 'You have reached the highest configured level.'
                  : `${profileSummary.level_progress.xp_remaining.toLocaleString('en-IN')} XP to Level ${profileSummary.level_progress.next_level}`}
              </div>
            </>
          ) : <div className="xp-footnote">Level progression has not been configured.</div>}
        </div>

        <div className="level-visual">
          <div className="level-orbit orbit-one" />
          <div className="level-orbit orbit-two" />

          <div className="level-medal">
            <Trophy size={35} />
          </div>

          <div className="level-number">{profileSummary?.level_progress?.current_level ?? '—'}</div>
          <div className="level-caption">CURRENT LEVEL</div>
        </div>

        <div className="banner-sparkle sparkle-one">✦</div>
        <div className="banner-sparkle sparkle-two">✧</div>
      </section>

      <section className="section-block">
        <RewardCards />
      </section>

      <section className="middle-grid">
        <article className="panel growth-panel">
          <div className="section-heading">
            <div>
              <h2>Account activity</h2>
              <p>Recent persisted events from your account.</p>
            </div>
            <Activity size={22} color="#9479f5" />
          </div>
          <div className="profile-mini-activity">
            {(profileSummary?.recent_activity || []).slice(0, 4).map((item) => (
              <div className="profile-mini-activity-row" key={item.id}>
                <strong>{item.title}</strong>
                <span>{item.amount || item.status || 'Activity recorded'}</span>
              </div>
            ))}
            {!profileSummaryLoading && (!profileSummary?.recent_activity || profileSummary.recent_activity.length === 0) && (
              <p className="profile-muted">Your persisted account activity will appear here.</p>
            )}
          </div>
        </article>

        <article className="panel achievement-panel">
          <div className="section-heading">
            <div>
              <h2>Achievements</h2>
              <p>Celebrate your milestones.</p>
            </div>

            <button
              className="arrow-button"
              onClick={() => handleNavigation('Achievements')}
            >
              <ArrowUpRight size={18} />
            </button>
          </div>

            <div className="achievement-icon gold">
              <Trophy size={21} />
            </div>

            {achievementsLoading && <p>Loading achievements...</p>}

            {achievementsError && (
              <p style={{ color: '#ff6b81' }}>{achievementsError}</p>
            )}

            {!achievementsLoading && !achievementsError &&
              achievements.slice(0, 3).map((item) => {
                const icons = {
                  trophy: Trophy,
                  zap: Zap,
                  users: Users,
                  star: Star
                }

                const Icon = icons[item.icon] || Trophy
                const completed = item.status === 'Completed'

                return (
                  <div className="achievement-item" key={item.id}>
                    <div className="achievement-icon violet">
                      <Icon size={21} />
                    </div>

                    <div>
                      <strong>{item.title}</strong>
                      <span>{item.description}</span>
                    </div>

                    <span className={completed ? 'earned-check' : 'progress-mini'}>
                      {completed ? '✓' : `${item.progress}/${item.target}`}
                    </span>
                  </div>
                )
              })
            }
            <button
              className="all-achievements"
              onClick={() => handleNavigation('Achievements')}
            >
              Explore all achievements
              <ArrowUpRight size={15} />
            </button>
        </article>
      </section>

      <section className="panel activity-panel">
        <div className="section-heading">
          <div>
            <h2>Recent activity</h2>
            <p>Your latest rewards and milestones.</p>
          </div>

          <button
            className="text-action"
            onClick={() => handleNavigation('Rewards')}
          >
            View all activity
            <ArrowUpRight size={15} />
          </button>
        </div>

        <ActivityList />
      </section>
    </>
  )





  // Feature pages are built on authenticated backend records (not demo placeholders).
  const OtherPage = ({ title, description, icon: Icon, onSaveProfile }) => (
    <section className="feature-page panel">
      <div className="section-heading">
        <div><h2>{title}</h2><p>{description}</p></div>
        <Icon size={28} color="#9479f5" />
      </div>

      {featureError && <div className="feature-feedback error" role="alert">{featureError}<button onClick={() => setFeatureRetry((value) => value + 1)}>Retry</button></div>}
      {featureFeedback && <div className="feature-feedback" role="status">{featureFeedback}<button onClick={() => setFeatureFeedback('')} aria-label="Dismiss">Dismiss</button></div>}

      {title === 'Rewards' && (
        <>
          <div style={{ marginTop: 24 }}><RewardCards /></div>
          <div className="feature-subsection"><div className="section-heading"><div><h2>Reward activity</h2><p>Persisted reward events recorded for your account.</p></div></div><ActivityList /></div>
        </>
      )}

      {title === 'Achievements' && (
        <div className="feature-subsection">
          {achievementsLoading ? <p>Loading achievements…</p> : achievementsError ? <p className="feature-error">{achievementsError} <button onClick={() => setProfileRetry((value) => value + 1)}>Retry</button></p> : achievements.length ? (
            <div className="feature-record-list">{achievements.map((item) => {
              const done = String(item.status || '').toLowerCase() === 'completed'
              const progress = item.target > 0 ? Math.min(100, Math.round(item.progress / item.target * 100)) : 0
              return <article className="feature-record" key={item.id}><div className="feature-record-icon"><Trophy size={19} /></div><div className="feature-record-main"><strong>{item.title}</strong><p>{item.description}</p><div className="profile-achievement-track"><div style={{ width: `${done ? 100 : progress}%` }} /></div><small>{done ? 'Unlocked' : `${item.progress} / ${item.target} progress`}</small></div><span className={`feature-status ${done ? 'success' : 'pending'}`}>{done ? 'Unlocked' : 'In progress'}</span></article>
            })}</div>
          ) : <div className="feature-empty"><Trophy size={25}/><strong>No achievements recorded yet</strong><span>Achievements appear here when valid progress or unlock events are recorded by the backend.</span></div>}
        </div>
      )}

      {title === 'Wallet' && (
        <>
          <div className="feature-subsection"><RewardCards /></div>
          <div className="feature-subsection">
            <div className="section-heading"><div><h2>Request a withdrawal</h2><p>Your selected balance is reserved while an administrator reviews the request. No external payment is sent by this demo.</p></div><Wallet size={22}/></div>
            <form className="withdrawal-form" onSubmit={handleWithdrawalSubmit}>
              <label>Asset<select value={withdrawalForm.currency} onChange={(event) => setWithdrawalForm((old) => ({ ...old, currency: event.target.value }))}><option value="VE">VEs</option><option value="SVE">SVEs</option><option value="Gems">Gems</option><option value="Tokens">Tokens</option></select></label>
              <label>Amount<input type="number" min="1" step="1" required value={withdrawalForm.amount} onChange={(event) => setWithdrawalForm((old) => ({ ...old, amount: event.target.value }))} placeholder="Enter whole amount"/></label>
              <button type="submit" disabled={withdrawalBusy}>{withdrawalBusy ? 'Submitting…' : 'Submit request'}</button>
            </form>
          </div>
          <div className="feature-subsection">
            <div className="section-heading"><div><h2>Withdrawal requests</h2><p>Requests and status history for your account.</p></div></div>
            {featureLoading ? <p>Loading withdrawal requests…</p> : userWithdrawals.length ? <div className="feature-record-list">{userWithdrawals.map((item) => <article className="feature-record" key={item.id}><div className="feature-record-icon"><Wallet size={18}/></div><div className="feature-record-main"><strong>Request #{item.id} · {Number(item.amount).toLocaleString('en-IN')} {item.currency}</strong><p>Submitted {formatDate(item.created_at)}</p><small>{item.admin_note || 'Awaiting administrator review.'}</small>{item.status_history?.length > 0 && <div className="feature-history">{item.status_history.map((entry) => <span key={entry.id}>{entry.from_status ? `${entry.from_status} → ` : ''}{entry.to_status} · {formatDate(entry.created_at)}{entry.note ? ` · ${entry.note}` : ''}</span>)}</div>}</div><span className={`feature-status ${String(item.status).toLowerCase() === 'approved' ? 'success' : String(item.status).toLowerCase() === 'rejected' ? 'danger' : 'pending'}`}>{item.status}</span></article>)}</div> : <div className="feature-empty"><Wallet size={24}/><strong>No withdrawal requests</strong><span>Your requests will appear here after you submit one.</span></div>}
          </div>
          <div className="feature-subsection">
            <div className="section-heading"><div><h2>Wallet transactions</h2><p>Recorded balance movements, including withdrawal reservations and refunds.</p></div></div>
            {featureLoading ? <p>Loading transactions…</p> : walletTransactions.length ? <div className="feature-table-wrap"><table className="feature-table"><thead><tr><th>Date</th><th>Type</th><th>Asset</th><th>Amount</th><th>Description</th></tr></thead><tbody>{walletTransactions.map((item) => <tr key={item.id}><td>{formatDate(item.created_at)}</td><td>{item.transaction_type}</td><td>{item.balance_type}</td><td className={Number(item.amount) < 0 ? 'amount-negative' : 'amount-positive'}>{Number(item.amount) > 0 ? '+' : ''}{Number(item.amount).toLocaleString('en-IN')}</td><td>{item.description}</td></tr>)}</tbody></table></div> : <div className="feature-empty compact"><Activity size={22}/><strong>No wallet transactions yet</strong><span>Transactions appear after an actual balance event is recorded.</span></div>}
          </div>
        </>
      )}

      {title === 'Referrals' && (
        <div className="feature-subsection">
          <div className="referral-share-box"><div><span>Your referral code</span><strong>{profileSummary?.referrals?.referral_code || profileSummary?.profile?.referral_code || 'Not available'}</strong></div><button type="button" onClick={copyReferralCode}><Copy size={15}/> Copy code</button></div>
          <div className="profile-metric-grid"><div className="profile-metric"><span>Total referrals</span><strong>{profileSummary?.referrals?.total ?? 0}</strong></div><div className="profile-metric"><span>Successful</span><strong>{profileSummary?.referrals?.successful ?? 0}</strong></div><div className="profile-metric"><span>Pending</span><strong>{profileSummary?.referrals?.pending ?? 0}</strong></div><div className="profile-metric"><span>Rewards earned</span><strong>{Number(profileSummary?.referrals?.rewards_earned ?? 0).toLocaleString('en-IN')}</strong></div></div>
          <div className="section-heading" style={{ marginTop: 26 }}><div><h2>Referral activity</h2><p>Only registrations using your referral code are listed.</p></div></div>
          {featureLoading ? <p>Loading referrals…</p> : userReferrals.length ? <div className="feature-record-list">{userReferrals.map((item) => <article className="feature-record" key={item.id}><div className="feature-record-icon"><Users size={18}/></div><div className="feature-record-main"><strong>{item.referred_user_name || 'Referred account'}</strong><p>Joined {formatDate(item.created_at)} · Code {item.referral_code}</p><small>Reward: {Number(item.reward_amount || 0).toLocaleString('en-IN')}</small></div><span className={`feature-status ${['success','successful','completed','approved'].includes(String(item.status).toLowerCase()) ? 'success' : 'pending'}`}>{item.status}</span></article>)}</div> : <div className="feature-empty"><Users size={24}/><strong>No referrals yet</strong><span>Share your code with a friend. Their registration will appear here as pending.</span></div>}
        </div>
      )}

      {title === 'Settings' && (
        <div className="feature-subsection">
          <div className="section-heading"><div><h2>Profile details</h2><p>Update the name and email associated with your account.</p></div><Settings size={22}/></div>
          <div className="settings-form">
            <label>Display name<input value={profileName} maxLength={100} onChange={(event) => setProfileName(event.target.value)} /></label>
            <label>Email address<input type="email" value={profileEmail} maxLength={120} onChange={(event) => setProfileEmail(event.target.value)} /></label>
            {profileError && <p className="feature-error">{profileError}</p>}
            <button type="button" disabled={profileSaving} onClick={onSaveProfile}>{profileSaving ? 'Saving…' : 'Save profile details'}</button>
          </div>
          <p className="profile-security-note"><ShieldCheck size={15}/> Passwords and authentication tokens are never displayed. Password change and email verification need a configured secure email workflow.</p>
        </div>
      )}
    </section>
  )

  if (authLoading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: '#0e0b1a',
        color: '#ffffff'
      }}>
        Loading VELoop...
      </div>
    )
  }

  if (!user) {
    return <AuthPage onLogin={handleLogin} />
  }

  return (
    <div className="app-shell">


      {mobileMenu && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
        />
      )}

      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-symbol">V</div>
          <span>
            VE<span className="brand-light">LOOP</span>
          </span>

          <button
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
          >
            <X />
          </button>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="side-nav">
          {(user?.role === 'admin'
  ? [...navigation, { label: 'Admin', icon: ShieldCheck }]
  : navigation
).map(item =>  {
            const Icon = item.icon

            return (
              <button
                key={item.label}
                className={`nav-item ${active === item.label ? 'active' : ''}`}
                onClick={() => handleNavigation(item.label)}
              >
                <Icon size={19} />
                <span>{item.label}</span>

                {item.label === 'Rewards' && (
                  <span className="nav-dot" />
                )}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <CircleHelp size={20} />
            </div>

            <strong>Need some help?</strong>
            <p>We're here to help you grow.</p>

            <button onClick={() => alert('Help centre coming soon!')}>
              Visit Help Centre
              <ArrowUpRight size={14} />
            </button>
          </div>

          <button
            className={`nav-item settings-link ${active === 'Settings' ? 'active' : ''}`}
            onClick={() => handleNavigation('Settings')}
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="sidebar-user">
            <div className="avatar">
              {user.name.charAt(0).toUpperCase()}
              <button
                className="text-action"
                onClick={handleLogout}
                style={{ marginTop: '12px' }}
              >
                Sign Out
              </button>
            </div>

            <div className="sidebar-user-info">
              <strong>{user.name}</strong>
              <span>{profileSummary?.level_progress?.configured ? `Level ${profileSummary.level_progress.current_level} Member` : 'VELoop Member'}</span>
            </div>

            <ChevronDown size={16} />
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-btn"
              onClick={() => setMobileMenu(true)}
            >
              <Menu />
            </button>

            <div className="breadcrumb">
              Workspace <span>/</span> <strong>{active}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={17} />
              <input placeholder="Search anything..." />
              <kbd>⌘ K</kbd>
            </div>

            <div className="notification-wrap">
              <button
                className="icon-button notification-button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
              >
                <Bell size={19} />
                <span className="notification-dot" />
              </button>

              {notificationsOpen && (
                <div className="notification-panel">
                  <strong>Recent account activity</strong>
                  {(profileSummary?.recent_activity || []).slice(0, 3).map((item) => (
                    <p key={item.id}><span className="notification-mini" />{item.title}: {item.amount || item.status || 'Recorded'}</p>
                  ))}
                  {(!profileSummary?.recent_activity || profileSummary.recent_activity.length === 0) && <p>No new account activity.</p>}
                  <button onClick={() => setNotificationsOpen(false)}>Close</button>
                </div>
              )}
            </div>

            <div className="topbar-profile">
              <div className="avatar small">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <ChevronDown size={15} />
            </div>
          </div>
        </header>

        <div className="page-container">
          <section className="welcome-row">
            <div>
              <div className="eyebrow">
                <Sparkles size={14} />
                YOUR REWARDS SPACE
              </div>

              <h1>
                Welcome back, {user.name} <span className="wave">✦</span>
              </h1>
              <p>
                Here's what's happening with your rewards today.
              </p>
            </div>

            
<button className="date-chip">
  <Activity size={16} />
  {new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  })}
</button>

          </section>

          {active === 'Overview' && <OverviewPage />}

          {active === 'My Profile' && (
            <ProfilePage
              isEditingProfile={isEditingProfile}
              setIsEditingProfile={setIsEditingProfile}
              profileName={profileName}
              setProfileName={setProfileName}
              profileEmail={profileEmail}
              setProfileEmail={setProfileEmail}
              savedProfile={user}
              onSave={handleSaveProfile}
              saving={profileSaving}
              error={profileError}
              profileData={profileSummary}
              loading={profileSummaryLoading}
              loadError={profileSummaryError}
              onRetry={() => setProfileRetry((value) => value + 1)}
              onNavigate={handleNavigation}
            />
          )}

          {active === 'Rewards' && (
            <OtherPage
              title="Rewards"
              description="View your reward balances and activity."
              icon={Gift}
              onSaveProfile={handleSaveProfile}
            />
          )}

          {active === 'Achievements' && (
            <OtherPage
              title="Achievements"
              description="Track your progress and completed achievements."
              icon={Trophy}
              onSaveProfile={handleSaveProfile}
            />
          )}

          {active === 'Wallet' && (
            <OtherPage
              title="Wallet"
              description="View your wallet balances and transactions."
              icon={Wallet}
              onSaveProfile={handleSaveProfile}
            />
          )}

          {active === 'Referrals' && (
            <OtherPage
              title="Referrals"
              description="Track your friends and referral rewards."
              icon={Users}
              onSaveProfile={handleSaveProfile}
            />
          )}
          {active === 'Admin' && user?.role === 'admin' && (
  <AdminPanel token={token} />
)}

          {active === 'Settings' && (
            <OtherPage
              title="Settings"
              description="Manage your account preferences."
              icon={Settings}
              onSaveProfile={handleSaveProfile}
            />
          )}

          <footer className="footer">
            <span>© 2026 VELOOP Rewards Platform</span>
            <span>
              Made for your growth
              <span className="footer-heart"> ♥</span>
            </span>
          </footer>
        </div>
      </main>
    </div>
  )
}



// Backend-driven profile command center.
const ProfilePage = ({
  isEditingProfile,
  setIsEditingProfile,
  profileName,
  setProfileName,
  profileEmail,
  setProfileEmail,
  savedProfile,
  onSave,
  saving,
  error,
  profileData,
  loading,
  loadError,
  onRetry,
  onNavigate
}) => {
  const [toast, setToast] = useState('')
  const data = profileData
  const profile = data?.profile || savedProfile
  const rewards = data?.rewards || {}
  const level = data?.level_progress || {}
  const withdrawals = data?.withdrawals || {}
  const referrals = data?.referrals || {}
  const achievements = data?.achievements || []
  const activities = data?.recent_activity || []
  const formatNumber = (value) => Number(value ?? 0).toLocaleString('en-IN')
  const formatDate = (value) => value
    ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : 'Not available for this account'

  async function copyValue(value, label) {
    if (!value) return
    try {
      await navigator.clipboard.writeText(String(value))
      setToast(`${label} copied`)
      window.setTimeout(() => setToast(''), 2200)
    } catch {
      setToast('Clipboard access is unavailable in this browser')
      window.setTimeout(() => setToast(''), 3000)
    }
  }

  if (loading && !data) {
    return (
      <section className="profile-page" aria-busy="true" aria-label="Loading profile">
        <div className="profile-skeleton profile-skeleton-hero" />
        <div className="profile-skeleton-grid">
          {Array.from({ length: 5 }).map((_, index) => <div className="profile-skeleton" key={index} />)}
        </div>
      </section>
    )
  }

  if (loadError && !data) {
    return (
      <section className="profile-page">
        <div className="profile-state-card" role="alert">
          <Info size={26} />
          <h2>Unable to load your profile</h2>
          <p>{loadError}</p>
          <button className="profile-primary-button" onClick={onRetry}>Try again</button>
        </div>
      </section>
    )
  }

  const initials = (profile?.name || 'V').trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  return (
    <section className="profile-page">
      <div className="profile-hero-card">
        <div className="profile-avatar-large">
          {profile?.profile_image_url
            ? <img src={profile.profile_image_url} alt={`${profile.name} profile`} />
            : <span>{initials}</span>}
        </div>
        <div className="profile-hero-copy">
          <span className="profile-eyebrow">YOUR VELoop PROFILE</span>
          <h2>{profile?.name || savedProfile.name}</h2>
          <p>{profile?.email || savedProfile.email}</p>
          <div className="profile-hero-tags">
            <span className="profile-status">{profile?.account_status || 'Status unavailable'}</span>
            {level?.configured && <span className="profile-level-tag">Level {level.current_level} · {level.current_level_name}</span>}
          </div>
        </div>
        <button className="profile-outline-button" onClick={() => setIsEditingProfile((value) => !value)}>
          {isEditingProfile ? 'Close editor' : 'Edit profile'}
        </button>
      </div>

      {isEditingProfile && (
        <div className="profile-panel profile-edit-panel">
          <div className="profile-section-heading"><div><h3>Personal information</h3><p>Update your display name and email.</p></div></div>
          <div className="profile-edit-grid">
            <label>Full name<input value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={100} /></label>
            <label>Email address<input type="email" value={profileEmail} onChange={(event) => setProfileEmail(event.target.value)} maxLength={120} /></label>
          </div>
          {error && <p className="profile-error" role="alert">{error}</p>}
          <div className="profile-button-row">
            <button className="profile-primary-button" onClick={onSave} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
            <button className="profile-outline-button" onClick={() => { setProfileName(savedProfile.name); setProfileEmail(savedProfile.email); setIsEditingProfile(false) }} disabled={saving}>Cancel</button>
          </div>
        </div>
      )}

      <div className="profile-section-heading profile-heading-spaced">
        <div><h3>Your reward assets</h3><p>Balances loaded from your account records. XP tracks progression and is not a redeemable currency.</p></div>
        <button className="profile-text-button" onClick={() => onNavigate('Wallet')}>Open wallet <ArrowUpRight size={15} /></button>
      </div>
      <div className="profile-reward-grid">
        {[
          { key: 've_balance', title: 'VEs', detail: 'VELoop reward balance', icon: Coins, accent: 'violet' },
          { key: 'sve_balance', title: 'SVEs', detail: 'Silver reward balance', icon: Gem, accent: 'silver' },
          { key: 'gems', title: 'Gems', detail: 'Gems balance', icon: Sparkles, accent: 'pink' },
          { key: 'tokens', title: 'Tokens', detail: 'Token balance', icon: Wallet, accent: 'amber' },
          { key: 'xp', title: 'XP', detail: 'Progression points · not redeemable', icon: Zap, accent: 'blue' },
        ].map((asset) => {
          const Icon = asset.icon
          return (
            <article className="profile-reward-card" key={asset.key}>
              <div className={`profile-asset-icon ${asset.accent}`}><Icon size={19} /></div>
              <span className="profile-asset-title">{asset.title}</span>
              <strong>{formatNumber(rewards[asset.key])}</strong>
              <small title={asset.detail}>{asset.detail}</small>
            </article>
          )
        })}
      </div>

      <div className="profile-main-grid">
        <article className="profile-panel profile-level-panel">
          <div className="profile-section-heading"><div><h3>Level progression</h3><p>Your level is calculated by the backend.</p></div><Medal size={23} /></div>
          {level.configured ? (
            <>
              <div className="profile-level-top"><div><span>Current level</span><strong>{String(level.current_level).padStart(2, '0')}</strong><b>{level.current_level_name}</b></div><div className="profile-level-xp"><strong>{formatNumber(level.current_xp)} XP</strong><span>{level.is_max_level ? 'Highest configured level' : `${formatNumber(level.xp_remaining)} XP remaining`}</span></div></div>
              <div className="profile-progress-track"><div style={{ width: `${level.progress_percent}%` }} /></div>
              <div className="profile-progress-footer"><span>{level.progress_percent}% complete</span><span>{level.is_max_level ? 'Max level' : `Next: ${level.next_level_name} · ${formatNumber(level.next_level_xp)} XP`}</span></div>
            </>
          ) : <p className="profile-muted">Level configuration is not available yet.</p>}
        </article>

        <article className="profile-panel">
          <div className="profile-section-heading"><div><h3>Withdrawal overview</h3><p>Only approved requests count as withdrawn.</p></div><Wallet size={22} /></div>
          <div className="profile-metric-grid">
            <div className="profile-metric"><span>Total requests</span><strong>{formatNumber(withdrawals.total_requests)}</strong></div>
            <div className="profile-metric"><span>Pending</span><strong>{formatNumber(withdrawals.pending)}</strong></div>
            <div className="profile-metric"><span>Approved</span><strong>{formatNumber(withdrawals.approved)}</strong></div>
            <div className="profile-metric"><span>Rejected / failed</span><strong>{formatNumber(withdrawals.rejected)}</strong></div>
          </div>
          <div className="profile-withdrawn-total"><span>Total successfully withdrawn</span><strong>{withdrawals.withdrawn_by_currency?.length
            ? withdrawals.withdrawn_by_currency.map((item) => `${formatNumber(item.amount)} ${item.currency}`).join(' · ')
            : '0'}</strong></div>
        </article>
      </div>

      <div className="profile-main-grid">
        <article className="profile-panel">
          <div className="profile-section-heading"><div><h3>Achievements</h3><p>Milestones recorded for your account.</p></div><Trophy size={22} /></div>
          {achievements.length ? (
            <div className="profile-achievement-list">
              {achievements.slice(0, 6).map((item) => {
                const done = String(item.status).toLowerCase() === 'completed'
                const percent = item.target > 0 ? Math.min(100, Math.round(item.progress / item.target * 100)) : 0
                return <div className="profile-achievement-row" key={item.id}><div className="profile-achievement-icon"><Trophy size={17} /></div><div className="profile-achievement-copy"><strong>{item.title}</strong><span>{item.description}</span>{!done && <div className="profile-achievement-track"><div style={{ width: `${percent}%` }} /></div>}</div><span className={`profile-achievement-status ${done ? 'complete' : ''}`}>{done ? 'Unlocked' : `${percent}%`}</span></div>
              })}
            </div>
          ) : <div className="profile-empty-state"><Trophy size={22} /><strong>No achievements recorded yet</strong><span>Unlocked badges will appear here when they are saved to your account.</span></div>}
          <button className="profile-text-button" onClick={() => onNavigate('Achievements')}>View achievements <ArrowUpRight size={15} /></button>
        </article>

        <article className="profile-panel">
          <div className="profile-section-heading"><div><h3>Referral snapshot</h3><p>Your saved referral activity.</p></div><Users size={22} /></div>
          <div className="profile-referral-code"><div><span>Your referral code</span><strong>{referrals.referral_code || profile?.referral_code || 'Not available'}</strong></div><button className="profile-copy-button" onClick={() => copyValue(referrals.referral_code || profile?.referral_code, 'Referral code')} aria-label="Copy referral code"><Copy size={16} /></button></div>
          <div className="profile-metric-grid profile-referral-metrics">
            <div className="profile-metric"><span>Total</span><strong>{formatNumber(referrals.total)}</strong></div>
            <div className="profile-metric"><span>Successful</span><strong>{formatNumber(referrals.successful)}</strong></div>
            <div className="profile-metric"><span>Pending</span><strong>{formatNumber(referrals.pending)}</strong></div>
            <div className="profile-metric"><span>Rewards earned</span><strong>{formatNumber(referrals.rewards_earned)}</strong></div>
          </div>
          <button className="profile-text-button" onClick={() => onNavigate('Referrals')}>Open referrals <ArrowUpRight size={15} /></button>
        </article>
      </div>

      <div className="profile-main-grid">
        <article className="profile-panel">
          <div className="profile-section-heading"><div><h3>Recent activity</h3><p>Latest persisted reward, transaction and withdrawal events.</p></div><Clock3 size={22} /></div>
          {activities.length ? (
            <div className="profile-activity-list">
              {activities.slice(0, 8).map((item) => <div className="profile-activity-row" key={item.id}><div className="profile-activity-icon"><Activity size={17} /></div><div className="profile-activity-copy"><strong>{item.title}</strong><span>{item.detail || 'Account event'}</span><small>{formatDate(item.created_at)}</small></div><div className="profile-activity-amount"><strong>{item.amount || '—'}</strong><span>{item.status || 'Recorded'}</span></div></div>)}
            </div>
          ) : <div className="profile-empty-state"><Activity size={22} /><strong>No recent activity</strong><span>Reward and account activity will appear after a real event is recorded.</span></div>}
        </article>

        <article className="profile-panel">
          <div className="profile-section-heading"><div><h3>Account information</h3><p>Identity and account details.</p></div><ShieldCheck size={22} /></div>
          <div className="profile-info-list">
            <div><span>Member ID</span><strong>#{profile?.id ?? savedProfile.id}</strong><button onClick={() => copyValue(profile?.id ?? savedProfile.id, 'Member ID')} aria-label="Copy member ID"><Copy size={14} /></button></div>
            <div><span>Email address</span><strong>{profile?.email || savedProfile.email}</strong></div>
            <div><span>Member since</span><strong>{formatDate(profile?.member_since)}</strong></div>
            <div><span>Account status</span><strong>{profile?.account_status || 'Not available'}</strong></div>
            <div><span>Account role</span><strong>{profile?.role || savedProfile.role || 'user'}</strong></div>
          </div>
          <p className="profile-security-note"><ShieldCheck size={15} /> Passwords and authentication tokens are never displayed here.</p>
        </article>
      </div>

      <article className="profile-panel profile-quick-actions">
        <div className="profile-section-heading"><div><h3>Quick actions</h3><p>Go to features available in this application.</p></div><TrendingUp size={22} /></div>
        <div className="profile-action-grid">
          {[['Rewards', Gift], ['Wallet', Wallet], ['Achievements', Trophy], ['Referrals', Users]].map(([label, Icon]) => <button key={label} className="profile-action-card" onClick={() => onNavigate(label)}><Icon size={19} /><span>{label}</span><ArrowUpRight size={15} /></button>)}
        </div>
      </article>
      {toast && <div className="profile-toast" role="status"><Check size={16} />{toast}</div>}
      {loadError && <p className="profile-inline-warning">Some profile information could not be refreshed: {loadError} <button onClick={onRetry}>Retry</button></p>}
    </section>
  )
}

export default App
