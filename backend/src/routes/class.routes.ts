import { Router } from 'express';
import * as classController from '../controllers/class.controller';
import { authenticate } from '../middlewares/auth.middleware';

const router = Router();
router.use(authenticate);

router.post('/', classController.createClass);
router.get('/', classController.getClasses);
router.get('/:id', classController.getClassById);
router.patch('/:id', classController.updateClass);
router.put('/:id/timetable', classController.updateTimetable);
router.put('/:id/students', classController.setStudents);
router.post('/:id/guest-students', classController.addGuestStudent);
router.delete('/:id/guest-students/:guestId', classController.removeGuestStudent);
router.delete('/:id', classController.deleteClass);
router.post('/:id/code', classController.newCode);
router.post('/:id/join', classController.joinClass);
router.delete('/:id/join', classController.leaveClass);
router.post('/:id/subjects', classController.addSubject);
router.patch('/:id/subjects/:subjectId', classController.updateSubject);
router.put('/:id/subjects/:subjectId/students', classController.setSubjectStudents);
router.put('/:id/subjects/:subjectId/attendance-delegates', classController.setAttendanceDelegates);
router.delete('/:id/subjects/:subjectId', classController.removeSubject);

export default router;
