import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const parseExamTextWithAI = async (text: string, retries = 5, delayMs = 3000): Promise<any> => {
  try {
    // Truncate the text to prevent hitting context limits on fallback models (like gemini-pro which has 32k).
    // 100,000 characters is roughly 25,000 tokens, which easily fits within the limits.
    const safeText = text.length > 100000 ? text.slice(0, 100000) : text;

    const response = await ai.models.generateContent({
        model: 'gemini-flash-latest',
        contents: `You are an expert exam parser. Your task is to extract all questions from the provided raw text.
The text is from a PDF of an exam paper. It may contain headers, footers, page numbers, and instructions, which you must ignore.
Identify each question, its type, the options (if MCQ), the correct answer (if provided), and any explanation or solution (if provided).
    
Raw Text:
${safeText}`,
        config: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            responseSchema: {
                type: Type.ARRAY,
                description: "A list of questions extracted from the exam text.",
                items: {
                    type: Type.OBJECT,
                    properties: {
                        questionNumber: { type: Type.INTEGER, description: "The sequential number of the question." },
                        questionText: { type: Type.STRING, description: "The full text of the question, preserving all details." },
                        questionType: { type: Type.STRING, enum: ["SINGLE_CORRECT", "MULTIPLE_CORRECT", "DESCRIPTIVE"], description: "The type of question. Use SINGLE_CORRECT for standard MCQs, MULTIPLE_CORRECT for MCQs with multiple answers, and DESCRIPTIVE for subjective/open-ended questions." },
                        options: {
                            type: Type.OBJECT,
                            description: "The options for the question, if it is an MCQ.",
                            properties: {
                                A: { type: Type.STRING },
                                B: { type: Type.STRING },
                                C: { type: Type.STRING },
                                D: { type: Type.STRING }
                            }
                        },
                        correctAnswer: { type: Type.STRING, description: "The correct answer to the question (e.g., 'A', 'A,B', or text for descriptive), if available in the text." },
                        explanation: { type: Type.STRING, description: "The explanation or solution for the question, if available." },
                        confidenceScore: { type: Type.NUMBER, description: "A confidence score between 0.0 and 1.0 indicating how confident you are in the accuracy of this extraction." }
                    },
                    required: ["questionNumber", "questionText", "questionType", "confidenceScore"]
                }
            }
        }
    });

    if (!response.text) {
        throw new Error('LLM failed to return a response.');
    }
    
    const parsedData = JSON.parse(response.text);
    return parsedData;
  } catch (error: any) {
    let errorString = '';
    try {
        errorString = error?.message || error?.toString() || JSON.stringify(error);
    } catch(e) {
        errorString = 'unknown error';
    }
    
    if (retries > 0 && (errorString.includes('503') || errorString.toLowerCase().includes('high demand') || errorString.includes('429') || errorString.toLowerCase().includes('unavailable'))) {
       console.log(`Gemini API high demand. Retrying in ${delayMs}ms... (${retries} retries left)`);
       await new Promise(resolve => setTimeout(resolve, delayMs));
       return parseExamTextWithAI(text, retries - 1, delayMs * 2);
    }
    console.error('Gemini Service Error:', error);
    throw error;
  }
};

export const assignSubjectsWithAI = async (questions: string[], retries = 3, delayMs = 2000): Promise<string[]> => {
    try {
        const payload = questions.map((q, i) => `Q${i}: ${q}`).join('\n\n');
        
        const response = await ai.models.generateContent({
            model: 'gemini-flash-latest',
            contents: `You are an expert exam analyzer. I will provide you with a list of questions from a competitive exam.
Assign exactly one subject category to each question from this list: Mathematics, Physics, Chemistry, Biology, Logical Reasoning, General Knowledge, English, or Unknown.
Respond strictly with a JSON array of strings in the exact same order as the questions.

Questions:
${payload}`,
            config: {
                temperature: 0.1,
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.ARRAY,
                    description: "An array of subject categories matching the order of the questions.",
                    items: {
                        type: Type.STRING,
                        enum: ["Mathematics", "Physics", "Chemistry", "Biology", "Logical Reasoning", "General Knowledge", "English", "Unknown"]
                    }
                }
            }
        });

        if (!response.text) {
            throw new Error('LLM failed to return a response.');
        }

        const subjects: string[] = JSON.parse(response.text);
        
        // Safety check to ensure length matches
        if (subjects.length !== questions.length) {
            console.warn(`Mismatch in AI subject assignment. Expected ${questions.length}, got ${subjects.length}`);
            // Pad array with Unknown if necessary
            while (subjects.length < questions.length) subjects.push("Unknown");
        }

        return subjects.slice(0, questions.length);

    } catch (error: any) {
        let errorString = '';
        try {
            errorString = error?.message || error?.toString() || JSON.stringify(error);
        } catch(e) {
            errorString = 'unknown error';
        }
        
        if (retries > 0 && (errorString.includes('503') || errorString.toLowerCase().includes('high demand') || errorString.includes('429') || errorString.toLowerCase().includes('unavailable'))) {
           console.log(`Gemini API high demand during Subject Assignment. Retrying in ${delayMs}ms... (${retries} retries left)`);
           await new Promise(resolve => setTimeout(resolve, delayMs));
           return assignSubjectsWithAI(questions, retries - 1, delayMs * 2);
        }
        console.error('Gemini Subject Assignment Error:', error);
        throw error;
    }
};
