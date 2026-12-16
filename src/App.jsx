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

const MEMBERSHIP_LABEL = { gold: 'Gold', silver: 'Silver', basic: 'Basic kurz', single: 'JednorÃ¡zovÃ½' }

const FEMALE_EMOJIS = ['ð¦', 'ð', 'ð¹', 'ð', 'â¤ï¸', 'ðº']
const MALE_EMOJIS = ['ðµï¸ââï¸', 'ðð»ââï¸', 'ðº', 'ð¥', 'ð§¸']

// JednoduchÃ½ odhad podÄ¾a krstnÃ©ho mena (slovenskÃ© Å¾enskÃ© menÃ¡ takmer vÅ¾dy
// konÄia na "a"). Nie je to 100% presnÃ©, ale na zÃ¡bavnÃ© emoji a jemnÃ© farby v hlaviÄke staÄÃ­.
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

function AppInner() {
  const { user, profile, loading, isTrainer } = useAuth()
  const [tab, setTab] = useState('calendar')
  const [membership, setMembership] = useState(null)
  const [showReview, setShowReview] = useState(false)
  const [showResolution, setShowResolution] = useState(false)
  const [resolution, setResolution] = useState('')
  const [resolutionSaved, setResolutionSaved] = useState(false)
  const [resolutionSaving, setResolutionSaving] = useState(false)

  const handleReviewMessage = useCallback(() => {
    setShowReview(true)
  }, [])

  usePushNotifications(user, handleReviewMessage)

  // Holiday season â snowflakes + xmas class
  const xmas = isHolidaySeason()
  const holidayState = getHolidayState()
  const banner = getHolidayBanner(holidayState)

  useEffect(() => {
    if (xmas) document.documentElement.classList.add('xmas-active')
    else document.documentElement.classList.remove('xmas-active')
    return () => document.documentElement.classList.remove('xmas-active')
  }, [xmas])

  useEffect(() => {
    if (!user) { setMembership(null); return }
    const today = new Date().toISOString().split('T')[0]
    supabase.from('credits').select('membership_type')
      .eq('client_firebase_uid', user.uid).eq('is_active', true)
      .lte('starts_at', today).gte('expires_at', today)
      .order('expires_at').limit(1).maybeSingle()
      .then(({ data }) => setMembership(data?.membership_type || null))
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
        <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>NaÄÃ­tavam...</p>
      </div>
    </div>
  )

  if (!user) return <Auth />

  const tabs = [
    { id: 'calendar', label: 'RezervÃ¡cie' },
    { id: 'progres', label: 'MÃ´j progres' },
    { id: 'strava', label: 'Strava' },
    { id: 'profile', label: 'MÃ´j profil' },
    { id: 'info', label: 'InformÃ¡cie' },
  ]
  if (isTrainer) tabs.push({ id: 'trainer', label: 'TrÃ©ner' })

  return (
    <div style={{ minHeight: '100vh', background: 'var(--page-bg)' }}>
      <div style={{ background: 'white', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ maxWidth: '680px', margin: '0 auto', padding: '0 16px', display: 'flex', alignItems: 'center', height: '52px', gap: '9px' }}>
          <img src="/logo.png" alt="BaseGym BB" style={{ width: '30px', height: '30px', objectFit: 'contain', flexShrink: 0, borderRadius: '7px' }} />
          <span className="display" style={{ fontSize: '17px', color: 'var(--name-color)', flex: 1 }}>{xmas ? 'ð ' : ''}BaseGym BB</span>
          {profile && (
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '15px', fontWeight: '700', color: 'var(--text)' }}>{profile.nickname || profile.full_name?.split(' ')[0]}</span>
              {membership && (
                <span style={{ background: 'var(--badge-bg)', color: 'var(--badge-text)', fontSize: '10.5px', fontWeight: '700', padding: '2px 8px', borderRadius: '999px' }}>
                  {MEMBERSHIP_LABEL[membership] || membership}
                </span>
              )}
            </span>
          )}
        </div>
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
              <div style={{ fontSize: '40px', marginBottom: '8px' }}>ð¯</div>
              <h2 style={{ fontSize: '20px', fontWeight: '800', color: 'var(--green-dark)', marginBottom: '6px' }}>NovoroÄnÃ© predsavzatia 2027</h2>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Äo chceÅ¡ tento rok dosiahnuÅ¥? ZapÃ­Å¡ si svoje ciele a vrÃ¡time sa k nim!</p>
            </div>
            <textarea
              value={resolution}
              onChange={e => setResolution(e.target.value)}
              placeholder="Napr. chodiÅ¥ 3Ã tÃ½Å¾denne, zhodiÅ¥ 5kg, spraviÅ¥ prvÃ½ pull-up..."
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
              }}>NeskÃ´r</button>
              <button onClick={saveResolution} disabled={resolutionSaving || !resolution.trim()} style={{
                flex: 1, padding: '11px', borderRadius: '10px', border: 'none',
                background: 'var(--green)', color: 'white', fontWeight: '600', fontSize: '14px',
                cursor: resolutionSaving ? 'not-allowed' : 'pointer', opacity: resolutionSaving ? 0.7 : 1
              }}>{resolutionSaving ? 'UkladÃ¡m...' : 'UloÅ¾iÅ¥ ðª'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Review sheet â shown after training session */}
      <ReviewSheet user={user} />
    </div>
  )
}

export default function App() {
  return <AuthProvider><AppInner /></AuthProvider>
}
