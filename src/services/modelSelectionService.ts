import { GoogleGenAI } from "@google/genai";
import { ModelInput } from "../utils/models";

export const selectBestModels = async (
  symbol: string,
  data: ModelInput[]
): Promise<string[]> => {
  try {
    const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!apiKey) {
      console.warn("No API key found, defaulting to standard models.");
      return [
        "Poly2", "Poly3", "SMA", "EMA", "KNN", "LSTM", "RNN", "MLP", "RandomWalk", "WMA"
      ];
    }

    const ai = new GoogleGenAI({ apiKey });

    // Calculate basic stats to give context to AI
    const closes = data.map(d => d.close);
    const n = closes.length;
    const mean = closes.reduce((a, b) => a + b, 0) / n;
    const variance = closes.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / n;
    const stdDev = Math.sqrt(variance);
    const volatility = (stdDev / mean) * 100; // CV
    
    const startPrice = closes[0];
    const endPrice = closes[n - 1];
    const trend = ((endPrice - startPrice) / startPrice) * 100;

    const prompt = `
      You are a quantitative analyst. Analyze the following stock characteristics for ${symbol}:
      - Data Points: ${n} days
      - Volatility (CV): ${volatility.toFixed(2)}%
      - Trend (Period Return): ${trend.toFixed(2)}%
      - Last Price: ${endPrice.toFixed(2)}

      Available Models:
      1. Poly2 (Polynomial Regression Degree 2)
      2. Poly3 (Polynomial Regression Degree 3)
      3. Poly4 (Polynomial Regression Degree 4)
      4. SMA (Simple Moving Average, window 5)
      5. SMA10 (Simple Moving Average, window 10)
      6. EMA (Exponential Moving Average, window 5)
      7. EMA10 (Exponential Moving Average, window 10)
      8. WMA (Weighted Moving Average, window 5)
      9. KNN (K-Nearest Neighbors)
      10. RandomWalk (Random Walk with Drift)
      11. LSTM (Long Short-Term Memory Network)
      12. RNN (Recurrent Neural Network)
      13. MLP (Multi-Layer Perceptron)

      Task: Select the best 10 models from the list above to predict the next 5 days.
      Constraint: DO NOT select Linear Regression (it is excluded).
      Constraint: Prioritize models that handle the given volatility and trend well.
      
      Return ONLY a JSON array of strings with the model keys (e.g., ["Poly2", "LSTM", ...]).
      Do not include any other text.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-flash-latest",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text;
    if (!text) throw new Error("Empty response");
    
    const cleaned = text.replace(/```json\n?|```/g, '').trim();
    const selected: string[] = JSON.parse(cleaned);
    
    // Validate
    const validKeys = [
      "Poly2", "Poly3", "Poly4", 
      "SMA", "SMA10", "EMA", "EMA10", "WMA", 
      "KNN", "RandomWalk", "LSTM", "RNN", "MLP"
    ];
    
    const filtered = selected.filter(k => validKeys.includes(k));
    
    // If we have less than 10, fill up with remaining valid keys
    if (filtered.length < 10) {
      const remaining = validKeys.filter(k => !filtered.includes(k));
      filtered.push(...remaining.slice(0, 10 - filtered.length));
    }
    
    return filtered.slice(0, 10);

  } catch (error) {
    console.error("Model selection failed:", error);
    // Fallback
    return [
      "Poly2", "Poly3", "SMA", "EMA", "KNN", "LSTM", "RNN", "MLP", "RandomWalk", "WMA"
    ];
  }
};
