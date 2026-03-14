
import React, { useState } from 'react';
import CandlestickChart from '../CandlestickChart';
import InstrumentList from '../InstrumentList';
import OrderPanel from '../OrderPanel';
import OpenTradesPanel from '../OpenTradesPanel';
import OrderBook from '../OrderBook';
import CustomBotPanel from '../CustomBotPanel';
import { Symbol, Trade, RiskSettings, TradeType, BotStrategy, BotState, MarketDetails, Alert, NebulaV5Settings } from '../../types';
import { Sparkles, User, X, ChevronDown, Clock, LayoutDashboard, ShoppingCart, BarChart2 } from 'lucide-react';

interface TerminalViewProps {
  symbol: Symbol;
  prices: Record<Symbol, number>;
  trades: Trade[];
  marketDetails: Record<Symbol, MarketDetails>;
  riskSettings: RiskSettings;
  balance: number;
  botState: BotState;
  onRiskUpdate: (settings: RiskSettings) => void;
  onManualTrade: (type: TradeType, lots: number, slDist: number, tpDist: number, limitPrice?: number) => void;
  onCloseTrade: (id: string) => void;
  onUpdateTrade: (id: string, sl: number, tp: number) => void;
  isBotActive: boolean;
  onToggleBot: () => void;
  isAnalyzing: boolean;
  onAnalyze: () => void;
  activeStrategy: BotStrategy;
  onSetStrategy: (s: BotStrategy) => void;
  selectedTimeframe: string;
  onSetTimeframe: (tf: string) => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onSelectSymbol: (symbol: Symbol) => void;
  alerts: Alert[];
  onAddAlert: (price: number, type: 'ABOVE' | 'BELOW') => void;
  onRemoveAlert: (id: string) => void;
  nebulaV5Settings: NebulaV5Settings;
  onUpdateNebulaV5Settings: (s: NebulaV5Settings) => void;
  logs?: any[];
  onUpdateCustomLogic: (logic: string) => void;
}

const TerminalView: React.FC<TerminalViewProps> = (props) => {
  const [openTabs, setOpenTabs] = useState<Symbol[]>([props.symbol]);
  const [showTfMenu, setShowTfMenu] = useState(false);
  const [activeTf, setActiveTf] = useState(props.selectedTimeframe || '15m');
  
  // Mobile UI States
  const [isMarketsOpen, setIsMarketsOpen] = useState(false);
  const [isOrderOpen, setIsOrderOpen] = useState(false);

  const timeframes = [
    { id: '1m', label: '1 min' },
    { id: '5m', label: '5 min' },
    { id: '15m', label: '15 min' },
    { id: '1h', label: '1 hour' },
    { id: '4h', label: '4 hour' },
    { id: '1d', label: '1 day' },
  ];

  const handleTabSelect = (s: Symbol) => {
    props.onSelectSymbol(s);
    if (!openTabs.includes(s)) setOpenTabs([...openTabs, s]);
    setIsMarketsOpen(false);
  };

  const handleTfChange = (tf: string) => {
    setActiveTf(tf);
    props.onSetTimeframe(tf);
    setShowTfMenu(false);
  };

  const handleToggleCustomBot = () => {
    if (props.botState.strategy === 'CUSTOM_AI' && props.isBotActive) {
        props.onToggleBot();
    } else {
        props.onSetStrategy('CUSTOM_AI');
        if (!props.isBotActive) props.onToggleBot();
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col bg-[#0b0c10] select-none overflow-y-auto custom-scrollbar pb-10">
      {/* Top Bar */}
      <header className="h-12 border-b border-white/5 flex items-center justify-between px-4 bg-[#121418] sticky top-0 z-[100] shrink-0">
          <div className="flex items-center gap-4 lg:gap-6">
              <div className="flex items-center gap-2">
                  <div className="w-6 h-6 bg-blue-600 rounded flex items-center justify-center shadow-[0_0_10px_rgba(59,130,246,0.4)]">
                    <Sparkles size={14} className="text-white" />
                  </div>
                  <span className="hidden sm:inline font-bold text-[10px] text-white font-sans uppercase tracking-[0.2em]">Nebula<span className="text-blue-500">market</span></span>
              </div>
              <div className="h-8 w-px bg-white/5 mx-1 hidden sm:block"></div>
              
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-[150px] sm:max-w-none">
                {openTabs.map(t => (
                    <div 
                      key={t} 
                      onClick={() => props.onSelectSymbol(t)}
                      className={`px-3 sm:px-4 py-1.5 rounded-t-md cursor-pointer text-[10px] font-bold uppercase transition-all flex items-center gap-2 relative flex-shrink-0 ${props.symbol === t ? 'bg-[#1e222d] text-blue-400 border-b-2 border-blue-500' : 'text-slate-500 hover:text-slate-300'}`}
                    >
                        <span>{t}</span>
                        {openTabs.length > 1 && (
                          <X 
                            size={10} 
                            onClick={(e) => { e.stopPropagation(); setOpenTabs(openTabs.filter(x => x !== t)); }} 
                            className="hover:text-rose-500 transition-colors" 
                          />
                        )}
                    </div>
                ))}
              </div>
          </div>

          <div className="flex items-center gap-2 lg:gap-4">
              <div className="hidden lg:flex items-center gap-6 text-[10px] font-mono mr-2">
                  <div className="flex flex-col items-end leading-tight"><span className="text-slate-500 uppercase text-[8px] font-sans font-black">Equity</span><span className="text-white font-bold">{props.botState.equity.toLocaleString()} USD</span></div>
                  <div className="flex flex-col items-end leading-tight"><span className="text-slate-500 uppercase text-[8px] font-sans font-black">Balance</span><span className="text-slate-400">{props.balance.toLocaleString()} USD</span></div>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button onClick={props.onOpenDeposit} className="bg-blue-600 text-white px-3 sm:px-5 py-2 rounded text-[10px] font-black uppercase tracking-widest hover:bg-blue-500 transition-all shadow-lg shadow-blue-500/10 active:scale-95">Deposit</button>
                <button onClick={props.onOpenWithdraw} className="bg-transparent text-slate-400 border border-white/10 px-3 sm:px-5 py-2 rounded text-[10px] font-black uppercase tracking-widest hover:text-white hover:bg-white/5 transition-all active:scale-95">Withdraw</button>
              </div>
              <User size={16} className="text-slate-500 cursor-pointer hover:text-white ml-2" />
          </div>
      </header>

      {/* Main Grid */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_320px] relative">
        
        {/* Main Content Area */}
        <main className="flex flex-col min-w-0 bg-[#0b0c10] relative">
            {/* Chart Toolbar */}
            <div className="h-10 bg-[#121418] border-b border-white/5 flex items-center px-4 gap-4 z-40 shrink-0 sticky top-12">
                <div className="relative">
                    <button 
                      onClick={() => setShowTfMenu(!showTfMenu)}
                      className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded hover:bg-white/10 text-[10px] font-bold text-slate-300 transition-all"
                    >
                        <Clock size={12} />
                        <span className="uppercase">{timeframes.find(tf => tf.id === activeTf)?.label}</span>
                        <ChevronDown size={10} />
                    </button>
                    {showTfMenu && (
                      <div className="absolute top-full left-0 mt-1 w-32 bg-[#1e222d] border border-white/10 rounded shadow-2xl z-[100] py-1">
                        {timeframes.map(tf => (
                          <button 
                            key={tf.id} 
                            onClick={() => handleTfChange(tf.id)}
                            className={`w-full text-left px-4 py-2 text-[10px] font-bold uppercase transition-colors ${activeTf === tf.id ? 'text-blue-400 bg-blue-500/5' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}
                          >
                            {tf.label}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
                
                <div className="h-4 w-px bg-white/5 mx-1 hidden xs:block"></div>
                
                <div className="flex items-center gap-4 text-[10px] font-mono">
                    <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 uppercase font-sans font-bold">High:</span>
                        <span className="text-emerald-500 font-bold">{props.marketDetails[props.symbol]?.high.toFixed(2) || '0.00'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <span className="text-slate-500 uppercase font-sans font-bold">Low:</span>
                        <span className="text-rose-500 font-bold">{props.marketDetails[props.symbol]?.low.toFixed(2) || '0.00'}</span>
                    </div>
                </div>

                <div className="lg:hidden ml-auto flex gap-2">
                   <button onClick={() => setIsMarketsOpen(true)} className="p-1.5 bg-white/5 rounded text-slate-400"><LayoutDashboard size={14}/></button>
                   <button onClick={() => setIsOrderOpen(true)} className="p-1.5 bg-blue-600/20 rounded text-blue-400"><ShoppingCart size={14}/></button>
                </div>
            </div>

            <div className="h-[500px] lg:h-[600px] relative shrink-0">
               <CandlestickChart 
                  symbol={props.symbol} 
                  currentPrice={props.prices[props.symbol]} 
                  timeframe={activeTf}
                  trades={props.trades}
                  onUpdateTrade={props.onUpdateTrade}
               />
            </div>

            <div className="min-h-[340px] border-t border-white/5 shrink-0 flex flex-col bg-[#121418]">
               <OpenTradesPanel 
                  trades={props.trades} 
                  prices={props.prices} 
                  onCloseTrade={props.onCloseTrade}
                  onUpdateTrade={props.onUpdateTrade}
                  logs={props.logs}
                  renderFooter={() => (
                    <div className="h-[80px] shrink-0 border-t border-white/5">
                       <InstrumentList 
                         activeSymbol={props.symbol} 
                         onSelect={handleTabSelect} 
                         marketDetails={props.marketDetails} 
                         variant="horizontal"
                       />
                    </div>
                  )}
               />
            </div>
        </main>

        {/* Right Execution Sidebar */}
        <aside className={`fixed inset-y-0 lg:inset-y-auto lg:sticky lg:top-12 right-0 w-[320px] lg:h-[calc(100vh-4rem)] z-[200] lg:z-[60] transform lg:translate-x-0 transition-transform duration-300 border-l border-white/5 bg-[#121418] flex flex-col shadow-2xl ${isOrderOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}`}>
             <div className="lg:hidden p-4 border-b border-white/5 flex justify-between items-center bg-black/40">
                <span className="text-[10px] font-black uppercase text-blue-500 tracking-widest">Execution Core</span>
                <button onClick={() => setIsOrderOpen(false)}><X size={18} className="text-slate-500"/></button>
             </div>
             <div className="flex-1 overflow-y-auto custom-scrollbar">
                 <OrderPanel 
                    symbol={props.symbol}
                    marketDetails={props.marketDetails[props.symbol]}
                    riskSettings={props.riskSettings}
                    balance={props.balance}
                    onManualTrade={props.onManualTrade}
                    isBotActive={props.isBotActive}
                    onToggleBot={props.onToggleBot}
                    isAnalyzing={props.isAnalyzing}
                    onAnalyze={props.onAnalyze}
                    activeStrategy={props.activeStrategy}
                    onSetStrategy={props.onSetStrategy}
                    onRiskUpdate={props.onRiskUpdate}
                    nebulaV5Settings={props.nebulaV5Settings}
                    onUpdateNebulaV5Settings={props.onUpdateNebulaV5Settings}
                 />
                 
                 {/* CUSTOM AI BOT PANEL ADDED ABOVE ORDER BOOK */}
                 <CustomBotPanel 
                    isActive={props.botState.isRunning && props.botState.strategy === 'CUSTOM_AI'}
                    onToggle={handleToggleCustomBot}
                    logic={props.botState.customLogic || ''}
                    onLogicChange={props.onUpdateCustomLogic}
                    onDeploy={() => {}}
                 />

                 <OrderBook symbol={props.symbol} currentPrice={props.prices[props.symbol]} />
             </div>
        </aside>
      </div>

      {/* Footer Status Bar */}
      <footer className="h-6 bg-black border-t border-white/5 flex items-center justify-between px-4 fixed bottom-0 left-0 w-full z-[100]">
          <div className="flex items-center gap-6 text-[8px] font-mono text-slate-600 uppercase tracking-[0.2em] font-bold">
              <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]"></div>
                  <span className="hidden sm:inline">Data Link: 2ms</span>
              </div>
              <div className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${props.isBotActive ? 'bg-blue-500 shadow-[0_0_8px_#3b82f6]' : 'bg-slate-800'}`}></div>
                  <span>Strategy: {props.isBotActive ? 'Running' : 'Standby'}</span>
              </div>
          </div>
          <div className="text-[8px] font-mono text-slate-700 uppercase tracking-[0.3em] font-black">
              Nebula System OS 2.0.1
          </div>
      </footer>
    </div>
  );
};

export default TerminalView;
