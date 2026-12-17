import { useEffect, useState, useCallback } from 'react'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import Auth from './pages/Auth'
import Calendar from './pages/Calendar'
import Profile from './pages/Profile'
import Info from './pages/Info'
import TrainerPanel from './pages/TrainerPanel'
import MojProgres from './pages/MojProgres'
import MojaStrava from './pages/MojaStrava'
import ReviewSheet from './components/ReviewSheet'
import { usePushNotifications } from './hooks/usePushNotifications'
import { supabase } from './lib/supabase'
import { isHolidaySeason, getHolidayState, getHolidayBanner, getSnowflakes } from './lib/holidays'
import './index.css'

const MEMBERSHIP_LABEL = { gold: 'Gold', silver: 'Silver', basic: 'Basic kurz', single: 'Jednorazovy' }

const FEMALE_EMOJIS = ['\u{1F984}', '\u{1F484}', '\u{1F439}', '\u{1F412}', '\u{2764}\u{FE0F}', '\u{1F33A}']
const MALE_EMOJIS = ['\u{1F575}\u{FE0F}\u{200D}\u{2642}\u{FE0F}', '\u{1F3CB}\u{1F3FB}\u{200D}\u{2642}\u{FE0F}', '\u{1F57A}', '\u{1F947}', '\u{1F9F8}']

// Jednoduchy odhad podla krstneho mena (slovenske zenske mena takmer vzdy
// koncia na "a"). Nie je to 100% presne, ale na zabavne emoji a jemne farby v hlavicke staci.
function isFemale(fullName) {
  const first = (fullName || '').trim().split(' ')[0].toLowerCase()
  return first.endsWith('a')
}

function pickAvatarEmoji(uid, fullName) {
  const list = isFemale(fullName) ? FEMALE_EMOJIS : MALE_EMOJIS
  let hash = 0
  for (let i = 0; i < (uid || '').length; i++) hash = (hash * 31 + uid.charCodeAt(i)) >>> 0
  return list[hash % list.length]
}

function getInitials(name) {
  if (!name) return '?'
  const parts = name.trim().split(' ')
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return parts[0][0].toUpperCase()
}

const MOTIVATIONAL_TEXTS = [
  'Dnes je skvelý deň na tréning!',
  'Každý tréning sa počíta \u{1F4AA}',
  'Tvoje telo ti podakuje!',
  'Konzistencia je kluc k uspechu!',
]

function AppInner() {
  const { user, profile, loading, isTrainer } = useAuth()
  const [tab, setTab] = useState('calendar')
  const [membership, setMembership] = useState(null)
  const [membershipDetails, setMembershipDetails] = useState(null)
  const [showReview, setShowReview] = useState(false)
  const [showResolution, setShowResolution] = useState(false)
  const [resolution, setResolution] = useState('')
  const [resolutionSaved, setResolutionSaved] = useState(false)
  const [resolutionSaving, setResolutionSaving] = useState(false)

  const handleReviewMessage = useCallback(() => {
    setShowReview(true)
  }, [])

  usePushNotifications(user, handleReviewMessage)

  // Holiday season — snowflakes + xmas class
  const xmas = isHolidaySeason()
  const holidayState = getHolidayState()
  const banner = getHolidayBanner(holidayState)

  useEffect(() => {
    if (xmas) document.documentElement.classList.add('xmas-active')
    else document.documentElement.classList.remove('xmas-active')
    return () => document.documentElement.classList.remove('xmas-active')
  }, [xmas])

  useEffect(() => {
    if (!user) { setMembership(null); setMembershipDetails(null); return }
    const today = new Date().toISOString().split('T')[0]
    supabase.from('credits').select('membership_type, amount, expires_at')
      .eq('client_firebase_uid', user.uid).eq('is_active', true)
      .lte('starts_at', today).gte('expires_at', today)
      .order('expires_at').limit(1).maybeSingle()
      .then(({ data }) => {
        setMembership(data?.membership_type || null)
        setMembershipDetails(data || null)
      })
  }, [user])

  // Load existing resolution
  useEffect(() => {
    if (!user || holidayState !== 'new-year') return
    supabase.from('client_profiles').select('new_year_resolution')
      .eq('firebase_uid', user.uid).maybeSingle()
      .then(({ data }) => {
        if (data?.new_year_resolution) {
          setResolution(data.new_year_resolution)
          setResolutionSaved(true)
        } else {
          // Show modal after 2s if no resolution yet
          const t = setTimeout(() => setShowResolution(true), 2000)
          return () => clearTimeout(t)
        }
      })
  }, [user, holidayState])

  async function saveResolution() {
    if (!resolution.trim()) return
    setResolutionSaving(true)
    await supabase.from('client_profiles')
      .update({ new_year_resolution: resolution.trim() })
      .eq('firebase_uid', user.uid)
    setResolutionSaving(false)
    setResolutionSaved(true)
    setShowResolution(false)
  }

  const female = profile ? isFemale(profile.full_name) : false
  useEffect(() => {
    document.documentElement.setAttribute('data-gender', female ? 'f' : 'm')
  }, [female])

  if (loading) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg)' }}>
      <div style={{ textAlign: 'center' }}>
        <img src="/logo.png" alt="BaseGym" style={{ width: '60px', height: '60px', margin: '0 auto 12px', display: 'block' }} />
        <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Načítavam...</p>
      </div>
    </div>
  )

  if (!user) return <Auth />

  const tabs = [
    { id: 'calendar', label: 'Rezervácie' },
    { id: 'progres', label: 'Môj progres' },
    { id: 'strava', label: 'Strava' },
    { id: 'profile', label: 'Môj profil' },
    { id: 'info', label: 'Informácie' },
  ]
  if (isTrainer) tabs.push({ id: 'trainer', label: 'Tréner' })

  const firstName = profile?.nickname || profile?.full_name?.split(' ')[0] || ''
  const motivText = MOTIVATIONAL_TEXTS[new Date().getDate() % MOTIVATIONAL_TEXTS.length]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--page-bg)' }}>
      {/* ═══ New Header ═══ */}
      <div style={{ background: 'white', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ maxWidth: '680px', margin: '0 auto', padding: '14px 20px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src="/logo.png" alt="BaseGym BB" style={{ width: '38px', height: '38px', objectFit: 'contain', borderRadius: '50%', background: 'var(--green-dark)', padding: '4px' }} />
            <span className="display" style={{ fontSize: '17px', color: 'var(--name-color)' }}>{xmas ? '\u{1F384} ' : ''}BaseGym BB</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {profile && (
              <div style={{
                width: '36px', height: '36px', borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--grad-from), var(--grad-to))',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'white', fontSize: '13px', fontWeight: '700', letterSpacing: '0.5px'
              }}>
                {getInitials(profile.full_name)}
              </div>
            )}
          </div>
        </div>
        {/* Pill tab navigation */}
        <div style={{ background: 'var(--menu-bg)', borderTop: '1px solid var(--border)', borderBottom: '2px solid var(--menu-accent)' }}>
          <div style={{ maxWidth: '680px', margin: '0 auto', padding: '6px 16px', display: 'flex', gap: '4px' }}>
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{
                padding: '6px 13px', borderRadius: '999px', border: 'none', cursor: 'pointer',
                background: tab === t.id ? 'var(--menu-active-bg)' : 'transparent',
                color: tab === t.id ? 'var(--menu-active-text)' : 'var(--text-muted)',
                fontWeight: tab === t.id ? '700' : '500', fontSize: '12.5px',
                boxShadow: tab === t.id ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                display: 'flex', alignItems: 'center', gap: '5px'
              }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Holiday banner */}
      {banner && (
        <div className="holiday-banner" style={{ background: banner.bg, color: banner.color }}>
          {banner.text}
        </div>
      )}

      {/* ═══ Greeting section ═══ */}
      {tab === 'calendar' && profile && (
        <div className="greeting-section" style={{ maxWidth: '680px', margin: '0 auto' }}>
          <h2>Ahoj, {firstName}! {'\u{1F44B}'}</h2>
          <p>{motivText}</p>
        </div>
      )}

      {/* ═══ Membership card ═══ */}
      {tab === 'calendar' && membershipDetails && (
        <div className="membership-card" style={{ maxWidth: '648px', margin: '0 auto' }}>
          <div className="mc-top">
            <div>
              <div className="mc-credits">{membershipDetails.amount}</div>
              <div className="mc-credits-label">kreditov</div>
            </div>
            <div className="mc-active-badge">{'✓'} Aktívne</div>
          </div>
          <div className="mc-bottom">
            <div className="mc-expiry">Platné do <strong>{new Date(membershipDetails.expires_at).toLocaleDateString('sk-SK')}</strong></div>
            <button className="mc-manage-btn" onClick={() => setTab('profile')}>Spravovať permanentku</button>
          </div>
        </div>
      )}

      <div style={{ maxWidth: '680px', margin: '0 auto', padding: '20px 20px 40px' }}>
        {tab === 'calendar' && <Calendar />}
        {tab === 'progres' && <MojProgres />}
        {tab === 'strava' && <MojaStrava />}
        {tab === 'profile' && <Profile />}
        {tab === 'info' && <Info />}
        {tab === 'trainer' && isTrainer && <TrainerPanel />}
      </div>

      {/* Snowflakes */}
      {xmas && getSnowflakes().map((f, i) => (
        <div key={i} className="snowflake" style={{
          left: f.left, fontSize: `${f.size}px`,
          animationDuration: `${f.duration}s`,
          animationDelay: `${f.delay}s`
        }}>{f.char}</div>
      ))}

      {/* New Year resolution modal */}
      {showResolution && (
        <div className="resolution-overlay" onClick={e => e.target === e.currentTarget && setShowResolution(false)}>
          <div className="resolution-modal">
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <div style={{ fontSize: '40px', marginBottom: '8px' }}>{'\u{1F3AF}'}</div>
              <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--green-dark)', marginBottom: '6px' }}>Novoročné predsavzatia 2027</h2>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Čo chceš tento rok dosiahnuť? Zapíš si svoje ciele a vrátime sa k nim!</p>
            </div>
            <textarea
              value={resolution}
              onChange={e => setResolution(e.target.value)}
              placeholder="Napr. chodiť 3× týždenne, zhodiť 5kg, spraviť prvý pull-up..."
              rows={4}
              style={{
                width: '100%', padding: '12px', borderRadius: '10px',
                border: '1.5px solid var(--border-md)', fontFamily: 'Poppins, sans-serif',
                fontSize: '14px', resize: 'vertical', outline: 'none'
              }}
            />
            <div style={{ display: 'flex', gap: '10px', marginTop: '16px' }}>
              <button onClick={() => setShowResolution(false)} style={{
                flex: 1, padding: '11px', borderRadius: '10px', border: '1.5px solid var(--border-md)',
                background: 'white', color: 'var(--text-muted)', fontWeight: '600', fontSize: '14px', cursor: 'pointer'
              }}>Neskôr</button>
              <button onClick={saveResolution} disabled={resolutionSaving || !resolution.trim()} style={{
                flex: 1, padding: '11px', borderRadius: '10px', border: 'none',
                background: 'var(--green)', color: 'white', fontWeight: '600', fontSize: '14px',
                cursor: resolutionSaving ? 'not-allowed' : 'pointer', opacity: resolutionSaving ? 0.7 : 1
              }}>{resolutionSaving ? 'Ukladám...' : 'Uložiť \u{1F4AA}'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Review sheet — shown after training session */}
      <ReviewSheet user={user} />
    </div>
  )
}

export default function App() {
  return <AuthProvider><AppInner /></AuthProvider>
}
