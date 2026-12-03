
import { Router } from 'express'
import pool from '../db/pool.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'

export const feedbackRouter = Router()
export const adminFeedbackRouter = Router()

// ─────────────────────────────────────────────
// PATIENT: Submit assessment feedback
// POST /api/feedback/assessment
// ─────────────────────────────────────────────

feedbackRouter.post('/assessment', requireAuth, async (req, res) => {
    try {
        if (req.user.role !== 'patient') {
            return res.status(403).json({ error: 'Only patients can submit assessment feedback.' })
        }

        const {
            assessment_id,
            rating,
            easy_to_understand,
            result_helpful,
            comments
        } = req.body

        if (!assessment_id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assessment_id)) {
            return res.status(400).json({ error: 'A valid assessment ID is required.' })
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'Rating must be between 1 and 5.' })
        }

        if (typeof easy_to_understand !== 'boolean' || typeof result_helpful !== 'boolean') {
            return res.status(400).json({ error: 'Please answer both feedback questions.' })
        }

        const result = await pool.query(
            `INSERT INTO assessment_feedback
             (patient_id, assessment_id, rating, easy_to_understand, result_helpful, comments)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [
                req.user.id,
                assessment_id,
                rating,
                easy_to_understand,
                result_helpful,
                typeof comments === 'string' ? comments.trim().slice(0, 2000) : null
            ]
        )

        res.status(201).json({
            message: 'Assessment feedback submitted successfully.',
            feedback: result.rows[0]
        })
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ error: 'Feedback has already been submitted for this assessment.' })
        }

        console.error('Assessment feedback error:', err)
        res.status(500).json({ error: 'Unable to submit assessment feedback.' })
    }
})

// ─────────────────────────────────────────────
// PATIENT / DOCTOR: Submit consultation feedback
// POST /api/feedback/consultation
// ─────────────────────────────────────────────

feedbackRouter.post('/consultation', requireAuth, async (req, res) => {
    try {
        const { consultation_id, rating, question_one, question_two, comments } = req.body

        if (!consultation_id) {
            return res.status(400).json({ error: 'Consultation ID is required.' })
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ error: 'Rating must be between 1 and 5.' })
        }

        if (typeof question_one !== 'boolean' || typeof question_two !== 'boolean') {
            return res.status(400).json({ error: 'Please answer both feedback questions.' })
        }

        if (!['patient', 'doctor'].includes(req.user.role)) {
            return res.status(403).json({ error: 'Invalid user role.' })
        }

        const consultation = await pool.query(
            `SELECT id, patient_id, doctor_user_id, status
             FROM consultations
             WHERE id = $1`,
            [consultation_id]
        )

        if (!consultation.rows.length) {
            return res.status(404).json({ error: 'Consultation not found.' })
        }

        const record = consultation.rows[0]

        const isOwner =
            (req.user.role === 'patient' && record.patient_id === req.user.id) ||
            (req.user.role === 'doctor' && record.doctor_user_id === req.user.id)

        if (!isOwner) {
            return res.status(403).json({ error: 'You do not have access to this consultation.' })
        }

        if (record.status !== 'completed') {
            return res.status(400).json({ error: 'Feedback is available after the consultation is completed.' })
        }

        const result = await pool.query(
            `INSERT INTO consultation_ratings
             (consultation_id, submitter_id, submitter_role, rating, question_one, question_two, comments)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *`,
            [
                consultation_id,
                req.user.id,
                req.user.role,
                rating,
                question_one,
                question_two,
                typeof comments === 'string' ? comments.trim().slice(0, 2000) : null
            ]
        )

        res.status(201).json({
            message: 'Consultation feedback submitted successfully.',
            feedback: result.rows[0]
        })
    } catch (err) {
        if (err.code === '23505') {
            return res.status(409).json({ error: 'You have already submitted feedback for this consultation.' })
        }

        console.error('Consultation feedback error:', err)
        res.status(500).json({ error: 'Unable to submit consultation feedback.' })
    }
})

// ─────────────────────────────────────────────
// ADMIN: View all feedback
// GET /api/admin/feedback
// ─────────────────────────────────────────────

adminFeedbackRouter.get('/', requireAuth, requireAdmin, async (req, res) => {
    try {
        const [assessments, consultations] = await Promise.all([
            pool.query(
                `SELECT f.*, u.username AS patient_name
                 FROM assessment_feedback f
                 JOIN users u ON u.id = f.patient_id
                 ORDER BY f.created_at DESC`
            ),
            pool.query(
                `SELECT f.*, u.username AS submitter_name,
                        c.patient_name AS consultation_patient_name
                 FROM consultation_ratings f
                 JOIN users u ON u.id = f.submitter_id
                 JOIN consultations c ON c.id = f.consultation_id
                 ORDER BY f.created_at DESC`
            )
        ])

        res.json({
            assessmentFeedback: assessments.rows,
            consultationFeedback: consultations.rows
        })
    } catch (err) {
        console.error('Admin feedback error:', err)
        res.status(500).json({ error: 'Unable to load feedback.' })
    }
})
