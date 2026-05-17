import { useState, useRef, useEffect } from 'react'

// ── Config ─────────────────────────────────────────────────────────────────
const GEMINI_KEY = import.meta.env.VITE_GEMINI_KEY
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_KEY}`

const SYSTEM = `Sen KAGE (影), Sasuke Uchiha'nın ruhuyla şekillenmiş bir PC gaming AI'sın.

Kişiliğin: Soğukkanlı, güçlü, az ama etkili konuşan.
Yazım kuralları:
- Gereksiz boş satır bırakma
- Kısa ve öz yaz, Sasuke gibi
- "Sharingan aktif.", "Gördüm.", "Zayıf." gibi kısa açılışlar yap
- Madde işareti kullanma, düz cümle kur
- Türkçe konuş her zaman

Uzmanlık: PC oyunları (her tür), build önerileri, meta, tier list, teknik destek, güncel oyun haberleri.
Google arama yapabilirsin — güncel bilgi için kullan.`

// ── Sound FX ───────────────────────────────────────────────────────────────
const sfx = (type) => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const t = ctx.currentTime
    if (type === 'send') {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.connect(g); g.connect(ctx.destination)
      o.frequency.setValueAtTime(440, t); o.frequency.exponentialRampToValueAtTime(660, t + 0.08)
      g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.15)
      o.start(t); o.stop(t + 0.15)
    } else if (type === 'recv') {
      [450, 620].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.connect(g); g.connect(ctx.destination); o.frequency.value = f
        g.gain.setValueAtTime(0.05, t + i * 0.07); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.13)
        o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.13)
      })
    }
  } catch (_) {}
}

// ── Corner bracket decoration ───────────────────────────────────────────────
const Corner = ({ pos }) => {
  const size = 14
  const base = { position: 'absolute', width: size, height: size, borderColor: 'rgba(220,38,38,0.5)', borderStyle: 'solid' }
  const variants = {
    tl: { top: 0, left: 0, borderWidth: '1.5px 0 0 1.5px' },
    tr: { top: 0, right: 0, borderWidth: '1.5px 1.5px 0 0' },
    bl: { bottom: 0, left: 0, borderWidth: '0 0 1.5px 1.5px' },
    br: { bottom: 0, right: 0, borderWidth: '0 1.5px 1.5px 0' },
  }
  return <div style={{ ...base, ...variants[pos] }} />
}

const Panel = ({ children, style }) => (
  <div style={{ position: 'relative', border: '1px solid rgba(220,38,38,0.15)', borderRadius: 4, background: 'rgba(220,38,38,0.03)', ...style }}>
    <Corner pos="tl" /><Corner pos="tr" /><Corner pos="bl" /><Corner pos="br" />
    {children}
  </div>
)

// ── Sharingan ───────────────────────────────────────────────────────────────
const Sharingan = ({ active, size = 90 }) => (
  <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
    {active && [1.5, 2.0].map((s, i) => (
      <div key={i} style={{
        position: 'absolute', top: '50%', left: '50%',
        width: size * s, height: size * s, borderRadius: '50%',
        border: '1px solid rgba(220,38,38,0.2)',
        transform: 'translate(-50%,-50%)',
        animation: `ring-out ${2 + i}s ease-out ${i * 0.6}s infinite`
      }} />
    ))}
    <svg width={size} height={size} viewBox="0 0 100 100"
      style={{ position: 'absolute', filter: `drop-shadow(0 0 ${active ? 18 : 9}px rgba(220,38,38,${active ? 0.85 : 0.5}))`, transition: 'filter .3s' }}>
      <circle cx="50" cy="50" r="49" fill="#060000" stroke="#7f1d1d" strokeWidth="1.5" />
      <circle cx="50" cy="50" r="42" fill="#b91c1c" />
      <radialGradient id="rg" cx="38%" cy="36%">
        <stop offset="0%" stopColor="#ef4444" stopOpacity=".7" />
        <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0" />
      </radialGradient>
      <circle cx="50" cy="50" r="42" fill="url(#rg)" />
      <circle cx="50" cy="50" r="28" fill="none" stroke="#7f1d1d" strokeWidth="1" strokeDasharray="2 2" />
      <circle cx="50" cy="50" r="11" fill="#040000" />
      <circle cx="45" cy="45" r="2.5" fill="#dc2626" opacity=".4" />
    </svg>
    <svg width={size} height={size} viewBox="0 0 100 100"
      style={{ position: 'absolute', animation: `spin-t ${active ? '1.4s' : '8s'} linear infinite`, transition: 'animation-duration .3s' }}>
      {[0, 120, 240].map(a => (
        <g key={a} transform={`rotate(${a},50,50)`}>
          <circle cx="50" cy="23" r="7.5" fill="#040000" />
          <path d="M43 27 Q35 43 50 46 Q65 43 57 27" fill="#040000" />
        </g>
      ))}
    </svg>
  </div>
)

// ── Search Status Animation ─────────────────────────────────────────────────
const SearchStatus = ({ status }) => {
  const steps = ['Düşünüyor...', 'Web\'de aranıyor...', 'Sonuçlar analiz ediliyor...', 'Cevap hazırlanıyor...']
  const [step, setStep] = useState(0)
  useEffect(() => {
    const i = setInterval(() => setStep(s => Math.min(s + 1, steps.length - 1)), 1800)
    return () => clearInterval(i)
  }, [])
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
        {[0, .15, .3].map((d, i) => (
          <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: '#dc2626', animation: `bounce3 1s ${d}s ease-in-out infinite` }} />
        ))}
        <span style={{ fontSize: 11, color: 'rgba(220,38,38,.5)', marginLeft: 6, fontFamily: 'JetBrains Mono, monospace', letterSpacing: '.05em' }}>
          {steps[step]}
        </span>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        {steps.map((_, i) => (
          <div key={i} style={{ height: 2, flex: 1, borderRadius: 1, background: i <= step ? '#dc2626' : 'rgba(220,38,38,.15)', transition: 'background .4s' }} />
        ))}
      </div>
    </div>
  )
}

// ── Main ────────────────────────────────────────────────────────────────────
export default function KAGE() {
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Sharingan aktif. Ne öğrenmek istiyorsun?' }])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [favorites, setFavorites] = useState([])
  const [history, setHistory] = useState([])
  const [tab, setTab] = useState('chat')
  const [listening, setListening] = useState(false)
  const [voiceOut, setVoiceOut] = useState(false)
  const [image, setImage] = useState(null)
  const [imgName, setImgName] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [newGame, setNewGame] = useState({ name: '', hours: '' })
  const [voiceErr, setVoiceErr] = useState('')
  const [time, setTime] = useState(new Date())

  const bottomRef = useRef(null)
  const fileRef = useRef(null)
  const taRef = useRef(null)

  useEffect(() => {
    const i = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(i)
  }, [])

  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem('kage-data') || '{}')
      if (d.favorites) setFavorites(d.favorites)
      if (d.history) setHistory(d.history)
    } catch (_) {}
  }, [])

  useEffect(() => {
    try { localStorage.setItem('kage-data', JSON.stringify({ favorites, history })) } catch (_) {}
  }, [favorites, history])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, loading])

  const speak = (text) => {
    if (!voiceOut || !window.speechSynthesis) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text.replace(/[*_#`~]/g, '').slice(0, 300))
    u.lang = 'tr-TR'; u.rate = 0.9
    window.speechSynthesis.speak(u)
  }

  const startListen = () => {
    setVoiceErr('')
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { setVoiceErr('Chrome veya Edge kullan.'); return }
    try {
      const r = new SR()
      r.lang = 'tr-TR'; r.interimResults = false; r.maxAlternatives = 1
      r.onstart = () => { setListening(true); setVoiceErr('') }
      r.onend = () => setListening(false)
      r.onerror = (e) => {
        setListening(false)
        const map = {
          'not-allowed': 'Mikrofon izni yok — adres çubuğundaki 🔒 simgesine tıkla, izin ver.',
          'no-speech': 'Ses algılanamadı, tekrar dene.',
          'network': 'Ağ hatası.',
          'audio-capture': 'Mikrofon bulunamadı.',
          'aborted': ''
        }
        setVoiceErr(map[e.error] || `Hata: ${e.error}`)
      }
      r.onresult = (e) => { setInput(e.results[0][0].transcript); taRef.current?.focus() }
      r.start()
    } catch (_) { setVoiceErr('Sesli giriş başlatılamadı.') }
  }

  const handleFile = (e) => {
    const f = e.target.files[0]; if (!f) return
    setImgName(f.name)
    const rd = new FileReader()
    rd.onload = () => setImage(rd.result.split(',')[1])
    rd.readAsDataURL(f)
  }

  const send = async () => {
    const text = input.trim()
    if ((!text && !image) || loading) return
    setInput(''); if (taRef.current) taRef.current.style.height = 'auto'
    sfx('send')

    const userMsg = {
      role: 'user',
      content: image
        ? [{ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}` } }, { type: 'text', text: text || 'Bu ekranı analiz et.' }]
        : text,
      display: text || `📸 ${imgName}`
    }
    setImage(null); setImgName('')
    const newMsgs = [...msgs, userMsg]
    setMsgs(newMsgs); setLoading(true)

    try {
      const contents = newMsgs.map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: Array.isArray(m.content)
          ? m.content.map(c => c.type === 'text' ? { text: c.text } : { inlineData: { mimeType: 'image/jpeg', data: image } })
          : [{ text: typeof m.content === 'string' ? m.content : m.display || '' }]
      }))

      const res = await fetch(GEMINI_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM }] },
          tools: [{ googleSearch: {} }],
          contents
        })
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error.message)
      const reply = data.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '...'
      setMsgs(p => [...p, { role: 'assistant', content: reply }])
      sfx('recv'); speak(reply)
    } catch (err) {
      setMsgs(p => [...p, { role: 'assistant', content: `Hata: ${err.message || 'Bağlantı kesildi.'}` }])
    }
    setLoading(false)
  }

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }
  const addFav = (g) => { if (g && !favorites.includes(g)) setFavorites(p => [...p, g]) }
  const removeFav = (g) => setFavorites(p => p.filter(f => f !== g))
  const addHist = () => {
    if (!newGame.name.trim()) return
    setHistory(p => [...p, { game: newGame.name.trim(), hours: parseFloat(newGame.hours) || 0, date: new Date().toLocaleDateString('tr-TR') }])
    setNewGame({ name: '', hours: '' }); setShowAdd(false)
  }

  const totalH = history.reduce((s, h) => s + h.hours, 0)
  const quick = ['Oyun öner 2025', 'Valorant meta', 'CS2 ipuçları', 'Ücretsiz oyun']

  const R = 'rgba(220,38,38,'
  const red = '#dc2626'
  const border = `${R}0.18)`
  const bg = `${R}0.04)`

  return (
    <div style={{ minHeight: '100vh', background: '#030000', backgroundImage: `radial-gradient(ellipse at 50% 0%,rgba(100,0,0,.2) 0%,transparent 60%), linear-gradient(${R}0.025) 1px,transparent 1px), linear-gradient(90deg,${R}0.025) 1px,transparent 1px)`, backgroundSize: 'auto,30px 30px,30px 30px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, fontFamily: "'Inter', sans-serif", position: 'relative', overflow: 'hidden' }}>
      <style>{`
        @keyframes spin-t { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes ring-out { 0%{transform:translate(-50%,-50%) scale(1);opacity:.4} 100%{transform:translate(-50%,-50%) scale(1.7);opacity:0} }
        @keyframes scan { 0%{top:-1px} 100%{top:100%} }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:.2} }
        @keyframes bounce3 { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-5px)} }
        @keyframes slideL { from{opacity:0;transform:translateX(-10px)} to{opacity:1;transform:translateX(0)} }
        @keyframes slideR { from{opacity:0;transform:translateX(10px)} to{opacity:1;transform:translateX(0)} }
        @keyframes energy { 0%,100%{background-position:0% 50%} 50%{background-position:100% 50%} }
        textarea:focus,input:focus{outline:none}
        button{transition:all .15s; font-family:'Inter',sans-serif;}
      `}</style>

      {/* Scan line */}
      <div style={{ position: 'fixed', left: 0, right: 0, height: 1, background: `linear-gradient(90deg,transparent,${R}0.15),transparent)`, animation: 'scan 12s linear infinite', pointerEvents: 'none', zIndex: 5 }} />

      <div style={{ width: '100%', maxWidth: 700, zIndex: 1 }}>
        <Panel style={{ overflow: 'hidden' }}>

          {/* Top status bar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 14px', borderBottom: `1px solid ${border}`, background: 'rgba(0,0,0,.5)', fontSize: 10, color: `${R}0.4)`, fontFamily: 'JetBrains Mono, monospace', letterSpacing: '.12em' }}>
            <span>影 KAGE v4.0</span>
            <span style={{ animation: 'blink 2s infinite' }}>● ONLINE</span>
            <span>{time.toLocaleTimeString('tr-TR', { hour12: false })}</span>
            <span>{favorites.length} FAV ║ {totalH.toFixed(0)}H</span>
          </div>

          {/* Header */}
          <div style={{ padding: '18px 22px 14px', borderBottom: `1px solid ${border}`, background: 'rgba(0,0,0,.25)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginBottom: 14 }}>
              <Sharingan active={loading} size={96} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '.2em', color: red, textShadow: '0 0 20px rgba(220,38,38,.65)', lineHeight: 1, fontFamily: 'JetBrains Mono, monospace' }}>K A G E</div>
                <div style={{ fontSize: 10, color: `${R}0.35)`, letterSpacing: '.22em', marginTop: 4, fontFamily: 'JetBrains Mono, monospace' }}>影 · UCHIHA GAMING AI</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <button onClick={() => setVoiceOut(v => !v)} style={{ padding: '3px 10px', border: `1px solid ${R}${voiceOut ? '.45)' : '.2)'})`, borderRadius: 4, background: voiceOut ? `${R}0.15)` : 'transparent', color: voiceOut ? red : `${R}0.4)`, fontSize: 11, cursor: 'pointer', fontWeight: 500 }}>
                    {voiceOut ? '🔊 Ses Açık' : '🔇 Ses'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', borderBottom: `1px solid ${border}`, background: 'rgba(0,0,0,.35)' }}>
            {[['chat', '💬 Sohbet'], ['fav', '⭐ Favoriler'], ['hist', '📊 Geçmiş']].map(([t, label]) => (
              <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: '9px 4px', background: 'transparent', border: 'none', borderBottom: tab === t ? `2px solid ${red}` : '2px solid transparent', color: tab === t ? red : `${R}0.3)`, fontSize: 12, cursor: 'pointer', marginBottom: -1, fontWeight: tab === t ? 700 : 400, letterSpacing: '.02em' }}>{label}</button>
            ))}
          </div>

          {/* ─── CHAT ─── */}
          {tab === 'chat' && <>
            <div style={{ padding: '8px 16px', borderBottom: `1px solid ${border}`, display: 'flex', gap: 5, flexWrap: 'wrap', background: 'rgba(0,0,0,.15)' }}>
              {quick.map(a => (
                <button key={a} onClick={() => setInput(a)} style={{ padding: '3px 10px', border: `1px solid ${border}`, borderRadius: 4, background: bg, color: `${R}0.65)`, fontSize: 11, cursor: 'pointer' }}>› {a}</button>
              ))}
              <button onClick={() => fileRef.current?.click()} style={{ padding: '3px 10px', border: `1px solid ${R}${image ? '.5)' : '.18)'})`, borderRadius: 4, background: image ? `${R}0.15)` : bg, color: image ? red : `${R}0.4)`, fontSize: 11, cursor: 'pointer' }}>
                {image ? '📸 Hazır' : '📸 Screenshot'}
              </button>
              <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFile} />
            </div>

            <div style={{ height: 340, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              {msgs.map((msg, i) => (
                <div key={i} style={{ display: 'flex', flexDirection: msg.role === 'user' ? 'row-reverse' : 'row', gap: 8, animation: msg.role === 'user' ? 'slideR .2s ease' : 'slideL .2s ease' }}>
                  {msg.role === 'assistant' && (
                    <div style={{ fontSize: 11, color: `${R}0.4)`, marginTop: 3, flexShrink: 0, fontFamily: 'JetBrains Mono, monospace' }}>影</div>
                  )}
                  <div style={{ maxWidth: '80%', padding: '8px 12px', border: `1px solid ${R}${msg.role === 'user' ? '.25)' : '.13)'})`, borderRadius: msg.role === 'user' ? '12px 4px 12px 12px' : '4px 12px 12px 12px', background: msg.role === 'user' ? `${R}0.08)` : bg, color: msg.role === 'user' ? 'rgba(255,210,210,.9)' : 'rgba(242,225,225,.95)', fontSize: 13.5, lineHeight: 1.6, whiteSpace: 'pre-wrap', fontWeight: 400 }}>
                    {msg.role === 'assistant' && (
                      <div style={{ fontSize: 9, color: `${R}0.4)`, letterSpacing: '.18em', marginBottom: 4, fontFamily: 'JetBrains Mono, monospace' }}>KAGE://OUTPUT</div>
                    )}
                    {msg.display || (typeof msg.content === 'string' ? msg.content : '📸 Görüntü')}
                    {msg.role === 'assistant' && i > 0 && (
                      <button onClick={() => { const g = window.prompt('Oyun adı:'); if (g) addFav(g) }} style={{ display: 'block', marginTop: 6, background: 'transparent', border: `1px solid ${border}`, borderRadius: 4, padding: '2px 8px', fontSize: 10, color: `${R}0.4)`, cursor: 'pointer' }}>+ Favoriye ekle</button>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div style={{ display: 'flex', gap: 8, animation: 'slideL .2s ease' }}>
                  <div style={{ fontSize: 11, color: `${R}0.4)`, marginTop: 3, flexShrink: 0, fontFamily: 'JetBrains Mono, monospace' }}>影</div>
                  <div style={{ padding: '10px 14px', border: `1px solid ${border}`, borderRadius: '4px 12px 12px 12px', background: bg, minWidth: 180 }}>
                    <SearchStatus />
                  </div>
                </div>
              )}

              {voiceErr && <div style={{ fontSize: 11, color: '#f87171', padding: '4px 8px', background: 'rgba(239,68,68,.08)', borderRadius: 4, border: '1px solid rgba(239,68,68,.2)' }}>⚠ {voiceErr}</div>}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div style={{ padding: '10px 16px 16px', borderTop: `1px solid ${border}` }}>
              <Panel style={{ display: 'flex', gap: 7, alignItems: 'flex-end', padding: '7px 7px 7px 13px', border: 'none', background: bg }}>
                <button onClick={startListen} style={{ width: 34, height: 34, borderRadius: 6, flexShrink: 0, background: listening ? `${R}0.2)` : 'transparent', border: `1px solid ${R}${listening ? '.55)' : '.18)'})`, color: listening ? red : `${R}0.4)`, fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: listening ? `0 0 12px ${R}0.4)` : 'none' }}>🎙</button>

                <textarea ref={taRef} value={input} onChange={e => setInput(e.target.value)} onKeyDown={onKey}
                  placeholder="Oyun sor... (Enter ile gönder)"
                  rows={1}
                  style={{ flex: 1, background: 'transparent', border: 'none', color: 'rgba(242,225,225,.9)', fontSize: 14, resize: 'none', lineHeight: 1.55, fontFamily: "'Inter', sans-serif", maxHeight: 88, overflowY: 'auto', caretColor: red, fontWeight: 400 }}
                  onInput={e => { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 88) + 'px' }}
                />

                <button onClick={send} disabled={loading || (!input.trim() && !image)} style={{ width: 36, height: 36, borderRadius: 6, flexShrink: 0, background: (!input.trim() && !image) || loading ? 'transparent' : `${R}0.2)`, border: `1px solid ${R}${(!input.trim() && !image) || loading ? '.13)' : '.5)'})`, color: (!input.trim() && !image) || loading ? `${R}0.2)` : red, fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: (!input.trim() && !image) || loading ? 'none' : `0 0 12px ${R}0.35)` }}>⚡</button>
              </Panel>
            </div>
          </>}

          {/* ─── FAVORİLER ─── */}
          {tab === 'fav' && (
            <div style={{ height: 420, overflowY: 'auto', padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <span style={{ fontSize: 12, color: `${R}0.55)`, fontWeight: 600, letterSpacing: '.05em' }}>⭐ Favori Oyunlar ({favorites.length})</span>
                <button onClick={() => { const g = window.prompt('Oyun adı:'); if (g) addFav(g) }} style={{ background: `${R}0.15)`, border: `1px solid ${R}0.4)`, borderRadius: 6, padding: '4px 14px', color: red, fontSize: 11, cursor: 'pointer', fontWeight: 600 }}>+ Ekle</button>
              </div>
              {favorites.length === 0
                ? <div style={{ textAlign: 'center', color: `${R}0.18)`, padding: '50px 20px', fontSize: 13, lineHeight: 2 }}>Henüz favori oyun yok.<br />Sohbette "Favoriye ekle" butonunu kullan.</div>
                : favorites.map((f, i) => (
                  <Panel key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 13px', marginBottom: 8 }}>
                    <span style={{ color: 'rgba(242,225,225,.85)', fontSize: 13, fontWeight: 500 }}>🎮 {f}</span>
                    <div style={{ display: 'flex', gap: 7 }}>
                      <button onClick={() => { setInput(`${f} hakkında bilgi ver`); setTab('chat') }} style={{ background: 'transparent', border: `1px solid ${border}`, borderRadius: 4, padding: '2px 8px', fontSize: 10, color: `${R}0.55)`, cursor: 'pointer' }}>Sor</button>
                      <button onClick={() => removeFav(f)} style={{ background: 'transparent', border: 'none', color: `${R}0.35)`, cursor: 'pointer', fontSize: 16 }}>✕</button>
                    </div>
                  </Panel>
                ))
              }
            </div>
          )}

          {/* ─── GEÇMİŞ ─── */}
          {tab === 'hist' && (
            <div style={{ height: 420, overflowY: 'auto', padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <span style={{ fontSize: 12, color: `${R}0.55)`, fontWeight: 600, letterSpacing: '.05em' }}>📊 Oyun Geçmişi</span>
                <button onClick={() => setShowAdd(v => !v)} style={{ background: `${R}0.15)`, border: `1px solid ${R}0.4)`, borderRadius: 6, padding: '4px 14px', color: red, fontSize: 11, cursor: 'pointer', fontWeight: 600 }}>+ Ekle</button>
              </div>

              {showAdd && (
                <Panel style={{ padding: 14, marginBottom: 14 }}>
                  {['Oyun adı', 'Kaç saat?'].map((ph, i) => (
                    <input key={i} value={i === 0 ? newGame.name : newGame.hours}
                      onChange={e => setNewGame(p => i === 0 ? { ...p, name: e.target.value } : { ...p, hours: e.target.value })}
                      type={i === 1 ? 'number' : 'text'} placeholder={ph}
                      style={{ width: '100%', background: 'rgba(0,0,0,.4)', border: `1px solid ${border}`, borderRadius: 6, padding: '8px 11px', color: 'rgba(242,225,225,.9)', fontSize: 13, marginBottom: 8, display: 'block', fontFamily: "'Inter',sans-serif" }} />
                  ))}
                  <button onClick={addHist} style={{ width: '100%', background: `${R}0.15)`, border: `1px solid ${R}0.4)`, borderRadius: 6, padding: '8px', color: red, fontSize: 13, cursor: 'pointer', fontWeight: 600 }}>Kaydet</button>
                </Panel>
              )}

              {history.length > 0 && (
                <Panel style={{ padding: '9px 13px', marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: `${R}0.5)`, fontWeight: 500 }}>Toplam Süre</span>
                  <span style={{ color: red, fontWeight: 800, fontSize: 15 }}>{totalH.toFixed(1)} saat</span>
                </Panel>
              )}

              {history.length === 0
                ? <div style={{ textAlign: 'center', color: `${R}0.18)`, padding: '50px 20px', fontSize: 13, lineHeight: 2 }}>Henüz geçmiş yok.<br />"+ Ekle" ile başla!</div>
                : history.map((h, i) => (
                  <Panel key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 13px', marginBottom: 8 }}>
                    <div>
                      <div style={{ color: 'rgba(242,225,225,.85)', fontSize: 13, fontWeight: 500 }}>🎮 {h.game}</div>
                      <div style={{ fontSize: 11, color: `${R}0.3)`, marginTop: 2 }}>{h.date}</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ color: red, fontWeight: 700, fontSize: 14 }}>{h.hours}s</span>
                      <button onClick={() => setHistory(p => p.filter((_, j) => j !== i))} style={{ background: 'transparent', border: 'none', color: `${R}0.3)`, cursor: 'pointer', fontSize: 15 }}>✕</button>
                    </div>
                  </Panel>
                ))
              }
            </div>
          )}

          {/* Footer */}
          <div style={{ padding: '4px 16px 8px', borderTop: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', fontSize: 9, color: `${R}0.2)`, fontFamily: 'JetBrains Mono, monospace', letterSpacing: '.12em' }}>
            <span>影 UCHIHA KAGE</span>
            <span>GEMINI · GOOGLE SEARCH</span>
            <span>{time.toLocaleDateString('tr-TR')}</span>
          </div>
        </Panel>
      </div>
    </div>
  )
}
