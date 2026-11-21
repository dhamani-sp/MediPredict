import React, { useState, useEffect, useCallback, useRef } from 'react'
import { MessageSquare, Send, RefreshCw, ArrowLeft } from 'lucide-react'
import { api } from '../config/api.js'
import { useAuth } from '../context/AuthContext.jsx'

export default function ConsultationChat({ consultation, onBack }) {
  const { user } = useAuth()

  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const bottomRef = useRef(null)

  const consultationId = consultation?.id

  // Load messages from the backend
  const loadMessages = useCallback(async () => {
    if (!consultationId) return

    try {
      const data = await api.get(
        `/api/consultation-chat/${consultationId}`
      )

      setMessages(data?.messages || [])
      setError('')
    } catch (err) {
      console.error('Failed to load chat:', err)
      setError(err.message || 'Unable to load messages.')
    } finally {
      setLoading(false)
    }
  }, [consultationId])

  // Initial load and automatic refresh
  useEffect(() => {
    if (!consultationId) return

    setMessages([])
    setLoading(true)
    loadMessages()

    const interval = setInterval(loadMessages, 3000)

    return () => clearInterval(interval)
  }, [consultationId, loadMessages])

  // Scroll to the latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Send a message
  async function handleSend(e) {
    e.preventDefault()

    const trimmedMessage = message.trim()

    if (!trimmedMessage || sending) return

    try {
      setSending(true)
      setError('')

      await api.post(
        `/api/consultation-chat/${consultationId}`,
        { message: trimmedMessage }
      )

      setMessage('')
      await loadMessages()
    } catch (err) {
      console.error('Failed to send message:', err)
      setError(err.message || 'Unable to send message.')
    } finally {
      setSending(false)
    }
  }

  function formatTime(date) {
    return new Date(date).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short'
    })
  }

  if (!consultationId) {
    return <div className="card">No consultation selected.</div>
  }

  const otherPerson =
    user?.role === 'doctor'
      ? consultation.patient_name || 'Patient'
      : consultation.doctor_name || consultation.full_name || 'Doctor'

  return (
    <div
      className="card"
      style={{
        padding: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        height: 'min(680px, 75vh)',
        minHeight: 420
      }}
    >
      {/* Chat header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '16px 20px',
          borderBottom: '1px solid var(--color-border)'
        }}
      >
        <button
          className="btn btn-ghost btn-sm"
          onClick={onBack}
          title="Back"
        >
          <ArrowLeft size={18} />
        </button>

        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: '50%',
            background: 'var(--color-primary-light)',
            color: 'var(--color-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <MessageSquare size={18} />
        </div>

        <div>
          <div style={{ fontWeight: 700 }}>
            {otherPerson}
          </div>
          <div
            style={{
              fontSize: '.8rem',
              color: 'var(--color-success)'
            }}
          >
            Consultation chat
          </div>
        </div>
      </div>

      {/* Messages */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          background: 'var(--color-bg-alt)'
        }}
      >
        {loading ? (
          <div style={{ textAlign: 'center', margin: 'auto' }}>
            <RefreshCw size={25} />
            <p>Loading conversation...</p>
          </div>
        ) : messages.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              margin: 'auto',
              color: 'var(--color-text-muted)'
            }}
          >
            <MessageSquare size={32} />
            <p>No messages yet. Start the conversation!</p>
          </div>
        ) : (
          messages.map(item => {
            const isMine = String(item.sender_id) === String(user?.id)
            return (
              <div
                key={item.id}
                style={{
                  alignSelf: isMine ? 'flex-end' : 'flex-start',
                  maxWidth: '80%'
                }}
              >
                <div
                  style={{
                    padding: '11px 14px',
                    borderRadius: 14,
                    background: isMine
                      ? 'var(--color-primary)'
                      : 'var(--color-bg)',
                    color: isMine ? '#fff' : 'var(--color-text)',
                    overflowWrap: 'anywhere',
                    lineHeight: 1.5
                  }}
                >
                  <>
  <div
  style={{
    fontSize: '.75rem',
    fontWeight: 700,
    marginBottom: 4
  }}
>
  {isMine
  ? (user?.role === 'doctor'
      ? (consultation.doctor_name || user.username)
      : (consultation.patient_name || user.username))
  : (item.sender_name || item.sender_role)}
</div>
</>

                  {item.message}
                </div>

                <div
                  style={{
                    fontSize: '.7rem',
                    color: 'var(--color-text-muted)',
                    marginTop: 4,
                    textAlign: isMine ? 'right' : 'left'
                  }}
                >
                  {formatTime(item.created_at)}
                </div>
              </div>
            )
          })
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {error && (
        <div
          style={{
            padding: '8px 16px',
            color: 'var(--color-danger)',
            fontSize: '.85rem'
          }}
        >
          {error}
        </div>
      )}

      {/* Message input */}
      <form
        onSubmit={handleSend}
        style={{
          display: 'flex',
          gap: 10,
          padding: 14,
          borderTop: '1px solid var(--color-border)'
        }}
      >
        <input
          value={message}
          onChange={e => setMessage(e.target.value)}
          placeholder="Type your message..."
          maxLength={5000}
          disabled={sending || loading}
          style={{
            flex: 1,
            minWidth: 0,
            padding: '12px 14px',
            border: '1px solid var(--color-border)',
            borderRadius: 10,
            background: 'var(--color-bg)',
            color: 'var(--color-text)'
          }}
        />

        <button
          type="submit"
          className="btn btn-primary"
          disabled={!message.trim() || sending || loading}
          title="Send message"
        >
          <Send size={17} />
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  )
}
