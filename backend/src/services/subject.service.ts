import Subject from '../models/Subject';

export const fetchSubjects = async () => {
  return await Subject.find();
};
