
-- ============================================================================
-- MediPredict: Consultation Chat and Feedback
-- ============================================================================

-- 1. Messages exchanged between a patient and their assigned doctor
CREATE TABLE IF NOT EXISTS consultation_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id UUID NOT NULL
        REFERENCES consultations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
    sender_role VARCHAR(10) NOT NULL
        CHECK (sender_role IN ('patient', 'doctor')),
    message TEXT NOT NULL
        CHECK (length(trim(message)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consultation_messages_conversation
    ON consultation_messages (consultation_id, created_at);


-- 2. Optional feedback or queries from patients and doctors
CREATE TABLE IF NOT EXISTS consultation_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id UUID NOT NULL
        REFERENCES consultations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
    sender_role VARCHAR(10) NOT NULL
        CHECK (sender_role IN ('patient', 'doctor')),
    feedback_type VARCHAR(10) NOT NULL
        CHECK (feedback_type IN ('feedback', 'query')),
    content TEXT NOT NULL
        CHECK (length(trim(content)) > 0),
    admin_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consultation_feedback_admin
    ON consultation_feedback (admin_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_consultation_feedback_consultation
    ON consultation_feedback (consultation_id, created_at);


-- ============================================================================
-- Success message
-- ============================================================================
DO $$ BEGIN
    RAISE NOTICE 'Consultation chat and feedback tables created successfully!';
END $$;
