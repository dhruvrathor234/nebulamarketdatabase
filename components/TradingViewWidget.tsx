
// Fixed: Added missing React import to support React.FC and JSX
import React, { useEffect, useRef, memo } from 'react';
import { Symbol } from '../types';

interface TradingViewWidgetProps {
  symbol: Symbol;
}

const TradingViewWidget: React.FC<TradingViewWidgetProps> = ({ symbol }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Map internal symbols to TradingView symbols
    const symbolMap: Record<Symbol, string> = {
      // --- FOREX/COMMODITIES ---
      XAUUSD: 'OANDA:XAUUSD',
      XAGUSD: 'OANDA:XAGUSD',
      WTIUSD: 'OANDA:WTICOUSD',
      // --- CRYPTO ---
      BTCUSD: 'BINANCE:BTCUSDT',
      ETHUSD: 'BINANCE:ETHUSDT',
      SOLUSD: 'BINANCE:SOLUSDT',
      DOGEUSD: 'BINANCE:DOGEUSDT',
      XRPUSD: 'BINANCE:XRPUSDT',
      ADAUSD: 'BINANCE:ADAUSDT',
      AVAXUSD: 'BINANCE:AVAXUSDT',
      DOTUSD: 'BINANCE:DOTUSDT',
      LINKUSD: 'BINANCE:LINKUSDT',
      LTCUSD: 'BINANCE:LTCUSDT'
    };

    const tvSymbol = symbolMap[symbol] || 'BINANCE:BTCUSDT';

    if (containerRef.current) {
      containerRef.current.innerHTML = ''; // Clear previous widget
      
      const script = document.createElement('script');
      script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
      script.type = "text/javascript";
      script.async = true;
      script.innerHTML = JSON.stringify({
        "autosize": true,
        "symbol": tvSymbol,
        "interval": "1",
        "timezone": "Etc/UTC", 
        "theme": "dark",
        "style": "1",
        "locale": "en",
        "enable_publishing": false,
        "hide_top_toolbar": false,
        "hide_legend": false,
        "save_image": false,
        "calendar": false,
        "hide_volume": true,
        "backgroundColor": "rgba(5, 5, 5, 1)", 
        "gridLineColor": "rgba(255, 255, 255, 0.05)",
        "support_host": "https://www.tradingview.com"
      });
      containerRef.current.appendChild(script);
    }
  }, [symbol]);

  return (
    <div className="glass-panel rounded-sm shadow-2xl h-[650px] overflow-hidden flex flex-col relative border-white/5">
      <div className="h-full w-full" ref={containerRef}>
        <div className="flex items-center justify-center h-full text-slate-500 text-xs uppercase tracking-widest animate-pulse">
          Initializing Chart Feed...
        </div>
      </div>
    </div>
  );
};

export default memo(TradingViewWidget);
