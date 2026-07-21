import Course from '../models/Course';
import ApiError from '../utils/ApiError';

export const getAllCourses = async () => await Course.find();
export const getCourseById = async (id: string) => {
    const course = await Course.findById(id);
    if (!course) throw new ApiError(404, 'Course not found');
    return course;
};
export const createCourse = async (data: any) => await Course.create(data);
export const updateCourse = async (id: string, data: any) => {
    const course = await Course.findByIdAndUpdate(id, data, { new: true });
    if (!course) throw new ApiError(404, 'Course not found');
    return course;
};
export const deleteCourse = async (id: string) => {
    const course = await Course.findByIdAndDelete(id);
    if (!course) throw new ApiError(404, 'Course not found');
    return true;
};
