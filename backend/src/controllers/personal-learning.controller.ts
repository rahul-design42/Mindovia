import { Request, Response } from 'express';
import LearningActivityService from '../services/learning-activity.service';
import RecommendationService from '../services/recommendation.service';
import PracticeService from '../services/practice.service';
import RevisionService from '../services/revision.service';

export const getOverview = async (req: Request, res: Response) => {
  try {
    const userId = req.user.id || req.user._id;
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
    console.error('Error in getOverview:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const getPracticeDashboard = async (req: Request, res: Response) => {
  try {
    const userId = req.user.id || req.user._id;
    const data = await PracticeService.getPracticeDashboard(userId);
    res.json({ success: true, data });
  } catch (error: any) {
    console.error('Error in getPracticeDashboard:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const startPracticeSession = async (req: Request, res: Response) => {
  try {
    const { type, count, filters } = req.body;
    const userId = req.user.id || req.user._id;
    const data = await PracticeService.generatePracticeSession(userId, type, count, filters);
    res.json({ success: true, data });
  } catch (error: any) {
    console.error('Error in startPracticeSession:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const getRevisionDashboard = async (req: Request, res: Response) => {
  try {
    const userId = req.user.id || req.user._id;
    const data = await RevisionService.getRevisionDashboard(userId);
    res.json({ success: true, data });
  } catch (error: any) {
    console.error('Error in getRevisionDashboard:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};

export const getProgressAnalytics = async (req: Request, res: Response) => {
  try {
    const userId = req.user.id || req.user._id;
    const data = await LearningActivityService.getProgressAnalytics(userId);
    res.json({ success: true, data });
  } catch (error: any) {
    console.error('Error in getProgressAnalytics:', error);
    res.status(500).json({ success: false, message: error.message || 'Server error' });
  }
};
