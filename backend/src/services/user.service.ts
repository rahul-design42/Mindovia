import User from '../models/User';
import ApiError from '../utils/ApiError';

export const getUserProfile = async (id: string) => {
  const user = await User.findById(id).select('-password');
  if (!user) throw new ApiError(404, 'User not found');
  return user;
};
