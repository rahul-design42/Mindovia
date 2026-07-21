import StudyPlan from '../models/StudyPlan';

export const fetchPlanner = async (userId: string) => {
  return await StudyPlan.find({ user: userId });
};
