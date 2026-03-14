
import { GoogleGenAI, Type } from "@google/genai";
import { MarketAnalysis, TradeType, NewsSource, Symbol, EconomicEvent, BacktestScenario } from "../types";

const cleanJson = (text: string): string => {
  if (!text) return "[]";
  let content = text;
  const match = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (match) content = match[1];
  const firstOpen = content.indexOf('[');
  const lastOpen = content.lastIndexOf(']');
  const firstBrace = content.indexOf('{');
  const lastBrace = content.lastIndexOf('}');
  
  // Try to find the best fit for JSON
  if (firstOpen !== -1 && (firstBrace === -1 || firstOpen < firstBrace)) {
    return content.substring(firstOpen, lastOpen + 1);
  }
  return content.substring(firstBrace, lastBrace + 1);
};

export const fetchEconomicEvents = async (): Promise<EconomicEvent[]> => {
  if (!process.env.API_KEY) return [];

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";

  try {
    const response = await ai.models.generateContent({
      model,
      contents: "List the top 10 most critical global economic events for this week (USD, EUR, GBP). Focus on High Impact data like CPI, Rates, or NFP.",
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              time: { type: Type.STRING, description: "Format: Day HH:MM (e.g., Wed 14:30)" },
              currency: { type: Type.STRING },
              event: { type: Type.STRING },
              impact: { type: Type.STRING, enum: ["HIGH", "MEDIUM", "LOW"] },
              forecast: { type: Type.STRING },
              previous: { type: Type.STRING }
            },
            required: ["time", "currency", "event", "impact", "forecast", "previous"]
          }
        }
      },
    });

    const text = response.text || "[]";
    return JSON.parse(text);
  } catch (error) {
    console.error("AI Calendar Fetch Failed:", error);
    return [];
  }
};

export const analyzeMarket = async (symbol: Symbol): Promise<MarketAnalysis> => {
  if (!process.env.API_KEY) return { symbol, timestamp: Date.now(), decision: TradeType.HOLD, sentimentScore: 0, sentimentCategory: 'NEUTRAL', reasoning: "API Key missing.", sources: [], strategy: 'SENTIMENT' };
  
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";
  
  const prompt = `Perform a high-precision market analysis for ${symbol} based on real-time global news, economic reports (inflation, interest rates), and geopolitical events. 
  
  Your goal is to decide if we should BUY, SELL, or HOLD based on CURRENT market sentiment.
  
  Respond ONLY with a JSON object:
  {
    "decision": "BUY" | "SELL" | "HOLD",
    "sentimentScore": number (between 0.0 and 1.0),
    "sentimentCategory": "POSITIVE" | "NEGATIVE" | "NEUTRAL",
    "reasoning": "A concise explanation of the most relevant news found"
  }`;

  try {
    const response = await ai.models.generateContent({ 
      model, 
      contents: prompt, 
      config: { 
        tools: [{ googleSearch: {} }] 
      } 
    });

    const text = response.text || "{}";
    const cleaned = cleanJson(text);
    const data = JSON.parse(cleaned);
    
    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources = groundingChunks
      .filter((c: any) => c.web?.uri)
      .map((c: any) => ({ 
        title: c.web.title || "Market News Source", 
        url: c.web.uri 
      }));

    return { 
      symbol, 
      timestamp: Date.now(), 
      decision: data.decision || TradeType.HOLD, 
      sentimentScore: data.sentimentScore || 0, 
      sentimentCategory: data.sentimentCategory || 'NEUTRAL', 
      reasoning: data.reasoning || "No news found.", 
      sources, 
      strategy: 'SENTIMENT' 
    };
  } catch (error) { 
    console.error("AI Analysis Error:", error);
    return { symbol, timestamp: Date.now(), decision: TradeType.HOLD, sentimentScore: 0, sentimentCategory: 'NEUTRAL', reasoning: "Error analyzing news.", sources: [], strategy: 'SENTIMENT' }; 
  }
};

export const evaluateCustomLogic = async (symbol: Symbol, price: number, logic: string): Promise<MarketAnalysis> => {
  if (!process.env.API_KEY) return { symbol, timestamp: Date.now(), decision: TradeType.HOLD, sentimentScore: 0, sentimentCategory: 'NEUTRAL', reasoning: "API Key missing.", sources: [], strategy: 'CUSTOM_AI' };
  
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";

  const prompt = `You are a Trading Logic Runtime. Evaluate a user's custom trading logic against current market data.
  
  User Symbol: ${symbol}
  Current Price: ${price}
  User Logic: "${logic}"
  
  Analyze if the current price and conditions satisfy the user's logic. If the user provided code or text, interpret it as a trading instruction.
  
  Respond ONLY with a JSON object:
  {
    "decision": "BUY" | "SELL" | "HOLD",
    "reasoning": "Explain why the logic was or wasn't triggered based on current data",
    "customParams": {
      "lotSize": number (suggested, or 0.1 default),
      "stopLoss": number (price level, or undefined),
      "takeProfit": number (price level, or undefined)
    }
  }`;

  try {
    const response = await ai.models.generateContent({ 
      model, 
      contents: prompt,
      config: { responseMimeType: "application/json" }
    });
    const data = JSON.parse(response.text || "{}");
    return {
      symbol,
      timestamp: Date.now(),
      decision: data.decision || TradeType.HOLD,
      sentimentScore: 0,
      sentimentCategory: 'NEUTRAL',
      reasoning: data.reasoning || "Logic evaluated.",
      sources: [],
      strategy: 'CUSTOM_AI',
      customParams: data.customParams
    };
  } catch (error) {
    return { symbol, timestamp: Date.now(), decision: TradeType.HOLD, sentimentScore: 0, sentimentCategory: 'NEUTRAL', reasoning: "Logic processing error.", sources: [], strategy: 'CUSTOM_AI' };
  }
};

export const generateChatResponse = async (message: string, contextData: string, imageBase64?: string): Promise<string> => {
  if (!process.env.API_KEY) return "Error: API Key is missing.";
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview"; 
  const parts: any[] = [];
  if (imageBase64) parts.push({ inlineData: { data: imageBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, ""), mimeType: "image/png" } });
  parts.push({ text: `Context: ${contextData}\n\nUser: ${message}` });
  try {
    const response = await ai.models.generateContent({ model, contents: { parts }, config: { tools: [{ googleSearch: {} }] } });
    return response.text || "No response.";
  } catch (error) { return "Error connecting to AI core."; }
};

export const verifyIdentityDocuments = async (frontBase64: string, backBase64: string): Promise<{ isVerified: boolean, reason: string, dob?: string }> => {
  if (!process.env.API_KEY) return { isVerified: false, reason: "Neural core offline." };
  
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";

  const prompt = `Analyze these two identity document images (front and back). 
  Extract the Date of Birth (DOB). 
  The current date is ${new Date().toLocaleDateString()}.
  
  RULES:
  1. User MUST be 18 years or older to be verified.
  2. If the DOB is missing or illegible, reject verification.
  3. If the user is under 18, reject verification.
  
  Return ONLY a JSON object:
  {
    "isVerified": boolean,
    "reason": "Clear explanation of the decision",
    "dob": "YYYY-MM-DD"
  }`;

  try {
    const frontData = frontBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");
    const backData = backBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");

    const response = await ai.models.generateContent({
      model,
      contents: {
        parts: [
          { inlineData: { data: frontData, mimeType: "image/png" } },
          { inlineData: { data: backData, mimeType: "image/png" } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            isVerified: { type: Type.BOOLEAN },
            reason: { type: Type.STRING },
            dob: { type: Type.STRING }
          },
          required: ["isVerified", "reason"]
        }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("KYC AI Error:", error);
    return { isVerified: false, reason: "Internal scanning error. Please try again with clearer photos." };
  }
};

export const generateBacktestData = async (): Promise<BacktestScenario[]> => {
  if (!process.env.API_KEY) return [];
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const model = "gemini-3-flash-preview";

  const prompt = `Generate 10 hypothetical historical market news scenarios for backtesting a trading strategy.
  Each scenario needs a unique ID, a date, a news headline, a sentiment (POSITIVE, NEGATIVE, or NEUTRAL), and a price change value.
  Return as a JSON array of objects.`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              date: { type: Type.STRING },
              headline: { type: Type.STRING },
              sentiment: { type: Type.STRING, enum: ["POSITIVE", "NEGATIVE", "NEUTRAL"] },
              priceChange: { type: Type.NUMBER },
            },
            required: ["id", "date", "headline", "sentiment", "priceChange"]
          }
        }
      },
    });

    const text = response.text || "[]";
    const data = JSON.parse(text);
    return data.map((item: any) => ({
      ...item,
      simulatedPnL: 0
    }));
  } catch (error) {
    console.error("Backtest Generation Failed:", error);
    return [];
  }
};
