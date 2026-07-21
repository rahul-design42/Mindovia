import { Request, Response } from 'express';
import Paper from '../models/Paper';
import PaperText from '../models/PaperText';
import Question from '../modules/exam/models/Question';
import { extractTextFromPdfUrl } from '../services/pdf.service';
import { extractQuestionsFromText } from '../services/questionExtractor.service';
import asyncHandler from '../utils/asyncHandler';
import ApiError from '../utils/ApiError';
import ApiResponse from '../utils/ApiResponse';

export const uploadAndParsePaper = asyncHandler(async (req: Request, res: Response) => {
    const file = req.file;
    if (!file) throw new ApiError(400, 'PDF file is required');

    const { title, year, examType, paperType } = req.body;
    if (!title || !year || !examType || !paperType) throw new ApiError(400, 'All fields are required');

    // 1. Cloudinary URL from Multer
    const pdfUrl = file.path;

    // 2. Create Paper Record
    const paper = await Paper.create({
        title,
        year,
        examType,
        paperType,
        pdfUrl,
        uploadedBy: (req as any).user.id,
        uploadStatus: 'processing'
    });

    // 3. Extract Raw Text
    let rawText = '';
    try {
        rawText = await extractTextFromPdfUrl(pdfUrl);
        await PaperText.create({ paperId: paper._id, extractedText: rawText });
    } catch (e: any) {
        console.error('PDF Extraction Error:', e);
        paper.uploadStatus = 'failed';
        await paper.save();
        throw new ApiError(500, `Failed to extract text from PDF: ${e.message}`);
    }

    // 4. Extract Questions
    try {
        const extracted = extractQuestionsFromText(rawText);
        
        const questionDocs = extracted.map(q => ({
            paperId: paper._id,
            examType,
            paperType,
            year,
            subject: 'Unclassified', // default
            questionText: q.questionText,
            options: q.options,
            confidenceScore: q.confidenceScore,
            status: q.confidenceScore >= 0.8 ? 'pending_review' : 'draft', // Requires review
            marks: 2,
            negativeMarks: 0.66
        }));

        if (questionDocs.length > 0) {
            await Question.insertMany(questionDocs);
        }

        paper.uploadStatus = 'completed';
        await paper.save();

        res.status(201).json(new ApiResponse(201, { paper, extractedCount: questionDocs.length }, 'Paper uploaded and parsed successfully'));
    } catch (e: any) {
        console.error('Question Extraction Error:', e);
        paper.uploadStatus = 'failed';
        await paper.save();
        throw new ApiError(500, `Failed to extract questions: ${e.message}`);
    }
});
