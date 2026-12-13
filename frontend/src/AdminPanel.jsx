
import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  X, Plus, Pencil, Trash2, Armchair, CalendarDays,
  MapPin, LoaderCircle, AlertCircle, CheckCircle, ArrowLeft
} from 'lucide-react'

const emptyForm = {
  event_code: '',
  name: '',
  venue: '',
  category: 'Technology',
  event_date: '',
  ticket_price: '',
  available_seats: '',
}

function toLocalDateTime(value) {
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 16)
}

export default function AdminPanel({ onClose, onEventsChanged }) {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const [seatEvent, setSeatEvent] = useState(null)
  const [seatCount, setSeatCount] = useState('')

  const loadEvents = async () => {
    setLoading(true)
    setError('')

    try {
      const response = await axios.get('/api/events')
      setEvents(response.data)
    } catch (err) {
      setError(
        err.response?.status === 403
          ? 'Admin access is required to manage events.'
          : err.response?.data?.detail || 'Unable to load events.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadEvents()
  }, [])

  const notifyChange = async () => {
    await loadEvents()
    onEventsChanged()
  }

  const openCreateForm = () => {
    setEditingEvent(null)
    setForm(emptyForm)
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  const openEditForm = (event) => {
    setEditingEvent(event)
    setForm({
      event_code: event.event_code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      event_date: toLocalDateTime(event.event_date),
      ticket_price: String(event.ticket_price),
      available_seats: String(event.available_seats),
    })
    setError('')
    setSuccess('')
    setShowForm(true)
  }

  const handleFormChange = (event) => {
    setForm((previous) => ({
      ...previous,
      [event.target.name]: event.target.value,
    }))
  }

  const handleSaveEvent = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      event_code: form.event_code.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      event_date: form.event_date,
      ticket_price: Number(form.ticket_price),
      available_seats: Number(form.available_seats),
    }

    try {
      if (editingEvent) {
        await axios.put(`/api/events/${editingEvent.id}`, payload)
        setSuccess('Event updated successfully.')
      } else {
        await axios.post('/api/events', payload)
        setSuccess('Event created successfully.')
      }

      setShowForm(false)
      setForm(emptyForm)
      setEditingEvent(null)
      await notifyChange()
    } catch (err) {
      const detail = err.response?.data?.detail
      setError(
        typeof detail === 'string'
          ? detail
          : 'Unable to save the event. Please check the details.'
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (event) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${event.name}"?`
    )

    if (!confirmed) return

    setError('')
    setSuccess('')

    try {
      await axios.delete(`/api/events/${event.id}`)
      setSuccess('Event deleted successfully.')
      await notifyChange()
    } catch (err) {
      setError(
        err.response?.data?.detail || 'Unable to delete this event.'
      )
    }
  }

  const handleAddSeats = async (event) => {
    const count = Number(seatCount)

    if (!Number.isInteger(count) || count < 1) {
      setError('Please enter a whole number greater than zero.')
      return
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      await axios.post(`/api/events/${seatEvent.id}/add-seats`, {
        seats: count,
      })

      setSuccess(`${count} seats added to ${seatEvent.name}.`)
      setSeatEvent(null)
      setSeatCount('')
      await notifyChange()
    } catch (err) {
      setError(
        err.response?.data?.detail || 'Unable to add seats.'
      )
    } finally {
      setSaving(false)
    }
  }

  const formatDate = (value) =>
    new Date(value).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })

  const formatPrice = (value) =>
    Number(value) === 0
      ? 'Free'
      : `₹${Number(value).toLocaleString('en-IN')}`

  return (
    <div className="fixed inset-0 z-[150] overflow-y-auto bg-slate-950/70 px-3 py-5 backdrop-blur-sm">
      <div className="mx-auto min-h-[90vh] max-w-6xl rounded-3xl bg-slate-50 shadow-2xl">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-t-3xl border-b border-slate-200 bg-white px-6 py-5">
          <div>
            <button
              onClick={onClose}
              className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-indigo-600"
            >
              <ArrowLeft size={16} />
              Back to Evently
            </button>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage events, ticket availability and event details.
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-xl border border-slate-200 p-3 text-slate-500 hover:bg-slate-100"
            aria-label="Close admin dashboard"
          >
            <X size={20} />
          </button>
        </header>

        <main className="p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Event management
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">
                {events.length} upcoming events
              </h2>
            </div>

            <button
              onClick={openCreateForm}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700"
            >
              <Plus size={18} />
              Create Event
            </button>
          </div>

          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle size={18} className="shrink-0" />
              {error}
            </div>
          )}

          {success && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              <CheckCircle size={18} className="shrink-0" />
              {success}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-20 text-indigo-600">
              <LoaderCircle size={36} className="animate-spin" />
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <CalendarDays size={42} className="mx-auto text-slate-300" />
              <h3 className="mt-4 font-bold text-slate-800">
                No upcoming events
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Create your first event to get started.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {events.map((event) => (
                <article
                  key={event.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                        {event.category}
                      </span>
                      <h3 className="mt-3 text-lg font-bold text-slate-900">
                        {event.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        Code: {event.event_code}
                      </p>
                    </div>

                    <span className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700">
                      #{event.id}
                    </span>
                  </div>

                  <div className="mt-5 space-y-3 text-sm text-slate-500">
                    <p className="flex items-center gap-2">
                      <CalendarDays size={16} className="text-indigo-500" />
                      {formatDate(event.event_date)}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin size={16} className="text-indigo-500" />
                      {event.venue}
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
                    <div>
                      <p className="text-xs text-slate-400">Ticket price</p>
                      <p className="mt-1 font-bold text-slate-900">
                        {formatPrice(event.ticket_price)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Available seats</p>
                      <p className="mt-1 font-bold text-slate-900">
                        {event.available_seats}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      onClick={() => openEditForm(event)}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-indigo-200 px-3 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
                    >
                      <Pencil size={15} />
                      Edit
                    </button>

                    <button
                      onClick={() => {
                        setSeatEvent(event)
                        setSeatCount('')
                        setError('')
                      }}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-green-200 px-3 py-2.5 text-sm font-semibold text-green-700 hover:bg-green-50"
                    >
                      <Armchair size={16} />
                      Add Seats
                    </button>

                    <button
                      onClick={() => handleDelete(event)}
                      className="flex items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={15} />
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </main>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center overflow-y-auto bg-slate-950/70 px-4 py-6">
          <div className="my-auto w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-slate-900">
                {editingEvent ? 'Edit Event' : 'Create New Event'}
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="mt-6 space-y-4">
              {[
                ['event_code', 'Event Code', 'e.g. TECH2027'],
                ['name', 'Event Name', 'Enter event name'],
                ['venue', 'Venue', 'Enter venue'],
              ].map(([name, label, placeholder]) => (
                <div key={name}>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    {label}
                  </label>
                  <input
                    name={name}
                    value={form[name]}
                    onChange={handleFormChange}
                    placeholder={placeholder}
                    required
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>
              ))}

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Category
                </label>
                <select
                  name="category"
                  value={form.category}
                  onChange={handleFormChange}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option>Technology</option>
                  <option>Music</option>
                  <option>Sports</option>
                  <option>Arts</option>
                  <option>Business</option>
                  <option>Education</option>
                  <option>Other</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Event Date and Time
                </label>
                <input
                  type="datetime-local"
                  name="event_date"
                  value={form.event_date}
                  onChange={handleFormChange}
                  required
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Ticket Price (₹)
                  </label>
                  <input
                    type="number"
                    name="ticket_price"
                    value={form.ticket_price}
                    onChange={handleFormChange}
                    min="0"
                    step="0.01"
                    required
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Available Seats
                  </label>
                  <input
                    type="number"
                    name="available_seats"
                    value={form.available_seats}
                    onChange={handleFormChange}
                    min="0"
                    step="1"
                    required
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving && <LoaderCircle size={18} className="animate-spin" />}
                {saving
                  ? 'Saving...'
                  : editingEvent
                    ? 'Save Changes'
                    : 'Create Event'}
              </button>
            </form>
          </div>
        </div>
      )}

      {seatEvent && (
        <div className="fixed inset-0 z-[170] flex items-center justify-center bg-slate-950/70 px-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-slate-900">
                Add Seats
              </h2>
              <button
                onClick={() => setSeatEvent(null)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-500">
              Add more seats for <strong>{seatEvent.name}</strong>.
            </p>
            <p className="mt-2 text-sm text-slate-500">
              Current available seats: {seatEvent.available_seats}
            </p>

            <label className="mb-2 mt-5 block text-sm font-semibold text-slate-700">
              Number of seats to add
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={seatCount}
              onChange={(event) => setSeatCount(event.target.value)}
              placeholder="Enter number of seats"
              className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
            />

            <button
              onClick={() => handleAddSeats(seatEvent)}
              disabled={saving}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-3.5 font-semibold text-white hover:bg-green-700 disabled:opacity-60"
            >
              {saving && <LoaderCircle size={18} className="animate-spin" />}
              {saving ? 'Adding...' : 'Confirm Add Seats'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
