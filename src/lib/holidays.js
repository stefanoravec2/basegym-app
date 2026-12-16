// BaseGym â vianoÄnÃ¡ / novoroÄnÃ¡ sezÃ³na
// AktÃ­vne len Dec & Jan, vÅ¡etko sa automaticky zapÃ­na/vypÃ­na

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
        text: 'ð KrÃ¡sne a pokojnÃ© Vianoce praje BaseGym! Jedlo striedmo ð',
        bg: 'linear-gradient(135deg, #1D491F, #2D6A4F)',
        color: '#D8F3DC'
      }
    case 'holidays':
      return {
        text: 'â¨ PeknÃ© sviatky! â¨',
        bg: 'linear-gradient(135deg, #2D6A4F, #388E3C)',
        color: '#D8F3DC'
      }
    case 'new-year-eve':
      return {
        text: 'ð Å Å¥astnÃ½ novÃ½ rok! Nech je 2027 plnÃ½ energie a pohybu! ð¥',
        bg: 'linear-gradient(135deg, #B45309, #0E7490)',
        color: '#FEF3C7'
      }
    case 'new-year':
      return {
        text: 'ð¯ NovÃ½ rok, novÃ© ciele! ZapÃ­Å¡ si svoje predsavzatia ðª',
        bg: 'linear-gradient(135deg, #1D491F, #0E7490)',
        color: '#D8F3DC'
      }
    default:
      return null
  }
}

// Snowflake positions â deterministic so they don't re-render
const FLAKES = Array.from({ length: 12 }, (_, i) => ({
  left: `${(i * 8.3 + 2) % 100}%`,
  size: 10 + (i % 4) * 4,
  duration: 8 + (i % 5) * 3,
  delay: i * 1.2,
  char: i % 3 === 0 ? 'â' : 'â'
}))

export function getSnowflakes() {
  return FLAKES
}
