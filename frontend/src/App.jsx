import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { useAuth } from "./context/useAuth.js";
import api, { getErrorMessage } from "./lib/api.js";
import { formatBookingTotal, getDiscoverState, getTicketOptions, isEventBookable } from "./lib/event-presentation.js";

function SiteHeader() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const isAdmin = user?.role === "admin";
  return (
    <header className="site-header"><div className="header-inner">
      <Link to={isAdmin ? "/admin/dashboard" : "/"} className="wordmark" aria-label="Gather home">Gather<span>.</span></Link>
      <nav className="main-nav" aria-label="Main navigation">
        {!isAdmin && <Link className={location.pathname === "/" || location.pathname === "/events" ? "active" : ""} to="/">Discover</Link>}
        {user && !isAdmin && <Link className={location.pathname === "/bookings" ? "active" : ""} to="/bookings">My bookings</Link>}
        {isAdmin && <Link className={location.pathname.startsWith("/admin") ? "active" : ""} to="/admin/dashboard">Admin panel</Link>}
      </nav>
      <div className="header-actions">{user ? <><span className="header-greeting">Hi, {user.name.split(" ")[0]}</span>{!(isAdmin && location.pathname.startsWith("/admin")) && <button className="button button-quiet button-small" onClick={logout}>Sign out</button>}</> : <><Link className="button button-quiet button-small desktop-only" to="/login">Log in</Link><Link className="button button-dark button-small" to="/register">Join Gather</Link></>}</div>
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

function HomeRoute() {
  const { user } = useAuth();
  return user?.role === "admin" ? <Navigate to="/admin/dashboard" replace /> : <DiscoverPage />;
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
  const started = !isEventBookable(event) && !soldOut;

  async function bookTickets() {
    if (!user) return navigate("/login");
    setBusy(true); setMessage("");
    try {
      await api.post(`/events/${event._id}/book`, { tickets });
      setMessage("");
      await onBooked("Booking Confirmed");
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
      <div className="event-card-bottom"><div><strong>${Number(event.ticketPrice).toFixed(2)} each</strong><span className="seat-note">Total: ${formatBookingTotal(event.ticketPrice, tickets)}</span><span className="seat-note">{started ? "Event started" : soldOut ? "Sold out" : `${event.availableSeats} seats left`}</span></div>
        <div className="booking-controls"><label className="sr-only" htmlFor={`tickets-${event._id}`}>Tickets for {event.name}</label><select id={`tickets-${event._id}`} value={tickets} disabled={soldOut || started} onChange={(e) => setTickets(Number(e.target.value))}>{getTicketOptions(event.availableSeats).map((count) => <option key={count} value={count}>{count}</option>)}</select><button className="button button-dark button-small" aria-busy={busy} disabled={busy || soldOut || started} onClick={bookTickets}>{busy ? <><span className="booking-spinner" aria-hidden="true" />Book</> : started ? "Started" : soldOut ? "Sold out" : "Book"}</button></div>
      </div>
      <p className="inline-message" role="status" aria-live="polite">{message}</p>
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
  const [toast, setToast] = useState("");
  const hasFilters = Object.values(query).some(Boolean);
  const discoverState = getDiscoverState({ loading, eventCount: events.length, error });
  const loadEvents = useCallback(async (currentPage, { silent = false } = {}) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value !== ""));
      const endpoint = Object.keys(params).length ? "/events/search" : "/events";
      const { data } = await api.get(endpoint, { params: { ...params, page: currentPage, limit: 9 } });
      setEvents(data.events); setPagination(data.pagination);
    } catch (requestError) { setEvents([]); setPagination(null); setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  }, [query]);

  useEffect(() => { loadEvents(page); }, [loadEvents, page]);
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(""), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  function updateFilter(event) { setFilters((current) => ({ ...current, [event.target.name]: event.target.value })); }
  function submitSearch(event) { event.preventDefault(); setPage(1); setQuery({ ...filters }); }
  function resetSearch() { setFilters(blankFilters); setQuery(blankFilters); setPage(1); }

  return <PageFrame>{toast && <div className="booking-toast" role="status" aria-live="polite"><span className="toast-check" aria-hidden="true">✓</span><span><strong>{toast}</strong><small>Your place is reserved. See you there.</small></span><button type="button" aria-label="Dismiss notification" onClick={() => setToast("")}>×</button></div>}<main>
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
      {discoverState === "loading" ? <div className="loading-state"><span className="loading-mark" />Finding something good…</div> : discoverState === "events" ? <><div className="event-grid">{events.map((event) => <EventCard key={event._id} event={event} onBooked={(notice) => { setToast(notice); return loadEvents(page, { silent: true }); }} />)}</div>
        {pagination?.totalPages > 1 && <div className="pagination"><button className="button button-quiet" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button><span>Page {page} of {pagination.totalPages}</span><button className="button button-quiet" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next →</button></div>}</> : discoverState === "empty" ? <div className="empty-state"><span className="empty-spark">✳</span><h3>{hasFilters ? "No events match these filters." : "The calendar is quiet right now."}</h3><p>{hasFilters ? "Try widening your search, or clear the filters to see every upcoming event." : "There aren’t any upcoming events listed yet. Check back soon."}</p>{hasFilters && <button className="button button-quiet" onClick={resetSearch}>Clear all filters</button>}{!hasFilters && user?.role === "admin" && <Link className="button button-dark" to="/admin">Add an event</Link>}</div> : null}
    </section>
  </main></PageFrame>;
}

function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [loginAs, setLoginAs] = useState("user");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      if (isRegister) { await register(form); navigate("/", { replace: true }); }
      else {
        const account = await login({ email: form.email, password: form.password, loginAs });
        navigate(account.role === "admin" ? "/admin/dashboard" : "/", { replace: true });
      }
    }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setBusy(false); }
  }
  return <PageFrame><main className="auth-layout"><aside className="auth-story"><p className="eyebrow">A GOOD PLACE TO START</p><h1>{isRegister ? "Your next story starts with a plan." : "Good to have you back."}</h1><p>{isRegister ? "Make an account, find your people, and put something on the calendar." : "The next night out is waiting where you left it."}</p><div className="story-mark">G<span>.</span></div></aside>
    <section className="auth-card"><p className="eyebrow">{isRegister ? "COME ON IN" : "WELCOME BACK"}</p><h2>{isRegister ? "Create your account" : "Log in to Gather"}</h2><p className="auth-subtitle">{isRegister ? "It only takes a minute." : "Your plans are just a moment away."}</p>
      {!isRegister && <div className="login-mode" role="group" aria-label="Choose login type"><button type="button" className={loginAs === "user" ? "selected" : ""} aria-pressed={loginAs === "user"} onClick={() => setLoginAs("user")}>User login</button><button type="button" className={loginAs === "admin" ? "selected" : ""} aria-pressed={loginAs === "admin"} onClick={() => setLoginAs("admin")}>Admin login</button></div>}
      <form className="form-stack" onSubmit={submit}>{isRegister && <label>Your name<input autoComplete="name" required maxLength="120" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>}<label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label><label>Password<input type="password" autoComplete={isRegister ? "new-password" : "current-password"} required minLength={isRegister ? 10 : 1} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>{error && <div className="notice notice-error" role="alert">{error}</div>}<button className="button button-dark button-wide" disabled={busy}>{busy ? "One moment…" : isRegister ? "Create account" : loginAs === "admin" ? "Log in as admin" : "Log in"}</button></form>
      <p className="auth-switch">{isRegister ? "Already have an account?" : "New around here?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Log in" : "Create an account"}</Link></p>
    </section></main></PageFrame>;
}

function BookingsPage() {
  const [bookings, setBookings] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [cancellingId, setCancellingId] = useState("");
  const loadBookings = useCallback(async ({ showLoading = true } = {}) => {
    if (showLoading) setLoading(true);
    setError("");
    try { const { data } = await api.get("/bookings/me"); setBookings(data.bookings); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { loadBookings(); }, [loadBookings]);
  async function cancelBooking(id) {
    setCancellingId(id); setError("");
    try {
      await api.post(`/bookings/${id}/cancel`);
      setBookings((current) => current.map((booking) => booking.id === id ? { ...booking, status: "cancelled" } : booking));
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setCancellingId(""); }
  }
  return <PageFrame><main className="content-page"><div className="content-title"><p className="eyebrow">YOUR PLANS</p><h1>My bookings</h1><p>The nights you’ve got on the calendar.</p></div>
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {loading ? <div className="loading-state"><span className="loading-mark" />Gathering your plans…</div> : bookings.length ? <div className="booking-list">{bookings.map((booking) => {
      const canCancel = booking.status === "confirmed" && booking.event && new Date(booking.event.date) > new Date();
      return <article className="booking-row" key={booking._id}><div className="booking-date"><span>{booking.event ? formatDate(booking.event.date, { month: "short" }) : "Past"}</span><strong>{booking.event ? new Date(booking.event.date).getDate() : "—"}</strong></div><div className="booking-main"><p className="eyebrow">{booking.status === "confirmed" ? "YOU’RE GOING" : "CANCELLED"}</p><h2>{booking.event?.name ?? "Event details unavailable"}</h2><p>{booking.event?.venue ?? ""} {booking.event && `· ${formatDate(booking.event.date, { weekday: "long", hour: "numeric", minute: "2-digit" })}`}</p><span>{booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"} · booked {formatDate(booking.bookingDate, { month: "short", day: "numeric", year: "numeric" })}</span></div><div className="booking-total"><strong>${Number(booking.totalPrice).toFixed(2)}</strong>{canCancel && <button className="text-button" disabled={cancellingId === booking.id} onClick={() => cancelBooking(booking.id)}>{cancellingId === booking.id ? "Cancelling…" : "Cancel booking"}</button>}</div></article>;
    })}</div> : <div className="empty-state"><span className="empty-spark">✳</span><h3>Your calendar has room.</h3><p>Find something that sounds like you and make a plan.</p><Link className="button button-dark" to="/">Browse events</Link></div>}</main></PageFrame>;
}

function AdminLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const links = [["/admin/dashboard", "Dashboard"], ["/admin/events", "Manage events"], ["/admin/bookings", "Manage bookings"]];
  return <PageFrame><div className="admin-layout"><aside className="admin-sidebar"><p className="eyebrow">GATHER STUDIO</p><nav aria-label="Admin navigation">{links.map(([to, label]) => <NavLink key={to} to={to} className={({ isActive }) => isActive ? "active" : ""}>{label}</NavLink>)}</nav><button className="admin-logout" onClick={() => { logout(); navigate("/", { replace: true }); }}>Log out</button></aside><section className="admin-main"><Outlet /></section></div></PageFrame>;
}

function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api.get("/admin/dashboard").then(({ data }) => { if (active) setStats(data.stats); })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const cards = stats ? [
    ["Total events", stats.totalEvents], ["Upcoming events", stats.upcomingEvents],
    ["Total bookings", stats.totalBookings], ["Confirmed", stats.confirmedBookings],
    ["Cancelled", stats.cancelledBookings], ["Tickets booked", stats.totalTicketsBooked],
    ["Available seats", stats.totalAvailableSeats],
  ] : [];
  return <main className="content-page admin-page"><div className="content-title"><p className="eyebrow">THE BACKSTAGE</p><h1>Dashboard</h1><p>A clear view of what’s happening across Gather.</p></div>
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {loading ? <div className="loading-state"><span className="loading-mark" />Gathering the numbers…</div> : <div className="dashboard-stats">{cards.map(([label, value]) => <article className="stat-card" key={label}><span>{label}</span><strong>{Number(value).toLocaleString()}</strong></article>)}</div>}
    <div className="dashboard-shortcuts"><Link to="/admin/events">Manage the calendar <span>→</span></Link><Link to="/admin/bookings">Review bookings <span>→</span></Link></div>
  </main>;
}

function AdminBookingsPage() {
  const [filters, setFilters] = useState({ search: "", status: "", dateFrom: "", dateTo: "" });
  const [query, setQuery] = useState(filters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ bookings: [], pagination: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const loadBookings = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const params = Object.fromEntries(Object.entries(query).filter(([, value]) => value));
      const { data } = await api.get("/admin/bookings", { params: { ...params, page, limit: 15 } });
      setResult(data);
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setLoading(false); }
  }, [page, query]);
  useEffect(() => { loadBookings(); }, [loadBookings]);
  async function showDetails(id) {
    if (selected === id) { setSelected(""); setDetails(null); return; }
    setSelected(id); setDetails(null); setDetailsLoading(true);
    try { const { data } = await api.get(`/admin/bookings/${id}`); setDetails(data.booking); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setDetailsLoading(false); }
  }
  function applyFilters(event) { event.preventDefault(); setPage(1); setQuery({ ...filters }); setSelected(""); setDetails(null); }
  function clearFilters() { const empty = { search: "", status: "", dateFrom: "", dateTo: "" }; setFilters(empty); setQuery(empty); setPage(1); setSelected(""); setDetails(null); }
  const pagination = result.pagination;
  return <main className="content-page admin-page"><div className="content-title"><p className="eyebrow">GUEST LIST</p><h1>Manage bookings</h1><p>Search booking activity across every event.</p></div>
    <form className="admin-booking-filters" onSubmit={applyFilters}><label>Search guest or event<input value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Name, email, event, or code" /></label><label>Status<select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="">All statuses</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option></select></label><label>From<input type="date" value={filters.dateFrom} onChange={(event) => setFilters({ ...filters, dateFrom: event.target.value })} /></label><label>To<input type="date" value={filters.dateTo} onChange={(event) => setFilters({ ...filters, dateTo: event.target.value })} /></label><button className="button button-dark">Apply</button><button type="button" className="button button-quiet" onClick={clearFilters}>Clear</button></form>
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {loading ? <div className="loading-state"><span className="loading-mark" />Loading bookings…</div> : result.bookings.length ? <><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Booking</th><th>Guest</th><th>Event</th><th>Tickets</th><th>Total</th><th>Booked</th><th>Status</th><th>Details</th></tr></thead><tbody>{result.bookings.map((booking) => <Fragment key={booking._id}><tr><td className="mono-cell">{booking._id.slice(-8).toUpperCase()}</td><td><strong>{booking.user?.name ?? "Guest unavailable"}</strong><small>{booking.user?.email ?? ""}</small></td><td><strong>{booking.event?.name ?? "Event unavailable"}</strong><small>{booking.event?.eventCode ?? ""}</small></td><td>{booking.tickets}</td><td>${Number(booking.totalPrice).toFixed(2)}</td><td>{formatDate(booking.bookingDate, { month: "short", day: "numeric", year: "numeric" })}</td><td><span className={`status-pill status-${booking.status}`}>{booking.status}</span></td><td><button className="table-link" onClick={() => showDetails(booking._id)}>{selected === booking._id ? "Close" : "View"}</button></td></tr>{selected === booking._id && <tr className="details-row"><td colSpan="8">{detailsLoading ? "Loading booking details…" : details ? <div className="booking-detail-grid"><span><b>Booking ID</b>{details._id}</span><span><b>Guest</b>{details.user?.name} · {details.user?.email}</span><span><b>Event</b>{details.event?.name} · {details.event?.eventCode}</span><span><b>Venue and date</b>{details.event?.venue} · {details.event && formatDate(details.event.date, { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</span><span><b>Price per ticket</b>${Number(details.ticketPriceAtBooking).toFixed(2)}</span><span><b>Booking status</b>{details.status}</span></div> : "Booking details could not be loaded."}</td></tr>}</Fragment>)}</tbody></table></div>{pagination?.totalPages > 1 && <div className="pagination"><button className="button button-quiet" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Previous</button><span>Page {page} of {pagination.totalPages}</span><button className="button button-quiet" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next →</button></div>}</> : <div className="empty-state"><span className="empty-spark">✳</span><h3>No bookings found.</h3><p>Try changing your search or filters.</p></div>}
  </main>;
}

function AdminPage() {
  const [events, setEvents] = useState([]);
  const [eventSearch, setEventSearch] = useState(""); const [eventQuery, setEventQuery] = useState(""); const [eventPage, setEventPage] = useState(1); const [eventPagination, setEventPagination] = useState(null);
  const [form, setForm] = useState({ eventCode: "", name: "", venue: "", category: "", date: "", ticketPrice: "", totalSeats: "" });
  const [editingId, setEditingId] = useState("");
  const [editForm, setEditForm] = useState({});
  const [seatEventId, setSeatEventId] = useState("");
  const [seatCount, setSeatCount] = useState("");
  const [eventsLoading, setEventsLoading] = useState(true);
  const [error, setError] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  const actionLock = useRef(false);
  const [actionBusy, setActionBusy] = useState(false);
  const loadEvents = useCallback(async ({ page = eventPage, search = eventQuery } = {}) => {
    setEventsLoading(true); setError("");
    try { const params = { page, limit: 20 }; if (search) params.search = search; const { data } = await api.get("/admin/events", { params }); setEvents(data.events); setEventPagination(data.pagination); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { setEventsLoading(false); }
  }, [eventPage, eventQuery]);
  useEffect(() => { loadEvents(); }, [loadEvents]);
  useEffect(() => {
    if (!editingId && !seatEventId) return undefined;
    function closeOnOutsideClick(event) {
      if (actionLock.current) return;
      if (event.target.closest(".admin-edit-form, .seat-add-form")) return;
      setEditingId("");
      setSeatEventId("");
    }
    function closeOnEscape(event) {
      if (event.key === "Escape" && !actionLock.current) {
        setEditingId("");
        setSeatEventId("");
      }
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [editingId, seatEventId]);
  async function createEvent(event) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      await api.post("/events", { ...form, date: new Date(form.date).toISOString(), ticketPrice: Number(form.ticketPrice), totalSeats: Number(form.totalSeats) });
      setForm({ eventCode: "", name: "", venue: "", category: "", date: "", ticketPrice: "", totalSeats: "" }); setMessage("Your event is on the list."); setEventPage(1); setEventSearch(""); setEventQuery(""); await loadEvents({ page: 1, search: "" });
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
    submitEvent.preventDefault();
    if (actionLock.current) return;
    actionLock.current = true; setActionBusy(true); setError(""); setMessage("");
    try {
      await api.put(`/events/${event._id}`, { ...editForm, date: new Date(editForm.date).toISOString(), ticketPrice: Number(editForm.ticketPrice), totalSeats: Number(editForm.totalSeats) });
      setEditingId(""); setMessage("Event details updated."); await loadEvents();
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { actionLock.current = false; setActionBusy(false); }
  }
  async function addSeats(submitEvent, event) {
    submitEvent.preventDefault();
    if (actionLock.current) return;
    actionLock.current = true; setActionBusy(true); setError(""); setMessage("");
    try {
      await api.post(`/events/${event._id}/add-seats`, { seats: Number(seatCount) });
      setSeatEventId(""); setSeatCount(""); setMessage("Seats added."); await loadEvents();
    } catch (requestError) { setError(getErrorMessage(requestError)); }
    finally { actionLock.current = false; setActionBusy(false); }
  }
  async function removeEvent(event) {
    if (!window.confirm(`Remove “${event.name}” from the event list?`)) return;
    setError(""); setMessage("");
    try { await api.delete(`/events/${event._id}`); setMessage("Event removed."); await loadEvents(); }
    catch (requestError) { setError(getErrorMessage(requestError)); }
  }
  function submitEventSearch(submitEvent) { submitEvent.preventDefault(); setEventPage(1); setEventQuery(eventSearch.trim()); }
  return <main className="content-page admin-page"><div className="content-title"><p className="eyebrow">THE BACKSTAGE</p><h1>Manage events</h1><p>Put something good on the calendar.</p></div>
    <section className="admin-create"><div className="admin-panel-heading"><div><p className="eyebrow">NEW ON THE LIST</p><h2>Create an event</h2></div><span className="admin-panel-mark">G<span>.</span></span></div>
      <form className="admin-form" onSubmit={createEvent}><label>Event code<input required maxLength="40" value={form.eventCode} onChange={(e) => setForm({ ...form, eventCode: e.target.value })} /></label><label>Event name<input required maxLength="160" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Venue<input required maxLength="200" value={form.venue} onChange={(e) => setForm({ ...form, venue: e.target.value })} /></label><label>Category<input required maxLength="80" placeholder="Music, comedy, theatre…" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label><label>Date and time<input required type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label><label>Ticket price ($)<input required type="number" min="0" step="0.01" value={form.ticketPrice} onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })} /></label><label>Total seats<input required type="number" min="0" step="1" value={form.totalSeats} onChange={(e) => setForm({ ...form, totalSeats: e.target.value })} /></label><button className="button button-dark" disabled={busy}>{busy ? "Saving…" : "Add to the calendar"}</button></form>
    </section>
    {error && <div className="notice notice-error" role="alert">{error}</div>}{message && <div className="notice notice-success" role="status">{message}</div>}
    <section className="admin-events"><div className="section-heading"><div><p className="eyebrow">UP NEXT</p><h2>Current events</h2></div></div><form className="admin-event-search" onSubmit={submitEventSearch}><input aria-label="Search events" placeholder="Search event, code, venue, or category" value={eventSearch} onChange={(event) => setEventSearch(event.target.value)} /><button className="button button-quiet">Search</button></form>{events.length ? <div className="admin-event-list">{events.map((event) => <article className="admin-event-row" key={event._id}>
      <div className="admin-event-summary"><span className="event-time">{formatDate(event.date, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} · {event.eventCode}</span><h3>{event.name}</h3><p>{event.venue} · {event.category} · ${Number(event.ticketPrice).toFixed(2)} per ticket · {event.availableSeats} of {event.totalSeats} seats open</p>
        <div className="admin-actions"><button disabled={actionBusy} onClick={() => beginEdit(event)}>Edit details</button><button disabled={actionBusy} onClick={() => { setSeatEventId(seatEventId === event._id ? "" : event._id); setEditingId(""); setSeatCount(""); }}>Add seats</button><button className="danger-action" disabled={actionBusy || event.bookingCount > 0} title={event.bookingCount > 0 ? "This event has booking history and cannot be deleted." : "Delete this event"} onClick={() => removeEvent(event)}>Delete</button></div>
        {event.bookingCount > 0 && <p className="booking-history-note">Has {event.bookingCount} booking {event.bookingCount === 1 ? "record" : "records"}; deletion is disabled to protect booking history.</p>}
        {editingId === event._id && <form className="admin-edit-form" onSubmit={(e) => saveEdit(e, event)}><label>Event code<input required value={editForm.eventCode} onChange={(e) => setEditForm({ ...editForm, eventCode: e.target.value })} /></label><label>Name<input required value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></label><label>Venue<input required value={editForm.venue} onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })} /></label><label>Category<input required value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} /></label><label>Date and time<input required type="datetime-local" value={editForm.date} onChange={(e) => setEditForm({ ...editForm, date: e.target.value })} /></label><label>Ticket price<input required type="number" min="0" step="0.01" value={editForm.ticketPrice} onChange={(e) => setEditForm({ ...editForm, ticketPrice: e.target.value })} /></label><label>Total seats<input required type="number" min={event.totalSeats - event.availableSeats} step="1" value={editForm.totalSeats} onChange={(e) => setEditForm({ ...editForm, totalSeats: e.target.value })} /></label><div className="edit-form-actions"><button className="button button-dark button-small" disabled={actionBusy}>{actionBusy ? "Saving…" : "Save changes"}</button><button className="button button-quiet button-small" type="button" disabled={actionBusy} onClick={() => setEditingId("")}>Cancel</button></div></form>}
        {seatEventId === event._id && <form className="seat-add-form" onSubmit={(e) => addSeats(e, event)}><label>Add seats to {event.name}<input required type="number" min="1" step="1" value={seatCount} onChange={(e) => setSeatCount(e.target.value)} placeholder="How many?" /></label><button className="button button-dark button-small" disabled={actionBusy}>{actionBusy ? "Adding…" : "Add seats"}</button></form>}
      </div>
    </article>)}</div> : eventsLoading ? <div className="loading-state"><span className="loading-mark" />Loading events…</div> : <div className="empty-state"><h3>{eventQuery ? "No events match that search." : "No events yet."}</h3><p>{eventQuery ? "Try another event name, code, venue, or category." : "Create one above to get started."}</p></div>}{eventPagination?.totalPages > 1 && <div className="pagination"><button className="button button-quiet" disabled={eventPage <= 1} onClick={() => setEventPage(eventPage - 1)}>← Previous</button><span>Page {eventPage} of {eventPagination.totalPages}</span><button className="button button-quiet" disabled={eventPage >= eventPagination.totalPages} onClick={() => setEventPage(eventPage + 1)}>Next →</button></div>}</section>
  </main>;
}

function AppRoutes() {
  return <Routes><Route path="/" element={<ProtectedRoute><HomeRoute /></ProtectedRoute>} /><Route path="/events" element={<ProtectedRoute><DiscoverPage /></ProtectedRoute>} /><Route path="/login" element={<AuthPage mode="login" />} /><Route path="/register" element={<AuthPage mode="register" />} /><Route path="/bookings" element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} /><Route path="/admin" element={<ProtectedRoute admin><AdminLayout /></ProtectedRoute>}><Route index element={<Navigate to="dashboard" replace />} /><Route path="dashboard" element={<AdminDashboard />} /><Route path="events" element={<AdminPage />} /><Route path="bookings" element={<AdminBookingsPage />} /></Route><Route path="*" element={<PageFrame><main className="empty-state"><span className="empty-spark">✳</span><h3>Looks like this page took the night off.</h3><Link className="button button-dark" to="/">Back to events</Link></main></PageFrame>} /></Routes>;
}

export default function App() { return <AuthProvider><AppRoutes /></AuthProvider>; }
