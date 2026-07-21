import { QuestionRegion, Component, IntermediateQuestion, IntermediateOption, QuestionType, OptionComponent, ParserContext } from '../types';
import * as crypto from 'crypto';

/**
 * Question Assembler: Merges the flat semantic components from the State Machine
 * into a structured IntermediateQuestion model, preserving all components, tables, images, 
 * and granular confidence scores for downstream validation and AI repair.
 */
export function assembleQuestion(region: QuestionRegion, components: Component[], context: ParserContext): IntermediateQuestion {
    const startTime = Date.now();
    
    const questionNumber = region.questionCandidates[0]?.value || 'UNKNOWN';
    const sequenceConfidence = region.sequenceConfidence ?? 1.0;
    
    const stemComponents: Component[] = [];
    const explanationComponents: Component[] = [];
    const extractedOptions: IntermediateOption[] = [];
    
    let currentPhase: 'STEM' | 'OPTIONS' | 'EXPLANATION' = 'STEM';
    let activeOption: IntermediateOption | null = null;
    
    // Pass 1: Funnel components into their logical hierarchical buckets without destroying data
    for (const comp of components) {
        if (comp.type === 'OPTION') {
            currentPhase = 'OPTIONS';
            const optComp = comp as OptionComponent;
            
            activeOption = {
                id: crypto.randomUUID(),
                marker: optComp.marker,
                components: [],
                confidence: optComp.confidence
            };
            extractedOptions.push(activeOption);
            
            // Push the option's initial text block into its own component array
            if (optComp.rawText && optComp.rawText.trim() !== '') {
                activeOption.components.push({
                    id: `${optComp.id}-T1`, // Sub-component ID
                    type: 'TEXT', 
                    rawText: optComp.rawText,
                    confidence: optComp.confidence
                });
            }
            continue;
        }
        
        if (comp.type === 'EXPLANATION') {
            currentPhase = 'EXPLANATION';
            explanationComponents.push(comp);
            continue;
        }
        
        // Funnel structural components (FORMULA, TABLE, IMAGE, BLANK_LINE, STEM paragraphs) 
        // into the currently active phase.
        switch (currentPhase) {
            case 'STEM':
                stemComponents.push(comp);
                break;
                
            case 'OPTIONS':
                if (activeOption) {
                    activeOption.components.push(comp);
                } else {
                    // Fallback safety if component leaks before option instantiation
                    stemComponents.push(comp);
                }
                break;
                
            case 'EXPLANATION':
                explanationComponents.push(comp);
                break;
        }
    }
    
    const usedComponentIds = components.map(c => c.id);
    const componentCount = stemComponents.length + extractedOptions.length + explanationComponents.length;
    
    // Classification is explicitly deferred. Assembler leaves it as UNKNOWN.
    const intermediateQuestion: IntermediateQuestion = {
        id: crypto.randomUUID(),
        originalNumber: questionNumber,
        questionType: QuestionType.UNKNOWN,
        
        stemComponents,
        options: extractedOptions,
        explanationComponents,
        
        assemblyTrace: {
            createdFromRegion: region.regionId,
            usedComponents: usedComponentIds
        },
        
        metadata: {
            documentId: context.document.documentId,
            pageNumber: region.pageNumber,
            pageSpan: region.endPageNumber - region.pageNumber + 1,
            section: region.detectedSection,
            subsection: region.detectedSubsection,
            sharedPassageId: region.parentSharedPassageId,
            componentCount,
            warnings: region.warnings || [],
            assemblyWarnings: [],
            sequenceConfidence,
            parserVersion: '1.0.0'
        }
    };
    
    if (context.config.enableDebug) {
        context.debug.push({
            moduleName: 'QuestionAssembler',
            executionTimeMs: Date.now() - startTime,
            input: `Flat Component[] for Region ${region.regionId}`,
            decision: `Hierarchically grouped Q${intermediateQuestion.originalNumber} into IntermediateQuestion`,
            reason: `Preserved granular confidence and components. Classification deferred.`,
            confidence: intermediateQuestion.metadata.sequenceConfidence,
            rejectedCandidates: [],
            warnings: [],
            output: { 
                stemComps: stemComponents.length, 
                opts: extractedOptions.length,
                expComps: explanationComponents.length
            }
        });
    }
    
    return intermediateQuestion;
}
