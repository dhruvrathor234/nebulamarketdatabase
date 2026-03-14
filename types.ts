
export type Symbol = 
  | 'XAUUSD' | 'XAGUSD' | 'WTIUSD'
  | 'BTCUSD' | 'ETHUSD' | 'SOLUSD' | 'DOGEUSD' | 'XRPUSD' | 'ADAUSD' | 'AVAXUSD' | 'DOTUSD' | 'LINKUSD' | 'LTCUSD';

export type AssetCategory = 'CRYPTO' | 'FOREX' | 'COMMODITIES';

export enum TradeType {
  BUY = 'BUY',
  SELL = 'SELL',
  HOLD = 'HOLD',
  LIMIT_BUY = 'LIMIT_BUY',
  LIMIT_SELL = 'LIMIT_SELL'
}

export type View = 'DASHBOARD' | 'TERMINAL' | 'BUILDER' | 'INTELLIGENCE' | 'PORTFOLIO' | 'ASSISTANT' | 'PROFILE';
export type BotStrategy = 'SENTIMENT' | 'TECHNICAL_V2' | 'NEBULA_V5' | 'NEBULA_V6' | 'CUSTOM_AI';

export interface MarketDetails {
  price: number;
  bid: number;
  ask: number;
  high: number;
  low: number;
  volume: number;
  change24h: number;
  change24hPercent: number;
  category: AssetCategory;
}

export interface Alert {
  id: string;
  symbol: Symbol;
  price: number;
  type: 'ABOVE' | 'BELOW';
  createdAt: number;
}

export interface Trade {
  id: string;
  symbol: Symbol;
  type: TradeType;
  entryPrice: number;
  limitPrice?: number;
  closePrice?: number;
  lotSize: number;
  stopLoss: number;
  takeProfit?: number;
  riskPercentage: number;
  pnl?: number;
  openTime: number;
  closeTime?: number;
  status: 'OPEN' | 'CLOSED' | 'PENDING';
}

export interface BotState {
  isRunning: boolean;
  strategy: BotStrategy; 
  balance: number;
  equity: number;
  lastRunTime: number | null;
  statusMessage: string;
  customLogic?: string;
}

export interface RiskSettings {
  riskPercentage: number;
  stopLossDistance: number;
  takeProfitDistance: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  image?: string;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface NewsSource {
  title: string;
  url: string;
}

export interface TechnicalIndicators {
  rsi: number;
  pivotState: number;
  maCrossover: 'BULLISH' | 'BEARISH';
  trend: 'UP' | 'DOWN';
}

export interface MarketAnalysis {
  symbol: Symbol;
  timestamp: number;
  decision: TradeType;
  sentimentScore: number;
  sentimentCategory: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  reasoning: string;
  sources: NewsSource[];
  strategy: BotStrategy;
  suggestedSL?: number;
  technical?: TechnicalIndicators;
  customParams?: {
    lotSize?: number;
    stopLoss?: number;
    takeProfit?: number;
  };
}

export interface EconomicEvent {
  time: string;
  currency: string;
  event: string;
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  forecast: string;
  previous: string;
}

export interface BacktestScenario {
  id: string;
  date: string;
  headline: string;
  sentiment: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
  priceChange: number;
  simulatedPnL: number;
}

export interface NebulaV5Settings {
  basisType: 'ALMA' | 'TEMA' | 'HullMA';
  basisLen: number;
  pivotPeriod: number;
  offsetSigma: number;
  offsetALMA: number;
  timeframe: string;
}
