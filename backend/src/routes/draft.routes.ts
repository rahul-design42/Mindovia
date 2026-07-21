import express from 'express';
import { createDraft, getMyDrafts, getDraft, updateDraft, deleteDraft, publishDraft } from '../modules/exam/controllers/draft.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = express.Router();

router.use(authenticate);

router.post('/', createDraft);
router.get('/', getMyDrafts);
router.get('/:id', getDraft);
router.put('/:id', updateDraft);
router.delete('/:id', deleteDraft);
router.post('/:id/publish', publishDraft);

export default router;
