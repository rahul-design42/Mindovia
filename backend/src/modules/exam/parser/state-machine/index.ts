import { QuestionRegion, Component, ParserContext, ParserState } from '../types';
import { generateEvents } from './event-generator';
import { runTransitions } from './transition-engine';

/**
 * State Machine Parser: Semantically extracts distinct components 
 * (stem, options, tables, etc.) within QuestionRegion boundaries using an event-driven flow.
 */
export function parseRegion(region: QuestionRegion, context: ParserContext): Component[] {
    const startTime = Date.now();
    
    // 1. Decoupled Event Generation
    const events = generateEvents(region, context);
    
    const questionNumber = region.questionCandidates[0]?.value || 'UNKNOWN';
    
    // 2. Transition Engine Execution via Declarative Table
    const components = runTransitions(events, ParserState.READING_QUESTION_STEM, questionNumber);
    
    if (context.config.enableDebug) {
        context.debug.push({
            moduleName: 'StateMachine',
            executionTimeMs: Date.now() - startTime,
            input: `Region ${region.regionId}`,
            decision: `Processed ${events.length} events into ${components.length} components`,
            reason: `Declarative Transition Table execution`,
            confidence: region.sequenceConfidence ?? 1.0,
            rejectedCandidates: [],
            warnings: [],
            output: { componentsGenerated: components.length }
        });
    }

    return components;
}
