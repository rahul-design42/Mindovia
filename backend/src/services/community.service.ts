import CommunityPost from '../models/CommunityPost';

export const fetchPosts = async () => {
  return await CommunityPost.find().populate('author', 'name avatar').sort({ createdAt: -1 });
};
