import { Request, Response } from 'express';
import Exam from '../modules/exam/models/Exam';
import Section from '../modules/exam/models/Section';
import Subsection from '../modules/exam/models/Subsection';
import Question from '../modules/exam/models/Question';
import ImportHistory from '../models/ImportHistory';
import asyncHandler from '../utils/asyncHandler';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';
import mongoose from 'mongoose';

// Utility function to validate exam JSON structure
const validateExamJSON = (data: any) => {
    const errors: string[] = [];
    
    if (!data.schemaVersion) errors.push("Missing schemaVersion.");
    if (!data.exam) errors.push("Missing exam object.");
    else {
        if (!data.exam.title) errors.push("Missing exam.title.");
        if (!data.exam.durationMinutes) errors.push("Missing exam.durationMinutes.");
    }
    
    if (!Array.isArray(data.sections) || data.sections.length === 0) {
        errors.push("Exam must contain at least one section.");
    } else {
        const validateQuestion = (q: any, qIdx: number, sec: any, label: string) => {
            if (!q.questionId) errors.push(`Question at index ${qIdx} in ${label} missing questionId.`);
            if (!q.questionText) errors.push(`Question '${q.questionId || qIdx}' missing questionText.`);
            if (q.marks === undefined) errors.push(`Question '${q.questionId || qIdx}' missing marks.`);

            if ((q.questionType && q.questionType === 'mcq') || (!q.questionType && sec.questionType === 'mcq')) {
                if (!q.correctAnswer) errors.push(`MCQ Question '${q.questionId || qIdx}' missing correctAnswer.`);
                if (!q.options || Object.keys(q.options).length < 2) errors.push(`MCQ Question '${q.questionId || qIdx}' must have at least 2 options.`);
            }
        };

        data.sections.forEach((sec: any, sIdx: number) => {
            if (!sec.sectionId) errors.push(`Section at index ${sIdx} missing sectionId.`);
            if (!sec.title) errors.push(`Section '${sec.sectionId || sIdx}' missing title.`);
            if (!sec.questionType) errors.push(`Section '${sec.sectionId || sIdx}' missing questionType.`);

            const hasQuestions = sec.questions !== undefined;
            const hasSubsections = sec.subsections !== undefined;

            if (!hasQuestions && !hasSubsections) {
                errors.push(`Section '${sec.sectionId || sIdx}' must have either a questions array or a subsections array.`);
                return;
            }

            if (hasQuestions) {
                if (!Array.isArray(sec.questions)) {
                    errors.push(`Section '${sec.sectionId || sIdx}' questions must be an array.`);
                } else {
                    sec.questions.forEach((q: any, qIdx: number) => validateQuestion(q, qIdx, sec, `section '${sec.sectionId}'`));
                }
            }

            if (hasSubsections) {
                if (!Array.isArray(sec.subsections)) {
                    errors.push(`Section '${sec.sectionId || sIdx}' subsections must be an array.`);
                } else {
                    sec.subsections.forEach((sub: any, subIdx: number) => {
                        if (!sub.title) errors.push(`Subsection at index ${subIdx} in section '${sec.sectionId}' missing title.`);
                        if (!Array.isArray(sub.questions)) {
                            errors.push(`Subsection '${sub.title || subIdx}' in section '${sec.sectionId}' missing questions array.`);
                        } else {
                            sub.questions.forEach((q: any, qIdx: number) => validateQuestion(q, qIdx, sub.questionType ? sub : sec, `subsection '${sub.title || subIdx}' of section '${sec.sectionId}'`));
                        }
                    });
                }
            }
        });
    }
    
    return errors;
};

export const previewExamImport = asyncHandler(async (req: Request, res: Response) => {
    const { jsonData } = req.body;
    if (!jsonData) throw new ApiError(400, "JSON data is required.");

    let parsedData;
    try {
        parsedData = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
    } catch (e) {
        throw new ApiError(400, "Invalid JSON format.");
    }

    const validationErrors = validateExamJSON(parsedData);
    
    if (validationErrors.length > 0) {
        return res.status(400).json(new ApiResponse(400, { errors: validationErrors }, "Validation failed."));
    }

    let calculatedTotalQuestions = 0;
    let calculatedTotalMarks = 0;
    parsedData.sections.forEach((sec: any) => {
        if (sec.questions) {
            sec.questions.forEach((q: any) => {
                calculatedTotalQuestions++;
                calculatedTotalMarks += (q.marks || 0);
            });
        }
        if (sec.subsections) {
            sec.subsections.forEach((sub: any) => {
                if (sub.questions) {
                    sub.questions.forEach((q: any) => {
                        calculatedTotalQuestions++;
                        calculatedTotalMarks += (q.marks || 0);
                    });
                }
            });
        }
    });
    parsedData.exam.totalQuestions = calculatedTotalQuestions;
    parsedData.exam.totalMarks = calculatedTotalMarks;

    // Generate preview summary
    const preview = {
        title: parsedData.exam.title,
        durationMinutes: parsedData.exam.durationMinutes,
        totalMarks: parsedData.exam.totalMarks,
        totalQuestions: parsedData.exam.totalQuestions,
        sectionsCount: parsedData.sections.length,
        sections: parsedData.sections.map((s: any) => ({
            title: s.title,
            questionCount: (s.questions?.length || 0) + (s.subsections?.reduce((sum: number, sub: any) => sum + (sub.questions?.length || 0), 0) || 0)
        }))
    };

    res.status(200).json(new ApiResponse(200, preview, "JSON validated successfully. Ready for import."));
});

export const importExam = asyncHandler(async (req: Request, res: Response) => {
    const { jsonData } = req.body;
    if (!jsonData) throw new ApiError(400, "JSON data is required.");

    let parsedData;
    try {
        parsedData = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
    } catch (e) {
        throw new ApiError(400, "Invalid JSON format.");
    }

    const validationErrors = validateExamJSON(parsedData);
    if (validationErrors.length > 0) {
        throw new ApiError(400, `Validation failed: ${validationErrors.join(' | ')}`);
    }

    let calculatedTotalQuestions = 0;
    let calculatedTotalMarks = 0;
    parsedData.sections.forEach((sec: any) => {
        if (sec.questions) {
            sec.questions.forEach((q: any) => {
                calculatedTotalQuestions++;
                calculatedTotalMarks += (q.marks || 0);
            });
        }
        if (sec.subsections) {
            sec.subsections.forEach((sub: any) => {
                if (sub.questions) {
                    sub.questions.forEach((q: any) => {
                        calculatedTotalQuestions++;
                        calculatedTotalMarks += (q.marks || 0);
                    });
                }
            });
        }
    });
    parsedData.exam.totalQuestions = calculatedTotalQuestions;
    parsedData.exam.totalMarks = calculatedTotalMarks;

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // 1. Create Exam
        const examObj = parsedData.exam;
        const exam = new Exam({
            title: examObj.title,
            description: examObj.description,
            examType: examObj.examType || 'Unknown',
            paperType: examObj.paperType,
            year: examObj.year,
            durationMinutes: examObj.durationMinutes,
            totalMarks: examObj.totalMarks,
            totalQuestions: examObj.totalQuestions,
            language: examObj.language || 'english',
            instructions: examObj.instructions || [],
            status: 'published',
            visibility: examObj.visibility || 'public',
            institutionId: examObj.institutionId || undefined,
            ownerId: req.user?._id || undefined,
            scheduledAt: examObj.scheduledAt || undefined,
            randomization: examObj.randomization || { sectionOrder: 'fixed', questionOrder: 'fixed' }
        });
        
        // Auto-compute publishSettings if scheduled
        if (examObj.scheduledAt) {
            const startAt = new Date(examObj.scheduledAt);
            const durationMinutes = examObj.durationMinutes || 180;
            const endAt = new Date(startAt.getTime() + durationMinutes * 60000);
            
            exam.publishSettings = {
                startAt,
                durationMinutes,
                endAt,
                timezone: "Asia/Kolkata",
                lateEntryAllowed: examObj.lateEntryAllowed || false,
                lateEntryBufferMinutes: examObj.lateEntryBufferMinutes || 0,
                resultVisibility: examObj.resultVisibility || 'IMMEDIATE',
                hideRank: examObj.hideRank || false
            };
        }

        await exam.save({ session });

        // 2. Create Sections and Questions recursively
        const processSection = async (secObj: any, order: number = 0) => {
            const section = new Section({
                examId: exam._id,
                sectionId: secObj.sectionId,
                title: secObj.title,
                description: secObj.description,
                questionType: secObj.questionType,
                negativeMarks: secObj.negativeMarks || 0,
                attemptRule: secObj.attemptRule || 'ALL',
                attemptCount: secObj.attemptCount,
                instructions: secObj.instructions || [],
                order: order
            });
            await section.save({ session });

            if (secObj.questions && secObj.questions.length > 0) {
                const questionDocs = secObj.questions.map((q: any, qIdx: number) => ({
                    examId: exam._id,
                    sectionId: section._id,
                    order: qIdx,
                    questionId: q.questionId,
                    questionNumber: q.questionNumber || 0,
                    questionType: q.questionType || secObj.questionType,
                    examType: exam.examType,
                    paperType: exam.paperType || 'Unknown',
                    year: exam.year || new Date().getFullYear(),
                    subject: q.subject || 'Unclassified',
                    topic: q.topic,
                    difficulty: q.difficulty || 'medium',
                    questionText: q.questionText,
                    options: q.options,
                    correctAnswer: q.correctAnswer,
                    explanation: q.explanation,
                    wordLimit: q.wordLimit,
                    expectedKeywords: q.expectedKeywords || [],
                    modelAnswer: q.modelAnswer,
                    evaluationType: q.evaluationType || 'AUTO',
                    supportsImage: q.supportsImage || false,
                    marks: q.marks || 0,
                    negativeMarks: q.negativeMarks || 0,
                    status: 'published'
                }));
                await Question.insertMany(questionDocs, { session });
            }

            if (secObj.subsections && secObj.subsections.length > 0) {
                for (let i = 0; i < secObj.subsections.length; i++) {
                    const subObj = secObj.subsections[i];
                    const subsection = new Subsection({
                        sectionId: section._id,
                        title: subObj.title,
                        description: subObj.description,
                        order: i,
                        questionType: subObj.questionType,
                        negativeMarks: subObj.negativeMarks || 0
                    });
                    await subsection.save({ session });
                    
                    if (subObj.questions && subObj.questions.length > 0) {
                        const questionDocs = subObj.questions.map((q: any, qIdx: number) => ({
                            examId: exam._id,
                            sectionId: section._id,
                            subsectionId: subsection._id,
                            order: qIdx,
                            questionId: q.questionId,
                            questionNumber: q.questionNumber || 0,
                            questionType: q.questionType || subObj.questionType,
                            examType: exam.examType,
                            paperType: exam.paperType || 'Unknown',
                            year: exam.year || new Date().getFullYear(),
                            subject: q.subject || 'Unclassified',
                            topic: q.topic,
                            difficulty: q.difficulty || 'medium',
                            questionText: q.questionText,
                            options: q.options,
                            correctAnswer: q.correctAnswer,
                            explanation: q.explanation,
                            wordLimit: q.wordLimit,
                            expectedKeywords: q.expectedKeywords || [],
                            modelAnswer: q.modelAnswer,
                            evaluationType: q.evaluationType || 'AUTO',
                            supportsImage: q.supportsImage || false,
                            marks: q.marks || 0,
                            negativeMarks: q.negativeMarks || 0,
                            status: 'published'
                        }));
                        await Question.insertMany(questionDocs, { session });
                    }
                }
            }
        };

        for (let i = 0; i < parsedData.sections.length; i++) {
            await processSection(parsedData.sections[i], i);
        }

        // 3. Record Import History
        await ImportHistory.create([{
            importedBy: (req as any).user._id,
            examId: exam._id,
            schemaVersion: parsedData.schemaVersion,
            status: 'success'
        }], { session });

        await session.commitTransaction();
        session.endSession();

        res.status(201).json(new ApiResponse(201, { examId: exam._id }, "Exam imported successfully."));

    } catch (error: any) {
        await session.abortTransaction();
        session.endSession();
        
        // Log failure
        await ImportHistory.create({
            importedBy: (req as any).user._id,
            schemaVersion: parsedData.schemaVersion,
            status: 'failed',
            errorLog: error.message
        }).catch(console.error);

        throw new ApiError(500, `Import transaction failed: ${error.message}`);
    }
});
