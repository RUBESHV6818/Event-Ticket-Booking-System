import { Link, Route, Routes } from "react-router-dom";

function HomePage() {
  return (
    <main className="min-h-screen bg-[#f5f4ef] text-[#172321]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-7">
        <Link to="/" className="text-lg font-bold tracking-tight">Gather<span className="text-[#c55438]">.</span></Link>
        <nav aria-label="Main navigation" className="flex items-center gap-6 text-sm">
          <Link to="/" className="hover:text-[#c55438]">Events</Link>
          <Link to="/bookings" className="hover:text-[#c55438]">My bookings</Link>
          <Link to="/login" className="rounded-full border border-[#172321]/20 px-4 py-2 hover:border-[#172321]">Log in</Link>
        </nav>
      </header>
      <section className="mx-auto grid max-w-6xl gap-12 px-6 pb-20 pt-12 md:grid-cols-[1.2fr_0.8fr] md:items-center md:pt-24">
        <div>
          <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#c55438]">Make room for a good time</p>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.04] tracking-[-0.045em] md:text-7xl">Find your next <span className="font-serif italic text-[#c55438]">in-person</span> thing.</h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-[#172321]/65">Browse events around you, book a few seats, and make a plan worth keeping.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link to="/events" className="rounded-full bg-[#172321] px-6 py-3 text-sm font-medium text-white transition hover:bg-[#30433e]">Explore events</Link>
            <Link to="/register" className="rounded-full border border-[#172321]/20 px-6 py-3 text-sm font-medium transition hover:border-[#172321]">Create an account</Link>
          </div>
        </div>
        <div className="relative min-h-72 overflow-hidden rounded-[2rem] bg-[#d8a27c] p-8 md:min-h-[27rem]">
          <div className="absolute -right-10 -top-10 h-64 w-64 rounded-full border-[32px] border-[#f4d9a8]/60" />
          <div className="absolute bottom-8 left-8 right-8 rounded-2xl bg-[#f5f4ef] p-6 shadow-xl shadow-black/10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c55438]">A little something to look forward to</p>
            <p className="mt-3 text-2xl font-semibold tracking-tight">Your next great night starts here.</p>
            <p className="mt-2 text-sm text-[#172321]/60">The event collection is coming together.</p>
          </div>
        </div>
      </section>
      <footer className="mx-auto max-w-6xl border-t border-[#172321]/10 px-6 py-6 text-xs text-[#172321]/50">Gather · Event ticket booking</footer>
    </main>
  );
}

function PlaceholderPage({ title }) {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f4ef] px-6 text-center text-[#172321]">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c55438]">Coming in a later phase</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">{title}</h1>
        <Link to="/" className="mt-6 inline-block text-sm underline underline-offset-4">Back to home</Link>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/events" element={<PlaceholderPage title="Upcoming events" />} />
      <Route path="/bookings" element={<PlaceholderPage title="My bookings" />} />
      <Route path="/login" element={<PlaceholderPage title="Log in" />} />
      <Route path="/register" element={<PlaceholderPage title="Create an account" />} />
      <Route path="*" element={<PlaceholderPage title="Page not found" />} />
    </Routes>
  );
}

