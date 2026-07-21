import { ParsedEvent, ParserState, Component } from '../types';
import { getTransition } from './transition-table';
import { ComponentBuilder } from './component-builder';

export function runTransitions(events: ParsedEvent[], initialState: ParserState, questionNumber: string): Component[] {
    let currentState = initialState;
    const builder = new ComponentBuilder(questionNumber);
    
    for (const evt of events) {
        const rule = getTransition(currentState, evt.event);
        
        if (!rule) {
            // Implicit fallback if transition missing
            if (evt.event === 'BLANK_LINE') builder.emitBlankLine();
            continue;
        }
        
        currentState = rule.nextState;
        
        const rawText = evt.payload?.rawText || '';
        
        switch (rule.action) {
            case 'START_NEW_OPTION':
                builder.startOption(evt.payload.value, rawText, evt.confidence);
                break;
            case 'APPEND_TO_ACTIVE':
                if (evt.event === 'BLANK_LINE') {
                    builder.emitBlankLine();
                } else {
                    const fallback = currentState === ParserState.READING_EXPLANATION ? 'EXPLANATION' : 'TEXT';
                    builder.appendToActive(rawText, fallback);
                }
                break;
            case 'START_EXPLANATION':
                builder.startExplanation(rawText, evt.confidence);
                break;
            case 'APPEND_AS_FORMULA':
                builder.appendAsFormula(rawText, evt.confidence);
                break;
            case 'APPEND_AS_IMAGE':
                builder.appendAsImage(evt.payload, evt.confidence);
                break;
            case 'APPEND_AS_TABLE':
                builder.appendAsTable(evt.payload, evt.confidence);
                break;
            case 'IGNORE':
                break;
        }
    }
    
    return builder.getComponents();
}
