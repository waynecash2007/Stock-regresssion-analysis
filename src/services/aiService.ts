import { GoogleGenAI } from "@google/genai";

export const getModelAnalysisComment = async (
  symbol: string,
  modelName: string,
  accuracy: number,
  predictions: number[],
  history: any[]
): Promise<string> => {
  try {
    // Initialize inside the function to ensure we use the latest key and avoid global state issues
    // Try both variable names as the environment might inject either
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
      console.warn("No API key found for Gemini");
      return "AI analysis unavailable (Missing API Key).";
    }
    
    const ai = new GoogleGenAI({ apiKey });

    const lastClose = history[history.length - 1].close;
    const prompt = `
      Analyze the ${modelName} prediction for stock ${symbol}.
      Current Price: ${lastClose.toFixed(2)}
      Model Accuracy: ${accuracy.toFixed(1)}%
      Predicted Next 5 Days: ${predictions.map(p => p.toFixed(2)).join(', ')}
      
      Provide a concise, professional financial commentary on this prediction. 
      Is the model reliable based on its accuracy? 
      What does the trend suggest? 
      Keep it under 150 words.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: prompt,
    });

    return response.text || "Analysis unavailable.";
  } catch (error) {
    console.error("AI Analysis failed:", error);
    return "AI analysis currently unavailable.";
  }
};

export const getTechnicalAnalysisComment = async (
  symbol: string,
  indicatorName: string,
  indicatorValue: any,
  lastClose: number
): Promise<string> => {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
      console.warn("No API key found for Gemini");
      return "AI analysis unavailable (Missing API Key).";
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
      Analyze the ${indicatorName} for stock ${symbol}.
      Current Price: ${lastClose.toFixed(2)}
      Indicator Value/Status: ${JSON.stringify(indicatorValue)}
      
      Provide a concise technical analysis comment. 
      What does this indicator suggest (Overbought, Oversold, Bullish, Bearish)?
      How reliable is this signal typically?
      Keep it under 100 words.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: prompt,
    });

    return response.text || "Analysis unavailable.";
  } catch (error) {
    console.error("AI Analysis failed:", error);
    return "AI analysis currently unavailable.";
  }
};

export const getCompanyBackgroundAnalysis = async (
  symbol: string,
  companyName: string,
  currentPrice: number
): Promise<{
  management: string;
  sector: string;
  financials: string;
  directors: string;
  financialMetrics: {
    year: string;
    revenue: number;
    netIncome: number;
    cashFlow: number;
    debtToEquity: number;
  }[];
}> => {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
      return {
        management: "API Key missing.",
        sector: "API Key missing.",
        financials: "API Key missing.",
        directors: "API Key missing.",
        financialMetrics: []
      };
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
      Act as a senior financial analyst and professional auditor. Conduct a deep-dive due diligence review for ${companyName} (${symbol}).
      Current Stock Price: ${currentPrice}

      **CRITICAL INSTRUCTION**: Use Google Search to find the MOST RECENT financial data, including the latest 10-K/10-Q filings, earnings call transcripts, and news from the last 3 months. Do not rely on outdated training data.

      Please provide a detailed response in JSON format with exactly five fields: "management", "sector", "financials", "directors", and "financialMetrics".

      1. "management": Analyze the company background and specifically the management board's performance, track record, and corporate governance. Mention any recent leadership changes.
      2. "sector": Analyze the company's sector performance, market position, and future growth expectations. Include recent industry trends.
      3. "financials": Act as a professional auditor. Review the company's financial health over the last 3 years, emphasizing the MOST RECENT reported quarter. 
         - Analyze key ratios, cash flow stability, and debt levels.
         - Compare with key competitors in the same sector.
         - Highlight any red flags or strengths.
      4. "directors": Conduct a detailed background check on the key directors (CEO, Chairman, and Board members). 
         - Find their professional history over the last 10 years.
         - Analyze their past performance in other companies.
         - **CRITICAL**: Search for any "black history", controversies, legal issues, regulatory sanctions, or ethical concerns.
      5. "financialMetrics": Provide a list of key financial data for the last 3 fiscal years (or TTM if available) for charting. 
         Each object in the list should have: "year" (string, e.g., "2023" or "TTM"), "revenue" (number in millions), "netIncome" (number in millions), "cashFlow" (number in millions), "debtToEquity" (number).
      
      Ensure the tone is professional, objective, and detailed.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        // responseMimeType: "application/json" // Disable to avoid conflict with search tool
      }
    });

    const responseText = response.text;
    if (!responseText) throw new Error("Empty response from AI");
    
    // Clean up potential markdown code blocks if the model includes them despite JSON mode
    const cleanedJson = responseText.replace(/```json\n?|```/g, '').trim();
    
    // Try to find JSON object if there is extra text
    const jsonMatch = cleanedJson.match(/\{[\s\S]*\}/);
    const jsonString = jsonMatch ? jsonMatch[0] : cleanedJson;
    
    return JSON.parse(jsonString);

  } catch (error) {
    console.error("Background Analysis failed:", error);
    return {
      management: "Analysis unavailable due to error.",
      sector: "Analysis unavailable due to error.",
      financials: "Analysis unavailable due to error.",
      directors: "Analysis unavailable due to error.",
      financialMetrics: []
    };
  }
};
