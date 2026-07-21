import EducatorProfile from '../models/EducatorProfile';
import ApiError from '../utils/ApiError';

export class EducatorProfileService {
  static async getProfileByUserId(userId: string) {
    const profile = await EducatorProfile.findOne({ userId }).populate('userId', 'name displayName avatar preferences username email');
    return profile;
  }

  static async getProfileById(profileId: string) {
    const profile = await EducatorProfile.findById(profileId).populate('userId', 'name displayName avatar preferences username email');
    if (!profile) {
      throw new ApiError(404, 'Educator profile not found');
    }
    return profile;
  }

  static async upsertProfile(userId: string, data: any) {
    let profile = await EducatorProfile.findOne({ userId });
    
    if (profile) {
      // Update existing
      profile = await EducatorProfile.findOneAndUpdate(
        { userId },
        { $set: data },
        { new: true, runValidators: true }
      );
    } else {
      // Create new
      profile = new EducatorProfile({
        ...data,
        userId
      });
      await profile.save();
    }
    
    return profile;
  }

  static async deleteProfile(userId: string) {
    const profile = await EducatorProfile.findOneAndDelete({ userId });
    if (!profile) {
      throw new ApiError(404, 'Educator profile not found');
    }
    return true;
  }
}
