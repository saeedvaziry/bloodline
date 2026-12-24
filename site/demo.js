// The launcher on the page. It behaves like the app, as far as a page can.
(() => {
  const $ = id => document.getElementById(id)
  const panel = $("panel"), input = $("query"), rows = $("rows"), preview = $("preview"), toast = $("toast"), reopen = $("reopen")
  const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches
  const MOST = 5
  const root = document.documentElement

  const icons = {
    moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
    lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
    clip: "M8 5H6v16h12V5h-2M9 3h6v4H9zM9 12h6M9 16h4",
    face: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5v.5M15 9.5v.5",
    sum: "M6 3h12v18H6zM9 7h6M9 12h.1M12 12h.1M15 12h.1M9 16h.1M12 16h.1M15 16h.1",
    globe: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c5 5.500 5 12.500 0 18M12 3c-5 5.500-5 12.500 0 18",
    out: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9 9l6 6M15 9l-6 6",
    drop: "M12 3c3 5 6 7.500 6 11.500a6 6 0 0 1-12 0C6 10.500 9 8 12 3Z",
    app: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M3 8h18",
  }

  const emoji = Object.entries({
    "🩸": "blood drop donate", "🧛": "vampire dracula blood", "🦇": "bat vampire halloween", "🅰️": "a blood type", "🅱️": "b blood type", "🆎": "ab blood type", "🅾️": "o blood type",
    "🫀": "heart organ blood beat", "💉": "syringe needle blood doctor", "🦟": "mosquito blood bite", "🔪": "knife kitchen stab", "🧟": "zombie halloween", "🍅": "tomato red", "🍷": "wine red drink",
    "❤️": "red heart love", "💔": "broken heart sad", "🎉": "party tada celebrate", "🥳": "party face birthday", "🎂": "birthday cake party", "😂": "joy laugh tears", "😭": "cry sob sad",
    "😍": "love heart eyes", "🤔": "thinking hmm", "😎": "cool sunglasses", "🫡": "salute yes", "👍": "thumbs up yes good", "👎": "thumbs down no bad", "👏": "clap applause", "🙏": "please thanks pray",
    "👋": "wave hello bye", "💪": "strong muscle", "🔥": "fire hot lit", "✨": "sparkles shiny new", "🚀": "rocket ship launch", "💀": "skull dead", "👻": "ghost halloween", "🎃": "pumpkin halloween",
    "🐙": "octopus sea", "🦆": "duck bird", "🐟": "fish sea", "🦈": "shark sea blood", "🚢": "ship boat sea", "⛵": "sailboat boat sea", "🐱": "cat face", "🐶": "dog face", "🍕": "pizza food", "☕": "coffee drink", "🍺": "beer drink party",
  })

  const say = text => () => show(text)
  const commands = [
    { title: "Toggle Dark Mode", note: "System", icon: "moon", run: () => { root.dataset.theme = root.dataset.theme == "dark" ? "" : "dark"; Blood.recolor(); show(root.dataset.theme ? "Lights off" : "Lights on") } },
    { title: "Clipboard History", note: "Clipboard", icon: "clip", run: () => set("cb ") },
    { title: "Search Emoji", note: "Emoji", icon: "face", run: () => set("em ") },
    { title: "Make It Bleed", note: "Only on this page", icon: "drop", run: () => Blood.flood() },
    { title: "Roll a Die", note: "Dice", emoji: "🎲", run: () => { show(`You rolled ${1 + Math.floor(Math.random() * 6)}`); Blood.float("🎲") } },
    { title: "Empty the Trash", note: "System", icon: "trash", run: () => { show("In the app, this empties the Trash"); Blood.float("🗑️") } },
    { title: "Lock Screen", note: "System", icon: "lock", run: say("In the app, this locks your Mac") },
    { title: "Quit Bloodline", note: "Bloodline", icon: "out", run: () => toggle(false) },
    ...["Safari", "Calendar", "Music", "Notes", "Terminal", "System Settings"].map(title => ({ title, note: "App", icon: "app", run: say(`In the app, this opens ${title}`) })),
  ]

  const sites = { g: ["Google", "https://www.google.com/search?q="], gh: ["GitHub", "https://github.com/search?q="], yt: ["YouTube", "https://www.youtube.com/results?search_query="], w: ["Wikipedia", "https://en.wikipedia.org/w/index.php?search="], m: ["Maps", "https://www.google.com/maps/search/"] }
  const copied = ["Type O negative, please", "https://github.com/saeedvaziry/bloodline", "The iron in your blood was made in a star.", "#A82C3C"].map(text => ({ text, when: "Copied before you came" }))

  let found = [], chosen = 0

  /// `12*(3+4)/5`, `200 * 15%`, `2^10`. Undefined for anything else.
  function sum(text) {
    if (!/\d/.test(text) || !/[-+*/^%]/.test(text) || !/^[\d\s.+\-*/^%()]+$/.test(text)) return
    let i = 0
    const s = text.replace(/\s/g, "")
    const eat = sign => s[i] == sign && ++i
    const value = () => {
      if (eat("-")) return -power()
      let v
      if (eat("(")) { v = add(); if (!eat(")")) throw 0 } else {
        const digits = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i))
        if (!digits) throw 0
        i += digits[0].length
        v = Number(digits[0])
      }
      while (eat("%")) v /= 100
      return v
    }
    const power = () => { const v = value(); return eat("^") ? v ** power() : v }
    const times = () => { let v = power(); for (;;) { if (eat("*")) v *= power(); else if (eat("/")) v /= power(); else return v } }
    const add = () => { let v = times(); for (;;) { if (eat("+")) v += times(); else if (eat("-")) v -= times(); else return v } }
    try { const v = add(); if (i == s.length && isFinite(v)) return String(Number(v.toPrecision(12))) } catch { }
  }

  const matches = (text, query) => query.split(/\s+/).filter(Boolean).every(part => text.toLowerCase().split(/\s+/).some(word => word.startsWith(part)))

  function copy(text) {
    navigator.clipboard?.writeText(text).catch(() => { })
    copied.unshift({ text, when: "Copied just now" })
    show(`Copied ${text}`)
  }

  function search(text) {
    const query = text.toLowerCase()
    if (query.startsWith("em ")) return emoji.filter(([, words]) => matches(words, query.slice(3))).slice(0, 24).map(([face, words]) => ({ title: words, emoji: face, isCell: true, run: () => Blood.float(face) }))
    if (query.startsWith("cb ")) return copied.filter(item => item.text.toLowerCase().includes(query.slice(3).trim())).slice(0, MOST).map(item => ({ title: item.text, icon: "clip", preview: item, run: () => copy(item.text) }))
    const list = []
    const answer = sum(text)
    if (answer !== undefined) list.push({ title: answer, note: "Copy the answer", icon: "sum", run: () => copy(answer) })
    const [key, ...rest] = text.trim().split(" ")
    const site = rest.length && sites[key.toLowerCase()]
    if (site) list.push(web(site, rest.join(" ")))
    list.push(...commands.filter(item => matches(item.title, query)))
    if (query.trim() && !site && answer === undefined) list.push(web(sites.g, text.trim()))
    return list.slice(0, MOST)
  }

  const web = ([name, url], words) => ({ title: `Search ${name} for “${words}”`, note: "Web", icon: "globe", run: () => window.open(url + encodeURIComponent(words), "_blank", "noopener") })

  function render() {
    found = search(input.value)
    chosen = 0
    const isGrid = !!found[0]?.isCell
    rows.className = isGrid ? "is-grid" : ""
    rows.replaceChildren(...found.map((item, i) => {
      const row = document.createElement("div")
      row.className = "row"
      row.id = `row-${i}`
      row.setAttribute("role", "option")
      if (item.emoji) row.append(Object.assign(document.createElement("i"), { textContent: item.emoji, ariaHidden: item.isCell ? null : "true" }))
      else row.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[item.icon]}"/></svg>`)
      if (item.isCell) row.ariaLabel = row.title = item.title
      else row.append(Object.assign(document.createElement("b"), { textContent: item.title }))
      if (item.note) row.append(Object.assign(document.createElement("span"), { textContent: item.note }))
      row.addEventListener("pointermove", () => { if (chosen != i) { chosen = i; mark() } })
      row.addEventListener("click", () => { chosen = i; run() })
      return row
    }))
    if (!found.length) rows.append(Object.assign(document.createElement("p"), { className: "empty", textContent: "Nothing found. Try another word." }))
    mark()
  }

  function mark() {
    [...rows.children].forEach((row, i) => row.setAttribute("aria-selected", i == chosen && found.length > 0))
    if (found.length) input.setAttribute("aria-activedescendant", `row-${chosen}`)
    else input.removeAttribute("aria-activedescendant")
    const item = found[chosen]?.preview
    panel.classList.toggle("is-split", !!item)
    preview.hidden = !item
    if (item) preview.replaceChildren(item.text, Object.assign(document.createElement("small"), { textContent: item.when }))
  }

  function run() {
    const item = found[chosen]
    if (!item) return
    const row = rows.children[chosen].getBoundingClientRect(), hero = $("blood").getBoundingClientRect()
    Blood.drip(5)
    if (!item.isCell) Blood.splat(row.left - hero.left + (Math.random() < 0.5 ? -46 : row.width + 46), row.top - hero.top + 23, 0.8)
    item.run()
  }

  function set(text) { input.value = text; render() }

  let hiding
  function show(text) {
    toast.textContent = text
    toast.classList.add("is-on")
    clearTimeout(hiding)
    hiding = setTimeout(() => toast.classList.remove("is-on"), 2400)
  }

  function toggle(isOpen) {
    panel.hidden = !isOpen
    reopen.hidden = isOpen
    if (isOpen) { set(""); input.focus({ preventScroll: true }) } else reopen.focus({ preventScroll: true })
    Blood.wake()
  }

  // It types by itself until somebody takes over.
  let turn = 0
  const stop = () => turn++
  const wait = ms => new Promise(done => setTimeout(done, ms))
  async function type(text) {
    const mine = ++turn
    set("")
    if (isStill) return set(text)
    for (const letter of text) {
      await wait(85)
      if (mine != turn) return
      set(input.value + letter)
      Blood.drip()
    }
    return mine == turn
  }
  async function perform() {
    const mine = ++turn
    await wait(1200)
    if (mine != turn) return
    for (const text of ["200 * 15%", "em blood"]) {
      if (!await type(text)) return
      const now = turn
      await wait(1700)
      if (now != turn) return
    }
    run()
    const now = turn
    await wait(2200)
    if (now == turn) set("")
  }

  input.addEventListener("input", () => { stop(); render(); Blood.drip() })
  input.addEventListener("focus", stop)
  panel.addEventListener("pointerdown", stop)
  input.addEventListener("keydown", event => {
    const columns = found[0]?.isCell ? 8 : 1
    const steps = { ArrowDown: columns, ArrowUp: -columns, ...(columns > 1 && { ArrowRight: 1, ArrowLeft: -1 }) }
    if (event.isComposing) return
    if (steps[event.key] && found.length) {
      event.preventDefault()
      const next = chosen + steps[event.key]
      chosen = columns > 1 ? Math.max(0, Math.min(found.length - 1, next)) : (next + found.length) % found.length
      mark()
    } else if (event.key == "Enter") {
      event.preventDefault()
      stop()
      run()
    } else if (event.key == "Escape") {
      event.preventDefault()
      if (input.value) set(""); else toggle(false)
    }
  })
  document.addEventListener("keydown", event => {
    if (event.altKey && event.code == "Space") { event.preventDefault(); stop(); toggle(panel.hidden) }
  })
  reopen.addEventListener("click", () => toggle(true))

  for (const button of document.querySelectorAll("[data-try]")) button.addEventListener("click", async () => {
    stop()
    if (panel.hidden) toggle(true)
    panel.scrollIntoView({ block: "center" })
    await wait(isStill ? 0 : 700)
    type(button.dataset.try)
    input.focus({ preventScroll: true })
    turn-- // Focus stops the typing, but this time it is ours.
  })

  $("copy").addEventListener("click", async event => {
    try { await navigator.clipboard.writeText($("command").textContent); event.target.textContent = "Copied" } catch { event.target.textContent = "Press ⌘C"; getSelection().selectAllChildren($("command")) }
    setTimeout(() => { event.target.textContent = "Copy" }, 2000)
  })

  render()
  if (!isStill) perform()
})()
