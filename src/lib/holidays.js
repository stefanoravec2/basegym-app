// BaseGym — vianočná / novoročná sezóna
// Aktívne len Dec & Jan, všetko sa automaticky zapína/vypína

export function isHolidaySeason() {
  const m = new Date().getMonth() // 0-based
  return m === 11 || m === 0 // Dec or Jan
}

export function getHolidayState() {
  const now = new Date()
  const m = now.getMonth() + 1 // 1-based
  const d = now.getDate()

  if (m === 12 && d === 24) return 'christmas-eve'
  if (m === 12 && d >= 25 && d <= 30) return 'holidays'
  if (m === 12 && d === 31) return 'new-year-eve'
  if (m === 1 && d >= 1 && d <= 12) return 'new-year'
  if (m === 12 && d >= 1) return 'advent' // Dec 1-23
  return null
}

export function getHolidayBanner(state) {
  switch (state) {
    case 'christmas-eve':
      return {
        text: '🎄 Krásne a pokojné Vianoce praje BaseGym! Jedlo striedmo 😄',
        bg: 'linear-gradient(135deg, #1D491F, #2D6A4F)',
        color: '#D8F3DC'
      }
    case 'holidays':
      return {
        text: '✨ Pekné sviatky! ✨',
        bg: 'linear-gradient(135deg, #2D6A4F, #388E3C)',
        color: '#D8F3DC'
      }
    case 'new-year-eve':
      return {
        text: '🎆 Šťastný nový rok! Nech je 2027 plný energie a pohybu! 🥂',
        bg: 'linear-gradient(135deg, #B45309, #0E7490)',
        color: '#FEF3C7'
      }
    case 'new-year':
      return {
        text: '🎯 Nový rok, nové ciele! Zapíš si svoje predsavzatia 💪',
        bg: 'linear-gradient(135deg, #1D491F, #0E7490)',
        color: '#D8F3DC'
      }
    default:
      return null
  }
}

// Sviatočné štítky na tréningových kartách podľa dátumu
export function getTrainingLabel(dateStr) {
  const d = new Date(dateStr)
  const m = d.getMonth() + 1
  const day = d.getDate()

  if (m === 12 && day === 23) return '🎄 Posledný tréning pred sviatkami'
  if (m === 12 && day === 24) return '🎄 Štedrý deň tréning'
  if (m === 12 && day === 26) return '🎄 Štefanský tréning'
  if (m === 12 && day >= 27 && day <= 30) return '❄ Medzi sviatkami'
  if (m === 12 && day === 31) return '🎆 Silvestrovský tréning'
  if (m === 1 && day === 1) return '🎯 Novoročný tréning'
  if (m === 1 && day >= 2 && day <= 6) return '💪 Prvý tréning v novom roku'
  return null
}

// Snowflake positions — deterministic so they don't re-render
const FLAKES = Array.from({ length: 12 }, (_, i) => ({
  left: `${(i * 8.3 + 2) % 100}%`,
  size: 10 + (i % 4) * 4,
  duration: 8 + (i % 5) * 3,
  delay: i * 1.2,
  char: i % 3 === 0 ? '❄' : '❅'
}))

export function getSnowflakes() {
  return FLAKES
}
