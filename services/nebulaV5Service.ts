
import { Candle, TradeType, MarketAnalysis, Symbol, NebulaV5Settings } from "../types";

// --- MA UTILS ---

function calculateSMA(values: number[], period: number): number {
  if (values.length < period) return values[values.length - 1];
  const slice = values.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

function calculateWMA(values: number[], period: number): number {
  if (values.length < period) return values[values.length - 1];
  const slice = values.slice(-period);
  const denom = (period * (period + 1)) / 2;
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += slice[i] * (i + 1);
  }
  return sum / denom;
}

function calculateEMA(values: number[], period: number): number {
  if (values.length < period) return values[values.length - 1];
  const alpha = 2 / (period + 1);
  let ema = values[0];
  for (let i = 1; i < values.length; i++) {
    ema = alpha * values[i] + (1 - alpha) * ema;
  }
  return ema;
}

function calculateALMA(values: number[], len: number, offset: number, sigma: number): number {
  if (values.length < len) return values[values.length - 1];
  const m = Math.floor(offset * (len - 1));
  const s = len / sigma;
  const weights: number[] = [];
  let sumW = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.exp(-((i - m) * (i - m)) / (2 * s * s));
    weights.push(w);
    sumW += w;
  }
  let acc = 0;
  const startIdx = values.length - len;
  for (let j = 0; j < len; j++) {
    acc += values[startIdx + j] * weights[j];
  }
  return acc / sumW;
}

function calculateTEMA(values: number[], len: number): number {
  const ema1 = calculateEMA(values, len);
  const ema2 = calculateEMA(values.map((_, i) => calculateEMA(values.slice(0, i + 1), len)), len);
  const ema3 = calculateEMA(values.map((_, i) => calculateEMA(values.map((_, j) => calculateEMA(values.slice(0, j + 1), len)).slice(0, i + 1), len)), len);
  return 3 * (ema1 - ema2) + ema3;
}

function calculateHullMA(values: number[], len: number): number {
  const halfLen = Math.floor(len / 2);
  const sqrtLen = Math.floor(Math.sqrt(len));
  const wmaHalf = values.map((_, i) => calculateWMA(values.slice(0, i + 1), halfLen));
  const wmaFull = values.map((_, i) => calculateWMA(values.slice(0, i + 1), len));
  const diff = wmaHalf.map((v, i) => 2 * v - wmaFull[i]);
  return calculateWMA(diff, sqrtLen);
}

// --- PIVOT UTILS ---

function findPivotLow(lows: number[], prd: number): number | null {
  const n = lows.length;
  if (n < 2 * prd + 1) return null;
  const checkIdx = n - 1 - prd;
  const val = lows[checkIdx];
  for (let i = checkIdx - prd; i <= n - 1; i++) {
    if (i === checkIdx) continue;
    if (lows[i] < val) return null;
  }
  return val;
}

function findPivotHigh(highs: number[], prd: number): number | null {
  const n = highs.length;
  if (n < 2 * prd + 1) return null;
  const checkIdx = n - 1 - prd;
  const val = highs[checkIdx];
  for (let i = checkIdx - prd; i <= n - 1; i++) {
    if (i === checkIdx) continue;
    if (highs[i] > val) return null;
  }
  return val;
}

// Global persistent state for the Bot's pivot tracking
const nebulaStates: Record<string, number> = {}; 

export const analyzeNebulaV5 = (candles: Candle[], symbol: Symbol, config: NebulaV5Settings): MarketAnalysis => {
  const closes = candles.map(c => c.close);
  const opens = candles.map(c => c.open);
  const highs = candles.map(c => c.high);
  const lows = candles.map(c => c.low);
  const currentPrice = closes[closes.length - 1];

  // 1. Calculate Basis Series (Close/Open)
  let closeSeries: number;
  let openSeries: number;

  const calculateVariant = (series: number[]) => {
    switch (config.basisType) {
      case 'ALMA': return calculateALMA(series, config.basisLen, config.offsetALMA, config.offsetSigma);
      case 'TEMA': return calculateTEMA(series, config.basisLen);
      case 'HullMA': return calculateHullMA(series, config.basisLen);
      default: return calculateSMA(series, config.basisLen);
    }
  };

  closeSeries = calculateVariant(closes);
  openSeries = calculateVariant(opens);

  // 2. Pivot State Machine
  const stateKey = `${symbol}_v5`;
  if (nebulaStates[stateKey] === undefined) nebulaStates[stateKey] = 0;
  
  const pLow = findPivotLow(lows, config.pivotPeriod);
  const pHigh = findPivotHigh(highs, config.pivotPeriod);

  // Transition: 0 -> 1 (Wait Bullish Pivot -> Seen)
  if (nebulaStates[stateKey] === 0 && pLow !== null) {
    nebulaStates[stateKey] = 1;
  }
  // Transition: 2 -> 3 (Wait Bearish Pivot -> Seen)
  else if (nebulaStates[stateKey] === 2 && pHigh !== null) {
    nebulaStates[stateKey] = 3;
  }

  // 3. Signal Logic
  const crossover = closeSeries > openSeries && closes[closes.length - 2] <= opens[opens.length - 2];
  const crossunder = closeSeries < openSeries && closes[closes.length - 2] >= opens[opens.length - 2];

  let decision = TradeType.HOLD;
  let reasoning = `NEBULA V5: Monitoring Pivot State ${nebulaStates[stateKey]}. Basis: ${config.basisType}`;

  if (crossover && nebulaStates[stateKey] === 1) {
    decision = TradeType.BUY;
    nebulaStates[stateKey] = 2; // Move to wait for bearish pivot after entry
    reasoning = `NEBULA V5 BUY: Bullish Pivot confirmed + MA Crossover. Entry @ ${currentPrice.toFixed(2)}`;
  } else if (crossunder && nebulaStates[stateKey] === 3) {
    decision = TradeType.SELL;
    nebulaStates[stateKey] = 0; // Move to wait for bullish pivot after entry
    reasoning = `NEBULA V5 SELL: Bearish Pivot confirmed + MA Crossunder. Entry @ ${currentPrice.toFixed(2)}`;
  }

  return {
    symbol,
    timestamp: Date.now(),
    decision,
    sentimentScore: decision === TradeType.BUY ? 0.9 : decision === TradeType.SELL ? -0.9 : 0,
    sentimentCategory: decision === TradeType.BUY ? 'POSITIVE' : decision === TradeType.SELL ? 'NEGATIVE' : 'NEUTRAL',
    reasoning,
    sources: [],
    strategy: 'NEBULA_V5',
    technical: {
      rsi: 50, // Not used in primary signal
      pivotState: nebulaStates[stateKey],
      maCrossover: crossover ? 'BULLISH' : 'BEARISH',
      trend: closeSeries > openSeries ? 'UP' : 'DOWN'
    }
  };
};
