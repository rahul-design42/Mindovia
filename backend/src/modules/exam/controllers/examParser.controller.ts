import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import ImportSession from '../models/ImportSession';
import ExamDraft from '../models/ExamDraft';
import { PDFParse } from 'pdf-parse';

// Phase 1: Local Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../../../../tmp/pdf-uploads');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname.replace(/\s+/g, '_'));
  }
});

// Phase 1: Upload Validation
export const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed.'));
    }
  }
});

export const uploadPdfMiddleware = (req: Request, res: Response, next: any) => {
  const uploader = upload.single('pdf');
  uploader(req, res, (err) => {
    if (err instanceof multer.MulterError) {
       return res.status(400).json({ success: false, message: `Upload error: ${err.message}` });
    } else if (err) {
       return res.status(400).json({ success: false, message: err.message });
    }
    next();
  });
};

export const uploadAndValidate = async (req: Request, res: Response) => {
  try {
    if (!req.file || req.file.size === 0) {
      return res.status(400).json({ success: false, message: 'Upload failed: Empty or missing file.' });
    }

    const { title, examType, durationMinutes } = req.body;
    const user = (req as any).user;
    const filePath = req.file.path;
    const fileBuffer = fs.readFileSync(filePath);

    // Generate SHA-256 Hash
    const hash = crypto.createHash('sha256');
    hash.update(fileBuffer);
    const fileHash = hash.digest('hex');

    // Duplicate Check
    const existingSession = await ImportSession.findOne({
        ownerId: user._id,
        fileHash: fileHash,
        status: { $in: ['UPLOADED', 'UPLOADING'] } // Prevent duplicates currently active or uploaded
    });

    if (existingSession) {
        fs.unlinkSync(filePath); // Delete duplicate file
        return res.status(409).json({
            success: false,
            message: 'Duplicate upload detected. This file has already been imported or is currently processing.',
            data: { sessionId: existingSession._id }
        });
    }

    // Create Import Session
    const session = new ImportSession({
        ownerId: user._id,
        fileHash,
        originalFileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
        localFilePath: filePath,
        status: 'UPLOADED',
        metadata: {
            examTitle: title,
            examType: examType,
            durationMinutes: durationMinutes ? parseInt(durationMinutes) : 60
        }
    });

    await session.save();

    res.status(201).json({
      success: true,
      message: 'Phase 1: Upload Complete. File stored securely.',
      data: {
        sessionId: session._id,
        filename: req.file.originalname,
        size: req.file.size
      }
    });

  } catch (err: any) {
    if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path); // Cleanup on error
    }
    console.error('Phase 1 Upload Error:', err);
    res.status(500).json({ success: false, message: err.message || 'Phase 1 upload failed.' });
  }
};

export const cancelUploadSession = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;
        const session = await ImportSession.findById(sessionId);
        
        if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
        if (session.ownerId.toString() !== (req as any).user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        session.status = 'CANCELLED';
        await session.save();

        if (fs.existsSync(session.localFilePath)) {
            fs.unlinkSync(session.localFilePath);
        }

        res.status(200).json({ success: true, message: 'Upload session cancelled.' });
    } catch (e: any) {
        res.status(500).json({ success: false, message: 'Failed to cancel session.' });
    }
};

export const analyzePdfStructure = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;
        const session = await ImportSession.findById(sessionId);

        if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
        if (session.ownerId.toString() !== (req as any).user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        if (!fs.existsSync(session.localFilePath)) {
            session.status = 'FAILED';
            session.errorMessage = 'Temporary PDF file lost or deleted.';
            await session.save();
            return res.status(404).json({ success: false, message: session.errorMessage });
        }

        const fileBuffer = fs.readFileSync(session.localFilePath);
        let rawText = '';
        let totalPages = 1;
        let pdfVersion = 'Unknown';
        let producer = 'Unknown';
        let isEncrypted = false;

        try {
            const parser = new PDFParse({ data: fileBuffer });
            
            if (typeof (parser as any).load === 'function') {
                await (parser as any).load();
            }
            
            const rawResult = await parser.getText();
            rawText = (typeof rawResult === 'string') ? rawResult : ((rawResult as any).text || '');
            
            try {
                const info: any = await parser.getInfo() || {};
                
                let pagesVal = (parser as any).doc?.numPages;
                if (pagesVal && !isNaN(parseInt(pagesVal))) {
                    totalPages = parseInt(pagesVal);
                } else if (info.Pages || info.pages || info.numPages) {
                    let pVal = info.Pages || info.pages || info.numPages;
                    if (Array.isArray(pVal) && pVal.length > 0) totalPages = pVal.length;
                    else if (!isNaN(parseInt(pVal))) totalPages = parseInt(pVal);
                }

                let verVal = info.PDFFormatVersion || info.Version || 'Unknown';
                pdfVersion = Array.isArray(verVal) ? verVal.join(', ') : String(verVal);

                let prodVal = info.Producer || 'Unknown';
                producer = Array.isArray(prodVal) ? prodVal.join(', ') : String(prodVal);

            } catch(infoErr) {
                console.log('Could not extract PDF info metadata, ignoring.');
            }
            
        } catch (err: any) {
            console.error('PDF Parse error during analysis:', err);
            // Detect encryption or heavy corruption
            isEncrypted = err.message?.toLowerCase().includes('encrypt') || err.name?.includes('PasswordException');
            
            session.status = 'FAILED';
            session.errorMessage = isEncrypted ? 'PDF is encrypted or password-protected.' : `PDF is corrupted and cannot be parsed. Exact Error: ${err.message || 'Unknown'}`;
            session.metadata.isEncrypted = isEncrypted;
            await session.save();

            return res.status(400).json({
                success: false, 
                message: session.errorMessage,
                data: { isEncrypted, rawError: err.message }
            });
        }

        // Calculate readability to detect Scanned vs Digital
        let stringText = '';
        if (Array.isArray(rawText)) {
            stringText = rawText.join(' ');
        } else if (typeof rawText === 'object') {
            stringText = JSON.stringify(rawText);
        } else {
            stringText = String(rawText);
        }

        const validTextMatch = stringText.match(/[\p{L}\p{N}]/gu); // Match any Unicode letter or number
        const validChars = validTextMatch ? validTextMatch.length : 0;
        
        // Avoid division by zero
        const readabilityScore = stringText.length > 0 ? validChars / stringText.length : 0;
        
        // Heuristic: If valid characters are less than 15% of the total parsed characters, 
        // OR if there are fewer than 100 valid characters per page on average, it's a scanned image.
        const isScanned = readabilityScore < 0.15 || (validChars / totalPages) < 100;

        if (!session.metadata) session.metadata = {};
        
        session.metadata.totalPages = totalPages;
        session.metadata.isScanned = isScanned;
        session.metadata.isEncrypted = false;
        session.metadata.readabilityScore = readabilityScore;
        session.metadata.pdfVersion = pdfVersion;
        session.metadata.producer = producer;
        
        await session.save();

        res.status(200).json({
            success: true,
            message: 'Phase 2: PDF Analysis Complete.',
            data: {
                sessionId: session._id,
                totalPages: session.metadata.totalPages,
                isScanned: session.metadata.isScanned,
                readabilityScore: session.metadata.readabilityScore,
                pdfVersion: session.metadata.pdfVersion,
                producer: session.metadata.producer
            }
        });

    } catch (e: any) {
        console.error('Phase 2 Analysis Error:', e);
        res.status(500).json({ success: false, message: `Phase 2 analysis failed due to a server error. Exact Error: ${e.message || String(e)}` });
    }
};

export const extractTextPhase3 = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;
        const session = await ImportSession.findById(sessionId);

        if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
        if (session.ownerId.toString() !== (req as any).user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }
        if (!fs.existsSync(session.localFilePath)) {
            return res.status(404).json({ success: false, message: 'Temporary PDF file lost or deleted.' });
        }

        const fileBuffer = fs.readFileSync(session.localFilePath);
        const parser = new PDFParse({ data: fileBuffer });
        if (typeof (parser as any).load === 'function') {
            await (parser as any).load();
        }

        if (session.metadata.isScanned) {
            // Placeholder for Scanned OCR processing
            return res.status(400).json({ 
                success: false, 
                message: 'This document was detected as Scanned (Images Only). The OCR Microservice is required for Phase 3 but is not currently provisioned. Only Digital PDFs are supported in this phase.' 
            });
        }

        const totalPages = session.metadata.totalPages || 1;
        const extractedData = [];

        for (let i = 1; i <= totalPages; i++) {
            try {
                const page = await (parser as any).doc.getPage(i);
                const textContent = await page.getTextContent();
                const text = textContent.items.map((item: any) => item.str).join(' ');
                
                extractedData.push({
                    pageNumber: i,
                    rawText: text,
                    isOcr: false
                });
            } catch (pageErr) {
                console.error(`Error extracting text from page ${i}:`, pageErr);
                extractedData.push({
                    pageNumber: i,
                    rawText: '',
                    isOcr: false
                });
            }
        }

        if (!session.metadata) session.metadata = {};
        session.metadata.extractedData = extractedData;
        session.status = 'UPLOADED'; // Technically progressing safely
        await session.save();

        res.status(200).json({
            success: true,
            message: 'Phase 3: Text Extraction Complete.',
            data: {
                sessionId: session._id,
                pagesExtracted: extractedData.length,
                sampleText: extractedData[0]?.rawText.substring(0, 150) + '...'
            }
        });

    } catch (e: any) {
        console.error('Phase 3 Extraction Error:', e);
        res.status(500).json({ success: false, message: `Phase 3 extraction failed due to a server error. Exact Error: ${e.message || String(e)}` });
    }
};

export const cleanTextPhase4 = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;
        const session = await ImportSession.findById(sessionId);

        if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
        if (session.ownerId.toString() !== (req as any).user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        const extractedData = session.metadata?.extractedData;
        if (!extractedData || extractedData.length === 0) {
            return res.status(400).json({ success: false, message: 'No extracted text found. Run Phase 3 first.' });
        }

        let totalCleanedChars = 0;

        extractedData.forEach((page: any) => {
            let text = page.rawText || '';

            // 1. Normalize line endings
            text = text.replace(/\r\n/g, '\n');
            
            // 2. Remove invisible/zero-width characters and unusual whitespace
            text = text.replace(/[\u200B-\u200D\uFEFF]/g, '');
            text = text.replace(/[\u00A0]/g, ' '); // Non-breaking space to regular space
            
            // 3. Remove standalone page numbers at the very beginning or very end of a page
            text = text.replace(/^\s*(page\s*)?\d+\s*\n/i, '');
            text = text.replace(/\n\s*(page\s*)?\d+\s*$/i, '');
            
            // 4. Compress excessive newlines (max 2 consecutive newlines to preserve paragraphs)
            text = text.replace(/\n{3,}/g, '\n\n');
            
            // 5. Trim leading/trailing whitespace
            text = text.trim();

            page.cleanedText = text;
            totalCleanedChars += text.length;
        });

        session.status = 'PHASE_4_COMPLETE';
        
        // Mongoose requires marking nested array as modified if we mutate elements directly
        session.markModified('metadata.extractedData');
        await session.save();

        res.status(200).json({
            success: true,
            message: 'Phase 4: Text Cleaning Complete.',
            data: {
                sessionId: session._id,
                totalCleanedChars,
                sampleCleanedText: extractedData[0]?.cleanedText?.substring(0, 150) + '...'
            }
        });

    } catch (e: any) {
        console.error('Phase 4 Cleaning Error:', e);
        res.status(500).json({ success: false, message: `Phase 4 text cleaning failed due to a server error. Exact Error: ${e.message || String(e)}` });
    }
};


export const detectBoundariesPhase6 = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;
        const session = await ImportSession.findById(sessionId);

        if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
        if (session.ownerId.toString() !== (req as any).user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        const extractedData = session.metadata?.extractedData;
        if (!extractedData || extractedData.length === 0) {
            return res.status(400).json({ success: false, message: 'No cleaned text found. Run Phase 4 first.' });
        }

        let fullText = '';
        const pageMap: { page: number, startIndex: number, endIndex: number }[] = [];

        // 1. Build the massive contiguous text block and index map
        extractedData.forEach((page: any) => {
            const startIndex = fullText.length;
            fullText += (page.cleanedText || '') + '\n\n';
            pageMap.push({
                page: page.pageNumber,
                startIndex,
                endIndex: fullText.length - 1
            });
        });

        // Debug dump for troubleshooting Regex
        fs.writeFileSync(path.join(__dirname, '../../../../../tmp/pdf-uploads/debug.txt'), fullText);

        // 2. Regex to detect Question Boundaries
        // Uses (?:\s|^) instead of \n to handle two-column PDFs where pdf-parse might merge rows across columns!
        const boundaryRegex = /(?:\s|^)(?:Q(?:uestion)?\s*[\.\-]?\s*\d+|[0-9]{1,3}\s*[\.\)\-:])(?=\s)/gim;
        
        const questionBlocks: any[] = [];
        let match;
        let lastIndex = 0;

        // Helper to find which page a specific character index belongs to
        const getPageNumber = (charIndex: number) => {
            const p = pageMap.find(pm => charIndex >= pm.startIndex && charIndex <= pm.endIndex);
            return p ? p.page : 1;
        };

        // 3. Slice the text based on regex matches
        while ((match = boundaryRegex.exec(fullText)) !== null) {
            const startOfMatch = match.index;
            
            // If there's text BEFORE the very first question (e.g. Instructions, Passages)
            if (lastIndex === 0 && startOfMatch > 0) {
                const preText = fullText.substring(0, startOfMatch).trim();
                if (preText.length > 5) { // Ignore tiny garbage blocks
                    questionBlocks.push({
                        blockId: new mongoose.Types.ObjectId().toString(),
                        rawText: preText,
                        startPage: getPageNumber(0),
                        endPage: getPageNumber(startOfMatch)
                    });
                }
            } else if (lastIndex > 0) {
                // This is a Question block spanning from the previous match up to this match
                const blockText = fullText.substring(lastIndex, startOfMatch).trim();
                if (blockText.length > 0) {
                    questionBlocks.push({
                        blockId: new mongoose.Types.ObjectId().toString(),
                        rawText: blockText,
                        startPage: getPageNumber(lastIndex),
                        endPage: getPageNumber(startOfMatch)
                    });
                }
            }
            
            // Advance the lastIndex to the start of THIS match (so the question number is included in the block)
            // Wait! If we include the newline, it's messy. Let's include the match itself but strip leading newlines.
            lastIndex = match.index + (match[0].startsWith('\n') ? 1 : 0);
        }

        // 4. Capture the very last question (from the last match to the end of the document)
        if (lastIndex > 0 && lastIndex < fullText.length) {
            const finalBlockText = fullText.substring(lastIndex).trim();
            if (finalBlockText.length > 0) {
                questionBlocks.push({
                    blockId: new mongoose.Types.ObjectId().toString(),
                    rawText: finalBlockText,
                    startPage: getPageNumber(lastIndex),
                    endPage: getPageNumber(fullText.length - 1)
                });
            }
        }

        if (!session.metadata) session.metadata = {};
        session.metadata.questionBlocks = questionBlocks;
        session.status = 'PHASE_6_COMPLETE';
        
        await session.save();

        res.status(200).json({
            success: true,
            message: 'Phase 6: Boundary Detection Complete.',
            data: {
                sessionId: session._id,
                totalBlocksFound: questionBlocks.length,
                sampleBlock: questionBlocks.length > 0 ? questionBlocks[Math.min(1, questionBlocks.length - 1)].rawText.substring(0, 150) + '...' : 'No boundaries detected'
            }
        });

    } catch (e: any) {
        console.error('Phase 6 Boundary Detection Error:', e);
        res.status(500).json({ success: false, message: `Phase 6 boundary detection failed due to a server error. Exact Error: ${e.message || String(e)}` });
    }
};

export const parseQuestionsPhase7 = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;
        const session = await ImportSession.findById(sessionId);

        if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
        if (session.ownerId.toString() !== (req as any).user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        const questionBlocks = session.metadata?.questionBlocks;
        if (!questionBlocks || questionBlocks.length === 0) {
            return res.status(400).json({ success: false, message: 'No question blocks found. Run Phase 6 first.' });
        }

        const parsedQuestions: any[] = [];

        questionBlocks.forEach((block: any) => {
            let questionText = block.rawText;
            let options: string[] = [];
            let answerKey = '';
            let explanation = '';

            // 1. Extract Explanation/Solution (usually at the very bottom)
            const solRegex = /(?:\n|^)\s*(?:Sol(?:ution)?|Exp(?:lanation)?)\s*[:.\-]?\s*(.*)/is;
            const solMatch = solRegex.exec(questionText);
            if (solMatch) {
                explanation = solMatch[1].trim();
                questionText = questionText.substring(0, solMatch.index).trim();
            }

            // 2. Extract Answer Key (often immediately precedes or follows the solution)
            const ansRegex = /(?:\n|^)\s*(?:Ans(?:wer)?|Key)\s*[:.\-]?\s*([A-D1-4a-d])/i;
            const ansMatch = ansRegex.exec(questionText);
            if (ansMatch) {
                answerKey = ansMatch[1].toUpperCase();
                questionText = questionText.substring(0, ansMatch.index).trim();
            }

            // 3. Extract Options (A), (B), (C), (D), (E) or a), b), c), d), e) or 1., 2., 3., 4., 5.
            const optRegex = /(?:\s|^)(?:\([A-Ea-e1-6]\)|[A-Ea-e1-6][.)])(?=\s)/g;
            const optMatches = [...questionText.matchAll(optRegex)];
            
            if (optMatches.length > 0) {
                // The actual question text is everything before the first option
                const firstOptIndex = optMatches[0].index!;
                const pureQuestion = questionText.substring(0, firstOptIndex).trim();
                
                // Loop through matches to extract the option text
                for (let i = 0; i < optMatches.length; i++) {
                    const start = optMatches[i].index! + optMatches[i][0].length;
                    const end = i + 1 < optMatches.length ? optMatches[i + 1].index! : questionText.length;
                    options.push(questionText.substring(start, end).trim());
                }
                questionText = pureQuestion;
            }

            // Clean up the question prefix (e.g., "1. ")
            questionText = questionText.replace(/^(?:Q(?:uestion)?\.?\s*\d+|\d+\.|Q\s*-\s*\d+|Q\d+)[)\-.]?\s*/i, '');

            parsedQuestions.push({
                questionId: new mongoose.Types.ObjectId().toString(),
                sourceBlockId: block.blockId,
                questionText,
                options,
                answerKey,
                explanation,
                startPage: block.startPage
            });
        });

        if (!session.metadata) session.metadata = {};
        session.metadata.parsedQuestions = parsedQuestions;
        session.status = 'PHASE_7_COMPLETE';
        
        await session.save();

        res.status(200).json({
            success: true,
            message: 'Phase 7: Parsing Complete.',
            data: {
                sessionId: session._id,
                totalParsed: parsedQuestions.length,
                sampleParsed: parsedQuestions.length > 0 ? parsedQuestions[0] : null
            }
        });

    } catch (e: any) {
        console.error('Phase 7 Parsing Error:', e);
        res.status(500).json({ success: false, message: `Phase 7 parsing failed due to a server error. Exact Error: ${e.message || String(e)}` });
    }
};



export const validatePhase10 = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;
        const session = await ImportSession.findById(sessionId);

        if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
        if (session.ownerId.toString() !== (req as any).user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        const finalQuestions = session.metadata?.finalQuestions;
        if (!finalQuestions || finalQuestions.length === 0) {
            return res.status(400).json({ success: false, message: 'No JSON output found. Run Phase 9 first.' });
        }

        let totalErrors = 0;
        let totalWarnings = 0;
        const issues: any[] = [];

        finalQuestions.forEach((q: any, index: number) => {
            const qNum = q.questionNumber || index + 1;

            // Check 1: Missing correct answer
            if (!q.correctAnswer && !q.modelAnswer) {
                issues.push({ questionNumber: qNum, type: 'warning', message: 'No answer key detected.' });
                totalWarnings++;
            }

            // Check 2: Invalid options for MCQ
            if (q.questionType === 'SINGLE_CORRECT' || q.questionType === 'MULTIPLE_CORRECT') {
                const numOptions = q.options ? Object.keys(q.options).length : 0;
                
                if (numOptions < 2) {
                    issues.push({ questionNumber: qNum, type: 'error', message: `Only ${numOptions} options detected for an objective question.` });
                    totalErrors++;
                    q.status = 'rejected';
                }

                // Check 3: Impossible answer (e.g. Answer is 'E' but only options A,B,C,D exist)
                if (q.correctAnswer) {
                    const validKeys = Object.keys(q.options || {});
                    const answerKeys = q.correctAnswer.split(',').map((k: string) => k.trim());
                    
                    const impossible = answerKeys.some((k: string) => !validKeys.includes(k));
                    if (impossible) {
                        issues.push({ questionNumber: qNum, type: 'error', message: `Answer Key '${q.correctAnswer}' references a missing option.` });
                        totalErrors++;
                        q.status = 'rejected';
                    }
                }
            }
            
            // Check 4: Suspiciously short question text
            if (q.questionText && q.questionText.length < 5) {
                issues.push({ questionNumber: qNum, type: 'warning', message: 'Question text is unusually short (possible extraction error).' });
                totalWarnings++;
            }
        });

        session.metadata.validationReport = {
            totalErrors,
            totalWarnings,
            issues
        };
        session.status = 'PHASE_10_COMPLETE';
        session.markModified('metadata.validationReport');
        session.markModified('metadata.finalQuestions'); // To save status updates
        await session.save();

        res.status(200).json({
            success: true,
            message: 'Phase 10: Validation Engine Complete.',
            data: {
                sessionId: session._id,
                totalErrors,
                totalWarnings,
                sampleIssue: issues.length > 0 ? issues[0] : null
            }
        });

    } catch (e: any) {
        console.error('Phase 10 Validation Error:', e);
        res.status(500).json({ success: false, message: `Phase 10 validation failed due to a server error. Exact Error: ${e.message || String(e)}` });
    }
};

export const commitPhase11 = async (req: Request, res: Response) => {
    try {
        const { sessionId } = req.params;
        const session = await ImportSession.findById(sessionId);

        if (!session) return res.status(404).json({ success: false, message: 'Session not found' });
        if (session.ownerId.toString() !== (req as any).user._id.toString()) {
            return res.status(403).json({ success: false, message: 'Unauthorized' });
        }

        const finalQuestions = session.metadata?.finalQuestions;
        if (!finalQuestions || finalQuestions.length === 0) {
            return res.status(400).json({ success: false, message: 'No JSON output found. Run Phase 9 first.' });
        }

        let totalMarks = 0;
        finalQuestions.forEach((q: any) => totalMarks += (q.marks || 4));

        // Create the ExamDraft Document
        const examData = {
            exam: {
                title: session.metadata.examTitle || 'Imported Exam',
                description: `Imported from ${session.originalFileName}`,
                examCategory: 'PERSONAL',
                examType: session.metadata.examType || 'MOCK',
                durationMinutes: session.metadata.durationMinutes || 180,
                totalMarks,
                totalQuestions: finalQuestions.length,
                language: session.metadata.detectedLanguage === 'Hindi' ? 'hindi' : 'english',
                visibility: 'private',
            },
            sections: [
                {
                    title: 'Imported Questions',
                    description: '',
                    questions: finalQuestions.map((q: any, i: number) => ({
                        ...q,
                        questionId: `Q${i + 1}-${Date.now()}`,
                        questionText: q.questionText && q.questionText.trim().length > 0 ? q.questionText : '[Question Text Missing - Review Required]'
                    }))
                }
            ]
        };

        const newDraft = new ExamDraft({
            ownerId: session.ownerId,
            title: session.metadata.examTitle || 'Imported Exam',
            description: `Imported from ${session.originalFileName}`,
            durationMinutes: session.metadata.durationMinutes || 180,
            totalMarks,
            language: session.metadata.detectedLanguage === 'Hindi' ? 'hindi' : 'english',
            visibility: 'private',
            examData,
            status: 'draft',
            createdAt: new Date(),
            updatedAt: new Date()
        });
        await newDraft.save();

        session.status = 'PHASE_11_COMPLETE';
        await session.save();

        res.status(200).json({
            success: true,
            message: 'Commit Successful. Redirecting to Editor...',
            data: { examId: newDraft._id }
        });

    } catch (e: any) {
        console.error('Phase 11 Commit Error:', e);
        res.status(500).json({ success: false, message: `Phase 11 commit failed. Exact Error: ${e.message || String(e)}` });
    }
};
