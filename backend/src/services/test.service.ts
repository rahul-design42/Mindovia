import Test from '../models/Test';
import ApiError from '../utils/ApiError';

export const getAllTests = async () => await Test.find();
export const getTestById = async (id: string) => {
    const test = await Test.findById(id);
    if (!test) throw new ApiError(404, 'Test not found');
    return test;
};
export const createTest = async (data: any) => await Test.create(data);
export const updateTest = async (id: string, data: any) => {
    const test = await Test.findByIdAndUpdate(id, data, { new: true });
    if (!test) throw new ApiError(404, 'Test not found');
    return test;
};
export const deleteTest = async (id: string) => {
    const test = await Test.findByIdAndDelete(id);
    if (!test) throw new ApiError(404, 'Test not found');
    return true;
};

export const startTest = async (id: string, userId: string) => {
    const test = await getTestById(id);
    return { testId: test._id, startTime: new Date() };
};

export const submitTest = async (id: string, userId: string, answers: any) => {
    // This old route never marked answers. Exams are marked by the exam engine in modules/exam.
    throw new ApiError(501, 'This test cannot be marked here');
};
