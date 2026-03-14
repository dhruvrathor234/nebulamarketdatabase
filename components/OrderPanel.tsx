
import React, { useState, useEffect } from 'react';
import { TradeType, Symbol, MarketDetails, RiskSettings, BotStrategy, NebulaV5Settings } from '../types';
import { ASSETS } from '../constants';
import { Power, Bot, Zap, BrainCircuit, ChevronRight, Info, Settings, Target } from 'lucide-react';
import NebulaV5SettingsModal from './NebulaV5SettingsModal';

interface OrderPanelProps {
    symbol: Symbol;
    marketDetails: MarketDetails;
    riskSettings: RiskSettings;
    balance: number;
    onManualTrade: (type: TradeType, lots: number, slDist: number, tpDist: number, limitPrice?: number) => void;
    isBotActive: boolean;
    onToggleBot: () => void;
    isAnalyzing: boolean;
    onAnalyze: () => void;
    activeStrategy: BotStrategy;
    onSetStrategy: (s: BotStrategy) => void;
    onRiskUpdate: (settings: RiskSettings) => void;
    nebulaV5Settings: NebulaV5Settings;
    onUpdateNebulaV5Settings: (s: NebulaV5Settings) => void;
}

const OrderPanel: React.FC<OrderPanelProps> = ({ 
    symbol, 
    marketDetails, 
    riskSettings, 
    balance, 
    onManualTrade,
    isBotActive,
    onToggleBot,
    isAnalyzing,
    onAnalyze,
    activeStrategy,
    onSetStrategy,
    onRiskUpdate,
    nebulaV5Settings,
    onUpdateNebulaV5Settings
}) => {
    const [orderType, setOrderType] = useState<'MARKET' | 'PENDING'>('MARKET');
    const [lots, setLots] = useState(0.20);
    const [limitPrice, setLimitPrice] = useState(0);
    const [useSL, setUseSL] = useState(true);
    const [useTP, setUseTP] = useState(false);
    const [slDist, setSlDist] = useState(10.0);
    const [tpDist, setTpDist] = useState(20.0);
    const [isV5SettingsOpen, setIsV5SettingsOpen] = useState(false);

    const asset = ASSETS[symbol];
    const riskAmount = (balance * riskSettings.riskPercentage) / 100;
    const autoLotSize = riskAmount / (riskSettings.stopLossDistance * asset.CONTRACT_SIZE);

    useEffect(() => {
        setLimitPrice(marketDetails?.price || 0);
        setSlDist(asset.DEFAULT_STOP_LOSS);
        setTpDist(asset.DEFAULT_TAKE_PROFIT);
    }, [symbol]);

    // Update limit price to current price if switching to Pending and it's 0
    useEffect(() => {
        if (orderType === 'PENDING' && limitPrice === 0) {
            setLimitPrice(marketDetails?.price || 0);
        }
    }, [orderType]);

    const BOTS: {id: BotStrategy, name: string, icon: any, desc: string}[] = [
        { id: 'SENTIMENT', name: 'AI News Agent', icon: Bot, desc: 'Real-time Sentiment' },
        { id: 'NEBULA_V5', name: 'Nebula V5', icon: BrainCircuit, desc: 'Trend Pivot Alpha' },
        { id: 'TECHNICAL_V2', name: 'Technical Core', icon: Zap, desc: 'Momentum Scalper' },
        { id: 'NEBULA_V6', name: 'Market Fractal', icon: BrainCircuit, desc: 'Pattern Recognition' },
    ];

    return (
        <div className="flex flex-col h-full bg-[#121418] overflow-hidden select-none">
            <NebulaV5SettingsModal 
                isOpen={isV5SettingsOpen} 
                onClose={() => setIsV5SettingsOpen(false)} 
                settings={nebulaV5Settings} 
                onSave={onUpdateNebulaV5Settings} 
            />

            {/* SELL / BUY BUTTONS */}
            <div className="p-4 grid grid-cols-2 gap-3 shrink-0 border-b border-white/5 bg-black/40">
                <button 
                  onClick={() => onManualTrade(TradeType.SELL, lots, useSL ? slDist : 0, useTP ? tpDist : 0, orderType === 'PENDING' ? limitPrice : undefined)}
                  className="flex flex-col items-center justify-center py-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-all shadow-lg shadow-rose-950/40 active:scale-95"
                >
                    <span className="text-[10px] font-black uppercase tracking-[0.3em]">{orderType === 'PENDING' ? 'Limit Sell' : 'Short'}</span>
                    <span className="text-[12px] font-mono font-bold mt-1">{marketDetails?.bid.toFixed(2)}</span>
                </button>
                <button 
                  onClick={() => onManualTrade(TradeType.BUY, lots, useSL ? slDist : 0, useTP ? tpDist : 0, orderType === 'PENDING' ? limitPrice : undefined)}
                  className="flex flex-col items-center justify-center py-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-lg shadow-blue-950/40 active:scale-95"
                >
                    <span className="text-[10px] font-black uppercase tracking-[0.3em]">{orderType === 'PENDING' ? 'Limit Buy' : 'Long'}</span>
                    <span className="text-[12px] font-mono font-bold mt-1">{marketDetails?.ask.toFixed(2)}</span>
                </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-8 pb-10">
                <div className="space-y-4">
                    <div className="flex gap-1 bg-black/40 p-1 rounded-lg border border-white/5">
                        <button onClick={() => setOrderType('MARKET')} className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all ${orderType === 'MARKET' ? 'bg-[#1e222d] text-white shadow-sm' : 'text-slate-600'}`}>Market</button>
                        <button onClick={() => setOrderType('PENDING')} className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-md transition-all ${orderType === 'PENDING' ? 'bg-[#1e222d] text-white shadow-sm' : 'text-slate-600'}`}>Pending</button>
                    </div>

                    {/* LIMIT PRICE INPUT - ONLY SHOWN FOR PENDING */}
                    {orderType === 'PENDING' && (
                        <div className="space-y-2 animate-fade-in">
                            <div className="flex items-center gap-2 ml-1">
                                <Target size={12} className="text-blue-400" />
                                <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">Entry Price (Limit)</span>
                            </div>
                            <div className="relative">
                                <input 
                                    type="number" 
                                    step="0.01"
                                    value={limitPrice} 
                                    onChange={e => setLimitPrice(parseFloat(e.target.value))} 
                                    className="w-full bg-black/60 border border-blue-500/30 rounded-lg h-10 px-3 text-white font-mono font-bold text-center outline-none focus:border-blue-500/60 transition-all" 
                                />
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-500/50 text-[10px] font-mono font-black">$</div>
                            </div>
                        </div>
                    )}

                    <div className="space-y-2">
                        <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest ml-1">Volume (Lots)</span>
                        <div className="flex gap-2">
                            <button onClick={() => setLots(Math.max(0.01, parseFloat((lots - 0.1).toFixed(2))))} className="w-10 h-10 bg-white/5 rounded-lg border border-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-colors">-</button>
                            <input type="number" value={lots} onChange={e => setLots(parseFloat(e.target.value))} className="flex-1 bg-black/60 border border-white/10 rounded-lg px-3 text-center text-white font-mono font-bold outline-none focus:border-blue-500/40" />
                            <button onClick={() => setLots(parseFloat((lots + 0.1).toFixed(2)))} className="w-10 h-10 bg-white/5 rounded-lg border border-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-colors">+</button>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <label className="flex items-center gap-2 cursor-pointer ml-1">
                                <input type="checkbox" checked={useSL} onChange={e => setUseSL(e.target.checked)} className="accent-blue-500 w-3 h-3" />
                                <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">S/L (Pts)</span>
                            </label>
                            {useSL && <input type="number" value={slDist} onChange={e => setSlDist(parseFloat(e.target.value))} className="w-full bg-black/60 border border-rose-500/20 rounded-lg h-10 px-3 text-white font-mono text-xs outline-none" />}
                        </div>
                        <div className="space-y-2">
                            <label className="flex items-center gap-2 cursor-pointer ml-1">
                                <input type="checkbox" checked={useTP} onChange={e => setUseTP(e.target.checked)} className="accent-blue-500 w-3 h-3" />
                                <span className="text-[9px] font-black text-slate-600 uppercase tracking-widest">T/P (Pts)</span>
                            </label>
                            {useTP && <input type="number" value={tpDist} onChange={e => setTpDist(parseFloat(e.target.value))} className="w-full bg-black/60 border border-emerald-500/20 rounded-lg h-10 px-3 text-white font-mono text-xs outline-none" />}
                        </div>
                    </div>
                </div>

                <div className="pt-6 border-t border-white/5 space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                        <div className="p-1 rounded bg-blue-500/10 text-blue-500"><Bot size={14} /></div>
                        <h3 className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Strategy Engine</h3>
                    </div>
                    
                    <div className="space-y-2">
                        {BOTS.map(bot => {
                            const Icon = bot.icon;
                            const isActive = activeStrategy === bot.id;
                            return (
                                <button
                                    key={bot.id}
                                    onClick={() => onSetStrategy(bot.id)}
                                    className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left group ${isActive ? 'bg-blue-600/10 border-blue-500/40' : 'bg-black/40 border-white/5 hover:border-white/20'}`}
                                >
                                    <div className={`p-2 rounded-lg transition-colors ${isActive ? 'bg-blue-600 text-white' : 'bg-white/5 text-slate-600'}`}>
                                        <Icon size={14} />
                                    </div>
                                    <div className="flex-1">
                                        <div className={`text-[10px] font-black uppercase tracking-widest ${isActive ? 'text-white' : 'text-slate-500'}`}>{bot.name}</div>
                                        <div className="text-[8px] text-slate-700 uppercase font-bold tracking-tight">{bot.desc}</div>
                                    </div>
                                    {bot.id === 'NEBULA_V5' && (
                                        <div 
                                            onClick={(e) => { e.stopPropagation(); setIsV5SettingsOpen(true); }}
                                            className="p-2 text-zinc-700 hover:text-white transition-colors"
                                        >
                                            <Settings size={14} />
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <button 
                        onClick={onToggleBot}
                        className={`w-full py-4 rounded-xl border flex items-center justify-center gap-3 transition-all active:scale-[0.98] ${isBotActive ? 'bg-blue-600 text-white border-blue-500 shadow-xl shadow-blue-900/40' : 'bg-black/60 text-slate-600 border-white/10 hover:text-white hover:border-white/20'}`}
                    >
                        <Power size={14} className={isBotActive ? 'animate-pulse' : ''} />
                        <span className="text-[10px] font-black uppercase tracking-[0.2em]">{isBotActive ? 'Agent Engaged' : 'Connect AI Agent'}</span>
                    </button>
                </div>

                <div className="pt-6 border-t border-white/5 space-y-4">
                    <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-slate-600 uppercase font-black">Capital Guardrails</span>
                        <span className="text-blue-500 font-bold">{riskSettings.riskPercentage}%</span>
                    </div>
                    <input 
                        type="range" min="0.1" max="5" step="0.1"
                        value={riskSettings.riskPercentage}
                        onChange={(e) => onRiskUpdate({ ...riskSettings, riskPercentage: parseFloat(e.target.value) })}
                        className="w-full h-1.5 bg-slate-900 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                    <div className="flex justify-between items-center p-4 rounded-xl bg-black/60 border border-white/5 shadow-inner">
                        <span className="text-[9px] text-slate-600 uppercase font-black tracking-[0.2em]">Suggested Lot</span>
                        <span className="font-mono text-sm font-black text-blue-500">{autoLotSize.toFixed(2)}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OrderPanel;
