import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom"
import { toast } from "react-toastify"
import api, { fetchList, getMessage } from "./api"

const money = (value) => `KSh ${Number(value || 0).toLocaleString("en-KE")}`
const displayDate = (value) =>
  value ? new Date(value).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "Date to be confirmed"
const platformSettingsCacheKey = "elite-platform-settings"

function readCachedPlatformSettings() {
  try {
    const cached = JSON.parse(window.localStorage.getItem(platformSettingsCacheKey) || "null")
    return cached && typeof cached === "object" ? cached : null
  } catch (error) {
    console.warn("Could not read cached platform settings.", error)
    return null
  }
}

function cachePlatformSettings(settings) {
  try {
    if (settings) window.localStorage.setItem(platformSettingsCacheKey, JSON.stringify(settings))
    else window.localStorage.removeItem(platformSettingsCacheKey)
  } catch (error) {
    console.warn("Could not save platform settings to local storage.", error)
  }
}

function Brand({ inverse = false }) {
  return (
    <Link className={`brand ${inverse ? "brand-inverse" : ""}`} to="/" aria-label="Elite Ushers home">
      <span className="brand-mark">E<span>U</span></span>
      <span className="brand-name">elite<span>ushers</span></span>
    </Link>
  )
}

function Icon({ name }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    people: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    sparkle: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3Z" /><path d="m19 14 1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5Z" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2" /></>,
  }
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.grid}</svg>
}

function LoadingMark({ label }) {
  return <div className="loading-mark-wrap" role="status" aria-live="polite">
    <span className="loading-mark">EU</span>
    <span>{label}</span>
    <span className="loading-dots" aria-hidden="true"><i /><i /><i /></span>
  </div>
}

function Home() {
  const [platformSettings, setPlatformSettings] = useState(readCachedPlatformSettings)
  const [packages, setPackages] = useState([])
  const [loadingPackages, setLoadingPackages] = useState(true)
  const [error, setError] = useState("")
  const [sent, setSent] = useState(false)
  const [sending, setSending] = useState(false)
  const [booking, setBooking] = useState({
    client_name: "", phone: "", event_name: "", package_id: "", event_date: "",
    start_time: "", end_time: "", venue: "", expected_guests: "", ushers_required: "2",
    special_requirements: "",
  })

  useEffect(() => {
    let active = true
    api.get("/platform-setting")
      .then(({ data }) => {
        if (!active) return
        const settings = data.data?.[0] || null
        setPlatformSettings(settings)
        cachePlatformSettings(settings)
      })
      .catch((requestError) => {
        if (!active) return
        if (requestError.response?.status === 404) {
          setPlatformSettings(null)
          cachePlatformSettings(null)
        } else {
          console.error("Could not fetch platform settings.", requestError)
        }
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    fetchList("/services")
      .then((items) => setPackages(items.filter((item) => item.is_active)))
      .catch((requestError) => setError(getMessage(requestError)))
      .finally(() => setLoadingPackages(false))
  }, [])

  const chosenPackage = packages.find((item) => item.id === booking.package_id)
  const themeStyle = platformSettings ? {
    "--setting-primary": platformSettings.primary_color,
    "--setting-secondary": platformSettings.secondary_color,
    "--setting-accent": platformSettings.accent_colors,
    "--setting-button": platformSettings.button_color || platformSettings.secondary_color,
    "--setting-button-text": platformSettings.button_color ? platformSettings.accent_colors : "#ffffff",
    "--setting-navbar": platformSettings.nav_bar_color || "transparent",
    "--setting-nav-text": platformSettings.nav_bar_color ? "#ffffff" : "#172554",
    "--setting-headline-size": platformSettings.headline_text_size || undefined,
    "--setting-primary-text-size": platformSettings.primary_text_size || undefined,
  } : undefined
  const updateBooking = (event) => setBooking({ ...booking, [event.target.name]: event.target.value })
  const submitBooking = async (event) => {
    event.preventDefault()
    setError("")
    setSent(false)
    if (!booking.package_id) {
      const message = "Please choose a service package before requesting a quote."
      setError(message)
      toast.error(message)
      return
    }
    setSending(true)
    try {
      await api.post("/booking", {
        ...booking,
        expected_guests: Number(booking.expected_guests),
        ushers_required: Number(booking.ushers_required),
        quoted_amount: chosenPackage?.base_price || 0,
      })
      setSent(true)
      toast.success("Thanks for reaching out. Your event request has been received!")
      setBooking({
        client_name: "", phone: "", event_name: "", package_id: "", event_date: "",
        start_time: "", end_time: "", venue: "", expected_guests: "", ushers_required: "2",
        special_requirements: "",
      })
    } catch (requestError) {
      const message = getMessage(requestError)
      setError(message)
      toast.error(message)
    } finally {
      setSending(false)
    }
  }

  if (platformSettings?.status === "inactive") return <SiteInactivePage />

  return <>
    <main className="site-shell" style={themeStyle}>
      <header className="site-header">
        <Brand />
        <nav className="site-nav" aria-label="Main navigation">
          <a href="#services">Our services</a>
          <a href="#story">Our story</a>
          <Link className="nav-login" to="/signin">Team sign in <Icon name="arrow" /></Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> KILIFI ROOTED. EVERYWHERE READY.</div>
          <h1 className="hero-banner-text">{platformSettings?.banner_text || <>Every guest<br />feels <em>welcome.</em></>}</h1>
          <p>{platformSettings?.hero_section || "Thoughtful, polished ushering for the moments that bring us together. From the coast to wherever your celebration takes you."}</p>
          <div className="hero-actions">
            <a className="button button-dark" href="#booking">Plan your event <Icon name="arrow" /></a>
            <a className="text-link" href="#services">Explore services <span>↓</span></a>
          </div>
          <div className="hero-proof">
            <div className="proof-avatars"><span>J</span><span>A</span><span>M</span></div>
            <div><strong>Care in every detail</strong><small>Warm service, beautifully delivered</small></div>
          </div>
        </div>
        <div className="hero-art">
          <img className="hero-image" src="/management.jpg" alt="Elite Ushers team coordinating a welcoming event" fetchPriority="high" />
          <div className="art-note"><span className="note-star">✳</span><span>Made for<br /><strong>your moment</strong></span></div>
          <div className="art-caption"><span className="caption-line" /> A warm welcome, wherever you gather</div>
        </div>
      </section>

      <div className="trust-strip">
        <span>THE ART OF A WARM WELCOME</span><i /> Weddings <i /> Corporate gatherings <i /> Private celebrations <i /> Community events
      </div>

      <section className="section services-section" id="services">
        <div className="section-heading">
          <div><div className="eyebrow">HOW WE MAKE IT EASIER</div><h2>Good people.<br /><em>Seamless moments.</em></h2></div>
          <p>We bring calm, care and a little extra magic to the moments that matter. Our team looks after the details, so you can be right where you belong.</p>
        </div>
        {loadingPackages ? <LoadingMark label="Loading our services" /> : packages.length ? (
          <div className="service-grid">
            {packages.slice(0, 3).map((item, index) => (
              <article className={`service-card service-card-${index + 1}`} key={item.id}>
                <div className="service-number">0{index + 1}</div>
                <div className="service-icon"><Icon name={index === 0 ? "sparkle" : index === 1 ? "people" : "calendar"} /></div>
                <h3>{item.name}</h3>
                <p>{item.description}</p>
                <div className="service-bottom"><strong>From {money(item.base_price)}</strong><a href="#booking" onClick={() => setBooking((current) => ({ ...current, package_id: item.id }))}>Choose service <span>↗</span></a></div>
              </article>
            ))}
          </div>
        ) : <div className="service-empty">{error ? "Our service list is temporarily unavailable. Please try again in a moment." : "Our service packages are being prepared. Please check back soon."}</div>}
      </section>

      <section className="story-section" id="story">
        <div className="story-image-wrap">
          <img className="story-image" src="/event.jpg" alt="An event prepared for guests by Elite Ushers" loading="lazy" decoding="async" />
          <span className="story-image-tag">ROOTED IN KILIFI · READY FOR EVERYWHERE</span>
        </div>
        <div className="story-copy">
          <div className="eyebrow">A LITTLE ABOUT US</div>
          <h2>Born in Kilifi.<br /><em>Here for every hello.</em></h2>
          <p>{platformSettings?.about_us || "Elite Ushers began with a simple belief: the first welcome sets the tone for everything that follows. We’re a Kilifi-born team growing our reach, while keeping the warmth and care that brought us here."}</p>
          <div className="story-signoff"><span>With warmth,</span><strong>The Elite Ushers team</strong></div>
        </div>
      </section>

      <section className="booking-section" id="booking">
        <div className="booking-intro">
          <div className="eyebrow">LET’S MAKE IT A GOOD ONE</div>
          <h2>Your event,<br /><em>beautifully welcomed.</em></h2>
          <p>Tell us a little about what you’re planning. Our team will be in touch to help make it feel effortless.</p>
          <div className="contact-detail"><Icon name="pin" /><span>Based in Kilifi, welcoming guests across Kenya</span></div>
          <img className="booking-image" src="/booking.jpg" alt="A guest being welcomed at a well-organized event" loading="lazy" decoding="async" />
        </div>
        <form className="booking-form" onSubmit={submitBooking}>
          <div className="form-heading"><span>01</span><div><h3>Tell us about your event</h3><p>We’ll follow up to confirm the details.</p></div></div>
          {error && <div className="form-alert" role="alert">{error}</div>}
          {sent && <div className="form-success" role="status">Thanks for reaching out. Your event request has been received!</div>}
          <div className="form-grid">
            <label>Your name<input name="client_name" value={booking.client_name} onChange={updateBooking} autoComplete="name" required /></label>
            <label>Phone number<input name="phone" type="tel" value={booking.phone} onChange={updateBooking} autoComplete="tel" required /></label>
            <label className="field-wide">What are you celebrating?<input name="event_name" value={booking.event_name} onChange={updateBooking} placeholder="e.g. Amina & Sam’s wedding" required /></label>
            <label className="field-wide">Service package<select name="package_id" value={booking.package_id} onChange={updateBooking} required disabled={!packages.length}><option value="">{packages.length ? "Choose a service" : "Packages unavailable"}</option>{packages.map((item) => <option value={item.id} key={item.id}>{item.name} · from {money(item.base_price)}</option>)}</select></label>
            <label>Event date<input name="event_date" type="date" min={new Date().toISOString().slice(0, 10)} value={booking.event_date} onChange={updateBooking} required /></label>
            <label>Venue<input name="venue" value={booking.venue} onChange={updateBooking} placeholder="Town or venue" required /></label>
            <label>Guests expected<input name="expected_guests" type="number" min="1" value={booking.expected_guests} onChange={updateBooking} required /></label>
            <label>Ushers needed<input name="ushers_required" type="number" min="1" value={booking.ushers_required} onChange={updateBooking} required /></label>
            <label>Start time<input name="start_time" type="time" value={booking.start_time} onChange={updateBooking} required /></label>
            <label>End time<input name="end_time" type="time" value={booking.end_time} onChange={updateBooking} required /></label>
            <label className="field-wide">Anything else we should know? <span className="optional">(optional)</span><textarea name="special_requirements" value={booking.special_requirements} onChange={updateBooking} rows="3" placeholder="Accessibility needs, schedule notes, or a detail that matters to you…" /></label>
          </div>
          <button className="button button-dark submit-booking" type="submit" disabled={sending}>{sending ? <><span className="button-spinner" /> Sending request…</> : <>Send event request <Icon name="arrow" /></>}</button>
          <p className="form-footnote">No commitment required. We’ll be in touch to confirm availability and pricing.</p>
        </form>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand"><Brand inverse /><p>Thoughtful welcomes.<br />Lasting impressions.</p></div>
          <div className="footer-links"><strong>EXPLORE</strong><a href="#services">Our services</a><a href="#story">Our story</a><a href="#booking">Plan an event</a></div>
          <div className="footer-links"><strong>ELITE USHERS</strong><span>Rooted in Kilifi, welcoming guests across Kenya.</span><Link to="/signin">Team sign in <Icon name="arrow" /></Link></div>
          <a className="footer-cta" href="#booking">Have a date in mind?<strong>Let’s plan it <Icon name="arrow" /></strong></a>
        </div>
        <div className="footer-bottom"><span>Made with care in Kilifi, Kenya</span><span>© {new Date().getFullYear()} Elite Ushers</span></div>
      </footer>
    </main>
    {platformSettings?.status === "maintenance" && <MaintenanceOverlay style={themeStyle} />}
  </>
}

function SiteInactivePage() {
  return <main className="inactive-page">
    <Brand />
    <div className="inactive-art" aria-hidden="true">
      <div className="inactive-sun"><span>EU</span></div>
      <div className="inactive-board"><span /><span /><span /></div>
      <div className="inactive-barrier"><i /><i /><i /><i /></div>
    </div>
    <p className="eyebrow">A LITTLE PAUSE</p>
    <h1>This site is inactive</h1>
    <p className="inactive-message">We’re not available right now. Please come back later.</p>
  </main>
}

function MaintenanceOverlay({ style }) {
  return <div className="maintenance-overlay" style={style}>
    <section className="maintenance-dialog" role="dialog" aria-modal="true" aria-labelledby="maintenance-title">
      <span className="maintenance-mark" aria-hidden="true">✳</span>
      <p className="eyebrow">A SHORT PAUSE</p>
      <h1 id="maintenance-title">This site is under maintenance</h1>
      <p>We’re preparing to serve you better. Please check back soon.</p>
      <Link className="button button-dark" to="/signin">Team sign in <Icon name="arrow" /></Link>
    </section>
  </div>
}

const defaultPlatformSettingsForm = {
  banner_text: "Every guest feels welcome",
  hero_section: "Thoughtful, polished ushering for the moments that bring us together. From the coast to wherever your celebration takes you.",
  about_us: "Elite Ushers began with a simple belief: the first welcome sets the tone for everything that follows. We’re a Kilifi-born team growing our reach, while keeping the warmth and care that brought us here.",
  primary_color: "#ffffff",
  secondary_color: "#0c74eb",
  accent_colors: "#220136",
  button_color: "#f5e905",
  nav_bar_color: "#0d0d0d",
  headline_text_size: "",
  primary_text_size: "",
}

function platformSettingsToForm(settings) {
  return Object.fromEntries(
    Object.keys(defaultPlatformSettingsForm).map((field) => [field, settings[field] || defaultPlatformSettingsForm[field]])
  )
}

function SignIn() {
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const session = readSession()
    if (session && ["admin", "owner", "staff"].includes(session.role)) {
      navigate(`/${session.role}`, { replace: true })
    }
  }, [navigate])

  const submit = async (event) => {
    event.preventDefault()
    setError("")
    setBusy(true)
    try {
      const { data } = await api.post("/auth/signin", { email, password })
      const token = data.data
      const payload = JSON.parse(window.atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))
      if (!["admin", "owner", "staff"].includes(payload.role)) throw new Error("This account does not have dashboard access.")
      sessionStorage.setItem("elite-token", token)
      navigate(`/${payload.role}`, { replace: true })
    } catch (requestError) {
      const message = requestError.response ? getMessage(requestError) : requestError.message
      setError(message)
      toast.error(message)
    } finally {
      setBusy(false)
    }
  }

  return <main className="signin-page">
    <div className="signin-art"><Brand inverse /><div className="signin-art-copy"><div className="eyebrow">ELITE USHERS · KILIFI</div><h1>Care makes<br /><em>the difference.</em></h1><p>Your people, your events, all in one place.</p></div><div className="signin-decoration">EU</div></div>
    <div className="signin-content"><Link className="back-home" to="/">← Back to home</Link><div className="signin-form-wrap"><div className="eyebrow">TEAM PORTAL</div><h2>Welcome back.</h2><p>Sign in to your Elite Ushers workspace.</p>
      <form className="signin-form" onSubmit={submit}>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
        <button className="button button-dark" type="submit" disabled={busy}>{busy ? <><span className="button-spinner" /> Signing in…</> : <>Sign in <Icon name="arrow" /></>}</button>
      </form>
      <p className="signin-help">Need access? Ask your Elite Ushers administrator to create your account.</p>
    </div></div>
  </main>
}

function readSession() {
  try {
    const token = sessionStorage.getItem("elite-token")
    if (!token) return null
    const payload = JSON.parse(window.atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))
    if (payload.exp * 1000 <= Date.now()) {
      sessionStorage.removeItem("elite-token")
      return null
    }
    return payload
  } catch {
    sessionStorage.removeItem("elite-token")
    return null
  }
}

function ProtectedDashboard({ role }) {
  const session = readSession()
  if (!session) return <Navigate to="/signin" replace />
  if (session.role !== role) return <Navigate to={`/${session.role}`} replace />
  return <Dashboard role={role} session={session} />
}

function Dashboard({ role, session }) {
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState("overview")
  const [users, setUsers] = useState([])
  const [packages, setPackages] = useState([])
  const [platformSettings, setPlatformSettings] = useState(null)
  const [ushers, setUshers] = useState([])
  const [bookings, setBookings] = useState([])
  const [staffBookings, setStaffBookings] = useState([])
  const [usher, setUsher] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [savingPlatformStatus, setSavingPlatformStatus] = useState(false)
  const [serviceActivity, setServiceActivity] = useState("all")
  const [teamActivity, setTeamActivity] = useState("all")
  const [editingPackage, setEditingPackage] = useState(null)
  const [editingUser, setEditingUser] = useState(null)
  const [newUserRole, setNewUserRole] = useState("owner")
  const [settingsForm, setSettingsForm] = useState(defaultPlatformSettingsForm)
  const [busyPackageId, setBusyPackageId] = useState("")
  const [busyUserId, setBusyUserId] = useState("")
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", phone: "", password: "", name: "", description: "", base_price: "" })

  const navItems = useMemo(() => {
    if (role === "admin") return [{ id: "overview", label: "Overview", icon: "grid" }, { id: "team", label: "People", icon: "people" }, { id: "platform-settings", label: "Site status", icon: "grid" }]
    if (role === "owner") return [{ id: "overview", label: "Overview", icon: "grid" }, { id: "bookings", label: "Bookings", icon: "calendar" }, { id: "services", label: "Services", icon: "sparkle" }, { id: "team", label: "Team", icon: "people" }, { id: "site-settings", label: "Site settings", icon: "grid" }]
    return [{ id: "overview", label: "Overview", icon: "grid" }, { id: "assignments", label: "My assignments", icon: "calendar" }]
  }, [role])
  const title = role === "admin" ? "Platform overview" : role === "owner" ? "Business overview" : "Your workspace"
  const firstName = session.email?.split("@")[0] || role

  const loadData = useCallback(async () => {
    try {
      if (role === "admin") {
        const [usersResult, settingsResult] = await Promise.allSettled([
          fetchList("/auth/users"),
          fetchList("/platform-setting"),
        ])
        const errors = []
        if (usersResult.status === "fulfilled") setUsers(usersResult.value)
        else errors.push(`People: ${getMessage(usersResult.reason)}`)
        if (settingsResult.status === "fulfilled") {
          const setting = settingsResult.value[0] || null
          setPlatformSettings(setting)
          if (setting) setSettingsForm(platformSettingsToForm(setting))
        } else errors.push(`Site settings: ${getMessage(settingsResult.reason)}`)
        setError(errors.join(" · "))
      } else if (role === "owner") {
        const statuses = ["pending", "under_review", "quoted", "confirmed", "cancelled", "rejected", "completed"]
        const loadTeam = ["overview", "bookings", "team"].includes(activeTab)
        const loadBookings = ["overview", "bookings"].includes(activeTab)
        const loadPlatformSettings = activeTab === "site-settings"
        const requests = [
          fetchList(activeTab === "services" && serviceActivity !== "all" ? "/services/activity" : "/services",
            activeTab === "services" && serviceActivity !== "all" ? { params: { status: serviceActivity } } : undefined),
          loadTeam ? fetchList(activeTab === "team" && teamActivity !== "all" ? "/ushers/active" : "/ushers",
            activeTab === "team" && teamActivity !== "all" ? { params: { active: teamActivity } } : undefined) : Promise.resolve([]),
          ...(loadBookings ? statuses.map((status) => fetchList("/booking/status", { params: { status } })) : []),
          ...(loadPlatformSettings ? [fetchList("/platform-setting")] : []),
        ]
        const [serviceResult, staffResult, ...bookingResults] = await Promise.allSettled(requests)
        const errors = []
        if (serviceResult.status === "fulfilled") {
          setPackages(serviceResult.value)
        } else {
          errors.push(`Services: ${getMessage(serviceResult.reason)}`)
        }
        if (staffResult.status === "fulfilled") {
          setUshers(staffResult.value)
        } else {
          errors.push(`Team: ${getMessage(staffResult.reason)}`)
        }
        const requestResults = loadPlatformSettings ? bookingResults.slice(0, -1) : bookingResults
        const settingsResult = loadPlatformSettings ? bookingResults[bookingResults.length - 1] : null
        const bookingLists = requestResults.map((result, index) => {
          if (result.status === "fulfilled") return result.value
          errors.push(`Bookings (${statuses[index]}): ${getMessage(result.reason)}`)
          return []
        })
        if (loadBookings) {
          setBookings([...new Map(bookingLists.flat().map((booking) => [booking.id, booking])).values()])
        }
        if (settingsResult?.status === "fulfilled") {
          const setting = settingsResult.value[0] || null
          setPlatformSettings(setting)
          if (setting) setSettingsForm(platformSettingsToForm(setting))
        } else if (settingsResult?.status === "rejected") {
          errors.push(`Site settings: ${getMessage(settingsResult.reason)}`)
        }
        setError(errors.join(" · "))
      } else {
        const ownUsher = await api.get("/ushers/me")
        setError("")
        setUsher(ownUsher.data.data)
        setStaffBookings(await fetchList(`/ushers/bookings/${ownUsher.data.data.id}`))
      }
    } catch (requestError) {
      setError(getMessage(requestError))
    } finally {
      setLoading(false)
    }
  }, [activeTab, role, serviceActivity, teamActivity])

  useEffect(() => {
    let active = true
    void Promise.resolve().then(() => active && loadData())
    return () => { active = false }
  }, [loadData])

  const flash = (message) => {
    toast.success(message)
  }
  const updateForm = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const updateSettingsForm = (event) => setSettingsForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submitPlatformSettings = async (event) => {
    event.preventDefault()
    setSavingSettings(true)
    try {
      const response = platformSettings
        ? await api.put(`/platform-setting/${platformSettings.id}`, settingsForm)
        : await api.post("/platform-setting", settingsForm)
      const savedSettings = response.data.data
      setPlatformSettings(savedSettings)
      setSettingsForm(platformSettingsToForm(savedSettings))
      cachePlatformSettings(savedSettings)
      flash(platformSettings ? "Site settings updated." : "Site settings created.")
    } catch (requestError) {
      toast.error(getMessage(requestError))
    } finally {
      setSavingSettings(false)
    }
  }
  const updatePlatformStatus = async (status) => {
    if (!platformSettings || status === platformSettings.status) return
    setSavingPlatformStatus(true)
    try {
      const response = await api.put(`/platform-setting/status/${platformSettings.id}`, { status })
      const updatedSettings = response.data.data
      setPlatformSettings(updatedSettings)
      cachePlatformSettings(updatedSettings)
      flash(`Site status changed to ${status}.`)
    } catch (requestError) {
      toast.error(getMessage(requestError))
    } finally {
      setSavingPlatformStatus(false)
    }
  }
  const logout = () => {
    sessionStorage.removeItem("elite-token")
    navigate("/signin", { replace: true })
  }
  const submitPerson = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      if (editingUser) {
        const payload = {
          first_name: form.first_name,
          last_name: form.last_name,
          email: form.email,
          phone: form.phone,
        }
        if (form.password) payload.password = form.password
        await api.put(`/auth/user/${editingUser.id}`, payload)
      } else {
        const accountRole = role === "admin" ? newUserRole : "staff"
        await api.post(`/auth/${accountRole}/signup`, form)
      }
      setForm({ first_name: "", last_name: "", email: "", phone: "", password: "", name: "", description: "", base_price: "" })
      setEditingUser(null)
      setShowForm(false)
      flash(editingUser ? "User updated." : role === "admin" ? `${newUserRole === "admin" ? "Admin" : "Owner"} account created.` : "Staff member added.")
      await loadData()
    } catch (requestError) {
      toast.error(getMessage(requestError))
    } finally {
      setSaving(false)
    }
  }
  const submitPackage = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      const payload = { name: form.name, description: form.description, base_price: Number(form.base_price) }
      if (editingPackage) {
        await api.put(`/services/${editingPackage.id}`, payload)
      } else {
        await api.post("/services", payload)
      }
      setForm((current) => ({ ...current, name: "", description: "", base_price: "" }))
      setEditingPackage(null)
      setShowForm(false)
      flash(editingPackage ? "Service package updated." : "Service package created.")
      await loadData()
    } catch (requestError) {
      toast.error(getMessage(requestError))
    } finally {
      setSaving(false)
    }
  }
  const updateBookingStatus = async (booking, status) => {
    try {
      await api.put(`/booking/${booking.id}`, { status })
      flash("Booking status updated.")
      await loadData()
    } catch (requestError) {
      toast.error(getMessage(requestError))
    }
  }
  const togglePackage = async (item) => {
    setBusyPackageId(item.id)
    try {
      await api.put(`/services/activity/${item.id}`)
      flash(`${item.name} ${item.is_active ? "paused" : "activated"}.`)
      await loadData()
    } catch (requestError) {
      toast.error(getMessage(requestError))
    } finally {
      setBusyPackageId("")
    }
  }
  const editPackage = (item) => {
    setEditingPackage(item)
    setForm((current) => ({ ...current, name: item.name, description: item.description, base_price: item.base_price }))
    setShowForm(true)
  }
  const deletePackage = async (item) => {
    if (!window.confirm(`Delete "${item.name}"? This cannot be undone.`)) return
    setBusyPackageId(item.id)
    try {
      await api.delete(`/services/${item.id}`)
      flash(`${item.name} deleted.`)
      await loadData()
    } catch (requestError) {
      toast.error(getMessage(requestError))
    } finally {
      setBusyPackageId("")
    }
  }
  const editUser = (person) => {
    setEditingUser(person)
    setForm((current) => ({
      ...current,
      first_name: person.first_name || "",
      last_name: person.last_name || "",
      email: person.email || "",
      phone: person.phone || "",
      password: "",
    }))
    setShowForm(true)
  }
  const deleteUser = async (person) => {
    if (!window.confirm(`Delete ${person.first_name} ${person.last_name}? This cannot be undone.`)) return
    setBusyUserId(person.id)
    try {
      await api.delete(`/auth/user/${person.id}`)
      flash("User account deleted.")
      await loadData()
    } catch (requestError) {
      toast.error(getMessage(requestError))
    } finally {
      setBusyUserId("")
    }
  }
  const toggleUsher = async (person) => {
    setBusyUserId(person.id)
    try {
      await api.put(`/ushers/activity/${person.usherId}`)
      flash(`${person.first_name} ${person.last_name} is now ${person.is_active ? "inactive" : "active"}.`)
      await loadData()
    } catch (requestError) {
      toast.error(getMessage(requestError))
    } finally {
      setBusyUserId("")
    }
  }
  const filterBookings = async ({ status, date, packageId, phone }) => {
    try {
      const filters = []
      if (phone) {
        const { data: clientResponse } = await api.get("/booking/client/phone", { params: { phone } })
        filters.push(await fetchList("/booking/client", { params: { client_id: clientResponse.data.id } }))
      }
      if (status) filters.push(await fetchList("/booking/status", { params: { status } }))
      if (date) filters.push(await fetchList("/booking/date", { params: { date } }))
      if (packageId) filters.push(await fetchList("/booking/services", { params: { package_id: packageId } }))
      const filtered = filters.length
        ? filters.slice(1).reduce((matches, list) => matches.filter((booking) => list.some((item) => item.id === booking.id)), filters[0])
        : await loadAllBookings()
      setBookings(filtered)
      setError("")
    } catch (requestError) {
      toast.error(getMessage(requestError))
    }
  }
  const loadAllBookings = async () => {
    const statuses = ["pending", "under_review", "quoted", "confirmed", "cancelled", "rejected", "completed"]
    const lists = await Promise.all(statuses.map((status) => fetchList("/booking/status", { params: { status } })))
    return [...new Map(lists.flat().map((booking) => [booking.id, booking])).values()]
  }

  const pageHeading = navItems.find((item) => item.id === activeTab)?.label || title
  return <div className="dashboard">
    <aside className="dashboard-sidebar">
      <Brand inverse />
      <div className="workspace-label">WORKSPACE</div>
      <div className="role-pill"><span />{role} workspace</div>
      <nav className="dashboard-nav" aria-label="Dashboard resources">
        {navItems.map((item) => <button key={item.id} className={activeTab === item.id ? "active" : ""} onClick={() => { setActiveTab(item.id); setShowForm(false); setEditingPackage(null); setEditingUser(null) }}><Icon name={item.icon} />{item.label}{item.id === "bookings" && bookings.length > 0 && <span className="nav-count">{bookings.filter((booking) => booking.status === "pending").length}</span>}</button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note"><span>✳</span><strong>Hospitality<br />with heart.</strong><small>Rooted in Kilifi, ready for anywhere.</small></div>
        <button className="logout-button" onClick={logout}><Icon name="logout" /> Sign out</button>
      </div>
    </aside>
    <main className="dashboard-main">
      <header className="dashboard-topbar"><div className="mobile-brand"><Brand inverse /></div><div className="breadcrumb">Elite Ushers <span>/</span> {pageHeading}</div><div className="topbar-user"><div className="user-avatar">{firstName[0]?.toUpperCase()}</div><div><strong>{firstName}</strong><small>{role}</small></div><button className="mobile-logout" onClick={logout} aria-label="Sign out"><Icon name="logout" /></button></div></header>
      <section className="dashboard-content">
        <div className="dashboard-title-row"><div><div className="eyebrow">{new Date().toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long" })}</div><h1>{activeTab === "overview" ? title : pageHeading}</h1><p>{activeTab === "overview" ? "Here’s what’s happening with your team today." : role === "owner" && activeTab === "bookings" ? "Keep every event moving smoothly from request to welcome." : "Manage your workspace and keep every detail in good hands."}</p></div>
          {(role === "admin" && activeTab === "team" || role === "owner" && ["team", "services"].includes(activeTab)) && <button className="button button-dark dashboard-add" onClick={() => {
            if (showForm) {
              setEditingPackage(null)
              setEditingUser(null)
              setNewUserRole("owner")
              setForm((current) => ({ ...current, name: "", description: "", base_price: "" }))
            } else if (role === "admin" || activeTab === "team") {
              setEditingUser(null)
              setForm((current) => ({ ...current, first_name: "", last_name: "", email: "", phone: "", password: "" }))
            }
            setShowForm(!showForm)
          }}><Icon name="plus" />{showForm ? "Close form" : role === "owner" && activeTab === "services" ? "Add service" : role === "admin" ? "Add account" : "Add staff"}</button>}
        </div>
        {error && <div className="dashboard-alert" role="alert">{error}<button onClick={() => setError("")}>Dismiss</button></div>}
        {loading ? <div className="loading-state"><LoadingMark label="Loading your workspace" /></div> : <>
          {showForm && (role === "admin" || role === "owner" && activeTab === "team") && <form className="dashboard-form-card" onSubmit={submitPerson}>
            <div className="form-heading"><span>+</span><div><h3>{editingUser ? "Update user account" : role === "admin" ? "Create a platform account" : "Add a team member"}</h3><p>{editingUser ? "Update their contact details or set a new password." : "They’ll be able to sign in to their workspace."}</p></div></div>
            {role === "admin" && !editingUser && <label className="form-role-select">Account type<select value={newUserRole} onChange={(event) => setNewUserRole(event.target.value)}><option value="owner">Owner</option><option value="admin">Admin</option></select></label>}
            <div className="form-grid">
              <label>First name<input name="first_name" value={form.first_name} onChange={updateForm} required /></label><label>Last name<input name="last_name" value={form.last_name} onChange={updateForm} required /></label>
              <label>Email address<input name="email" type="email" value={form.email} onChange={updateForm} required /></label><label>Phone number<input name="phone" type="tel" value={form.phone} onChange={updateForm} required /></label>
              <label className="field-wide">{editingUser ? "New password (optional)" : "Temporary password"}<input name="password" type="password" minLength="8" value={form.password} onChange={updateForm} required={!editingUser} /></label>
            </div><div className="service-form-actions"><button className="button button-dark" disabled={saving}>{saving ? <><span className="button-spinner" /> Saving…</> : editingUser ? "Save changes" : role === "admin" ? `Create ${newUserRole}` : "Add team member"} <Icon name="arrow" /></button>{editingUser && <button type="button" className="text-button" onClick={() => { setEditingUser(null); setShowForm(false) }}>Cancel</button>}</div>
          </form>}
          {showForm && role === "owner" && activeTab === "services" && <form className="dashboard-form-card" onSubmit={submitPackage}>
            <div className="form-heading"><span>+</span><div><h3>{editingPackage ? "Edit service package" : "Create a service package"}</h3><p>{editingPackage ? "Update the name, description, or starting price." : "Add an offering clients can request from the website."}</p></div></div>
            <div className="form-grid"><label className="field-wide">Service name<input name="name" value={form.name} onChange={updateForm} required /></label><label className="field-wide">Description<textarea name="description" rows="3" value={form.description} onChange={updateForm} required /></label><label>Starting price (KSh)<input name="base_price" type="number" min="1" value={form.base_price} onChange={updateForm} required /></label></div>
            <div className="service-form-actions"><button className="button button-dark" disabled={saving}>{saving ? <><span className="button-spinner" /> Saving…</> : editingPackage ? "Update service" : "Save service"} <Icon name="arrow" /></button><button type="button" className="text-button" onClick={() => { setShowForm(false); setEditingPackage(null); setForm((current) => ({ ...current, name: "", description: "", base_price: "" })) }}>Cancel</button></div>
          </form>}
          {activeTab === "overview" && <Overview role={role} users={users} packages={packages} ushers={ushers} bookings={bookings} staffBookings={staffBookings} setActiveTab={setActiveTab} />}
          {activeTab === "team" && <TeamSection
            role={role}
            users={users}
            ushers={ushers}
            activity={teamActivity}
            onActivityChange={setTeamActivity}
            onEdit={editUser}
            onDelete={deleteUser}
            onToggle={toggleUsher}
            busyUserId={busyUserId}
          />}
          {activeTab === "services" && <ServicesSection
            packages={packages}
            activity={serviceActivity}
            onActivityChange={setServiceActivity}
            onToggle={togglePackage}
            onEdit={editPackage}
            onDelete={deletePackage}
            busyPackageId={busyPackageId}
          />}
          {activeTab === "bookings" && <BookingsSection bookings={bookings} ushers={ushers} packages={packages} onStatus={updateBookingStatus} onReload={loadData} onNotice={flash} onError={(message) => toast.error(message)} onFilter={filterBookings} />}
          {activeTab === "assignments" && <AssignmentsSection bookings={staffBookings} usher={usher} />}
          {activeTab === "site-settings" && role === "owner" && <PlatformSettingsSection
            setting={platformSettings}
            form={settingsForm}
            onFormChange={updateSettingsForm}
            onSubmit={submitPlatformSettings}
            onStatusChange={updatePlatformStatus}
            saving={savingSettings}
            savingStatus={savingPlatformStatus}
            editable
          />}
          {activeTab === "platform-settings" && role === "admin" && <PlatformSettingsSection
            setting={platformSettings}
            onStatusChange={updatePlatformStatus}
            savingStatus={savingPlatformStatus}
          />}
        </>}
      </section>
    </main>
  </div>
}

function PlatformSettingsSection({
  setting,
  form = defaultPlatformSettingsForm,
  onFormChange,
  onSubmit,
  onStatusChange,
  saving = false,
  savingStatus = false,
  editable = false,
}) {
  const statusOptions = [
    { value: "active", label: "Active", description: "The public site is available." },
    { value: "maintenance", label: "Maintenance", description: "Show the notice over the site." },
    { value: "inactive", label: "Inactive", description: "Show the unavailable page." },
  ]

  return <div className="platform-settings-layout">
    <section className="panel platform-status-panel">
      <div className="platform-status-heading">
        <div className="eyebrow">PUBLIC WEBSITE</div>
        <h2>Site status</h2>
        <p>Choose whether visitors see the live site, a maintenance notice, or the inactive page.</p>
      </div>
      <div className="platform-status-options" role="group" aria-label="Choose public site status">
        {statusOptions.map((option) => <button
          className={`platform-status-option ${setting?.status === option.value ? "selected" : ""}`}
          type="button"
          key={option.value}
          aria-pressed={setting?.status === option.value}
          disabled={!setting || savingStatus}
          onClick={() => onStatusChange(option.value)}
        >
          <span className={`platform-status-indicator status-indicator-${option.value}`} aria-hidden="true" />
          <span className="platform-status-option-copy"><strong>{option.label}</strong><small>{option.description}</small></span>
          {setting?.status === option.value && <span className="platform-status-current">Current</span>}
        </button>)}
      </div>
      {!setting && <p className="platform-settings-hint">Create the site settings below before changing the status.</p>}
    </section>
    {editable ? <form className="dashboard-form-card platform-settings-form" onSubmit={onSubmit}>
      <div className="form-heading"><span>✳</span><div><h3>{setting ? "Update site content and appearance" : "Set up your site"}</h3><p>Changes are shown on the public landing page after saving.</p></div></div>
      <div className="settings-editor-grid">
        <section className="settings-form-section">
          <div className="settings-section-heading"><span>01</span><div><h4>Landing page content</h4><p>Set the messages visitors see first.</p></div></div>
          <div className="form-grid">
            <label className="field-wide">Banner text<input name="banner_text" value={form.banner_text} onChange={onFormChange} required /></label>
            <label className="field-wide">Hero section<textarea name="hero_section" rows="3" value={form.hero_section} onChange={onFormChange} required /></label>
            <label className="field-wide">About us<textarea name="about_us" rows="4" value={form.about_us} onChange={onFormChange} required /></label>
          </div>
        </section>
        <section className="settings-form-section">
          <div className="settings-section-heading"><span>02</span><div><h4>Brand colors</h4><p>Pick a swatch or enter a hex value.</p></div></div>
          <div className="settings-color-grid">
            <ColorField name="primary_color" label="Primary" value={form.primary_color} onChange={onFormChange} required />
            <ColorField name="secondary_color" label="Secondary" value={form.secondary_color} onChange={onFormChange} required />
            <ColorField name="accent_colors" label="Accent" value={form.accent_colors} onChange={onFormChange} required />
            <ColorField name="button_color" label="Button" value={form.button_color} onChange={onFormChange} />
            <ColorField name="nav_bar_color" label="Navigation bar" value={form.nav_bar_color} onChange={onFormChange} />
          </div>
        </section>
        <section className="settings-form-section">
          <div className="settings-section-heading"><span>03</span><div><h4>Typography</h4><p>Optional sizes; leave blank to use the site defaults.</p></div></div>
          <div className="form-grid">
            <label>Headline text size<input name="headline_text_size" value={form.headline_text_size} onChange={onFormChange} placeholder="e.g. 48px" /></label>
            <label>Primary text size<input name="primary_text_size" value={form.primary_text_size} onChange={onFormChange} placeholder="e.g. 16px" /></label>
          </div>
        </section>
      </div>
      <div className="service-form-actions">
        <button className="button button-dark" disabled={saving}>{saving ? "Saving…" : setting ? "Save site settings" : "Create site settings"} <Icon name="arrow" /></button>
      </div>
    </form> : !setting ? <section className="panel platform-settings-empty"><EmptyState title="Site settings haven’t been created" text="Ask an owner to create the public website settings before changing its status." /></section> : null}
  </div>
}

function ColorField({ name, label, value, onChange, required = false }) {
  const isHexColor = /^#[\da-f]{6}$/i.test(value)
  const pickerValue = isHexColor ? value : "#ffffff"
  const handleChange = (nextValue) => onChange({ target: { name, value: nextValue } })

  return <label className="settings-color-field">
    <span>{label}</span>
    <span className="settings-color-control">
      <input
        className="settings-color-picker"
        type="color"
        value={pickerValue}
        aria-label={`${label} color picker`}
        onChange={(event) => handleChange(event.target.value)}
      />
      <input
        className="settings-color-hex"
        type="text"
        value={value}
        aria-label={`${label} hex value`}
        pattern="#[0-9a-fA-F]{6}"
        maxLength={7}
        title="Enter a 6-digit hex color, such as #0c74eb."
        placeholder="#000000"
        onChange={(event) => handleChange(event.target.value)}
        required={required}
      />
    </span>
  </label>
}

function Overview({ role, users, packages, ushers, bookings, staffBookings, setActiveTab }) {
  const pending = bookings.filter((item) => item.status === "pending").length
  const confirmed = bookings.filter((item) => item.status === "confirmed").length
  const metrics = role === "admin"
    ? [{ label: "Registered people", value: users.length, icon: "people", color: "mint" }, { label: "Business owners", value: users.filter((item) => item.role === "owner").length, icon: "grid", color: "sand" }, { label: "Team members", value: users.filter((item) => item.role === "staff").length, icon: "sparkle", color: "lavender" }]
    : role === "owner"
      ? [{ label: "Event requests", value: bookings.length, icon: "calendar", color: "mint" }, { label: "Awaiting review", value: pending, icon: "sparkle", color: "sand" }, { label: "Active team", value: ushers.filter((item) => item.is_active).length, icon: "people", color: "lavender" }]
      : [{ label: "Upcoming assignments", value: staffBookings.filter((item) => item.status !== "completed" && item.status !== "cancelled").length, icon: "calendar", color: "mint" }, { label: "Completed events", value: staffBookings.filter((item) => item.status === "completed").length, icon: "sparkle", color: "sand" }, { label: "Team status", value: "Active", icon: "people", color: "lavender" }]
  const activity = role === "admin" ? users.filter((item) => item.role !== "admin").slice(0, 5) : role === "owner" ? bookings.slice(0, 5) : staffBookings.slice(0, 5)
  return <div className="overview-layout">
    <div className="metric-grid">{metrics.map((metric) => <article className="metric-card" key={metric.label}><span className={`metric-icon ${metric.color}`}><Icon name={metric.icon} /></span><span className="metric-label">{metric.label}</span><strong>{metric.value}</strong><small>{role === "owner" && metric.label === "Awaiting review" ? "Ready for your attention" : "Across your workspace"}</small></article>)}</div>
    <div className="dashboard-lower">
      <section className="panel activity-panel"><div className="panel-heading"><div><h2>{role === "admin" ? "People in your workspace" : role === "owner" ? "Recent event requests" : "Your next events"}</h2><p>A quick look at the latest activity.</p></div><button className="subtle-link" onClick={() => setActiveTab(role === "admin" ? "team" : role === "owner" ? "bookings" : "assignments")}>View all <Icon name="arrow" /></button></div>
        {activity.length ? <div className="activity-list">{activity.map((item) => role === "admin" ? <div className="activity-row" key={item.id}><div className="activity-avatar">{item.first_name?.[0]}{item.last_name?.[0]}</div><div className="activity-info"><strong>{item.first_name} {item.last_name}</strong><small>{item.email}</small></div><span className={`status-tag status-${item.role}`}>{item.role}</span></div> : <div className="activity-row" key={item.id}><span className="activity-date">{new Date(item.event_date).getDate()}<small>{new Date(item.event_date).toLocaleDateString("en-KE", { month: "short" })}</small></span><div className="activity-info"><strong>{item.event_name}</strong><small>{item.venue} · {item.ushers_required} ushers</small></div><span className={`status-tag status-${item.status}`}>{(item.status || "pending").replace("_", " ")}</span></div>)}</div> : <EmptyState title={role === "owner" ? "Your event calendar is clear" : "A fresh start"} text={role === "owner" ? "New booking requests will appear here as soon as they come in." : "New activity will appear here as your workspace grows."} />}
      </section>
      <aside className="welcome-card"><div className="welcome-star">✳</div><div className="eyebrow">A NOTE FOR TODAY</div><h2>Hospitality is<br /><em>the little things.</em></h2><p>A thoughtful welcome makes every event feel like it was made just for them.</p><div className="welcome-foot">The Elite Ushers way <span>✦</span></div></aside>
    </div>
    {role === "owner" && <div className="quick-stats"><span>Service packages</span><strong>{packages.length} <small>in your collection</small></strong><span>Confirmed events</span><strong>{confirmed} <small>ready to welcome</small></strong></div>}
  </div>
}

function TeamSection({ role, users, ushers, activity, onActivityChange, onEdit, onDelete, onToggle, busyUserId }) {
  const [roleFilter, setRoleFilter] = useState("all")
  const [search, setSearch] = useState("")
  const people = role === "admin"
    ? users.filter((user) => (roleFilter === "all" || user.role === roleFilter) && `${user.first_name} ${user.last_name} ${user.email}`.toLowerCase().includes(search.toLowerCase()))
    : ushers.map((usher) => ({ ...usher.user, id: usher.user?.id, usherId: usher.id, role: "staff", is_active: usher.is_active }))
  return <section className="panel table-panel">
    <div className="panel-heading"><div><h2>{role === "admin" ? "Platform people" : "Your usher team"}</h2><p>{people.length} {role === "admin" ? "accounts across your platform" : "people ready to represent your events"}</p></div>
      {role === "admin"
        ? <select className="table-filter" aria-label="Filter users by role" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}><option value="all">All roles</option><option value="admin">Admins</option><option value="owner">Owners</option><option value="staff">Staff</option></select>
        : <label className="team-filter">Activity<select value={activity} onChange={(event) => onActivityChange(event.target.value)}><option value="all">All staff</option><option value="true">Active</option><option value="false">Inactive</option></select></label>}
    </div>
    {role === "admin" && <input className="user-search" aria-label="Search users" placeholder="Search by name or email" value={search} onChange={(event) => setSearch(event.target.value)} />}
    {people.length ? <div className="table-scroll"><table><thead><tr><th>Person</th><th>Contact</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead><tbody>{people.map((person) => <tr key={person.id || person.usherId}><td><div className="table-person"><div className="activity-avatar">{person.first_name?.[0] || "E"}{person.last_name?.[0] || "U"}</div><span>{person.first_name || "Team"} {person.last_name || "member"}</span></div></td><td>{person.email || person.phone || "—"}<small className="table-secondary">{person.phone || ""}</small></td><td><span className={`status-tag status-${person.role || "staff"}`}>{person.role || "staff"}</span></td><td><span className={`status-dot ${person.is_active === false ? "inactive" : ""}`} />{person.is_active === false ? "Inactive" : "Active"}</td><td><div className="table-actions">{role === "owner" && <button disabled={busyUserId === person.id} onClick={() => onToggle(person)}>{person.is_active ? "Deactivate" : "Activate"}</button>}<button disabled={!person.id || busyUserId === person.id} onClick={() => onEdit(person)}>Edit</button><button className="table-delete" disabled={!person.id || busyUserId === person.id} onClick={() => onDelete(person)}>Delete</button></div></td></tr>)}</tbody></table></div> : <EmptyState title={role === "admin" ? "No accounts match" : "Your team starts here"} text={role === "admin" ? "Adjust the filters or add a new account." : "Add your first usher to start building your team."} />}
  </section>
}

function ServicesSection({ packages, activity, onActivityChange, onToggle, onEdit, onDelete, busyPackageId }) {
  return <>
    <div className="service-toolbar">
      <div><h2>Service packages</h2><p>{packages.length} {packages.length === 1 ? "package" : "packages"} shown</p></div>
      <label className="service-filter">Activity
        <select value={activity} onChange={(event) => onActivityChange(event.target.value)}>
          <option value="all">All services</option>
          <option value="true">Active</option>
          <option value="false">Paused</option>
        </select>
      </label>
    </div>
    <section className="service-admin-grid">
      {packages.length ? packages.map((item, index) => <article className={`service-admin-card service-card-${index % 3 + 1}`} key={item.id}>
        <div className="service-admin-top"><span className="service-number">{String(index + 1).padStart(2, "0")}</span><span className={`status-tag ${item.is_active ? "status-confirmed" : "status-cancelled"}`}>{item.is_active ? "Active" : "Paused"}</span></div>
        <h2>{item.name}</h2><p>{item.description}</p>
        <div className="service-admin-bottom"><strong>{money(item.base_price)} <small>starting price</small></strong></div>
        <div className="service-admin-actions">
          <button className="text-button" disabled={busyPackageId === item.id} onClick={() => onToggle(item)}>{busyPackageId === item.id ? "Saving…" : item.is_active ? "Pause service" : "Activate service"}</button>
          <button className="text-button" disabled={busyPackageId === item.id} onClick={() => onEdit(item)}>Edit</button>
          <button className="text-button delete-service" disabled={busyPackageId === item.id} onClick={() => onDelete(item)}>Delete</button>
        </div>
      </article>) : <div className="panel service-empty"><h2>No {activity === "all" ? "" : activity === "true" ? "active " : "paused "}services found</h2><p>{activity === "all" ? "Create a service package to make it available for client requests." : "Try another activity filter, or create a new service."}</p></div>}
    </section>
  </>
}

function BookingsSection({ bookings, ushers, packages, onStatus, onReload, onNotice, onError, onFilter }) {
  const [assignments, setAssignments] = useState({})
  const [assignedUshers, setAssignedUshers] = useState({})
  const [expandedBooking, setExpandedBooking] = useState("")
  const [openBookingId, setOpenBookingId] = useState("")
  const [notes, setNotes] = useState({})
  const [quoteAmounts, setQuoteAmounts] = useState({})
  const [filters, setFilters] = useState({ status: "", date: "", packageId: "", phone: "" })
  const [busyId, setBusyId] = useState("")
  const [savingNotesId, setSavingNotesId] = useState("")
  const [savingQuoteId, setSavingQuoteId] = useState("")
  const [filtering, setFiltering] = useState(false)
  const assignUsher = async (booking) => {
    const usherId = assignments[booking.id]
    if (!usherId) return
    setBusyId(booking.id)
    try {
      await api.post(`/booking/usher/${booking.id}/${usherId}`)
      onNotice("Usher assigned to this event.")
      setAssignments((current) => ({ ...current, [booking.id]: "" }))
      await onReload()
    } catch (requestError) {
      onError(getMessage(requestError))
    } finally {
      setBusyId("")
    }
  }
  const applyFilters = async (event) => {
    event.preventDefault()
    setFiltering(true)
    await onFilter(filters)
    setFiltering(false)
  }
  const resetFilters = async () => {
    const emptyFilters = { status: "", date: "", packageId: "", phone: "" }
    setFilters(emptyFilters)
    setFiltering(true)
    await onFilter(emptyFilters)
    setFiltering(false)
  }
  const toggleAssigned = async (booking) => {
    if (expandedBooking === booking.id) {
      setExpandedBooking("")
      return
    }
    setExpandedBooking(booking.id)
    if (assignedUshers[booking.id]) return
    try {
      const assigned = await fetchList(`/booking/ushers/${booking.id}`)
      const people = assigned.map((assignment) => {
        const usher = ushers.find((item) => item.id === assignment.usher_id)
        return usher?.user ? `${usher.user.first_name} ${usher.user.last_name}` : assignment.usher_id
      })
      setAssignedUshers((current) => ({ ...current, [booking.id]: people }))
    } catch (requestError) {
      onError(getMessage(requestError))
    }
  }
  const saveNotes = async (booking) => {
    const value = notes[booking.id] ?? booking.admin_notes ?? ""
    setSavingNotesId(booking.id)
    try {
      await api.post("/booking/notes", { booking_id: booking.id, notes: value })
      onNotice("Booking notes saved.")
    } catch (requestError) {
      onError(getMessage(requestError))
    } finally {
      setSavingNotesId("")
    }
  }
  const saveQuote = async (booking) => {
    const rawAmount = quoteAmounts[booking.id] ?? String(booking.quoted_amount ?? "")
    const amount = Number(rawAmount)
    if (rawAmount.trim() === "" || !Number.isFinite(amount) || amount < 0) {
      onError("Enter a valid non-negative quoted price.")
      return
    }
    setSavingQuoteId(booking.id)
    try {
      await api.put(`/booking/${booking.id}`, { quoted_amount: amount })
      onNotice("Booking quote updated.")
      await onReload()
    } catch (requestError) {
      onError(getMessage(requestError))
    } finally {
      setSavingQuoteId("")
    }
  }
  return <section className="panel table-panel bookings-panel">
    <div className="booking-section-heading"><div><span className="eyebrow">EVENT MANAGEMENT</span><h2>Booking requests</h2><p>Review each event, update its progress, and coordinate your team.</p></div><span className="booking-total"><strong>{bookings.length}</strong><span>{bookings.length === 1 ? "booking" : "bookings"} shown</span></span></div>
    <form className="booking-filters" onSubmit={applyFilters}>
      <label>Status<select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option><option value="pending">Pending</option><option value="under_review">Under review</option><option value="quoted">Quoted</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option><option value="rejected">Rejected</option><option value="completed">Completed</option></select></label>
      <label>Event date<input type="date" value={filters.date} onChange={(event) => setFilters({ ...filters, date: event.target.value })} /></label>
      <label>Service<select value={filters.packageId} onChange={(event) => setFilters({ ...filters, packageId: event.target.value })}><option value="">All services</option>{packages.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <label>Client phone<input type="tel" placeholder="Search phone" value={filters.phone} onChange={(event) => setFilters({ ...filters, phone: event.target.value })} /></label>
      <div className="booking-filter-actions"><button className="button button-dark" disabled={filtering}>{filtering ? "Filtering…" : "Apply filters"}</button><button type="button" className="text-button" onClick={resetFilters}>Clear</button></div>
    </form>
    {bookings.length ? <div className="booking-list">{bookings.map((booking) => {
      const status = booking.status || "pending"
      const statusLabel = status.replaceAll("_", " ")
      const eventDate = new Date(booking.event_date)
      const detailsOpen = openBookingId === booking.id
      return <article className={`booking-card booking-${status}`} key={booking.id}>
        <div className="booking-datebox"><strong>{eventDate.getDate()}</strong><small>{eventDate.toLocaleDateString("en-KE", { month: "short" })}</small><span>{eventDate.getFullYear()}</span></div>
        <div className="booking-card-content">
          <div className="booking-card-header"><div><span className="booking-reference">EVENT REQUEST</span><h3>{booking.event_name}</h3></div><div className="booking-header-actions"><span className={`status-tag status-${status}`}>{statusLabel}</span><button type="button" className="booking-details-toggle" aria-expanded={detailsOpen} aria-controls={`booking-details-${booking.id}`} onClick={() => setOpenBookingId(detailsOpen ? "" : booking.id)}>{detailsOpen ? "Hide details" : "View details"}<span aria-hidden="true">{detailsOpen ? "−" : "+"}</span></button></div></div>
          <p className="booking-venue">{booking.venue}</p>
          {detailsOpen && <div className="booking-details" id={`booking-details-${booking.id}`}>
          <div className="booking-client"><div><small>CLIENT</small><strong>{booking.client?.name || "Client"}</strong></div>{booking.client?.phone ? <a href={`tel:${booking.client.phone}`}>{booking.client.phone}<span>Call client</span></a> : <span className="booking-no-contact">No phone provided</span>}</div>
          <div className="booking-facts">
            <span><small>Event date & time</small><strong>{displayDate(booking.event_date)} · {booking.start_time}–{booking.end_time}</strong></span>
            <span><small>Guests</small><strong>{booking.expected_guests}</strong></span>
            <span><small>Ushers needed</small><strong>{booking.ushers_required}</strong></span>
            <span><small>Quoted amount</small><strong>{money(booking.quoted_amount)}</strong></span>
          </div>
          {booking.special_requirements && <div className="booking-extras"><strong>Client requests & extras</strong><p>{booking.special_requirements}</p></div>}
          <div className="booking-pricing"><label><span>Set quoted price (KSh)</span><input type="number" min="0" step="0.01" required value={quoteAmounts[booking.id] ?? String(booking.quoted_amount ?? "")} onChange={(event) => setQuoteAmounts((current) => ({ ...current, [booking.id]: event.target.value }))} /><small>Review the client’s requests and any extra costs before saving.</small></label><button type="button" className="button button-small" disabled={savingQuoteId === booking.id} onClick={() => saveQuote(booking)}>{savingQuoteId === booking.id ? "Saving quote…" : "Save quote"}</button></div>
          <div className="booking-actions">
            <label className="booking-control"><span>Booking status</span><select value={status} onChange={(event) => onStatus(booking, event.target.value)}><option value="pending">Pending</option><option value="under_review">Under review</option><option value="quoted">Quoted</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option><option value="rejected">Rejected</option><option value="completed">Completed</option></select></label>
            {ushers.length > 0 && <div className="booking-assign"><label className="booking-control"><span>Assign team member</span><select aria-label={`Select an usher for ${booking.event_name}`} value={assignments[booking.id] || ""} onChange={(event) => setAssignments((current) => ({ ...current, [booking.id]: event.target.value }))}><option value="">Choose an usher</option>{ushers.filter((item) => item.is_active).map((usher) => <option key={usher.id} value={usher.id}>{usher.user?.first_name} {usher.user?.last_name}</option>)}</select></label><button className="button button-small" disabled={!assignments[booking.id] || busyId === booking.id} onClick={() => assignUsher(booking)}>{busyId === booking.id ? "Assigning…" : "Assign usher"}</button></div>}
            <button type="button" className="text-button booking-team-button" onClick={() => toggleAssigned(booking)}>{expandedBooking === booking.id ? "Hide assigned team" : "View assigned team"}</button>
          </div>
          {expandedBooking === booking.id && <p className="assigned-people">{assignedUshers[booking.id]?.length ? `Assigned: ${assignedUshers[booking.id].join(", ")}` : "No ushers assigned to this booking yet."}</p>}
          <div className="booking-notes"><label>Owner notes<textarea rows="2" value={notes[booking.id] ?? booking.admin_notes ?? ""} onChange={(event) => setNotes((current) => ({ ...current, [booking.id]: event.target.value }))} placeholder="Add internal notes for your team" /></label><button type="button" className="button button-small" disabled={savingNotesId === booking.id} onClick={() => saveNotes(booking)}>{savingNotesId === booking.id ? "Saving…" : "Save notes"}</button></div>
          </div>}
        </div>
      </article>
    })}</div> : <EmptyState title="No booking requests found" text="Adjust your filters or check again when clients send a new request." />}
  </section>
}

function AssignmentsSection({ bookings, usher }) {
  return <section className="panel table-panel"><div className="panel-heading"><div><h2>Your upcoming events</h2><p>Event details assigned to you by your owner.</p></div><span className="role-pill"><span />{usher?.is_active ? "Active usher" : "Team member"}</span></div>
    {bookings.length ? <div className="booking-list">{bookings.map((booking) => <article className="booking-card" key={booking.id}><div className="booking-datebox">{new Date(booking.event_date).getDate()}<small>{new Date(booking.event_date).toLocaleDateString("en-KE", { month: "short" })}</small></div><div className="booking-main"><div className="booking-title"><h3>{booking.event_name}</h3><span className={`status-tag status-${booking.status}`}>{booking.status}</span></div><p>{booking.venue} <span>·</span> {booking.expected_guests} guests</p><small>{displayDate(booking.event_date)} · {booking.start_time}–{booking.end_time}</small></div></article>)}</div> : <EmptyState title="Nothing on your schedule" text="Your owner will let you know when you’ve been assigned to an event." />}
  </section>
}

function EmptyState({ title, text }) {
  return <div className="empty-state"><span className="empty-icon"><Icon name="sparkle" /></span><h3>{title}</h3><p>{text}</p></div>
}

function App() {
  return <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/signin" element={<SignIn />} />
    <Route path="/admin" element={<ProtectedDashboard role="admin" />} />
    <Route path="/owner" element={<ProtectedDashboard role="owner" />} />
    <Route path="/staff" element={<ProtectedDashboard role="staff" />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}

export default App
