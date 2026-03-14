
import { Symbol, MarketDetails, Candle } from '../types';
import { ASSETS } from '../constants';

// --- ULTRA-HIGH PERFORMANCE MEMORY BUFFER ---
const candleCache: Record<string, Candle[]> = {};
const priceCache: Record<string, any> = {};

// Initialize basic price cache with static defaults
(Object.keys(ASSETS) as Symbol[]).forEach(sym => {
  const initial = ASSETS[sym].INITIAL_PRICE;
  priceCache[sym] = {
    price: initial,
    high: initial * 1.005,
    low: initial * 0.995,
    volume: Math.floor(Math.random() * 100000),
    openPrice: initial,
    initialized: false
  };
});

let ws: WebSocket | null = null;
const cryptoSymbolMap: Record<string, Symbol> = {
    'btcusdt': 'BTCUSD', 'ethusdt': 'ETHUSD', 'solusdt': 'SOLUSD',
    'dogeusdt': 'DOGEUSD', 'xrpusdt': 'XRPUSD', 'adausdt': 'ADAUSD',
    'avaxusdt': 'AVAXUSD', 'dotusdt': 'DOTUSD', 'linkusdt': 'LINKUSD',
    'ltcusdt': 'LTCUSD', 'paxgusdt': 'XAUUSD'
};

const binanceSymbolMap: Partial<Record<Symbol, string>> = {
  BTCUSD: 'BTCUSDT', ETHUSD: 'ETHUSDT', SOLUSD: 'SOLUSDT', DOGEUSD: 'DOGEUSDT', XRPUSD: 'XRPUSDT',
  ADAUSD: 'ADAUSDT', AVAXUSD: 'AVAXUSDT', DOTUSD: 'DOTUSDT', LINKUSD: 'LINKUSDT', LTCUSD: 'LTCUSDT', XAUUSD: 'PAXGUSDT'
};

const connectCryptoStream = () => {
    if (ws) return;
    const streams = Object.keys(cryptoSymbolMap).map(s => `${s}@ticker`).join('/');
    ws = new WebSocket(`wss://stream.binance.com:9443/ws/${streams}`);
    ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        if (message.s) {
            const targetSymbol = cryptoSymbolMap[message.s.toLowerCase()];
            if (targetSymbol && priceCache[targetSymbol]) {
                priceCache[targetSymbol].price = parseFloat(message.c);
                priceCache[targetSymbol].high = parseFloat(message.h);
                priceCache[targetSymbol].low = parseFloat(message.l);
                priceCache[targetSymbol].volume = parseFloat(message.v);
                priceCache[targetSymbol].openPrice = parseFloat(message.o);
                priceCache[targetSymbol].initialized = true;
            }
        }
    };
    ws.onclose = () => { ws = null; setTimeout(connectCryptoStream, 5000); };
};

connectCryptoStream();

export const getLatestPrice = (symbol: Symbol): number => priceCache[symbol]?.price || ASSETS[symbol].INITIAL_PRICE;

export const getMarketDetails = (symbol: Symbol): MarketDetails => {
   const data = priceCache[symbol];
   const asset = ASSETS[symbol];
   const bid = data.price - (asset.SPREAD / 2);
   const ask = data.price + (asset.SPREAD / 2);
   const change24hPercent = data.openPrice !== 0 ? ((data.price - data.openPrice) / data.openPrice) * 100 : 0;
   return { price: data.price, bid, ask, high: data.high, low: data.low, volume: data.volume, change24h: data.price - data.openPrice, change24hPercent, category: asset.CATEGORY };
};

const generateMockCandles = (symbol: Symbol, interval: string, limit: number): Candle[] => {
    const candles: Candle[] = [];
    let price = getLatestPrice(symbol) || ASSETS[symbol].INITIAL_PRICE;
    const now = Date.now();
    const multipliers: Record<string, number> = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
    const step = (multipliers[interval] || 900) * 1000;
    const volatility = price * 0.001;

    for (let i = limit; i > 0; i--) {
        const change = (Math.random() - 0.5) * volatility;
        const o = price;
        const c = price + change;
        candles.push({
            time: now - (i * step), open: o, high: Math.max(o, c) + Math.random()*volatility*0.2,
            low: Math.min(o, c) - Math.random()*volatility*0.2, close: c, volume: Math.random()*500
        });
        price = c;
    }
    return candles;
};

/**
 * SYNCHRONOUS GETTER
 * Returns cached data immediately if available. Used for "nanosecond" chart loads.
 */
export const getCachedCandlesSync = (symbol: Symbol, interval: string): Candle[] | null => {
    const key = `${symbol}_${interval}`;
    return candleCache[key] || null;
};

/**
 * FAST FETCH ENGINE
 */
export const fetchCandles = async (symbol: Symbol, interval: string = '15m', limit: number = 1000): Promise<Candle[]> => {
    const key = `${symbol}_${interval}`;
    
    // Check memory first
    if (candleCache[key]) {
        // Return instantly, fetch fresh in background
        fetchFreshCandles(symbol, interval, limit, key);
        return [...candleCache[key]];
    }

    return fetchFreshCandles(symbol, interval, limit, key);
};

const fetchFreshCandles = async (symbol: Symbol, interval: string, limit: number, key: string): Promise<Candle[]> => {
    const binanceSymbol = binanceSymbolMap[symbol];
    let candles: Candle[];
    
    if (!binanceSymbol) {
        candles = generateMockCandles(symbol, interval, limit);
    } else {
        try {
            const res = await fetch(`https://api.binance.com/api/v3/klines?symbol=${binanceSymbol}&interval=${interval}&limit=${limit}`);
            if (!res.ok) throw new Error();
            const data = await res.json();
            candles = data.map((d: any) => ({
                time: d[0], 
                open: parseFloat(d[1]), 
                high: parseFloat(d[2]),
                low: parseFloat(d[3]), 
                close: parseFloat(d[4]), 
                volume: parseFloat(d[5])
            }));
        } catch (e) {
            candles = generateMockCandles(symbol, interval, limit);
        }
    }
    
    candleCache[key] = candles;
    return candles;
};

/**
 * AGGRESSIVE PRE-SEEDER
 */
const preseedCache = async () => {
    const intervals = ['1m', '5m', '15m', '1h', '4h', '1d'];
    const priority: Symbol[] = ['XAUUSD', 'BTCUSD', 'ETHUSD', 'SOLUSD'];
    const allSymbols = Object.keys(ASSETS) as Symbol[];
    
    // Immediate Priority
    for (const sym of priority) {
        for (const tf of intervals) {
            fetchFreshCandles(sym, tf, 1000, `${sym}_${tf}`);
        }
    }

    // Secondary background fill
    setTimeout(() => {
        allSymbols.forEach(sym => {
            if (!priority.includes(sym)) {
                intervals.forEach(tf => fetchFreshCandles(sym, tf, 1000, `${sym}_${tf}`));
            }
        });
    }, 1500);
};

preseedCache();
