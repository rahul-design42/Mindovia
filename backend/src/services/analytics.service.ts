import Analytics from '../models/Analytics';

export const calculateAnalytics = async (userId: string) => {
  return await Analytics.findOne({ user: userId });
};
