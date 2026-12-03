
import React, { useState, useEffect, useCallback, useRef } from 'react'
import {
  MessageSquare,
  Send,
  RefreshCw,
  ArrowLeft,
  Star,
  CheckCircle
} from 'lucide-react'
import { api } from '../config/api.js'
import { useAuth } from '../context/AuthContext.jsx'

export default function ConsultationChat({ consultation, onBack }) {
  const { user } = useAuth()

  const [messages, setMessages] = useState([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [ending, setEnding] = useState(false)
  const [submittingFeedback, setSubmittingFeedback] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [chatInfo, setChatInfo] = useState({
    status: consultation?.status || 'accepted',
    patientHasMessaged: false,
    feedbackSubmitted: false
  })

  const [rating, setRating] = useState(0)
  const [questionOne, setQuestionOne] = useState(null)
  const [questionTwo, setQuestionTwo] = useState(null)
  const [comments, setComments] = useState('')

  const bottomRef = useRef(null)
  const consultationId = consultation?.id

  const isPatient = user?.role === 'patient'
  const isCompleted = chatInfo.status === 'completed'

  const otherPerson = isPatient
    ? consultation.doctor_name || consultation.full_name || 'Doctor'
    : consultation.patient_name || 'Patient'

  const loadMessages = useCallback(async () => {
    if (!consultationId) return

    try {
      const data = await api.get(
        `/api/consultation-chat/${consultationId}`
      )

      setMessages(data?.messages || [])

      if (data?.consultation) {
        setChatInfo(data.consultation)
      }

      setError('')
    } catch (err) {
      console.error('Failed to load chat:', err)
      setError(err.message || 'Unable to load messages.')
    } finally {
      setLoading(false)
    }
  }, [consultationId])

  useEffect(() => {
    if (!consultationId) return

    setMessages([])
    setLoading(true)
    loadMessages()

    const interval = setInterval(loadMessages, 3000)

    return () => clearInterval(interval)
  }, [consultationId, loadMessages])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function handleSend(e) {
    e.preventDefault()

    const trimmedMessage = message.trim()

    if (!trimmedMessage || sending || isCompleted) return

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
      setError(err.message || 'Unable to send message.')
    } finally {
      setSending(false)
    }
  }

  async function handleEndConsultation() {
    const confirmed = window.confirm(
      'Are you sure you want to end this consultation? The chat will become read-only for both you and your doctor.'
    )

    if (!confirmed) return

    try {
      setEnding(true)
      setError('')
      setNotice('')

      await api.patch(
        `/api/consultations/${consultationId}/complete`,
        {}
      )

      setNotice('Consultation completed successfully.')
      await loadMessages()
    } catch (err) {
      setError(err.message || 'Unable to end consultation.')
    } finally {
      setEnding(false)
    }
  }

  async function handleFeedbackSubmit(e) {
    e.preventDefault()

    if (!rating || questionOne === null || questionTwo === null) {
      setError('Please provide a rating and answer both questions.')
      return
    }

    try {
      setSubmittingFeedback(true)
      setError('')

      await api.post('/api/feedback/consultation', {
        consultation_id: consultationId,
        rating,
        question_one: questionOne,
        question_two: questionTwo,
        comments
      })

      setNotice('Thank you! Your feedback has been submitted.')
      setRating(0)
      setQuestionOne(null)
      setQuestionTwo(null)
      setComments('')

      await loadMessages()
    } catch (err) {
      setError(err.message || 'Unable to submit feedback.')
    } finally {
      setSubmittingFeedback(false)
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

  const questionOneText = isPatient
    ? 'Was the doctor helpful?'
    : "Was the patient's medical history and concern clearly communicated?"

  const questionTwoText = isPatient
    ? 'Were your concerns addressed?'
    : 'Was the consultation smooth and productive?'

  return (
    <div
      className="card"
      style={{
        padding: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 420,
        maxHeight: '85vh'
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
          <div style={{ fontWeight: 700 }}>{otherPerson}</div>
          <div
            style={{
              fontSize: '.8rem',
              color: isCompleted
                ? 'var(--color-text-muted)'
                : 'var(--color-success)'
            }}
          >
            {isCompleted ? 'Consultation completed' : 'Consultation chat'}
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

      {/* Messages are read-only after completion */}
      {isCompleted && (
        <div
          style={{
            padding: 12,
            textAlign: 'center',
            background: 'var(--color-bg-alt)',
            color: 'var(--color-text-muted)',
            borderTop: '1px solid var(--color-border)'
          }}
        >
          <CheckCircle size={17} style={{ verticalAlign: 'middle' }} />
          {' '}This consultation has ended. Chat is now read-only.
        </div>
      )}

      {/* Error and success messages */}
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

      {notice && (
        <div
          style={{
            padding: '8px 16px',
            color: 'var(--color-success)',
            fontSize: '.85rem'
          }}
        >
          {notice}
        </div>
      )}

      {/* Message input: only while accepted */}
      {!isCompleted && (
        <>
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

          {/* Only the patient can end, after sending a message */}
          {isPatient && chatInfo.patientHasMessaged && (
            <div style={{ padding: '0 14px 14px', textAlign: 'right' }}>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleEndConsultation}
                disabled={ending}
              >
                {ending ? 'Ending...' : 'End Consultation'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Feedback form: independently available to both users */}
      {isCompleted && !chatInfo.feedbackSubmitted && (
        <form
          onSubmit={handleFeedbackSubmit}
          style={{
            padding: 20,
            borderTop: '1px solid var(--color-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14
          }}
        >
          <h3 style={{ margin: 0 }}>Share Your Feedback</h3>

          <p style={{ margin: 0, color: 'var(--color-text-muted)' }}>
            Your feedback helps us improve consultations.
          </p>

          <div>
            <strong>Rate this consultation</strong>

            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              {[1, 2, 3, 4, 5].map(value => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`Rate ${value} out of 5`}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    color: value <= rating ? '#E5A000' : 'var(--color-border)',
                    padding: 2
                  }}
                >
                  <Star
                    size={28}
                    fill={value <= rating ? 'currentColor' : 'none'}
                  />
                </button>
              ))}
            </div>
          </div>

          {[questionOneText, questionTwoText].map((question, index) => {
            const value = index === 0 ? questionOne : questionTwo
            const setter = index === 0 ? setQuestionOne : setQuestionTwo

            return (
              <div key={question}>
                <strong>{question}</strong>

                <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                  {[
                    { label: 'Yes', answer: true },
                    { label: 'No', answer: false }
                  ].map(option => (
                    <button
                      key={option.label}
                      type="button"
                      className={
                        value === option.answer
                          ? 'btn btn-primary btn-sm'
                          : 'btn btn-ghost btn-sm'
                      }
                      onClick={() => setter(option.answer)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            )
          })}

          <div>
            <strong>Additional comments (optional)</strong>

            <textarea
              value={comments}
              onChange={e => setComments(e.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Share your experience..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                marginTop: 8,
                padding: 12,
                borderRadius: 10,
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg)',
                color: 'var(--color-text)'
              }}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={submittingFeedback}
          >
            {submittingFeedback ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>
      )}

      {isCompleted && chatInfo.feedbackSubmitted && (
        <div
          style={{
            padding: 18,
            textAlign: 'center',
            color: 'var(--color-success)',
            borderTop: '1px solid var(--color-border)'
          }}
        >
          <CheckCircle size={20} />
          <p style={{ margin: '6px 0 0' }}>
            Thank you! You have already submitted your feedback.
          </p>
        </div>
      )}
    </div>
  )
}
