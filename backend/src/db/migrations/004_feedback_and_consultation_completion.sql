-- 004_feedback_and_consultation_completion.sql

-- Allow consultations to be completed.
ALTER TABLE consultations
DROP CONSTRAINT IF EXISTS consultations_status_check;

ALTER TABLE consultations
ADD CONSTRAINT consultations_status_check
CHECK (status IN ('pending', 'accepted', 'declined', 'completed'));

-- Assessment feedback
-- assessment_id refers to the UUID stored in the patient's localStorage assessment record.
CREATE TABLE IF NOT EXISTS assessment_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assessment_id UUID NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    easy_to_understand BOOLEAN NOT NULL,
    result_helpful BOOLEAN NOT NULL,
    comments TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (patient_id, assessment_id)
);

CREATE INDEX IF NOT EXISTS idx_assessment_feedback_created
ON assessment_feedback(created_at DESC);

-- Structured consultation feedback.
-- Keep the existing consultation_feedback table unchanged.
CREATE TABLE IF NOT EXISTS consultation_ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultation_id UUID NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
    submitter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    submitter_role VARCHAR(10) NOT NULL
        CHECK (submitter_role IN ('patient', 'doctor')),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    question_one BOOLEAN NOT NULL,
    question_two BOOLEAN NOT NULL,
    comments TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (consultation_id, submitter_id)
);

CREATE INDEX IF NOT EXISTS idx_consultation_ratings_created
ON consultation_ratings(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_consultation_ratings_consultation
ON consultation_ratings(consultation_id);
