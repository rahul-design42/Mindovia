import { ParserState, ParserEvent } from '../types';

export type TransitionAction = 
    | 'APPEND_TO_ACTIVE'
    | 'START_NEW_OPTION'
    | 'START_EXPLANATION'
    | 'IGNORE'
    | 'APPEND_AS_IMAGE'
    | 'APPEND_AS_TABLE'
    | 'APPEND_AS_FORMULA';

export interface TransitionRule {
    currentState: ParserState;
    event: ParserEvent;
    nextState: ParserState;
    action: TransitionAction;
}

const RAW_TABLE: TransitionRule[] = [
    // STEM STATE
    { currentState: ParserState.READING_QUESTION_STEM, event: ParserEvent.TEXT, nextState: ParserState.READING_QUESTION_STEM, action: 'APPEND_TO_ACTIVE' },
    { currentState: ParserState.READING_QUESTION_STEM, event: ParserEvent.BLANK_LINE, nextState: ParserState.READING_QUESTION_STEM, action: 'APPEND_TO_ACTIVE' }, 
    { currentState: ParserState.READING_QUESTION_STEM, event: ParserEvent.OPTION_START, nextState: ParserState.READING_OPTIONS, action: 'START_NEW_OPTION' },
    { currentState: ParserState.READING_QUESTION_STEM, event: ParserEvent.EXPLANATION_MARKER, nextState: ParserState.READING_EXPLANATION, action: 'START_EXPLANATION' },
    { currentState: ParserState.READING_QUESTION_STEM, event: ParserEvent.FORMULA, nextState: ParserState.READING_QUESTION_STEM, action: 'APPEND_AS_FORMULA' },
    { currentState: ParserState.READING_QUESTION_STEM, event: ParserEvent.IMAGE, nextState: ParserState.READING_QUESTION_STEM, action: 'APPEND_AS_IMAGE' },
    { currentState: ParserState.READING_QUESTION_STEM, event: ParserEvent.TABLE, nextState: ParserState.READING_QUESTION_STEM, action: 'APPEND_AS_TABLE' },

    // OPTIONS STATE
    { currentState: ParserState.READING_OPTIONS, event: ParserEvent.TEXT, nextState: ParserState.READING_OPTIONS, action: 'APPEND_TO_ACTIVE' },
    { currentState: ParserState.READING_OPTIONS, event: ParserEvent.BLANK_LINE, nextState: ParserState.READING_OPTIONS, action: 'APPEND_TO_ACTIVE' },
    { currentState: ParserState.READING_OPTIONS, event: ParserEvent.OPTION_START, nextState: ParserState.READING_OPTIONS, action: 'START_NEW_OPTION' },
    { currentState: ParserState.READING_OPTIONS, event: ParserEvent.EXPLANATION_MARKER, nextState: ParserState.READING_EXPLANATION, action: 'START_EXPLANATION' },
    { currentState: ParserState.READING_OPTIONS, event: ParserEvent.FORMULA, nextState: ParserState.READING_OPTIONS, action: 'APPEND_AS_FORMULA' },
    { currentState: ParserState.READING_OPTIONS, event: ParserEvent.IMAGE, nextState: ParserState.READING_OPTIONS, action: 'APPEND_AS_IMAGE' },
    { currentState: ParserState.READING_OPTIONS, event: ParserEvent.TABLE, nextState: ParserState.READING_OPTIONS, action: 'APPEND_AS_TABLE' },

    // EXPLANATION STATE
    { currentState: ParserState.READING_EXPLANATION, event: ParserEvent.TEXT, nextState: ParserState.READING_EXPLANATION, action: 'APPEND_TO_ACTIVE' },
    { currentState: ParserState.READING_EXPLANATION, event: ParserEvent.BLANK_LINE, nextState: ParserState.READING_EXPLANATION, action: 'APPEND_TO_ACTIVE' },
    { currentState: ParserState.READING_EXPLANATION, event: ParserEvent.FORMULA, nextState: ParserState.READING_EXPLANATION, action: 'APPEND_AS_FORMULA' },
    { currentState: ParserState.READING_EXPLANATION, event: ParserEvent.IMAGE, nextState: ParserState.READING_EXPLANATION, action: 'APPEND_AS_IMAGE' },
    { currentState: ParserState.READING_EXPLANATION, event: ParserEvent.TABLE, nextState: ParserState.READING_EXPLANATION, action: 'APPEND_AS_TABLE' },
];

// O(1) Precomputed Transition Map
const TRANSITION_MAP = new Map<ParserState, Map<ParserEvent, TransitionRule>>();

for (const rule of RAW_TABLE) {
    if (!TRANSITION_MAP.has(rule.currentState)) {
        TRANSITION_MAP.set(rule.currentState, new Map());
    }
    TRANSITION_MAP.get(rule.currentState)!.set(rule.event, rule);
}

export function getTransition(currentState: ParserState, event: ParserEvent): TransitionRule | undefined {
    return TRANSITION_MAP.get(currentState)?.get(event);
}
