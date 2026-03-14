
import React, { useState, useEffect, useRef } from 'react';
import { storageService } from './services/storageService';
import WalletModal from './components/WalletModal';
import Navigation from './components/Navigation';
import LoginScreen from './components/LoginScreen';

import DashboardView from './components/views/DashboardView';
import TerminalView from './components/views/TerminalView';
import PortfolioView from './components/views/PortfolioView';
import IntelligenceView from './components/views/IntelligenceView';
import AssistantView from './components/views/AssistantView';
import ProfileView from './components/views/ProfileView';

import { BotState, Trade, TradeType, RiskSettings, Symbol, View, MarketDetails, Alert, NebulaV5Settings, MarketAnalysis } from './types';
import { INITIAL_BALANCE, ASSETS, CRON_INTERVAL_MS } from './constants';
import { getMarketDetails, fetchCandles } from './services/priceService';
import { analyzeNebulaV5 } from './services/nebulaV5Service';
import { analyzeMarket, evaluateCustomLogic } from './services/geminiService';

import { auth } from './services/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { databaseService } from './services/databaseService';

const App: React.FC = () => {
  const [user, setUser] = useState<{ email: string } | null>(null);
  const [currentView, setCurrentView] = useState<View>('DASHBOARD');
  const [showLogin, setShowLogin] = useState(false);
  const [requestedView, setRequestedView] = useState<View | null>(null);

  const [activeSymbol, setActiveSymbol] = useState<Symbol>(() => {
    const saved = storageService.loadActiveSymbol();
    return (saved && ASSETS[saved]) ? saved : 'XAUUSD';
  });
  const [trades, setTrades] = useState<Trade[]>(() => storageService.loadTrades());
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [lastAnalysis, setLastAnalysis] = useState<MarketAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [logs, setLogs] = useState<any[]>(() => storageService.loadLogs());
  
  const [botState, setBotState] = useState<BotState>(() => {
    const saved = storageService.loadBotState();
    return saved || {
      isRunning: false,
      strategy: 'SENTIMENT',
      balance: INITIAL_BALANCE,
      equity: INITIAL_BALANCE,
      lastRunTime: null,
      statusMessage: "System Standby",
      customLogic: ""
    };
  });

  const [nebulaV5Settings, setNebulaV5Settings] = useState<NebulaV5Settings>({
    basisType: 'ALMA',
    basisLen: 2,
    pivotPeriod: 5,
    offsetSigma: 5,
    offsetALMA: 0.85,
    timeframe: '5m'
  });

  const [prices, setPrices] = useState<Record<Symbol, number>>(() => {
    const initial: any = {};
    (Object.keys(ASSETS) as Symbol[]).forEach(sym => { initial[sym] = ASSETS[sym].INITIAL_PRICE; });
    return initial;
  });

  const [marketDetails, setMarketDetails] = useState<Record<Symbol, MarketDetails>>(() => {
    const initial: any = {};
    (Object.keys(ASSETS) as Symbol[]).forEach(sym => {
      const price = ASSETS[sym].INITIAL_PRICE;
      initial[sym] = { price, bid: price, ask: price, high: price, low: price, volume: 0, change24h: 0, change24hPercent: 0, category: ASSETS[sym].CATEGORY };
    });
    return initial;
  });

  const [riskSettings, setRiskSettings] = useState<Record<Symbol, RiskSettings>>(() => {
    const initial: any = {};
    (Object.keys(ASSETS) as Symbol[]).forEach(sym => {
      initial[sym] = { riskPercentage: 1.0, stopLossDistance: ASSETS[sym].DEFAULT_STOP_LOSS, takeProfitDistance: ASSETS[sym].DEFAULT_TAKE_PROFIT };
    });
    return initial;
  });

  const [walletModal, setWalletModal] = useState<{ isOpen: boolean; type: 'deposit' | 'withdraw' }>({ isOpen: false, type: 'deposit' });
  const tradesRef = useRef(trades);
  const botStateRef = useRef(botState);
  const nebulaV5SettingsRef = useRef(nebulaV5Settings);
  const lastAnalysisTimeRef = useRef(0);

  const [isInitialLoad, setIsInitialLoad] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser && firebaseUser.emailVerified) {
        setUser({ email: firebaseUser.email || '' });
        if (requestedView) {
          setCurrentView(requestedView);
          setRequestedView(null);
        }
      } else {
        setUser(null);
        setIsInitialLoad(true);
      }
    });
    return () => unsubscribe();
  }, [requestedView]);

  // Load data from Supabase when user logs in
  useEffect(() => {
    const loadCloudData = async () => {
      if (user && auth.currentUser && isInitialLoad) {
        try {
          const uid = auth.currentUser!.uid;
          addLog("Connecting to cloud terminal...", "info");
          
          const [dbBotState, dbTrades, dbLogs] = await Promise.all([
            databaseService.loadBotState(uid),
            databaseService.loadTrades(uid),
            databaseService.loadLogs(uid)
          ]);

          if (dbBotState) {
            setBotState(dbBotState);
          } else {
            // First time user on this cloud, initialize their profile
            await databaseService.saveBotState(uid, botState);
          }
          
          if (dbTrades && dbTrades.length > 0) setTrades(dbTrades);
          if (dbLogs && dbLogs.length > 0) setLogs(dbLogs);
          
          setIsInitialLoad(false);
          addLog("Cloud synchronization complete.", "success");
        } catch (error) {
          console.error("Supabase sync error:", error);
          addLog("Cloud sync link unstable. Retrying...", "warning");
          // Don't set isInitialLoad to false yet, let it retry or stay local
        }
      }
    };
    loadCloudData();
  }, [user, isInitialLoad, auth.currentUser]);

  // Save data to Supabase (Debounced)
  useEffect(() => { 
    tradesRef.current = trades; 
    botStateRef.current = botState;
    nebulaV5SettingsRef.current = nebulaV5Settings;
    
    storageService.saveTrades(trades);
    storageService.saveBotState(botState);
    storageService.saveLogs(logs);

    // Sync to Supabase if logged in and initial load is done
    if (user && auth.currentUser && !isInitialLoad) {
      const timeoutId = setTimeout(() => {
        databaseService.saveTrades(auth.currentUser!.uid, trades);
        databaseService.saveBotState(auth.currentUser!.uid, botState);
        databaseService.saveLogs(auth.currentUser!.uid, logs);
      }, 2000); // 2 second debounce to prevent spamming
      
      return () => clearTimeout(timeoutId);
    }
  }, [trades, botState, nebulaV5Settings, logs, user, isInitialLoad]);

  const addLog = (message: string, type: 'info' | 'success' | 'error' | 'warning' = 'info') => {
    const newLog = {
        id: crypto.randomUUID(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        message,
        type
    };
    setLogs(prev => [...prev.slice(-49), newLog]);
  };

  const handleNavigate = (view: View) => {
    if (view === 'DASHBOARD') {
      setCurrentView(view);
      return;
    }
    
    if (!user) {
      setRequestedView(view);
      setShowLogin(true);
    } else {
      setCurrentView(view);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setCurrentView('DASHBOARD');
      addLog("Signed out from Nebulamarket protocol.", "info");
    } catch (error) {
      addLog("Sign out failed: Link unstable.", "error");
    }
  };

  const handleManualOpen = (type: TradeType, lots: number, slDist: number, tpDist: number, limitPrice?: number) => {
    const sym = activeSymbol;
    const details = marketDetails[sym];
    const fillPrice = limitPrice || (type === TradeType.BUY ? details.ask : details.bid);
    
    // Safety check for SL/TP price levels instead of just distance
    let sl = 0;
    let tp = 0;

    // If distances are provided, calculate based on entry
    if (slDist > 0) {
        sl = type.includes('BUY') ? fillPrice - slDist : fillPrice + slDist;
    }
    if (tpDist > 0) {
        tp = type.includes('BUY') ? fillPrice + tpDist : fillPrice - tpDist;
    }

    const isLimit = !!limitPrice;
    const tradeType = isLimit ? (type === TradeType.BUY ? TradeType.LIMIT_BUY : TradeType.LIMIT_SELL) : type;

    const newTrade: Trade = { 
        id: crypto.randomUUID(), 
        symbol: sym, 
        type: tradeType, 
        entryPrice: fillPrice, 
        limitPrice,
        lotSize: lots, 
        stopLoss: sl, 
        takeProfit: tp, 
        riskPercentage: 1, 
        openTime: isLimit ? 0 : Date.now(), 
        status: isLimit ? 'PENDING' : 'OPEN', 
        pnl: 0 
    };
    setTrades(prev => [...prev, newTrade]);
    addLog(`Order Placed: ${tradeType} ${lots} lot ${sym} @ ${fillPrice.toFixed(2)}`, 'info');
  };

  const handleManualClose = (tradeId: string) => {
    const trade = trades.find(t => t.id === tradeId);
    if (!trade) return;
    
    const closePrice = prices[trade.symbol];
    const diff = trade.type.includes('BUY') ? closePrice - trade.entryPrice : trade.entryPrice - closePrice;
    const realizedPnL = diff * ASSETS[trade.symbol].CONTRACT_SIZE * trade.lotSize;

    setTrades(prev => prev.map(t => t.id === tradeId ? { ...t, status: 'CLOSED', closeTime: Date.now(), closePrice, pnl: realizedPnL } : t));
    setBotState(prev => ({ ...prev, balance: prev.balance + realizedPnL }));
    
    addLog(`Position Closed: ${trade.symbol} ${trade.type} | PnL: $${realizedPnL.toFixed(2)}`, realizedPnL >= 0 ? 'success' : 'warning');
  };

  const handleUpdateTrade = (tradeId: string, newSL: number, newTP: number) => {
    setTrades(prev => prev.map(t => (t.id === tradeId ? { ...t, stopLoss: newSL, takeProfit: newTP } : t)));
    addLog(`Trade Updated: SL/TP Modified for ID ${tradeId.substring(0,8)}`, 'info');
  };

  const triggerAnalysis = async () => {
    if (isAnalyzing) return;
    setIsAnalyzing(true);
    
    const strategy = botStateRef.current.strategy;
    let result: MarketAnalysis | null = null;

    if (strategy === 'SENTIMENT') {
        addLog(`Starting neural scan for ${activeSymbol}...`, 'info');
        setBotState(prev => ({ ...prev, statusMessage: "Scanning Global News..." }));
        result = await analyzeMarket(activeSymbol);
    } else if (strategy === 'CUSTOM_AI') {
        addLog(`Evaluating Custom Logic for ${activeSymbol}...`, 'info');
        setBotState(prev => ({ ...prev, statusMessage: "Compiling Logic..." }));
        result = await evaluateCustomLogic(activeSymbol, prices[activeSymbol], botStateRef.current.customLogic || '');
    }

    if (result) {
        setLastAnalysis(result);
        addLog(`${strategy} analysis complete. Decision: ${result.decision}`, 'info');
        if (result.reasoning) addLog(`AI reasoning: ${result.reasoning.substring(0, 60)}...`, 'info');
    }

    setIsAnalyzing(false);
    return result;
  };

  useEffect(() => {
    const interval = setInterval(async () => {
      const newMarketDetails: any = {};
      const newPrices: any = {};
      
      (Object.keys(ASSETS) as Symbol[]).forEach(sym => {
        const details = getMarketDetails(sym);
        newMarketDetails[sym] = details;
        newPrices[sym] = details.price;
      });
      
      setMarketDetails(newMarketDetails);
      setPrices(newPrices);

      const now = Date.now();
      const currentBotState = botStateRef.current;
      
      if (currentBotState.isRunning) {
        // Shared strategy execution logic
        if (now - lastAnalysisTimeRef.current > CRON_INTERVAL_MS) {
          lastAnalysisTimeRef.current = now;
          const analysis = await triggerAnalysis();
          
          if (analysis && analysis.decision !== TradeType.HOLD) {
            const alreadyOpen = tradesRef.current.some(t => t.symbol === activeSymbol && t.status === 'OPEN');
            if (!alreadyOpen) {
              const lotSize = analysis.customParams?.lotSize || 0.1;
              
              // Handle SL/TP calculation from distance or absolute levels
              let finalSL = riskSettings[activeSymbol].stopLossDistance;
              let finalTP = riskSettings[activeSymbol].takeProfitDistance;

              // If Gemini provided absolute price levels for SL/TP
              if (analysis.customParams?.stopLoss) {
                finalSL = Math.abs(analysis.customParams.stopLoss - newPrices[activeSymbol]);
              }
              if (analysis.customParams?.takeProfit) {
                finalTP = Math.abs(analysis.customParams.takeProfit - newPrices[activeSymbol]);
              }

              handleManualOpen(
                analysis.decision, 
                lotSize, 
                finalSL, 
                finalTP
              );
              setBotState(prev => ({ ...prev, statusMessage: `AI Bot Executed: ${analysis.decision}` }));
            }
          }
        }
      }

      let balanceAdjustment = 0;
      let currentOpenPnL = 0;

      setTrades(prev => {
        const updatedTrades = prev.map(t => {
          if (t.status === 'PENDING') {
              const price = newPrices[t.symbol];
              if (t.type === TradeType.LIMIT_BUY && price <= (t.limitPrice || 0)) {
                  addLog(`Limit Order Executed: ${t.symbol} BUY @ ${price.toFixed(2)}`, 'success');
                  return { ...t, status: 'OPEN', entryPrice: price, openTime: Date.now() };
              }
              if (t.type === TradeType.LIMIT_SELL && price >= (t.limitPrice || 0)) {
                  addLog(`Limit Order Executed: ${t.symbol} SELL @ ${price.toFixed(2)}`, 'success');
                  return { ...t, status: 'OPEN', entryPrice: price, openTime: Date.now() };
              }
          }
          if (t.status === 'OPEN') {
              const price = newPrices[t.symbol];
              const diff = t.type.includes('BUY') ? price - t.entryPrice : t.entryPrice - price;
              const currentPnL = diff * ASSETS[t.symbol].CONTRACT_SIZE * t.lotSize;
              
              const updatedTrade = { ...t, pnl: currentPnL };

              if (t.stopLoss && ((t.type.includes('BUY') && price <= t.stopLoss) || (t.type.includes('SELL') && price >= t.stopLoss))) {
                 addLog(`STOP LOSS HIT: ${t.symbol} @ ${price.toFixed(2)}`, 'error');
                 balanceAdjustment += currentPnL;
                 return { ...updatedTrade, status: 'CLOSED', closeTime: Date.now(), closePrice: price };
              }
              if (t.takeProfit && ((t.type.includes('BUY') && price >= t.takeProfit) || (t.type.includes('SELL') && price <= t.takeProfit))) {
                 addLog(`TAKE PROFIT HIT: ${t.symbol} @ ${price.toFixed(2)}`, 'success');
                 balanceAdjustment += currentPnL;
                 return { ...updatedTrade, status: 'CLOSED', closeTime: Date.now(), closePrice: price };
              }
              
              currentOpenPnL += currentPnL;
              return updatedTrade;
          }
          return t;
        });
        return updatedTrades;
      });

      setBotState(prev => ({ 
        ...prev, 
        balance: prev.balance + balanceAdjustment,
        equity: (prev.balance + balanceAdjustment) + currentOpenPnL 
      }));
    }, 2000);
    return () => clearInterval(interval);
  }, [activeSymbol, user]);

  const handleAddAlert = (price: number, type: 'ABOVE' | 'BELOW') => {
      setAlerts(prev => [...prev, { id: crypto.randomUUID(), symbol: activeSymbol, price, type, createdAt: Date.now() }]);
      addLog(`Price Alert Set: ${activeSymbol} ${type} ${price}`, 'info');
  };

  return (
    <div className="min-h-screen bg-black text-slate-200">
      <Navigation 
        currentView={currentView} 
        onNavigate={handleNavigate} 
        userEmail={user?.email} 
        onLogout={handleLogout} 
      />
      
      <WalletModal 
        isOpen={walletModal.isOpen} 
        type={walletModal.type} 
        currentBalance={botState.balance} 
        onClose={() => setWalletModal(p => ({ ...p, isOpen: false }))} 
        onConfirm={a => { setBotState(p => ({...p, balance: p.balance + (walletModal.type === 'deposit' ? a : -a)})); addLog(`${walletModal.type === 'deposit' ? 'Deposit' : 'Withdrawal'} of $${a} completed.`, 'success'); }} 
      />

      {showLogin && <LoginScreen onLogin={(email) => { setShowLogin(false); }} onCancel={() => setShowLogin(false)} />}
      
      <main className="min-h-screen pt-16 relative">
        <div className={currentView === 'DASHBOARD' ? 'block' : 'hidden'}>
          <DashboardView botState={botState} trades={trades} prices={prices} marketDetails={marketDetails} activeSymbol={activeSymbol} onNavigate={handleNavigate} onSelectSymbol={setActiveSymbol} />
        </div>
        
        <div className={currentView === 'TERMINAL' ? 'block' : 'hidden'}>
          <TerminalView 
            symbol={activeSymbol} prices={prices} trades={trades} marketDetails={marketDetails} riskSettings={riskSettings[activeSymbol]} balance={botState.balance} botState={botState}
            onRiskUpdate={s => setRiskSettings(p => ({ ...p, [activeSymbol]: s }))} onManualTrade={handleManualOpen} onCloseTrade={handleManualClose} onUpdateTrade={handleUpdateTrade}
            isBotActive={botState.isRunning} onToggleBot={() => { const next = !botState.isRunning; setBotState(p => ({...p, isRunning: next})); addLog(`Bot ${next ? 'Started' : 'Stopped'}.`, next ? 'success' : 'warning'); }} isAnalyzing={isAnalyzing} onAnalyze={triggerAnalysis} activeStrategy={botState.strategy} 
            onSetStrategy={s => { setBotState(p => ({...p, strategy: s})); addLog(`Strategy changed to: ${s}`, 'info'); }} selectedTimeframe={nebulaV5Settings.timeframe} onSetTimeframe={(tf) => setNebulaV5Settings(p => ({...p, timeframe: tf}))} onOpenDeposit={() => setWalletModal({ isOpen: true, type: 'deposit' })} onOpenWithdraw={() => setWalletModal({ isOpen: true, type: 'withdraw' })}
            onSelectSymbol={setActiveSymbol} alerts={alerts} onAddAlert={handleAddAlert} onRemoveAlert={id => setAlerts(p => p.filter(a => a.id !== id))}
            nebulaV5Settings={nebulaV5Settings} onUpdateNebulaV5Settings={setNebulaV5Settings} logs={logs}
            onUpdateCustomLogic={(logic) => setBotState(p => ({ ...p, customLogic: logic }))}
          />
        </div>

        <div className={currentView === 'PORTFOLIO' ? 'block' : 'hidden'}>
          <PortfolioView trades={trades} prices={prices} onCloseTrade={handleManualClose} onUpdateTrade={handleUpdateTrade} />
        </div>

        <div className={currentView === 'INTELLIGENCE' ? 'block' : 'hidden'}>
          <IntelligenceView activeSymbol={activeSymbol} analysis={lastAnalysis} isAnalyzing={isAnalyzing} onAnalyze={triggerAnalysis} logs={logs} activeStrategy={botState.strategy} />
        </div>

        <div className={currentView === 'ASSISTANT' ? 'block' : 'hidden'}>
          <AssistantView activeSymbol={activeSymbol} marketDetails={marketDetails[activeSymbol]} />
        </div>

        <div className={currentView === 'PROFILE' ? 'block' : 'hidden'}>
          {user && <ProfileView userEmail={user.email} />}
        </div>
      </main>
    </div>
  );
};
export default App;
