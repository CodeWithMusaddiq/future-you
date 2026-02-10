/**
 * AI Medical Processing Service
 * Processes medical documents using AI to extract structured data and generate summaries
 */
export interface StructuredMedicalData {
    eventType: "blood_test" | "xray" | "mri" | "ct_scan" | "checkup" | "prescription" | "other";
    eventDate: string | null;
    findings: Array<{
        name: string;
        value: string | number;
        unit?: string;
        normalRange?: string;
        status: "normal" | "abnormal" | "critical";
    }>;
    conditions: string[];
    tags: string[];
    summary: string;
    plainLanguageSummary: string;
    citedSources: Array<{
        page: number;
        snippet: string;
    }>;
}
/**
 * Process medical document text with AI using OpenAI
 * Falls back to rule-based extraction if AI fails or is unavailable
 */
export declare function processMedicalDocumentWithAI(text: string, fileName: string): Promise<StructuredMedicalData>;
/**
 * Process with OpenAI API (alias for main function)
 * Kept for backward compatibility
 */
export declare function processWithOpenAIAPI(text: string, fileName: string): Promise<StructuredMedicalData>;
//# sourceMappingURL=aiMedicalService.d.ts.map