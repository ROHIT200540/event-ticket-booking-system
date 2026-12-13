
import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  Search, CalendarDays, MapPin, Ticket, ArrowRight, Sparkles,
  Music, Code, Trophy, Palette, LoaderCircle, X, LogOut,
  User, Lock, Mail, ClipboardList, Minus, Plus, CheckCircle,
  AlertCircle, RotateCcw, Settings
} from 'lucide-react'
import AdminPanel from './AdminPanel'

const categories = [
  { name: 'All Events', icon: Sparkles },
  { name: 'Music', icon: Music },
  { name: 'Technology', icon: Code },
  { name: 'Sports', icon: Trophy },
  { name: 'Arts', icon: Palette },
]

function App() {
  const [events, setEvents] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All Events')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [token, setToken] = useState(
    localStorage.getItem('evently_token') || ''
  )
  const [userEmail, setUserEmail] = useState(
    localStorage.getItem('evently_email') || ''
  )
  // Admin status is always verified with the backend, never trusted from localStorage.
  const [isAdmin, setIsAdmin] = useState(false)

  const [showAdmin, setShowAdmin] = useState(false)

  const [authMode, setAuthMode] = useState('login')
  const [showAuth, setShowAuth] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authSuccess, setAuthSuccess] = useState('')
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
  })

  const [selectedEvent, setSelectedEvent] = useState(null)
  const [ticketQuantity, setTicketQuantity] = useState(1)
  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [bookingSuccess, setBookingSuccess] = useState(null)

  const [showBookings, setShowBookings] = useState(false)
  const [myBookings, setMyBookings] = useState([])
  const [bookingsLoading, setBookingsLoading] = useState(false)
  const [bookingsError, setBookingsError] = useState('')
  const [cancellingId, setCancellingId] = useState(null)

  useEffect(() => {
    fetchEvents()
  }, [])

  useEffect(() => {
    let active = true

    if (!token) {
      delete axios.defaults.headers.common.Authorization
      setIsAdmin(false)
      return () => {
        active = false
      }
    }

    axios.defaults.headers.common.Authorization = `Bearer ${token}`

    // Restore and verify the user's profile whenever a saved token is loaded
    // or a new login succeeds.
    axios.get('/api/auth/me')
      .then((response) => {
        if (!active) return
        setUserEmail(response.data.email)
        setIsAdmin(response.data.is_admin === true)
        localStorage.setItem('evently_email', response.data.email)
        localStorage.setItem('evently_admin', String(response.data.is_admin === true))
      })
      .catch(() => {
        if (!active) return
        localStorage.removeItem('evently_token')
        localStorage.removeItem('evently_email')
        localStorage.removeItem('evently_admin')
        setToken('')
        setUserEmail('')
        setIsAdmin(false)
        delete axios.defaults.headers.common.Authorization
      })

    return () => {
      active = false
    }
  }, [token])

  const fetchEvents = async (searchTerm = '', selectedCategory = 'All Events') => {
    setLoading(true)
    setError('')

    try {
      const params = {}
      if (searchTerm.trim()) params.name = searchTerm.trim()
      if (selectedCategory !== 'All Events') {
        params.category = selectedCategory
      }

      const response = await axios.get('/api/events/search', { params })
      setEvents(response.data)
    } catch (err) {
      setError(
        'Unable to load events. Please make sure the backend server is running.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = (event) => {
    event.preventDefault()
    fetchEvents(search, category)
  }

  const handleCategory = (selected) => {
    setCategory(selected)
    fetchEvents(search, selected)
  }

  const openAuth = (mode) => {
    setAuthMode(mode)
    setAuthError('')
    setAuthSuccess('')
    setAuthForm({ name: '', email: '', password: '' })
    setShowAuth(true)
  }

  const closeAuth = () => {
    setShowAuth(false)
    setAuthError('')
    setAuthSuccess('')
  }

  const handleAuthChange = (event) => {
    setAuthForm({
      ...authForm,
      [event.target.name]: event.target.value,
    })
  }

  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    setAuthLoading(true)
    setAuthError('')
    setAuthSuccess('')

    try {
      if (authMode === 'register') {
        await axios.post('/api/auth/register', {
          name: authForm.name,
          email: authForm.email,
          password: authForm.password,
        })
      }

      const loginData = new URLSearchParams()
      loginData.append('username', authForm.email)
      loginData.append('password', authForm.password)

      const response = await axios.post('/api/auth/login', loginData, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      })

      const accessToken = response.data.access_token

      localStorage.setItem('evently_token', accessToken)
      localStorage.setItem('evently_email', authForm.email)

      setToken(accessToken)
      setUserEmail(authForm.email)
      setIsAdmin(false) // /api/auth/me will verify the actual role.

      setAuthSuccess(
        authMode === 'register'
          ? 'Account created successfully!'
          : 'Login successful!'
      )

      setTimeout(() => closeAuth(), 700)
    } catch (err) {
      const message =
        err.response?.data?.detail ||
        'Something went wrong. Please check your details.'

      setAuthError(
        typeof message === 'string' ? message : 'Please check your details.'
      )
    } finally {
      setAuthLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('evently_token')
    localStorage.removeItem('evently_email')
    localStorage.removeItem('evently_admin')

    setToken('')
    setUserEmail('')
    setIsAdmin(false)
    delete axios.defaults.headers.common.Authorization
    setMyBookings([])
    setShowBookings(false)
    setShowAdmin(false)
  }

  const openAdminDashboard = async () => {
    try {
      const response = await axios.get('/api/auth/me')
      if (response.data.is_admin === true) {
        setIsAdmin(true)
        localStorage.setItem('evently_admin', 'true')
        setShowAdmin(true)
      } else {
        setIsAdmin(false)
        localStorage.setItem('evently_admin', 'false')
        alert('Your account does not have administrator permissions.')
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Unable to verify administrator access. Please log in again.')
    }
  }

  const openBooking = (event) => {
    if (!token) {
      openAuth('login')
      return
    }

    setSelectedEvent(event)
    setTicketQuantity(1)
    setBookingError('')
    setBookingSuccess(null)
  }

  const closeBooking = () => {
    setSelectedEvent(null)
    setBookingError('')
  }

  const handleBooking = async (event) => {
    event.preventDefault()
    if (!selectedEvent || bookingLoading) return

    setBookingLoading(true)
    setBookingError('')
    setBookingSuccess(null)

    try {
      const response = await axios.post(
        `/api/events/${selectedEvent.id}/book`,
        { tickets: ticketQuantity }
      )

      setBookingSuccess(response.data)
      await fetchEvents(search, category)
    } catch (err) {
      const detail = err.response?.data?.detail
      setBookingError(
        typeof detail === 'string'
          ? detail
          : 'Booking failed. Please try again.'
      )
    } finally {
      setBookingLoading(false)
    }
  }

  const fetchMyBookings = async () => {
    setBookingsLoading(true)
    setBookingsError('')

    try {
      const response = await axios.get('/api/bookings/me')
      setMyBookings(response.data)
      setShowBookings(true)
    } catch (err) {
      setBookingsError(
        err.response?.data?.detail || 'Unable to load your bookings.'
      )
    } finally {
      setBookingsLoading(false)
    }
  }

  const cancelBooking = async (bookingId) => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this booking?'
    )
    if (!confirmed) return

    setCancellingId(bookingId)
    setBookingsError('')

    try {
      await axios.post(`/api/bookings/${bookingId}/cancel`)
      await fetchMyBookings()
      await fetchEvents(search, category)
    } catch (err) {
      const detail = err.response?.data?.detail
      setBookingsError(
        typeof detail === 'string'
          ? detail
          : 'Cancellation failed. Please try again.'
      )
    } finally {
      setCancellingId(null)
    }
  }

  const formatDateTime = (date) =>
    new Date(date).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })

  const formatPrice = (price) =>
    Number(price) === 0
      ? 'Free'
      : `₹${Number(price).toLocaleString('en-IN')}`

  const isEventStarted = (date) =>
    new Date(date).getTime() <= Date.now()

  const getEventForBooking = (booking) =>
    events.find((event) => event.id === booking.event_id)

  if (showAdmin) {
    return (
      <AdminPanel
        onClose={() => setShowAdmin(false)}
        onEventsChanged={() => fetchEvents(search, category)}
      />
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <nav className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <a href="/" className="flex items-center gap-2">
            <div className="rounded-xl bg-indigo-600 p-2 text-white">
              <Ticket size={22} />
            </div>
            <span className="text-xl font-extrabold tracking-tight">
              Event<span className="text-indigo-600">ly</span>
            </span>
          </a>

          <div className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#events" className="hover:text-indigo-600">
              Explore Events
            </a>
            <a href="#categories" className="hover:text-indigo-600">
              Categories
            </a>
          </div>

          <div className="flex items-center gap-2">
            {token ? (
              <>
                {isAdmin && (
                  <button
                    onClick={openAdminDashboard}
                    className="flex items-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    <Settings size={17} />
                    <span className="hidden sm:inline">Admin</span>
                  </button>
                )}

                <button
                  onClick={fetchMyBookings}
                  disabled={bookingsLoading}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <ClipboardList size={17} />
                  <span className="hidden sm:inline">My Bookings</span>
                </button>

                <span className="hidden items-center gap-2 text-sm font-medium text-slate-600 lg:flex">
                  <User size={17} />
                  {userEmail}
                </span>

                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <LogOut size={16} />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => openAuth('login')}
                  className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Login
                </button>
                <button
                  onClick={() => openAuth('register')}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700"
                >
                  Sign Up
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      <section className="relative overflow-hidden bg-slate-950 px-5 py-20 text-white md:py-28">
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="absolute -bottom-32 left-1/4 h-80 w-80 rounded-full bg-purple-600/20 blur-3xl" />

        <div className="relative mx-auto max-w-7xl">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-indigo-200">
              <Sparkles size={16} />
              Discover experiences worth remembering
            </div>

            <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-6xl">
              Find your next
              <span className="block text-indigo-400">
                unforgettable event.
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 md:text-lg">
              Discover concerts, technology conferences, sports and more.
              Find your event and book your tickets with ease.
            </p>

            <form
              onSubmit={handleSearch}
              className="mt-9 flex max-w-2xl flex-col gap-3 rounded-2xl bg-white p-3 shadow-2xl sm:flex-row"
            >
              <div className="flex flex-1 items-center gap-3 px-3">
                <Search className="shrink-0 text-slate-400" size={21} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search events by name..."
                  className="w-full py-3 text-sm text-slate-900 outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-indigo-600 px-7 py-3 font-semibold text-white hover:bg-indigo-700"
              >
                Search Events
              </button>
            </form>

            <div className="mt-7 flex flex-wrap gap-5 text-sm text-slate-300">
              <span className="flex items-center gap-2">
                <CalendarDays size={17} /> Upcoming events
              </span>
              <span className="flex items-center gap-2">
                <Ticket size={17} /> Easy booking
              </span>
              <span className="flex items-center gap-2">
                <Sparkles size={17} /> Great experiences
              </span>
            </div>
          </div>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-7xl px-5 pt-14">
        <div className="mb-6">
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Browse by interest
          </p>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            Explore Categories
          </h2>
        </div>

        <div className="flex flex-wrap gap-3">
          {categories.map(({ name, icon: Icon }) => (
            <button
              key={name}
              onClick={() => handleCategory(name)}
              className={`flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-semibold transition ${
                category === name
                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-lg shadow-indigo-100'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-600'
              }`}
            >
              <Icon size={17} />
              {name}
            </button>
          ))}
        </div>
      </section>

      <section id="events" className="mx-auto max-w-7xl px-5 py-16">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
              Don't miss out
            </p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">
              Upcoming Events
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Find something exciting happening near you.
            </p>
          </div>
          <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
            {events.length} events found
          </span>
        </div>

        {loading ? (
          <div className="flex justify-center py-20 text-indigo-600">
            <LoaderCircle className="animate-spin" size={36} />
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-red-700">
            {error}
            <button
              onClick={() => fetchEvents(search, category)}
              className="ml-3 font-bold underline"
            >
              Try again
            </button>
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <Ticket className="mx-auto text-slate-300" size={42} />
            <h3 className="mt-4 text-xl font-bold text-slate-800">
              No events found
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              There are no matching upcoming events right now.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => {
              const started = isEventStarted(event.event_date)
              const soldOut = event.available_seats < 1

              return (
                <article
                  key={event.id}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <div className="flex h-40 items-center justify-center bg-gradient-to-br from-indigo-600 to-purple-700 text-white">
                    <Ticket size={54} strokeWidth={1.3} />
                  </div>

                  <div className="p-6">
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                        {event.category}
                      </span>
                      <span className="text-xs font-medium text-slate-400">
                        {event.available_seats} seats left
                      </span>
                    </div>

                    <h3 className="mt-4 line-clamp-1 text-xl font-bold text-slate-900">
                      {event.name}
                    </h3>

                    <div className="mt-4 space-y-3 text-sm text-slate-500">
                      <p className="flex items-center gap-2">
                        <CalendarDays size={17} className="text-indigo-500" />
                        {formatDateTime(event.event_date)}
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin size={17} className="text-indigo-500" />
                        {event.venue}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
                      <div>
                        <p className="text-xs text-slate-400">Ticket price</p>
                        <p className="text-xl font-extrabold text-slate-900">
                          {formatPrice(event.ticket_price)}
                        </p>
                      </div>

                      <button
                        disabled={soldOut || started}
                        onClick={() => openBooking(event)}
                        className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                      >
                        {soldOut ? 'Sold Out' : started ? 'Event Started' : 'Book Now'}
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <footer className="bg-slate-950 px-5 py-10 text-center text-sm text-slate-400">
        <div className="mb-3 flex items-center justify-center gap-2 text-white">
          <Ticket size={20} />
          <span className="text-lg font-bold">Evently</span>
        </div>
        <p>Discover events. Create memories.</p>
        <p className="mt-4">© 2026 Evently. All rights reserved.</p>
      </footer>

      {showAuth && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/70 px-4 py-8 backdrop-blur-sm">
          <div className="relative my-auto w-full max-w-md rounded-3xl bg-white p-7 shadow-2xl">
            <button
              onClick={closeAuth}
              className="absolute right-5 top-5 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={20} />
            </button>

            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white">
              <Ticket size={25} />
            </div>

            <h2 className="text-2xl font-extrabold text-slate-900">
              {authMode === 'login' ? 'Welcome back!' : 'Create your account'}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {authMode === 'login'
                ? 'Login to continue exploring and booking events.'
                : 'Join Evently and discover unforgettable experiences.'}
            </p>

            <form onSubmit={handleAuthSubmit} className="mt-7 space-y-4">
              {authMode === 'register' && (
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Full Name
                  </label>
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4">
                    <User size={18} className="text-slate-400" />
                    <input
                      name="name"
                      value={authForm.name}
                      onChange={handleAuthChange}
                      placeholder="Enter your name"
                      required
                      minLength={2}
                      maxLength={100}
                      className="w-full py-3 text-sm outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Email Address
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4">
                  <Mail size={18} className="text-slate-400" />
                  <input
                    type="email"
                    name="email"
                    value={authForm.email}
                    onChange={handleAuthChange}
                    placeholder="you@example.com"
                    required
                    className="w-full py-3 text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Password
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4">
                  <Lock size={18} className="text-slate-400" />
                  <input
                    type="password"
                    name="password"
                    value={authForm.password}
                    onChange={handleAuthChange}
                    placeholder="Enter your password"
                    required
                    minLength={8}
                    className="w-full py-3 text-sm outline-none"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Password must contain at least 8 characters.
                </p>
              </div>

              {authError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {authError}
                </div>
              )}

              {authSuccess && (
                <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                  {authSuccess}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 font-semibold text-white shadow-lg shadow-indigo-100 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {authLoading && <LoaderCircle size={19} className="animate-spin" />}
                {authLoading
                  ? 'Please wait...'
                  : authMode === 'login'
                    ? 'Login'
                    : 'Create Account'}
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-slate-500">
              {authMode === 'login'
                ? "Don't have an account?"
                : 'Already have an account?'}
              <button
                onClick={() => {
                  setAuthMode(authMode === 'login' ? 'register' : 'login')
                  setAuthError('')
                  setAuthSuccess('')
                }}
                className="ml-1 font-bold text-indigo-600 hover:text-indigo-700"
              >
                {authMode === 'login' ? 'Sign Up' : 'Login'}
              </button>
            </p>
          </div>
        </div>
      )}

      {selectedEvent && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-slate-950/70 px-4 py-8 backdrop-blur-sm">
          <div className="relative my-auto w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl">
            <button
              onClick={closeBooking}
              className="absolute right-5 top-5 rounded-full p-2 text-slate-400 hover:bg-slate-100"
            >
              <X size={20} />
            </button>

            {!bookingSuccess ? (
              <>
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white">
                  <Ticket size={25} />
                </div>
                <h2 className="text-2xl font-extrabold text-slate-900">
                  Book your tickets
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Review your event and select the number of tickets.
                </p>

                <div className="mt-6 rounded-2xl bg-slate-50 p-5">
                  <h3 className="text-lg font-bold text-slate-900">
                    {selectedEvent.name}
                  </h3>
                  <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                    <CalendarDays size={16} />
                    {formatDateTime(selectedEvent.event_date)}
                  </p>
                  <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                    <MapPin size={16} />
                    {selectedEvent.venue}
                  </p>
                  <p className="mt-3 text-sm font-semibold text-indigo-700">
                    {selectedEvent.available_seats} seats available
                  </p>
                </div>

                <form onSubmit={handleBooking} className="mt-6">
                  <label className="block text-sm font-semibold text-slate-700">
                    Number of tickets
                  </label>
                  <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 p-3">
                    <button
                      type="button"
                      onClick={() => setTicketQuantity((q) => Math.max(1, q - 1))}
                      disabled={ticketQuantity <= 1}
                      className="rounded-lg bg-slate-100 p-2 text-slate-700 disabled:opacity-40"
                    >
                      <Minus size={18} />
                    </button>
                    <span className="text-xl font-bold">{ticketQuantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setTicketQuantity((q) =>
                          Math.min(selectedEvent.available_seats, q + 1)
                        )
                      }
                      disabled={ticketQuantity >= selectedEvent.available_seats}
                      className="rounded-lg bg-slate-100 p-2 text-slate-700 disabled:opacity-40"
                    >
                      <Plus size={18} />
                    </button>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-sm text-slate-500">Total amount</span>
                    <span className="text-2xl font-extrabold text-slate-900">
                      {formatPrice(selectedEvent.ticket_price * ticketQuantity)}
                    </span>
                  </div>

                  {bookingError && (
                    <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      <AlertCircle size={18} className="shrink-0" />
                      {bookingError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={bookingLoading || selectedEvent.available_seats < 1}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    {bookingLoading && <LoaderCircle size={19} className="animate-spin" />}
                    {bookingLoading ? 'Confirming booking...' : 'Confirm Booking'}
                  </button>
                </form>
              </>
            ) : (
              <div className="py-5 text-center">
                <CheckCircle size={58} className="mx-auto text-green-500" />
                <h2 className="mt-4 text-2xl font-extrabold text-slate-900">
                  Booking confirmed!
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  Your tickets have been booked successfully.
                </p>
                <div className="mt-6 rounded-2xl bg-slate-50 p-5 text-left">
                  <p className="text-sm text-slate-500">Booking ID</p>
                  <p className="text-lg font-bold">#{bookingSuccess.id}</p>
                  <p className="mt-3 text-sm text-slate-500">Tickets</p>
                  <p className="font-bold">{bookingSuccess.tickets}</p>
                  <p className="mt-3 text-sm text-slate-500">Total paid</p>
                  <p className="text-xl font-extrabold text-indigo-700">
                    {formatPrice(bookingSuccess.total_price)}
                  </p>
                  <p className="mt-3 text-sm text-slate-500">Status</p>
                  <p className="font-bold capitalize text-green-600">
                    {bookingSuccess.status}
                  </p>
                </div>
                <button
                  onClick={() => {
                    closeBooking()
                    fetchMyBookings()
                  }}
                  className="mt-6 w-full rounded-xl bg-indigo-600 py-3.5 font-semibold text-white hover:bg-indigo-700"
                >
                  View My Bookings
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showBookings && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-slate-950/70 px-4 py-8 backdrop-blur-sm">
          <div className="relative my-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl">
            <button
              onClick={() => setShowBookings(false)}
              className="absolute right-5 top-5 rounded-full p-2 text-slate-400 hover:bg-slate-100"
            >
              <X size={20} />
            </button>

            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white">
              <ClipboardList size={25} />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              My Bookings
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              View your ticket reservations and manage eligible cancellations.
            </p>

            {bookingsError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {bookingsError}
              </div>
            )}

            {bookingsLoading ? (
              <div className="flex justify-center py-12 text-indigo-600">
                <LoaderCircle size={32} className="animate-spin" />
              </div>
            ) : myBookings.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 p-10 text-center">
                <Ticket size={40} className="mx-auto text-slate-300" />
                <h3 className="mt-3 font-bold text-slate-800">
                  No bookings yet
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Your confirmed tickets will appear here.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {myBookings.map((booking) => {
                  const event = getEventForBooking(booking)
                  const canCancel =
                    booking.status === 'confirmed' &&
                    event &&
                    !isEventStarted(event.event_date)

                  return (
                    <div
                      key={booking.id}
                      className="rounded-2xl border border-slate-200 p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                            Booking #{booking.id}
                          </p>
                          <h3 className="mt-1 text-lg font-bold text-slate-900">
                            {event?.name || `Event #${booking.event_id}`}
                          </h3>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                            booking.status === 'confirmed'
                              ? 'bg-green-50 text-green-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {booking.status}
                        </span>
                      </div>

                      {event && (
                        <>
                          <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                            <CalendarDays size={16} />
                            {formatDateTime(event.event_date)}
                          </p>
                          <p className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                            <MapPin size={16} />
                            {event.venue}
                          </p>
                        </>
                      )}

                      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
                        <div>
                          <p className="text-xs text-slate-400">Tickets</p>
                          <p className="mt-1 font-bold">{booking.tickets}</p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-400">Total amount</p>
                          <p className="mt-1 font-bold">
                            {formatPrice(booking.total_price)}
                          </p>
                        </div>
                        <div className="col-span-2">
                          <p className="text-xs text-slate-400">Booked on</p>
                          <p className="mt-1 text-sm font-medium">
                            {formatDateTime(booking.booking_date)}
                          </p>
                        </div>
                      </div>

                      {canCancel && (
                        <button
                          onClick={() => cancelBooking(booking.id)}
                          disabled={cancellingId === booking.id}
                          className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          {cancellingId === booking.id ? (
                            <LoaderCircle size={16} className="animate-spin" />
                          ) : (
                            <RotateCcw size={16} />
                          )}
                          {cancellingId === booking.id
                            ? 'Cancelling...'
                            : 'Cancel Booking'}
                        </button>
                      )}

                      {booking.status === 'confirmed' && !canCancel && (
                        <p className="mt-3 text-xs text-slate-400">
                          Cancellation is unavailable because the event has started or its details are not currently loaded.
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            <button
              onClick={fetchMyBookings}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw size={16} />
              Refresh bookings
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
