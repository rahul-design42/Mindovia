import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { uploadPdfMiddleware, uploadAndValidate, cancelUploadSession, analyzePdfStructure, extractTextPhase3, cleanTextPhase4, detectBoundariesPhase6, parseQuestionsPhase7, validatePhase10, commitPhase11 } from '../modules/exam/controllers/examParser.controller';

const router = Router();

// PHASE 1: PDF Upload Infrastructure
// Objective: Only upload, validate, check duplicates, and store securely.
router.post('/upload', authenticate, uploadPdfMiddleware, uploadAndValidate);
router.post('/cancel/:sessionId', authenticate, cancelUploadSession);

// PHASE 2: PDF Analysis
// Objective: Detect pages, encryption, and determine if Scanned vs Digital.
router.post('/analyze-pdf/:sessionId', authenticate, analyzePdfStructure);

// PHASE 3: Text Extraction Engine
// Objective: Safely extract raw text page-by-page.
router.post('/extract-text/:sessionId', authenticate, extractTextPhase3);

// PHASE 4: Text Cleaning
// Objective: Normalize the extracted text and remove garbage strings.
router.post('/clean-text/:sessionId', authenticate, cleanTextPhase4);



// PHASE 6: Question Boundary Detection
// Objective: Isolate where a question starts and ends using Regex and heuristics.
router.post('/detect-boundaries/:sessionId', authenticate, detectBoundariesPhase6);

// PHASE 7: Sub-Component Parsing
// Objective: Deconstruct a single question block into logical components (question, options, answer).
router.post('/parse-questions/:sessionId', authenticate, parseQuestionsPhase7);



// PHASE 10: Validation Engine
// Objective: Run automated sanity checks to flag errors and warnings before final editor review.
router.post('/validate/:sessionId', authenticate, validatePhase10);

// PHASE 11: Editor Handoff
// Objective: Commit the JSON to the main Exam and Question collections and redirect to Editor.
router.post('/commit/:sessionId', authenticate, commitPhase11);

// Note: Phase 12 is handled entirely by the frontend router.

export default router;
