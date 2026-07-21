import CurrentAffair from '../models/CurrentAffair';

export const fetchCurrentAffairs = async () => {
  return await CurrentAffair.find().sort({ publishedAt: -1 });
};
