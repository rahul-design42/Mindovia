import { Component, OptionComponent } from '../types';

export class ComponentBuilder {
    private components: Component[] = [];
    private activeComponent: Component | null = null;
    private questionIdPrefix: string;
    
    constructor(questionNumber: string) {
        this.questionIdPrefix = `Q${questionNumber}`;
    }
    
    private generateId(): string {
        return `${this.questionIdPrefix}-C${this.components.length + 1}`;
    }
    
    public startStem(text: string, confidence: number) {
        this.activeComponent = {
            id: this.generateId(),
            type: 'TEXT',
            rawText: text,
            confidence
        };
        this.components.push(this.activeComponent);
    }
    
    public appendToActive(text: string, fallbackType: 'TEXT' | 'EXPLANATION' = 'TEXT') {
        if (!this.activeComponent || (this.activeComponent.type !== 'TEXT' && this.activeComponent.type !== 'OPTION' && this.activeComponent.type !== 'EXPLANATION')) {
            this.activeComponent = {
                id: this.generateId(),
                type: fallbackType,
                rawText: text,
                confidence: 1.0
            };
            this.components.push(this.activeComponent);
        } else {
            this.activeComponent.rawText += (this.activeComponent.rawText ? '\n' : '') + text;
        }
    }
    
    public startOption(marker: string, text: string, confidence: number) {
        this.activeComponent = {
            id: this.generateId(),
            type: 'OPTION',
            marker,
            rawText: text,
            confidence
        } as OptionComponent;
        this.components.push(this.activeComponent);
    }
    
    public startExplanation(text: string, confidence: number) {
        this.activeComponent = {
            id: this.generateId(),
            type: 'EXPLANATION',
            rawText: text,
            confidence
        };
        this.components.push(this.activeComponent);
    }
    
    public breakActive() {
        this.activeComponent = null;
    }
    
    public emitBlankLine() {
        this.components.push({
            id: this.generateId(),
            type: 'BLANK_LINE',
            rawText: '',
            confidence: 1.0
        });
    }

    public appendAsFormula(text: string, confidence: number) {
        this.activeComponent = null;
        this.components.push({
            id: this.generateId(),
            type: 'FORMULA',
            rawText: text,
            confidence
        });
    }

    public appendAsImage(metadata: any, confidence: number) {
        this.activeComponent = null;
        this.components.push({
            id: this.generateId(),
            type: 'IMAGE',
            metadata,
            confidence
        });
    }

    public appendAsTable(metadata: any, confidence: number) {
        this.activeComponent = null;
        this.components.push({
            id: this.generateId(),
            type: 'TABLE',
            metadata,
            confidence
        });
    }
    
    public getComponents(): Component[] {
        return this.components.map(c => {
            if (c.rawText) c.rawText = c.rawText.trim();
            return c;
        });
    }
}
