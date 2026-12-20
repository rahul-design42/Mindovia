import { Router } from 'express';
import * as teaching from '../controllers/teaching.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { uploadFile } from '../utils/cloudinary';

/** A class's library (`/materials`) and homework (`/homework`). */
export const materialRoutes = Router();
materialRoutes.use(authenticate);
materialRoutes.get('/', teaching.listMaterials);
materialRoutes.post('/', uploadFile.single('file'), teaching.addMaterial);
materialRoutes.get('/:id', teaching.getMaterial);
materialRoutes.delete('/:id', teaching.removeMaterial);

export const homeworkRoutes = Router();
homeworkRoutes.use(authenticate);
homeworkRoutes.get('/', teaching.listHomework);
homeworkRoutes.post('/', uploadFile.single('file'), teaching.addHomework);
homeworkRoutes.get('/:id', teaching.getHomework);
homeworkRoutes.patch('/:id', uploadFile.single('file'), teaching.updateHomework);
homeworkRoutes.delete('/:id', teaching.removeHomework);
homeworkRoutes.put('/:id/submission', uploadFile.array('files', 3), teaching.handIn);
homeworkRoutes.get('/:id/submissions/:studentId', teaching.getSubmission);
homeworkRoutes.put('/:id/submissions/:studentId/check', teaching.check);
