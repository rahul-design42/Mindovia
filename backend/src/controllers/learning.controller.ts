import { Request, Response } from 'express';
import Institution from '../models/Institution';
import Class from '../models/Class';
import User from '../models/User';
import Subject from '../models/Subject';
import Resource from '../models/Resource';
import mongoose from 'mongoose';
import InstitutionMember from '../models/InstitutionMember';
import { institutionFor } from '../utils/membership';

export const getLearningSpaces = async (req: Request, res: Response) => {
  try {
    const user = req.user as any;
    if (!user) return res.status(401).json({ message: 'Unauthorized' });

    let institutions: any[] = [];
    const personalSpace = {
      _id: 'personal',
      name: 'Personal Learning',
      type: 'Personal',
      description: 'Your private workspace for self-study and practice.',
      logo: null
    };

    if (user.globalRole === 'Platform Admin') {
      institutions = (await Institution.find()).map((i: any) => institutionFor(i));
    } else {
      const memberships = await InstitutionMember.find({ userId: user._id, status: 'Active' }).populate('institutionId');
      
      // Also map memberships to append the user's specific role for that institution
      institutions = memberships
        .filter(m => m.institutionId !== null)
        .map(m => ({ ...institutionFor(m.institutionId, m.role), myRole: m.role }));
    }

    res.json({
      success: true,
      data: [personalSpace, ...institutions]
    });
  } catch (error: any) {
    console.error('Error fetching learning spaces:', error);
    res.status(500).json({ success: false, message: 'Server error fetching learning spaces' });
  }
};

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

    // Get statistics
    const studentsCount = await InstitutionMember.countDocuments({ institutionId: id, role: 'Student', status: 'Active' });
    const teachersCount = await InstitutionMember.countDocuments({ institutionId: id, role: 'Teacher', status: 'Active' });
    const classesCount = await Class.countDocuments({ institutionId: id });
    const subjectsCount = await Subject.countDocuments({ institutionId: id });
    const resourcesCount = await Resource.countDocuments({ institutionId: id });

    res.json({
      success: true,
      data: {
        ...institutionFor(institution, member?.role),
        myRole: member?.role ?? null,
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

import ExamResult from '../modules/exam/models/ExamResult';

export const getPersonalStats = async (req: Request, res: Response) => {
  try {
    const userId = req.user.id;
    const results = await ExamResult.find({ userId, published: true });
    
    let totalScore = 0;
    let maxPossibleScore = 0; // In reality this requires the exam, but approximating based on results for now
    let totalTimeTakenSeconds = 0;
    
    results.forEach(r => {
      totalScore += r.totalScore;
      maxPossibleScore += (r.correctCount + r.incorrectCount + r.skippedCount); // Simplification, max score usually 1 per q
      totalTimeTakenSeconds += r.timeTakenSeconds || 0;
    });

    const averageScore = maxPossibleScore > 0 ? Math.round((totalScore / maxPossibleScore) * 100) : 0;
    const hoursStudied = Math.round(totalTimeTakenSeconds / 3600);

    res.json({
      success: true,
      data: {
        testsAttempted: results.length,
        averageScore,
        hoursStudied
      }
    });
  } catch (error: any) {
    console.error('Error fetching personal stats:', error);
    res.status(500).json({ success: false, message: 'Server error fetching personal stats' });
  }
};
