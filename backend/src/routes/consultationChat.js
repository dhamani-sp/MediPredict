
/**
 * consultationChat.js
 *
 * GET   /api/consultation-chat/:consultationId
 * POST  /api/consultation-chat/:consultationId
 *
 * Patient and assigned doctor can read accepted or completed chats.
 * Only accepted consultations allow new messages.
 */

import { Router } from 'express'
import pool from '../db/pool.js'
import { requireAuth } from '../middleware/auth.js'

export const consultationChatRouter = Router()

// Check whether the logged-in user belongs to this consultation.
async function checkConsultationAccess(consultationId, user) {
  const result = await pool.query(
    `SELECT id, patient_id, doctor_user_id, status
     FROM consultations
     WHERE id = $1`,
    [consultationId]
  )

  if (result.rows.length === 0) {
    return { allowed: false, status: 404 }
  }

  const consultation = result.rows[0]

  const isPatient =
    user.role === 'patient' &&
    consultation.patient_id === user.id

  const isDoctor =
    user.role === 'doctor' &&
    consultation.doctor_user_id === user.id

  if (!isPatient && !isDoctor) {
    return { allowed: false, status: 403 }
  }

  if (!['accepted', 'completed'].includes(consultation.status)) {
    return { allowed: false, status: 403 }
  }

  return { allowed: true, consultation }
}

// GET conversation messages and consultation information.
consultationChatRouter.get(
  '/:consultationId',
  requireAuth,
  async (req, res) => {
    try {
      const access = await checkConsultationAccess(
        req.params.consultationId,
        req.user
      )

      if (!access.allowed) {
        return res.status(access.status).json({
          error: 'You cannot access this conversation.'
        })
      }

      const result = await pool.query(
        `SELECT
          m.id,
          m.consultation_id,
          m.sender_id,
          m.sender_role,
          m.message,
          m.created_at,
          CASE
            WHEN m.sender_role = 'doctor' THEN dp.full_name
            WHEN m.sender_role = 'patient' THEN c.patient_name
            ELSE u.username
          END AS sender_name
         FROM consultation_messages m
         JOIN users u ON u.id = m.sender_id
         JOIN consultations c ON c.id = m.consultation_id
         LEFT JOIN doctor_profiles dp ON dp.user_id = m.sender_id
         WHERE m.consultation_id = $1
         ORDER BY m.created_at ASC`,
        [req.params.consultationId]
      )

      const patientMessageResult = await pool.query(
        `SELECT EXISTS (
           SELECT 1
           FROM consultation_messages
           WHERE consultation_id = $1
             AND sender_role = 'patient'
         ) AS patient_has_messaged`,
        [req.params.consultationId]
      )

      const feedbackResult = await pool.query(
        `SELECT EXISTS (
           SELECT 1
           FROM consultation_ratings
           WHERE consultation_id = $1
             AND submitter_id = $2
         ) AS feedback_submitted`,
        [req.params.consultationId, req.user.id]
      )

      return res.json({
        messages: result.rows,
        consultation: {
          id: access.consultation.id,
          status: access.consultation.status,
          patientHasMessaged:
            patientMessageResult.rows[0].patient_has_messaged,
          feedbackSubmitted:
            feedbackResult.rows[0].feedback_submitted
        }
      })
    } catch (err) {
      console.error('[consultation chat GET]', err)
      return res.status(500).json({
        error: 'Failed to load conversation.'
      })
    }
  }
)

// POST a new message. Completed consultations are read-only.
consultationChatRouter.post(
  '/:consultationId',
  requireAuth,
  async (req, res) => {
    try {
      const message = req.body.message?.trim()

      if (!message) {
        return res.status(400).json({
          error: 'Message cannot be empty.'
        })
      }

      if (message.length > 5000) {
        return res.status(400).json({
          error: 'Message cannot exceed 5000 characters.'
        })
      }

      if (!['patient', 'doctor'].includes(req.user.role)) {
        return res.status(403).json({
          error: 'Only patients and doctors can send messages.'
        })
      }

      const access = await checkConsultationAccess(
        req.params.consultationId,
        req.user
      )

      if (!access.allowed) {
        return res.status(access.status).json({
          error: 'You cannot send messages in this conversation.'
        })
      }

      if (access.consultation.status !== 'accepted') {
        return res.status(403).json({
          error: 'This consultation has ended. The chat is now read-only.'
        })
      }

      const result = await pool.query(
        `INSERT INTO consultation_messages (
           consultation_id,
           sender_id,
           sender_role,
           message
         )
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [
          req.params.consultationId,
          req.user.id,
          req.user.role,
          message
        ]
      )

      return res.status(201).json({
        message: result.rows[0]
      })
    } catch (err) {
      console.error('[consultation chat POST]', err)
      return res.status(500).json({
        error: 'Failed to send message.'
      })
    }
  }
)
