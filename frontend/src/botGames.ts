// The ids of the bot games this browser played, so they can be listed even when you're not logged in.
// (Logged in, the server also knows them by your account.)

const KEY = 'botGames'
const MAX = 200

export function rememberedBotGames(): number[] {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter((n) => Number.isInteger(n)) : []
  } catch {
    return []
  }
}

export function rememberBotGame(id: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...rememberedBotGames().filter((n) => n !== id)].slice(0, MAX)))
  } catch {
    // not remembered: it's still listed when you're logged in
  }
}
