interface ExtractedQuestion {
    questionNumber: number;
    questionText: string;
    options: { A: string; B: string; C: string; D: string };
    confidenceScore: number;
}

export const extractQuestionsFromText = (rawText: string): ExtractedQuestion[] => {
    const questions: ExtractedQuestion[] = [];
    
    // Normalize text: remove excessive newlines and spaces, but keep structure
    const normalizedText = rawText.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n');
    
    // A basic deterministic regex approach for UPSC style: "1. Question text \n (a) Opt A \n (b) Opt B \n (c) Opt C \n (d) Opt D"
    // This regex looks for a number followed by a dot, some text, and then (a), (b), (c), (d) options.
    const questionRegex = /(\d+)\.\s+([\s\S]*?)\s*\([aA]\)\s+([\s\S]*?)\s*\([bB]\)\s+([\s\S]*?)\s*\([cC]\)\s+([\s\S]*?)\s*\([dD]\)\s+([\s\S]*?)(?=\n\d+\.\s+|\n\s*$|$)/g;
    
    let match;
    while ((match = questionRegex.exec(normalizedText)) !== null) {
        const qNum = parseInt(match[1].trim(), 10);
        const qText = match[2].trim();
        const optA = match[3].trim();
        const optB = match[4].trim();
        const optC = match[5].trim();
        const optD = match[6].trim();

        // Calculate a basic confidence score based on extraction cleanliness
        let confidence = 1.0;
        if (qText.length < 10) confidence -= 0.2;
        if (!optA || !optB || !optC || !optD) confidence -= 0.5;

        questions.push({
            questionNumber: qNum,
            questionText: qText,
            options: {
                A: optA,
                B: optB,
                C: optC,
                D: optD
            },
            confidenceScore: Math.max(0, confidence)
        });
    }

    return questions;
};
