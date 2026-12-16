import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { getAttendedDates, computeStreak, computeBadges, computeMonthlyStats, weekBuckets, heatLevel, currentWeekProgress, DEFAULT_GOAL } from '../lib/progress'
import { getHolidayState } from '../lib/holidays'

const GOAL_PRESETS = [
  { goal: 2, icon: 'ð¢', title: 'VoÄ¾nÃ© tempo', sub: '1â2Ã/tÃ½Å¾deÅ', desc: 'UdrÅ¾iavanie formy, pravidelnÃ½ pohyb bez tlaku.' },
  { goal: 3, icon: 'ðµ', title: 'VyvÃ¡Å¾enÃ½ pokrok', sub: '3Ã/tÃ½Å¾deÅ', desc: 'Hranica, od ktorej vÃ¤ÄÅ¡ina Ä¾udÃ­ vidÃ­ reÃ¡lny vÃ½konnostnÃ½ posun.', recommended: true },
  { goal: 4, icon: 'ð ', title: 'ZrÃ½chlenÃ½ pokrok', sub: '4â5Ã/tÃ½Å¾deÅ', desc: 'Pre tÃ½ch, Äo chcÃº vÃ½sledky rÃ½chlejÅ¡ie. Nezabudni na regenerÃ¡ciu.' },
]

export default function Profile() {
  const { user, profile, signOut, changePassword } = useAuth()
  const [credits, setCredits] = useState([])
  const [logs, setLogs] = useState([])
  const [reservations, setReservations] = useState([])
  const [statsReservations, setStatsReservations] = useState([])
  const [goalHistory, setGoalHistory] = useState([])
  const [showGoalPicker, setShowGoalPicker] = useState(false)
  const [customGoal, setCustomGoal] = useState(3)
  const [loading, setLoading] = useState(true)
  const [editMode, setEditMode] = useState(false)
  const [visibleTrainings, setVisibleTrainings] = useState(5)
  const [visibleLogs, setVisibleLogs] = useState(5)
  const [showMonthHistory, setShowMonthHistory] = useState(false)
  const [nickname, setNickname] = useState('')
  const [phone, setPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [pwMsg, setPwMsg] = useState('')
  const [pwSaving, setPwSaving] = useState(false)
  const [showPwForm, setShowPwForm] = useState(false)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [newPw2, setNewPw2] = useState('')

  useEffect(() => {
    loadData()
    if (profile) { setNickname(profile.nickname || ''); setPhone(profile.phone || '') }
  }, [profile])

  async function loadData() {
    const { data: cr } = await supabase.from('credits').select('*').eq('client_firebase_uid', user.uid).order('created_at', { ascending: false })
    setCredits(cr || [])
    const { data: lg } = await supabase.from('credit_logs').select('*').eq('client_firebase_uid', user.uid).order('created_at', { ascending: false }).limit(50)
    setLogs(lg || [])
    const { data: res } = await supabase.from('reservations').select('*, trainings(title, starts_at)').eq('client_firebase_uid', user.uid).order('created_at', { ascending: false }).limit(30)
    setReservations(res || [])
    const { data: allRes } = await supabase.from('reservations').select('status, trainings(starts_at)').eq('client_firebase_uid', user.uid).eq('status', 'active').limit(2000)
    setStatsReservations(allRes || [])
    const { data: gh } = await supabase.from('client_goal_history').select('*').eq('client_firebase_uid', user.uid).order('effective_from', { ascending: true })
    setGoalHistory(gh || [])
    setLoading(false)
  }

  async function setGoal(goal) {
    // OkamÅ¾itÃ¡ zmena v UI cez lokÃ¡lny stav
    const today = new Date().toISOString().split('T')[0]
    const newHistory = [...goalHistory.filter(h => h.effective_from !== today), { client_firebase_uid: user.uid, goal, effective_from: today }]
    setGoalHistory(newHistory)
    setShowGoalPicker(false)
    // Sync do DB na pozadÃ­
    const { data: existing } = await supabase.from('client_goal_history')
      .select('id').eq('client_firebase_uid', user.uid).eq('effective_from', today).limit(1).maybeSingle()
    if (existing) {
      await supabase.from('client_goal_history').update({ goal }).eq('id', existing.id)
    } else {
      await supabase.from('client_goal_history').insert({ client_firebase_uid: user.uid, goal, effective_from: today })
    }
  }

  const activeCredit = credits.find(c => c.is_active && new Date(c.starts_at) <= new Date() && new Date(c.expires_at) >= new Date())
  const totalTrainings = reservations.filter(r => r.status === 'attended' || r.status === 'active').length
  const daysUntilExpiry = activeCredit ? Math.ceil((new Date(activeCredit.expires_at) - new Date()) / 86400000) : null
  const expiryUrgent = activeCredit && daysUntilExpiry <= 5

  const attendedDates = getAttendedDates(statsReservations)
  const streak = computeStreak(attendedDates, goalHistory)
  const badges = computeBadges(attendedDates, profile?.created_at)
  const monthly = computeMonthlyStats(attendedDates)
  const buckets = weekBuckets(attendedDates, 28)
  const weekProgress = currentWeekProgress(attendedDates, goalHistory)
  const currentGoal = weekProgress.goal

  async function saveProfile() {
    setSaving(true)
    const { error } = await supabase.from('client_profiles').update({ nickname: nickname.trim(), phone: phone.trim() }).eq('firebase_uid', user.uid)
    if (!error) { setMsg('UloÅ¾enÃ©!'); setEditMode(false); setTimeout(() => setMsg(''), 3000) }
    setSaving(false)
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
        <div>
          <h1 className="display" style={{ fontSize: '24px', color: 'var(--text)' }}>{profile?.full_name || 'MÃ´j profil'}</h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{user?.email}</p>
          {profile?.nickname && <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>@{profile.nickname}</p>}
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={() => setEditMode(!editMode)} className="btn" style={{ fontSize: '13px' }}>{editMode ? 'ZruÅ¡iÅ¥' : 'UpraviÅ¥'}</button>
          <button className="btn" onClick={signOut} style={{ fontSize: '13px' }}>OdhlÃ¡siÅ¥</button>
        </div>
      </div>

      {editMode && (
        <div className="card" style={{ padding: '16px', marginBottom: '20px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '12px' }}>UpraviÅ¥ profil</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div><label className="form-label">PrezÃ½vka</label><input className="input" value={nickname} onChange={e => setNickname(e.target.value)} placeholder="jano88" /></div>
            <div><label className="form-label">TelefÃ³n</label><input className="input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+421 900 000 000" /></div>
            <button onClick={saveProfile} disabled={saving} className="btn btn-green" style={{ padding: '10px', fontWeight: '600', fontSize: '13px' }}>{saving ? 'UkladÃ¡m...' : 'UloÅ¾iÅ¥'}</button>
          </div>
        </div>
      )}

      {msg && <div className="info-box info-green" style={{ marginBottom: '16px' }}>{msg}</div>}

      {/* NovoroÄnÃ© predsavzatia â zobrazÃ­ sa ak mÃ¡ uloÅ¾enÃ© */}
      {profile?.new_year_resolution && (
        <div className="card" style={{ padding: '16px', marginBottom: '20px', background: 'linear-gradient(135deg, #F0FDF4, #ECFDF5)', border: '1px solid #BBF7D0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
            <span style={{ fontSize: '20px' }}>ð¯</span>
            <h3 style={{ fontSize: '14px', fontWeight: '700', color: 'var(--green-dark)' }}>Moje predsavzatia 2027</h3>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{profile.new_year_resolution}</p>
        </div>
      )}

      <div className="card" style={{ padding: '16px', marginBottom: '20px' }}>
        <button
          onClick={() => { setShowPwForm(v => !v); setPwMsg('') }}
          style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: 0, width: '100%',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
          }}
        >
          <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text)' }}>ZmeniÅ¥ heslo</span>
          <span style={{ fontSize: '12px', color: 'var(--text-muted)', transition: 'transform 0.2s', transform: showPwForm ? 'rotate(180deg)' : 'rotate(0deg)' }}>â¼</span>
        </button>
        {showPwForm && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border)' }}>
            <input
              className="input"
              type="password"
              placeholder="SÃºÄasnÃ© heslo"
              value={currentPw}
              onChange={e => setCurrentPw(e.target.value)}
              autoComplete="current-password"
            />
            <input
              className="input"
              type="password"
              placeholder="NovÃ© heslo"
              value={newPw}
              onChange={e => setNewPw(e.target.value)}
              autoComplete="new-password"
            />
            <input
              className="input"
              type="password"
              placeholder="NovÃ© heslo znova"
              value={newPw2}
              onChange={e => setNewPw2(e.target.value)}
              autoComplete="new-password"
            />
            {pwMsg && <div className={`info-box ${pwMsg.startsWith('â') ? 'info-green' : 'info-red'}`}>{pwMsg}</div>}
            <button
              className="btn btn-green"
              disabled={pwSaving}
              style={{ fontSize: '13px', fontWeight: '600', padding: '10px' }}
              onClick={async () => {
                setPwMsg('')
                if (!currentPw || !newPw || !newPw2) { setPwMsg('VyplÅ vÅ¡etky polia.'); return }
                if (newPw.length < 6) { setPwMsg('NovÃ© heslo musÃ­ maÅ¥ aspoÅ 6 znakov.'); return }
                if (newPw !== newPw2) { setPwMsg('NovÃ© heslÃ¡ sa nezhodujÃº.'); return }
                setPwSaving(true)
                try {
                  await changePassword(currentPw, newPw)
                  setPwMsg('â Heslo bolo zmenenÃ©.')
                  setCurrentPw(''); setNewPw(''); setNewPw2('')
                  setTimeout(() => { setShowPwForm(false); setPwMsg('') }, 2000)
                } catch (e) {
                  if (e.code === 'auth/invalid-credential' || e.code === 'auth/wrong-password') {
                    setPwMsg('SÃºÄasnÃ© heslo nie je sprÃ¡vne.')
                  } else if (e.code === 'auth/weak-password') {
                    setPwMsg('NovÃ© heslo je prÃ­liÅ¡ slabÃ©.')
                  } else {
                    setPwMsg('Nepodarilo sa zmeniÅ¥ heslo. SkÃºs to znova.')
                  }
                }
                setPwSaving(false)
              }}
            >
              {pwSaving ? 'UkladÃ¡m...' : 'ZmeniÅ¥ heslo'}
            </button>
          </div>
        )}
      </div>

      {loading ? <p style={{ color: 'var(--text-muted)' }}>NaÄÃ­tavam...</p> : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: '10px', marginBottom: '20px' }}>
            <div style={{ background: !activeCredit ? '#FEE2E2' : '#15171A', borderRadius: '12px', padding: '14px', border: !activeCredit ? '2px solid #EF4444' : 'none' }}>
              <div style={{ fontSize: '9.5px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: !activeCredit ? '#991B1B' : '#9C9A92' }}>Zostatok</div>
              <div style={{ fontSize: '24px', fontWeight: '700', fontFamily: 'DM Mono, monospace', color: !activeCredit ? '#991B1B' : 'var(--score-text)' }}>{activeCredit?.amount || 0}</div>
              <div style={{ fontSize: '11px', color: !activeCredit ? '#B91C1C' : '#9C9A92' }}>kreditov</div>
            </div>
            <div style={{ background: expiryUrgent ? '#FEE2E2' : '#15171A', borderRadius: '12px', padding: '14px', border: expiryUrgent ? '2px solid #EF4444' : 'none' }}>
              <div style={{ fontSize: '9.5px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: expiryUrgent ? '#991B1B' : '#9C9A92' }}>PlatnÃ© do</div>
              <div style={{ fontSize: '18px', fontWeight: '700', fontFamily: 'DM Mono, monospace', color: expiryUrgent ? '#991B1B' : 'var(--score-text)' }}>{activeCredit ? new Date(activeCredit.expires_at).toLocaleDateString('sk-SK') : 'â'}</div>
              {expiryUrgent && <div style={{ fontSize: '12px', fontWeight: '700', color: '#EF4444', marginTop: '2px' }}>â  {daysUntilExpiry} {daysUntilExpiry === 1 ? 'deÅ' : 'dnÃ­'}!</div>}
            </div>
            <div style={{ background: '#15171A', borderRadius: '12px', padding: '14px' }}>
              <div style={{ fontSize: '9.5px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.04em', color: '#9C9A92' }}>TrÃ©ningov</div>
              <div style={{ fontSize: '24px', fontWeight: '700', fontFamily: 'DM Mono, monospace', color: 'var(--score-text)' }}>{totalTrainings}</div>
              <div style={{ fontSize: '11px', color: '#9C9A92' }}>celkom</div>
            </div>
          </div>
          {!activeCredit && <div className="info-box info-red" style={{ marginBottom: '20px' }}>NemÃ¡Å¡ aktÃ­vne kredity. Kontaktuj trÃ©nera pre obnovenie Älenstva.</div>}

          <div style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-hint)', margin: '0 2px 9px' }}>Tvoj pokrok</div>

          <div className="streak-hero" style={{ marginBottom: '14px' }}>
            <div className="row" style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div className="flame" style={{ fontSize: '38px', lineHeight: 1 }}>ð¥</div>
              <div>
                <div style={{ fontFamily: 'DM Mono, monospace', fontSize: '26px', fontWeight: '700', lineHeight: 1 }}>{streak.current} {streak.current === 1 ? 'tÃ½Å¾deÅ' : streak.current >= 2 && streak.current <= 4 ? 'tÃ½Å¾dne' : 'tÃ½Å¾dÅov'}</div>
                <div style={{ fontSize: '12px', opacity: 0.92, marginTop: '2px' }}>{streak.current > 0 ? 'v sÃ©rii â kaÅ¾dÃ½ tÃ½Å¾deÅ si splnil svoj cieÄ¾' : 'zatiaÄ¾ bez aktÃ­vnej sÃ©rie'}</div>
              </div>
            </div>
            <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.25)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', opacity: 0.9, marginBottom: '6px' }}>
                <span>Tento tÃ½Å¾deÅ</span>
                <b style={{ fontFamily: 'DM Mono, monospace', fontWeight: '700' }}>{weekProgress.count}/{weekProgress.goal}</b>
              </div>
              <div style={{ height: '6px', borderRadius: '4px', background: 'rgba(255,255,255,0.22)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.min(100, (weekProgress.count / weekProgress.goal) * 100)}%`, background: 'white', borderRadius: '4px' }} />
              </div>
            </div>
            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.25)', fontSize: '11.5px', opacity: 0.9, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>OsobnÃ½ rekord: <b style={{ fontFamily: 'DM Mono, monospace', fontWeight: '700' }}>{streak.record} {streak.record === 1 ? 'tÃ½Å¾deÅ' : 'tÃ½Å¾dÅov'}</b> ð</span>
            </div>
            <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.25)' }}>
              <div style={{ fontSize: '11px', opacity: 0.8, marginBottom: '8px' }}>MÃ´j tÃ½Å¾dennÃ½ cieÄ¾:</div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {[1,2,3,4,5,6,7].map(n => (
                  <button key={n} onClick={() => setGoal(n)} style={{
                    flex: 1, padding: '10px 0', borderRadius: '10px', border: 'none', cursor: 'pointer',
                    fontFamily: 'Poppins, sans-serif', fontSize: '15px', fontWeight: '700',
                    background: currentGoal === n ? 'white' : 'rgba(255,255,255,0.12)',
                    color: currentGoal === n ? 'var(--green-dark)' : 'white',
                    boxShadow: currentGoal === n ? '0 2px 8px rgba(0,0,0,0.15)' : 'none'
                  }}>{n}Ã</button>
                ))}
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '16px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '4px' }}>
              {badges.map(b => (
                <div key={b.id} style={{ flexShrink: 0, width: '78px', textAlign: 'center', opacity: b.earned ? 1 : 0.55 }}>
                  <div style={{
                    width: '56px', height: '56px', borderRadius: '15px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '24px', margin: '0 auto 6px',
                    background: b.earned ? 'linear-gradient(155deg, #FFD866, #F4A81E)' : '#E5E3DD',
                    boxShadow: b.earned ? '0 5px 12px rgba(244,168,30,0.35)' : 'none',
                    filter: b.earned ? 'none' : 'grayscale(1)'
                  }}>{b.icon}</div>
                  <div style={{ fontSize: '9.5px', fontWeight: '600', color: b.earned ? 'var(--text)' : 'var(--text-hint)', lineHeight: 1.25 }}>{b.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="month-card" style={{ marginBottom: '14px', cursor: 'pointer' }} onClick={() => setShowMonthHistory(v => !v)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ fontSize: '17px', marginBottom: '4px' }}>{monthly[0]?.label || 'Tento mesiac'}</h3>
                <div style={{ fontFamily: 'DM Mono, monospace', fontSize: '28px', fontWeight: '700' }}>{monthly[0]?.count || 0}</div>
                <div style={{ fontSize: '11px', opacity: 0.85 }}>trÃ©ningov zvlÃ¡dnutÃ½ch</div>
                {monthly.length > 1 && (
                  <div style={{ background: 'rgba(255,255,255,0.16)', borderRadius: '20px', padding: '4px 10px', fontSize: '11px', fontWeight: '700', display: 'inline-block', marginTop: '8px' }}>
                    {monthly[0].count >= monthly[1].count ? 'â' : 'â'} {Math.abs(monthly[0].count - monthly[1].count)} {monthly[0].count >= monthly[1].count ? 'viac' : 'menej'} ako {monthly[1].label}
                  </div>
                )}
              </div>
              <span style={{ fontSize: '11px', opacity: 0.8 }}>{showMonthHistory ? 'â² skryÅ¥ histÃ³riu' : 'â¼ histÃ³ria mesiacov'}</span>
            </div>
            {showMonthHistory && (
              <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid rgba(255,255,255,0.25)' }}>
                {monthly.length === 0 ? (
                  <p style={{ fontSize: '12px', opacity: 0.85 }}>ZatiaÄ¾ Å¾iadna histÃ³ria.</p>
                ) : monthly.map(m => (
                  <div key={m.key} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: '12.5px' }}>
                    <span style={{ opacity: 0.9 }}>{m.label}</span>
                    <span style={{ fontFamily: 'DM Mono, monospace', fontWeight: '700' }}>{m.count} {m.count === 1 ? 'trÃ©ning' : 'trÃ©ningov'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card" style={{ padding: '14px', marginBottom: '20px' }}>
            <div style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-hint)', marginBottom: '10px' }}>
              Mapa dochÃ¡dzky â poslednÃ½ch {buckets.length} tÃ½Å¾dÅov
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(14, 1fr)', gap: '4px' }}>
              {buckets.map(b => {
                const lvl = heatLevel(b.count)
                const colors = ['#E7E5DF', '#C6E8C8', '#8FD196', '#4CAE52', 'var(--green-dark)']
                return <div key={b.key} title={`${b.count} trÃ©ningov`} style={{ aspectRatio: '1', borderRadius: '3px', background: colors[lvl] }} />
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '10px', fontSize: '10px', color: 'var(--text-hint)', justifyContent: 'flex-end' }}>
              menej {[0,1,2,3,4].map(l => <div key={l} style={{ width: '10px', height: '10px', borderRadius: '2px', background: ['#E7E5DF', '#C6E8C8', '#8FD196', '#4CAE52', 'var(--green-dark)'][l] }} />)} viac
            </div>
          </div>

          <div className="card" style={{ padding: '0 20px', marginBottom: '16px' }}>
            <div style={{ padding: '14px 0 10px', borderBottom: '1px solid var(--border)', fontSize: '14px', fontWeight: '600' }}>HistÃ³ria trÃ©ningov</div>
            {reservations.length === 0 ? <p style={{ padding: '16px 0', color: 'var(--text-muted)', fontSize: '13px' }}>Å½iadne rezervÃ¡cie</p>
            : reservations.slice(0, visibleTrainings).map(r => (
              <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: '500' }}>{r.trainings?.title || 'TrÃ©ning'}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{r.trainings?.starts_at ? new Date(r.trainings.starts_at).toLocaleDateString('sk-SK', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</div>
                </div>
                <span className={`badge ${r.status === 'attended' ? 'badge-green' : r.status === 'active' ? 'badge-blue' : ''}`} style={r.status === 'cancelled' ? { background: '#F2F2EF', color: '#888' } : undefined}>
                  {r.status === 'attended' ? 'â AbsolvovanÃ½' : r.status === 'active' ? 'PrihlÃ¡senÃ½' : 'ZruÅ¡enÃ½'}
                </span>
              </div>
            ))}
            {reservations.length > visibleTrainings && (
              <button onClick={() => setVisibleTrainings(v => v + 5)} className="btn" style={{ width: '100%', margin: '12px 0', fontSize: '12.5px' }}>
                ZobraziÅ¥ ÄalÅ¡ie ({reservations.length - visibleTrainings})
              </button>
            )}
          </div>
          <div className="card" style={{ padding: '0 20px' }}>
            <div style={{ padding: '14px 0 10px', borderBottom: '1px solid var(--border)', fontSize: '14px', fontWeight: '600' }}>Pohyby kreditov</div>
            {logs.length === 0 ? <p style={{ padding: '16px 0', color: 'var(--text-muted)', fontSize: '13px' }}>Å½iadne zÃ¡znamy</p>
            : logs.slice(0, visibleLogs).map(l => (
              <div key={l.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '13px' }}>{l.reason}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{new Date(l.created_at).toLocaleDateString('sk-SK', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                </div>
                <span style={{ fontWeight: '700', fontFamily: 'DM Mono, monospace', fontSize: '15px', color: l.change_amount > 0 ? 'var(--green-dark)' : 'var(--red)' }}>{l.change_amount > 0 ? '+' : ''}{l.change_amount}</span>
              </div>
            ))}
            {logs.length > visibleLogs && (
              <button onClick={() => setVisibleLogs(v => v + 5)} className="btn" style={{ width: '100%', margin: '12px 0', fontSize: '12.5px' }}>
                ZobraziÅ¥ ÄalÅ¡ie ({logs.length - visibleLogs})
              </button>
            )}
          </div>

        </>
      )}
    </div>
  )
}
