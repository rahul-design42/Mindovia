import { Request, Response } from 'express';
import Institution from '../models/Institution';
import Class from '../models/Class';
import User from '../models/User';
import Subject from '../models/Subject';
import Resource from '../models/Resource';
import InstitutionMember from '../models/InstitutionMember';
import { institutionFor, ALL, SHUT, permissionsOf, titleOf } from '../utils/membership';
import InstitutionJoinRequest from '../models/InstitutionJoinRequest';
import { MembershipApprovalService } from '../services/membership-approval.service';
import { AttendanceService } from '../services/attendance.service';
import { FeesService } from '../services/fees.service';
import { homeworkCounts } from './teaching.controller';

export const getLearningSpaceDetails = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (id === 'personal') {
      return res.json({
        success: true,
        data: {
          _id: 'personal',
          name: 'Personal Learning',
          type: 'Personal',
          description: 'Your private workspace for self-study and practice.'
        }
      });
    }

    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Learning space not found' });
    }

    const member = await InstitutionMember.findOne({ institutionId: id, userId: req.user.id, status: 'Active' });
    if (!member && req.user.globalRole !== 'Platform Admin') {
      return res.status(403).json({ success: false, message: 'Only members can see this' });
    }

    const permissions = member ? permissionsOf(institution, member) : ALL;

    // Get statistics
    const studentsCount = await InstitutionMember.countDocuments({ institutionId: id, role: 'Student', status: 'Active' });
    // Everyone who is staff counts as a teacher, as on the People page; the institution's own account is not a person.
    const staffIds = await InstitutionMember.find({ institutionId: id, role: { $ne: 'Student' }, status: 'Active' }).distinct('userId');
    const teachersCount = await User.countDocuments({ _id: { $in: staffIds }, globalRole: { $ne: 'Institution Admin' } });
    const classesCount = await Class.countDocuments({ institutionId: id });
    const subjectsCount = await Subject.countDocuments({ institutionId: id });
    const resourcesCount = await Resource.countDocuments({ institutionId: id });

    res.json({
      success: true,
      data: {
        ...institutionFor(institution, permissions),
        myRole: member?.role ?? null,
        myTitle: member ? titleOf(institution, member) : null,
        myPermissions: permissions,
        // For those who answer them: how many join requests are waiting.
        ...(SHUT.includes(institution.status) ? {} : {
          ...(await homeworkCounts(id, req.user.id, member?.role)),
          ...(await AttendanceService.tile(institution, member, req.user.id, permissions)),
          ...(await FeesService.tile(institution._id, member, req.user.id, permissions))
        }),
        waiting: !SHUT.includes(institution.status) && permissions.includes('requests') ? await InstitutionJoinRequest.countDocuments(MembershipApprovalService.needsAnswer(id)) : 0,
        stats: {
          students: studentsCount,
          teachers: teachersCount,
          classes: classesCount,
          subjects: subjectsCount,
          resources: resourcesCount
        }
      }
    });
  } catch (error: any) {
    console.error('Error fetching learning space details:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

