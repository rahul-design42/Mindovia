import { Request, Response } from 'express';
import LearningActivityService from '../services/learning-activity.service';
import RecommendationService from '../services/recommendation.service';
import PracticeService from '../services/practice.service';
import RevisionService from '../services/revision.service';

export const getOverview = async (req: Request, res: Response) => {
  try {
    const userId = req.user.id;
    const stats = await LearningActivityService.getDashboardStats(userId);
    const recommendations = await RecommendationService.generateRecommendations(userId);
    const hour = new Date().getHours();
    let greeting = 'Good Evening';
    if (hour < 12) greeting = 'Good Morning';
    else if (hour < 17) greeting = 'Good Afternoon';

    res.json({
      success: true,
      data: { user: { name: req.user.displayName || req.user.name || 'Student', greeting }, stats, recommendations }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getPracticeDashboard = async (req: Request, res: Response) => {
  try {
    const data = await PracticeService.getPracticeDashboard(req.user.id);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const startPracticeSession = async (req: Request, res: Response) => {
  try {
    const { type, count, filters } = req.body;
    const data = await PracticeService.generatePracticeSession(req.user.id, type, count, filters);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getRevisionDashboard = async (req: Request, res: Response) => {
  try {
    const data = await RevisionService.getRevisionDashboard(req.user.id);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const getProgressAnalytics = async (req: Request, res: Response) => {
  try {
    const data = await LearningActivityService.getProgressAnalytics(req.user.id);
    res.json({ success: true, data });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
