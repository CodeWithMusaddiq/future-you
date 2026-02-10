"use strict";
/**
 * AI Medical Processing Service
 * Processes medical documents using AI to extract structured data and generate summaries
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.processMedicalDocumentWithAI = processMedicalDocumentWithAI;
exports.processWithOpenAIAPI = processWithOpenAIAPI;
const openai_1 = __importDefault(require("openai"));
const env_1 = require("../config/env");
/**
 * Process medical document text with AI using OpenAI
 * Falls back to rule-based extraction if AI fails or is unavailable
 */
async function processMedicalDocumentWithAI(text, fileName) {
    const config = (0, env_1.loadConfig)();
    const apiKey = config.OPENAI_API_KEY;
    // Try OpenAI API if key is available
    if (apiKey && apiKey.length > 0) {
        try {
            return await processWithOpenAI(text, fileName, apiKey);
        }
        catch (error) {
            console.error("[AI Medical] OpenAI API error, falling back to rule-based extraction:", error);
            // Fall through to rule-based extraction
        }
    }
    // Fallback to rule-based extraction
    return processWithRuleBasedExtraction(text, fileName);
}
/**
 * Process medical document using OpenAI API
 */
async function processWithOpenAI(text, fileName, apiKey) {
    const openai = new openai_1.default({ apiKey });
    // Truncate text if too long (OpenAI has token limits)
    const maxLength = 12000; // Leave room for prompt
    const truncatedText = text.length > maxLength ? text.slice(0, maxLength) + "..." : text;
    const prompt = `You are a medical document analysis AI. Extract structured information from this medical document.

Document filename: ${fileName}
Document text:
${truncatedText}

Extract the following information and return it as JSON:
1. eventType: One of "blood_test", "xray", "mri", "ct_scan", "checkup", "prescription", or "other"
2. eventDate: Date in YYYY-MM-DD format if found, or null
3. findings: Array of lab values/test results with:
   - name: Name of the test/finding (e.g., "Vitamin D", "Blood Sugar", "Cholesterol")
   - value: The numeric or text value
   - unit: Unit of measurement if applicable
   - normalRange: Normal range if mentioned
   - status: "normal", "abnormal", or "critical"
4. conditions: Array of medical conditions mentioned (e.g., ["Pre-diabetes", "Hypertension"])
5. tags: Array of relevant tags (e.g., ["diabetes-risk", "hypertension", "vitamin-deficiency"])
6. summary: Brief technical summary (max 500 characters)
7. plainLanguageSummary: Plain language explanation for a non-medical person (2-3 sentences)
8. citedSources: Array of citations with page numbers and snippets (if page numbers are mentioned)

Return ONLY valid JSON, no markdown formatting, no code blocks.`;
    try {
        const completion = await openai.chat.completions.create({
            model: "gpt-4o-mini", // Using cost-effective model
            messages: [
                {
                    role: "system",
                    content: "You are a medical document analysis assistant. Extract structured medical information and return it as valid JSON only."
                },
                {
                    role: "user",
                    content: prompt
                }
            ],
            temperature: 0.3, // Lower temperature for more consistent extraction
            max_tokens: 2000
        });
        const responseText = completion.choices[0]?.message?.content || "";
        // Try to parse JSON from response (might be wrapped in markdown code blocks)
        let jsonText = responseText.trim();
        if (jsonText.startsWith("```json")) {
            jsonText = jsonText.replace(/```json\n?/g, "").replace(/```\n?/g, "");
        }
        else if (jsonText.startsWith("```")) {
            jsonText = jsonText.replace(/```\n?/g, "");
        }
        const aiData = JSON.parse(jsonText);
        // Merge AI data with rule-based extraction for completeness
        const ruleBased = processWithRuleBasedExtraction(text, fileName);
        return {
            eventType: aiData.eventType || ruleBased.eventType,
            eventDate: aiData.eventDate || ruleBased.eventDate,
            findings: aiData.findings && aiData.findings.length > 0 ? aiData.findings : ruleBased.findings,
            conditions: aiData.conditions && aiData.conditions.length > 0 ? aiData.conditions : ruleBased.conditions,
            tags: aiData.tags && aiData.tags.length > 0 ? aiData.tags : ruleBased.tags,
            summary: aiData.summary || ruleBased.summary,
            plainLanguageSummary: aiData.plainLanguageSummary || ruleBased.plainLanguageSummary,
            citedSources: aiData.citedSources && aiData.citedSources.length > 0 ? aiData.citedSources : ruleBased.citedSources
        };
    }
    catch (error) {
        console.error("[AI Medical] Error processing with OpenAI:", error);
        throw error;
    }
}
/**
 * Process medical document using rule-based extraction (fallback)
 */
function processWithRuleBasedExtraction(text, fileName) {
    const textLower = text.toLowerCase();
    return {
        eventType: detectEventType(textLower, fileName),
        eventDate: extractDate(text),
        findings: extractFindings(text),
        conditions: extractConditions(text),
        tags: extractTags(text),
        summary: generateSummary(text, fileName),
        plainLanguageSummary: generatePlainLanguageSummary(text, fileName),
        citedSources: extractCitations(text)
    };
}
/**
 * Detect event type from text
 */
function detectEventType(text, fileName) {
    if (text.includes("blood") || text.includes("lab") || text.includes("test")) {
        return "blood_test";
    }
    if (text.includes("x-ray") || text.includes("xray")) {
        return "xray";
    }
    if (text.includes("mri")) {
        return "mri";
    }
    if (text.includes("ct scan") || text.includes("ctscan")) {
        return "ct_scan";
    }
    if (text.includes("prescription") || text.includes("medication")) {
        return "prescription";
    }
    if (text.includes("checkup") || text.includes("annual") || text.includes("physical")) {
        return "checkup";
    }
    return "other";
}
/**
 * Extract date from text
 */
function extractDate(text) {
    // Look for common date patterns
    const datePatterns = [
        /\d{4}-\d{2}-\d{2}/, // YYYY-MM-DD
        /\d{2}\/\d{2}\/\d{4}/, // MM/DD/YYYY
        /\d{2}-\d{2}-\d{4}/, // MM-DD-YYYY
        /(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4}/i
    ];
    for (const pattern of datePatterns) {
        const match = text.match(pattern);
        if (match) {
            try {
                const date = new Date(match[0]);
                if (!isNaN(date.getTime())) {
                    return date.toISOString().slice(0, 10);
                }
            }
            catch (e) {
                // Continue to next pattern
            }
        }
    }
    return null;
}
/**
 * Extract medical findings (lab values, etc.)
 */
function extractFindings(text) {
    const findings = [];
    // Common lab value patterns
    const labPatterns = [
        {
            name: "Vitamin D",
            pattern: /vitamin\s+d[:\s]+(\d+\.?\d*)\s*(ng\/ml|nmol\/l)?/i,
            unit: "ng/mL",
            normalRange: "30-50 ng/mL"
        },
        {
            name: "Blood Sugar",
            pattern: /(glucose|blood\s+sugar|hba1c)[:\s]+(\d+\.?\d*)\s*(mg\/dl|mmol\/l)?/i,
            unit: "mg/dL",
            normalRange: "70-100 mg/dL"
        },
        {
            name: "Cholesterol",
            pattern: /cholesterol[:\s]+(\d+\.?\d*)\s*(mg\/dl)?/i,
            unit: "mg/dL",
            normalRange: "<200 mg/dL"
        },
        {
            name: "Blood Pressure",
            pattern: /blood\s+pressure[:\s]+(\d+)\/(\d+)/i,
            unit: "mmHg",
            normalRange: "<120/80 mmHg"
        }
    ];
    for (const pattern of labPatterns) {
        const match = text.match(pattern.pattern);
        if (match) {
            const value = pattern.name === "Blood Pressure" ? `${match[1]}/${match[2]}` : match[1] || match[2];
            const numValue = parseFloat(value.replace("/", "."));
            let status = "normal";
            if (pattern.name === "Vitamin D" && numValue < 30)
                status = "abnormal";
            if (pattern.name === "Blood Sugar" && numValue > 100)
                status = "abnormal";
            if (pattern.name === "Cholesterol" && numValue > 200)
                status = "abnormal";
            if (pattern.name === "Blood Pressure") {
                const systolic = parseInt(match[1]);
                if (systolic >= 140)
                    status = "critical";
                else if (systolic >= 120)
                    status = "abnormal";
            }
            findings.push({
                name: pattern.name,
                value,
                unit: pattern.unit,
                normalRange: pattern.normalRange,
                status
            });
        }
    }
    return findings;
}
/**
 * Extract medical conditions
 */
function extractConditions(text) {
    const conditions = [];
    const textLower = text.toLowerCase();
    const conditionKeywords = [
        { keyword: "diabetic", condition: "Diabetes" },
        { keyword: "prediabetic", condition: "Pre-diabetes" },
        { keyword: "pre-diabetic", condition: "Pre-diabetes" },
        { keyword: "hypertension", condition: "Hypertension" },
        { keyword: "high blood pressure", condition: "Hypertension" },
        { keyword: "anemia", condition: "Anemia" },
        { keyword: "vitamin d deficiency", condition: "Vitamin D Deficiency" },
        { keyword: "cholesterol", condition: "High Cholesterol" }
    ];
    for (const { keyword, condition } of conditionKeywords) {
        if (textLower.includes(keyword) && !conditions.includes(condition)) {
            conditions.push(condition);
        }
    }
    return conditions;
}
/**
 * Extract tags for medical records
 */
function extractTags(text) {
    const tags = [];
    const textLower = text.toLowerCase();
    if (textLower.includes("diabetic") || textLower.includes("prediabetic")) {
        tags.push("diabetes-risk");
    }
    if (textLower.includes("hypertension") || textLower.includes("blood pressure")) {
        tags.push("hypertension");
    }
    if (textLower.includes("vitamin")) {
        tags.push("vitamin-deficiency");
    }
    if (textLower.includes("cholesterol")) {
        tags.push("cholesterol");
    }
    if (textLower.includes("anemia")) {
        tags.push("anemia");
    }
    return [...new Set(tags)];
}
/**
 * Generate summary from text
 */
function generateSummary(text, fileName) {
    // Take first 500 characters as summary
    const summary = text.slice(0, 500).trim();
    return summary || `Medical record: ${fileName}`;
}
/**
 * Generate plain language summary
 */
function generatePlainLanguageSummary(text, fileName) {
    const textLower = text.toLowerCase();
    const conditions = extractConditions(text);
    const findings = extractFindings(text);
    const parts = [];
    if (conditions.length > 0) {
        parts.push(`This report shows: ${conditions.join(", ")}.`);
    }
    if (findings.length > 0) {
        const abnormalFindings = findings.filter((f) => f.status !== "normal");
        if (abnormalFindings.length > 0) {
            parts.push(`Notable findings: ${abnormalFindings.map((f) => `${f.name} is ${f.status}`).join(", ")}.`);
        }
    }
    if (textLower.includes("blood test") || textLower.includes("lab")) {
        parts.push("This is a blood test result. Review the values with your doctor.");
    }
    else if (textLower.includes("x-ray") || textLower.includes("mri") || textLower.includes("ct")) {
        parts.push("This is an imaging study. Your doctor will review the images and findings.");
    }
    else {
        parts.push("Medical record uploaded. Review details with your healthcare provider.");
    }
    return parts.join(" ") || `Medical record from ${fileName}. Review with your doctor.`;
}
/**
 * Extract citations (page numbers and snippets)
 * In production, this would use AI to identify relevant sections
 */
function extractCitations(text) {
    const citations = [];
    // Look for page numbers
    const pagePattern = /page\s+(\d+)/gi;
    let match;
    while ((match = pagePattern.exec(text)) !== null) {
        const pageNum = parseInt(match[1]);
        const startIndex = Math.max(0, match.index - 100);
        const endIndex = Math.min(text.length, match.index + 100);
        const snippet = text.slice(startIndex, endIndex).trim();
        citations.push({
            page: pageNum,
            snippet: snippet.length > 200 ? snippet.slice(0, 200) + "..." : snippet
        });
    }
    // If no page numbers found, extract first meaningful snippet
    if (citations.length === 0 && text.length > 0) {
        const firstSnippet = text.slice(0, 300).trim();
        citations.push({
            page: 1,
            snippet: firstSnippet
        });
    }
    return citations.slice(0, 5); // Limit to 5 citations
}
/**
 * Process with OpenAI API (alias for main function)
 * Kept for backward compatibility
 */
async function processWithOpenAIAPI(text, fileName) {
    return processMedicalDocumentWithAI(text, fileName);
}
//# sourceMappingURL=aiMedicalService.js.map