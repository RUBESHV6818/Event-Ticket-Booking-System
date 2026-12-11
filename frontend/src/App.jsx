import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { useAuth } from "./context/useAuth.js";
import api, { getErrorMessage } from "./lib/api.js";

function SiteHeader() {
  const { user, logout } = useAuth();
  const location = useLocation();
  return (
    <header className="site-header"><div className="header-inner">
      <Link to="/" className="wordmark" aria-label="Gather home">Gather<span>.</span></Link>
      <nav className="main-nav" aria-label="Main navigation">
        <Link className={location.pathname === "/" ? "active" : ""} to="/">Discover</Link>
        {user && <Link className={location.pathname === "/bookings" ? "active" : ""} to="/bookings">My bookings</Link>}
        {user?.role === "admin" && <Link className={location.pathname === "/admin" ? "active" : ""} to="/admin">Manage events</Link>}
      </nav>
      <div className="header-actions">{user ? <><span className="header-greeting">Hi, {user.name.split(" ")[0]}</span><button className="button button-quiet button-small" onClick={logout}>Sign out</button></> : <><Link className="button button-quiet button-small desktop-only" to="/login">Log in</Link><Link className="button button-dark button-small" to="/register">Join Gather</Link></>}</div>
    </div></header>
  );
}

function PageFrame({ children }) {
  return <div className="app-shell"><SiteHeader />{children}<footer className="site-footer"><span>Gather<span className="accent">.</span></span><span>Make a little room for a good time.</span></footer></div>;
}

function ProtectedRoute({ children, admin = false }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (admin && user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}

function formatDate(value, options = { weekday: "short", month: "long", day: "numeric", year: "numeric" }) {
  return new Intl.DateTimeFormat("en", options).format(new Date(value));
}

function EventCard({ event, onBooked }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const soldOut = event.availableSeats < 1;
  const date = new Date(event.date);
  const started = date <= new Date();

  async function bookTickets() {
    if (!user) return navigate("/login");
    setBusy(true); setMessage("");
    try {
      await api.post(`/events/${event._id}/book`, { tickets });
      setMessage("You’re all set. See you there.");
      onBooked();
    } catch (error) { setMessage(getErrorMessage(error)); }
    finally { setBusy(false); }
  }

  return <article className="event-card">
    <div className={`event-art art-${event.category.toLowerCase().replace(/[^a-z0-9]/g, "-")}`}>
      <span className="event-category">{event.category}</span>
      <div className="art-date"><span>{new Intl.DateTimeFormat("en", { month: "short" }).format(date)}</span><strong>{date.getDate()}</strong></div>
      <span className="art-code">{event.eventCode}</span>
    </div>
    <div className="event-card-content">
      <p className="event-time">{formatDate(event.date, { weekday: "long", month: "short", day: "numeric" })} <span>·</span> {formatDate(event.date, { hour: "numeric", minute: "2-digit" })}</p>
      <h3>{event.name}</h3><p className="event-venue">{event.venue}</p>
      <div className="event-card-bottom"><div><strong>${Number(event.ticketPrice).toFixed(2)}</strong><span className="seat-note">{started ? "Event started" : soldOut ? "Sold out" : `${event.availableSeats} seats left`}</span></div>
        <div className="booking-controls"><label className="sr-only" htmlFor={`tickets-${event._id}`}>Tickets for {event.name}</label><select id={`tickets-${event._id}`} value={tickets} disabled={soldOut || started} onChange={(e) => setTickets(Number(e.target.value))}>{Array.from({ length: Math.max(1, Math.min(event.availableSeats, 8)) }, (_, index) => index + 1).map((count) => <option key={count} value={count}>{count}</option>)}</select><button className="button button-dark button-small" disabled={busy || soldOut || started} onClick={bookTickets}>{busy ? "Booking…" : started ? "Started" : soldOut ? "Sold out" : "Book"}</button></div>
      </div>
      {message && <p className="inline-message" role="status">{message}</p>}
    </div>
  </article>;
}

const blankFilters = { name: "", venue: "", category: "", dateFrom: "", dateTo: "", minPrice: "", maxPrice: "" };

function DiscoverPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState(blankFilters);
  const [query, setQuery] = useState(blankFilters);
  const [events, setEvents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const hasFilters = Object.values(query).some(Boolean);
  const loadEvents = useCallback(async (currentPage) => {
    setLoading(true); setError("");
    try {
      const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ""));
      const endpoint = Object.keys(params).length ? "/events/search" : "/events";
      const { data } = await api.get(endpoint, { params: { ...params, page: currentPage, limit: 9 } });
      setEvents(data.events); setPagination(data.pagination);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  }, [query]);

  useEffect(() => { loadEvents(page); }, [loadEvents, page]);
  function updateFilter(event) { setFilters((current) => ({ ...current, [event.target.name]: event.target.value })); }
  function submitSearch(event) { event.preventDefault(); setPage(1); setQuery({ ...filters }); }
  function resetSearch() { setFilters(blankFilters); setQuery(blankFilters); setPage(1); }

  return <PageFrame><main>
    <section className="hero-section"><div className="hero-copy"><p className="eyebrow"><span className="eyebrow-dot" /> GOOD THINGS ARE HAPPENING</p><h1>Make plans.<br /><em>Feel something.</em></h1><p className="hero-intro">Small rooms, big voices, late nights, new favourites. Find the next thing you’ll be glad you went to.</p><a className="text-link" href="#events">Find your next night <span aria-hidden="true">↓</span></a></div>
      <div className="hero-note" aria-label="Gather event calendar illustration"><div className="hero-sun" /><div className="hero-note-card"><span className="note-label">YOUR OPEN INVITATION</span><strong>There’s a seat<br />with your name on it.</strong><span className="note-stamp">G · 2026</span></div><span className="hero-vertical">OUT IN THE WORLD, TOGETHER</span></div>
    </section>
    <section className="discover-section" id="events"><div className="section-heading"><div><p className="eyebrow">THE WHAT’S ON LIST</p><h2>Coming up</h2></div><p className="section-aside">A good night out is closer than you think.</p></div>
      <form className="filter-panel" onSubmit={submitSearch}>
        <label className="filter-search"><span>Event name</span><input name="name" value={filters.name} onChange={updateFilter} placeholder="Artist, event, or keyword" /></label>
        <label><span>Venue</span><input name="venue" value={filters.venue} onChange={updateFilter} placeholder="Anywhere" /></label>
        <label><span>Category</span><input name="category" value={filters.category} onChange={updateFilter} placeholder="Music, theatre…" /></label>
        <div className="filter-dates"><label><span>Date from</span><input type="date" name="dateFrom" value={filters.dateFrom} onChange={updateFilter} /></label><label><span>Date to</span><input type="date" name="dateTo" value={filters.dateTo} onChange={updateFilter} /></label></div>
        <div className="filter-prices"><label><span>Min price</span><input type="number" min="0" name="minPrice" value={filters.minPrice} onChange={updateFilter} placeholder="No minimum" /></label><label><span>Max price</span><input type="number" min="0" name="maxPrice" value={filters.maxPrice} onChange={updateFilter} placeholder="No limit" /></label></div>
        <div className="filter-actions"><button className="button button-dark" type="submit">Apply filters</button><button className="reset-button" type="button" onClick={resetSearch}>Clear filters</button></div>
      </form>
      {error && <div className="notice notice-error" role="alert">{error}</div>}
      {loading ? <div className="loading-state"><span className="loading-mark" />Finding something good…</div> : events.length ? <><div className="event-grid">{events.map((event) => <EventCard key={event._id} event={event} onBooked={() => loadEvents(page)} />)}</div>
        {pagination?.totalPages > 1 && <div className="pagination"><button className="button button-quiet" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button><span>Page {page} of {pagination.totalPages}</span><button className="button button-quiet" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next →</button></div>}</> : <div className="empty-state"><span className="empty-spark">✳</span><h3>{hasFilters ? "No events match these filters." : "The calendar is quiet right now."}</h3><p>{hasFilters ? "Try widening your search, or clear the filters to see every upcoming event." : "There aren’t any upcoming events listed yet. Check back soon."}</p>{hasFilters && <button className="button button-quiet" onClick={resetSearch}>Clear all filters</button>}{!hasFilters && user?.role === "admin" && <Link className="button button-dark" to="/admin">Add an event</Link>}</div>}
    </section>
  </main></PageFrame>;
}

function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const navigate = useNavigate(); const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try { if (isRegister) await register(form); else await login({ email: form.email, password: form.password }); navigate(location.state?.from ?? "/", { replace: true }); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setBusy(false); }
  }
  return <PageFrame><main className="auth-layout"><aside className="auth-story"><p className="eyebrow">A GOOD PLACE TO START</p><h1>{isRegister ? "Your next story starts with a plan." : "Good to have you back."}</h1><p>{isRegister ? "Make an account, find your people, and put something on the calendar." : "The next night out is waiting where you left it."}</p><div className="story-mark">G<span>.</span></div></aside>
    <section className="auth-card"><p className="eyebrow">{isRegister ? "COME ON IN" : "WELCOME BACK"}</p><h2>{isRegister ? "Create your account" : "Log in to Gather"}</h2><p className="auth-subtitle">{isRegister ? "It only takes a minute." : "Your plans are just a moment away."}</p>
      <form className="form-stack" onSubmit={submit}>{isRegister && <label>Your name<input autoComplete="name" required maxLength="120" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}<label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Password<input type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? 10 : 1} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>{error && <div className="notice notice-error" role="alert">{error}</div>}<button className="button button-dark button-wide" disabled={busy}>{busy ? "One moment…" : isRegister ? "Create account" : "Log in"}</button></form>
      <p className="auth-switch">{isRegister ? "Already have an account?" : "New around here?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Log in" : "Create an account"}</Link></p>
    </section></main></PageFrame>;
}

function BookingsPage() {
  const [bookings, setBookings] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const loadBookings = useCallback(async () => {
    setLoading(true);
    try { const { data } = await api.get("/bookings/me"); setBookings(data.bookings); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadBookings(); }, [loadBookings]);
  async function cancelBooking(id) {
    try { await api.post(`/bookings/${id}/cancel`); await loadBookings(); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  }
  return <PageFrame><main className="content-page"><div className="content-title"><p className="eyebrow">YOUR PLANS</p><h1>My bookings</h1><p>The nights you’ve got on the calendar.</p></div>
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {loading ? <div className="loading-state"><span className="loading-mark" />Gathering your plans…</div> : bookings.length ? <div className="booking-list">{bookings.map((booking) => {
      const canCancel = booking.status === "confirmed" && booking.event && new Date(booking.event.date) > new Date();
      return <article className="booking-row" key={booking._id}><div className="booking-date"><span>{booking.event ? formatDate(booking.event.date, { month: "short" }) : "Past"}</span><strong>{booking.event ? new Date(booking.event.date).getDate() : "—"}</strong></div><div className="booking-main"><p className="eyebrow">{booking.status === "confirmed" ? "YOU’RE GOING" : "CANCELLED"}</p><h2>{booking.event?.name ?? "Event details unavailable"}</h2><p>{booking.event?.venue ?? ""} {booking.event && `· ${formatDate(booking.event.date, { weekday: "long", hour: "numeric", minute: "2-digit" })}`}</p><span>{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"} · booked {formatDate(booking.bookingDate, { month: "short", day: "numeric", year: "numeric" })}</span></div><div className="booking-total"><strong>${Number(booking.totalPrice).toFixed(2)}</strong>{canCancel && <button className="text-button" onClick={() => cancelBooking(booking.id)}>Cancel booking</button>}</div></article>;
    })}</div> : <div className="empty-state"><span className="empty-spark">✳</span><h3>Your calendar has room.</h3><p>Find something that sounds like you and make a plan.</p><Link className="button button-dark" to="/">Browse events</Link></div>}</main></PageFrame>;
}

function AdminPage() {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState({ eventCode: "", name: "", venue: "", category: "", date: "", ticketPrice: "", totalSeats: "" });
  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState({});
  const [seatEventId, setSeatEventId] = useState("");
  const [seatCount, setSeatCount] = useState("");
  const [error, setError] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const loadEvents = useCallback(async () => {
    try { const { data } = await api.get("/events", { params: { limit: 100 } }); setEvents(data.events); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  }, []);
  useEffect(() => { loadEvents(); }, [loadEvents]);
  async function createEvent(event) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await api.post("/events", { ...form, date: new Date(form.date).toISOString(), ticketPrice: Number(form.ticketPrice), totalSeats: Number(form.totalSeats) });
      setForm({ eventCode: "", name: "", venue: "", category: "", date: "", ticketPrice: "", totalSeats: "" }); setMessage("Your event is on the list."); await loadEvents();
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setBusy(false); }
  }
  function beginEdit(event) {
    const date = new Date(event.date);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    setEditForm({ eventCode: event.eventCode, name: event.name, venue: event.venue, category: event.category, date: date.toISOString().slice(0, 16), ticketPrice: String(event.ticketPrice), totalSeats: String(event.totalSeats) });
    setEditingId(event._id);
    setSeatEventId("");
  }
  async function saveEdit(submitEvent, event) {
    submitEvent.preventDefault(); setError(""); setMessage("");
    try {
      await api.put(`/events/${event._id}`, { ...editForm, date: new Date(editForm.date).toISOString(), ticketPrice: Number(editForm.ticketPrice), totalSeats: Number(editForm.totalSeats) });
      setEditingId(""); setMessage("Event details updated."); await loadEvents();
    } catch (requestError) { setError(getErrorMessage(requestError)); }
  }
  async function addSeats(submitEvent, event) {
    submitEvent.preventDefault(); setError(""); setMessage("");
    try {
      await api.post(`/events/${event._id}/add-seats`, { seats: Number(seatCount) });
      setSeatEventId(""); setSeatCount(""); setMessage("Seats added."); await loadEvents();
    } catch (requestError) { setError(getErrorMessage(requestError)); }
  }
  async function removeEvent(event) {
    if (!window.confirm(`Remove “${event.name}” from the event list?`)) return;
    setError(""); setMessage("");
    try { await api.delete(`/events/${event._id}`); setMessage("Event removed."); await loadEvents(); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  }
  return <PageFrame><main className="content-page admin-page"><div className="content-title"><p className="eyebrow">THE BACKSTAGE</p><h1>Manage events</h1><p>Put something good on the calendar.</p></div>
    <section className="admin-create"><div className="admin-panel-heading"><div><p className="eyebrow">NEW ON THE LIST</p><h2>Create an event</h2></div><span className="admin-panel-mark">G<span>.</span></span></div>
      <form className="admin-form" onSubmit={createEvent}><label>Event code<input required maxLength="40" value={form.eventCode} onChange={(e) => setForm({ ...form, eventCode: e.target.value })} /></label><label>Event name<input required maxLength="160" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Venue<input required maxLength="200" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} /></label><label>Category<input required maxLength="80" placeholder="Music, comedy, theatre…" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label><label>Date and time<input required type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label><label>Ticket price ($)<input required type="number" min="0" step="0.01" value={form.ticketPrice} onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })} /></label><label>Available seats<input required type="number" min="0" step="1" value={form.totalSeats} onChange={(e) => setForm({ ...form, totalSeats: e.target.value })} /></label><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : "Add to the calendar"}</button></form>
    </section>
    {error && <div className="notice notice-error" role="alert">{error}</div>}{message && <div className="notice notice-success" role="status">{message}</div>}
    <section className="admin-events"><div className="section-heading"><div><p className="eyebrow">UP NEXT</p><h2>Current events</h2></div></div>{events.length ? <div className="admin-event-list">{events.map((event) => <article className="admin-event-row" key={event._id}>
      <div className="admin-event-summary"><span className="event-time">{formatDate(event.date, { month: "short", day: "numeric", year: "numeric" })} · {event.eventCode}</span><h3>{event.name}</h3><p>{event.venue} · {event.availableSeats} of {event.totalSeats} seats open</p>
        <div className="admin-actions"><button onClick={() => beginEdit(event)}>Edit details</button><button onClick={() => { setSeatEventId(seatEventId === event._id ? "" : event._id); setEditingId(""); setSeatCount(""); }}>Add seats</button><button className="danger-action" onClick={() => removeEvent(event)}>Delete</button></div>
        {editingId === event._id && <form className="admin-edit-form" onSubmit={(e) => saveEdit(e, event)}><label>Event code<input required value={editForm.eventCode} onChange={(e) => setEditForm({ ...editForm, eventCode: e.target.value })} /></label><label>Name<input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></label><label>Venue<input required value={editForm.venue} onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })} /></label><label>Category<input required value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} /></label><label>Date and time<input required type="datetime-local" value={editForm.date} onChange={(e) => setEditForm({ ...editForm, date: e.target.value })} /></label><label>Ticket price<input required type="number" min="0" step="0.01" value={editForm.ticketPrice} onChange={(e) => setEditForm({ ...editForm, ticketPrice: e.target.value })} /></label><label>Total seats<input required type="number" min={event.totalSeats - event.availableSeats} step="1" value={editForm.totalSeats} onChange={(e) => setEditForm({ ...editForm, totalSeats: e.target.value })} /></label><div className="edit-form-actions"><button className="button button-dark button-small">Save changes</button><button className="button button-quiet button-small" type="button" onClick={() => setEditingId("")}>Cancel</button></div></form>}
        {seatEventId === event._id && <form className="seat-add-form" onSubmit={(e) => addSeats(e, event)}><label>Add seats to {event.name}<input required type="number" min="1" step="1" value={seatCount} onChange={(e) => setSeatCount(e.target.value)} placeholder="How many?" /></label><button className="button button-dark button-small">Add seats</button></form>}
      </div>
    </article>)}</div> : <div className="empty-state"><h3>No upcoming events yet.</h3><p>Create one above to get started.</p></div>}</section>
  </main></PageFrame>;
}

function AppRoutes() {
  return <Routes><Route path="/" element={<DiscoverPage />} /><Route path="/events" element={<DiscoverPage />} /><Route path="/login" element={<AuthPage mode="login" />} /><Route path="/register" element={<AuthPage mode="register" />} /><Route path="/bookings" element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} /><Route path="/admin" element={<ProtectedRoute admin><AdminPage /></ProtectedRoute>} /><Route path="*" element={<PageFrame><main className="empty-state"><span className="empty-spark">✳</span><h3>Looks like this page took the night off.</h3><Link className="button button-dark" to="/">Back to events</Link></main></PageFrame>} /></Routes>;
}

export default function App() { return <AuthProvider><AppRoutes /></AuthProvider>; }
