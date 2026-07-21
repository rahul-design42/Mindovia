export const chatWithAi = async (message: string, userId: string) => {
    // Mocked logic for AI chat
    return { reply: 'This is a mock AI response to: ' + message };
};

export const generateStrategy = async (userId: string) => {
    // Mocked logic for strategy generation
    return { strategy: 'Focus on your weak subjects first. Practice consistently.' };
};

export const getRecommendations = async (userId: string) => {
    // Mocked logic for course recommendations
    return [{ courseId: '123', title: 'Advanced Math' }];
};
