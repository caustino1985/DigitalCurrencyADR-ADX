import React, { useState, useEffect } from 'react';
import { Order, Trade } from '../types';
import { TrendingUp, TrendingDown, ArrowDownUp, CheckCircle, AlertCircle, BarChart3, Clock, Zap } from 'lucide-react';

interface TradingViewProps {
  orders: Order[];
  trades: Trade[];
  onOrderPlaced: () => void;
}

export const TradingView: React.FC<TradingViewProps> = ({
  orders,
  trades,
  onOrderPlaced,
}) => {
  const [selectedPair, setSelectedPair] = useState('tADR/USDC');
  const [orderSide, setOrderSide] = useState<'buy' | 'sell'>('buy');
  const [orderType, setOrderType] = useState<'limit' | 'market' | 'stop-loss'>('limit');
  const [orderPrice, setOrderPrice] = useState<string>('1.0000');
  const [orderQty, setOrderQty] = useState<string>('10000');
  const [stopPrice, setStopPrice] = useState<string>('0.9980');
  const [orderBook, setOrderBook] = useState<{ bids: any[]; asks: any[] }>({ bids: [], asks: [] });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    trades?: Trade[];
  } | null>(null);

  // Fetch live order book
  useEffect(() => {
    let isMounted = true;
    const fetchBook = async () => {
      try {
        const res = await fetch(`/api/trading/orderbook/${encodeURIComponent(selectedPair)}`);
        if (res.ok) {
          const data = await res.json();
          if (isMounted) {
            setOrderBook({ bids: data.bids || [], asks: data.asks || [] });
          }
        }
      } catch (err) {
        console.error('Failed to fetch orderbook:', err);
      }
    };

    fetchBook();
    const interval = setInterval(fetchBook, 3500);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [selectedPair]);

  const handlePairChange = (newPair: string) => {
    setSelectedPair(newPair);
    if (newPair === 'tADR/USDC') setOrderPrice('1.0000');
    else if (newPair === 'tADR/BTC') setOrderPrice('0.00000922');
    else if (newPair === 'tADR/ETH') setOrderPrice('0.0002604');
    else if (newPair === 'BTC/USD') setOrderPrice('108420.00');
    else if (newPair === 'ETH/USD') setOrderPrice('3840.50');
  };

  const handlePriceClick = (price: number) => {
    setOrderPrice(price.toString());
  };

  const calculateTotal = () => {
    const q = parseFloat(orderQty) || 0;
    const bestPrice = orderSide === 'buy' ? (orderBook.asks[0]?.price || 1.0) : (orderBook.bids[0]?.price || 1.0);
    const p = orderType === 'market' ? bestPrice : (parseFloat(orderPrice) || 0);
    return (q * p).toFixed(4);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/trading/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer adr_jwt_usr_demo_session',
        },
        body: JSON.stringify({
          pair: selectedPair,
          side: orderSide,
          type: orderType,
          price: orderType === 'market' ? null : parseFloat(orderPrice),
          quantity: parseFloat(orderQty),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Order placement failed');
      }

      const executedCount = data.executedTrades?.length || 0;
      const statusText =
        data.order?.status === 'filled'
          ? 'Instantly Filled by Matching Engine!'
          : data.order?.status === 'partial'
          ? 'Partially Matched; Resting in CLOB'
          : 'Resting in Order Book';

      setFeedback({
        type: 'success',
        message: `${orderSide.toUpperCase()} ${orderType.toUpperCase()} Order (${orderQty} ${selectedPair}): ${statusText}`,
        trades: data.executedTrades,
      });

      onOrderPlaced();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to place order',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelOrder = async (id: string) => {
    try {
      const res = await fetch(`/api/trading/orders/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': 'Bearer adr_jwt_usr_demo_session' },
      });
      if (res.ok) {
        onOrderPlaced();
      }
    } catch (err) {
      console.error('Cancel order failed:', err);
    }
  };

  const bestBid = orderBook.bids[0]?.price || 0;
  const bestAsk = orderBook.asks[0]?.price || 0;
  const spread = bestAsk > 0 && bestBid > 0 ? (bestAsk - bestBid) : 0;
  const spreadPct = bestBid > 0 ? ((spread / bestBid) * 100).toFixed(3) : '0.000';

  return (
    <div className="space-y-6">
      {/* Exchange Header Bar with Pair Selector & Live Stats */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-[#0F1C2E] border border-[#1E2E48]">
        <div className="flex items-center gap-4">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-[#C9A961] font-mono block">
              Continuous Limit Order Book (CLOB)
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <select
                value={selectedPair}
                onChange={(e) => handlePairChange(e.target.value)}
                className="bg-[#0A1320] text-white font-mono font-bold text-lg px-3 py-1 rounded border border-[#233857] focus:outline-none focus:border-[#C9A961]"
              >
                <option value="tADR/USDC">tADR / USDC</option>
                <option value="tADR/BTC">tADR / BTC</option>
                <option value="tADR/ETH">tADR / ETH</option>
                <option value="BTC/USD">BTC / USD</option>
                <option value="ETH/USD">ETH / USD</option>
              </select>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-4 pl-4 border-l border-[#1E2E48]">
            <div>
              <span className="text-[10px] text-slate-400 font-mono block">Best Bid</span>
              <span className="text-base font-bold font-mono text-emerald-400">
                {bestBid ? bestBid.toLocaleString() : '1.0000'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-mono block">Best Ask</span>
              <span className="text-base font-bold font-mono text-red-400">
                {bestAsk ? bestAsk.toLocaleString() : '1.0005'}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-mono block">Spread</span>
              <span className="text-xs font-mono text-[#C9A961]">
                {spread.toFixed(4)} ({spreadPct}%)
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 font-mono block">Matching Priority</span>
              <span className="text-xs font-mono text-emerald-400">Price-Time Priority</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Engine: Active</span>
          <span className="text-slate-600">|</span>
          <span>Taker Fee: 0.10%</span>
        </div>
      </div>

      {/* Main Trading Layout: 3 Columns (Order Book, Order Form, Recent Trades) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Col 1: Live Order Book Depth (5 Cols) */}
        <div className="lg:col-span-5 p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-[#1C2C45] mb-3">
            <h2 className="text-sm font-semibold text-white tracking-tight uppercase font-mono">
              Order Book (Depth Ladder)
            </h2>
            <span className="text-[11px] text-slate-400 font-mono">Click to Fill Price</span>
          </div>

          <div className="grid grid-cols-3 text-[11px] font-mono text-slate-400 pb-1.5 border-b border-[#162338]">
            <span>Price ({selectedPair.split('/')[1]})</span>
            <span className="text-right">Size ({selectedPair.split('/')[0]})</span>
            <span className="text-right">Total ({selectedPair.split('/')[1]})</span>
          </div>

          {/* Asks (Sell Orders, Red, inverted) */}
          <div className="space-y-0.5 py-1 font-mono text-xs max-h-[170px] overflow-hidden flex flex-col-reverse">
            {orderBook.asks.slice(0, 8).map((ask, idx) => (
              <button
                key={`ask_${idx}`}
                type="button"
                onClick={() => handlePriceClick(ask.price)}
                className="grid grid-cols-3 py-1 px-1 rounded hover:bg-[#201518] text-left transition-colors relative group"
              >
                <span className="text-red-400 font-medium tabular-nums">{ask.price}</span>
                <span className="text-right text-slate-300 tabular-nums">{ask.size}</span>
                <span className="text-right text-slate-400 tabular-nums">{ask.total}</span>
              </button>
            ))}
          </div>

          {/* Spread Indicator Bar */}
          <div className="my-2 py-1 px-3 bg-[#132238] rounded border border-[#1E3354] flex items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-1.5 text-slate-300">
              <ArrowDownUp className="w-3.5 h-3.5 text-[#C9A961]" />
              <span>Spread: {spread.toFixed(4)}</span>
            </div>
            <span className="text-[#C9A961] font-semibold">{spreadPct}%</span>
          </div>

          {/* Bids (Buy Orders, Green) */}
          <div className="space-y-0.5 py-1 font-mono text-xs max-h-[170px] overflow-hidden">
            {orderBook.bids.slice(0, 8).map((bid, idx) => (
              <button
                key={`bid_${idx}`}
                type="button"
                onClick={() => handlePriceClick(bid.price)}
                className="grid grid-cols-3 py-1 px-1 rounded hover:bg-[#13281E] text-left transition-colors relative group"
              >
                <span className="text-emerald-400 font-medium tabular-nums">{bid.price}</span>
                <span className="text-right text-slate-300 tabular-nums">{bid.size}</span>
                <span className="text-right text-slate-400 tabular-nums">{bid.total}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Col 2: Order Entry & Matching Trigger (4 Cols) */}
        <div className="lg:col-span-4 p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] flex flex-col justify-between">
          <div>
            {/* Buy / Sell Tabs */}
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#09121E] rounded border border-[#18263D] mb-4">
              <button
                type="button"
                onClick={() => setOrderSide('buy')}
                className={`py-2 text-xs font-bold rounded transition-colors uppercase font-mono ${
                  orderSide === 'buy'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Buy {selectedPair.split('/')[0]}
              </button>
              <button
                type="button"
                onClick={() => setOrderSide('sell')}
                className={`py-2 text-xs font-bold rounded transition-colors uppercase font-mono ${
                  orderSide === 'sell'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Sell {selectedPair.split('/')[0]}
              </button>
            </div>

            {/* Order Type Tabs */}
            <div className="flex gap-2 mb-3">
              {(['limit', 'market', 'stop-loss'] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOrderType(type)}
                  className={`px-2.5 py-1 text-[11px] font-mono rounded capitalize transition-colors ${
                    orderType === type
                      ? 'bg-[#1D3250] text-[#DFBE76] border border-[#2D4D7A]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>

            <form onSubmit={handlePlaceOrder} className="space-y-3">
              {orderType === 'stop-loss' && (
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">
                    Stop Trigger Price ({selectedPair.split('/')[1]})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={stopPrice}
                    onChange={(e) => setStopPrice(e.target.value)}
                    required
                    className="w-full bg-[#0A1320] border border-[#233857] rounded px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#C9A961]"
                  />
                </div>
              )}

              {orderType !== 'market' ? (
                <div>
                  <label className="block text-[11px] font-mono text-slate-400 mb-1">
                    Limit Price ({selectedPair.split('/')[1]})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={orderPrice}
                    onChange={(e) => setOrderPrice(e.target.value)}
                    required
                    className="w-full bg-[#0A1320] border border-[#233857] rounded px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#C9A961]"
                  />
                </div>
              ) : (
                <div className="p-2.5 bg-[#0A1320] rounded border border-[#162337] text-xs font-mono text-emerald-400">
                  ⚡ Market Order: Executes immediately at best available order book price.
                </div>
              )}

              <div>
                <label className="block text-[11px] font-mono text-slate-400 mb-1">
                  Quantity ({selectedPair.split('/')[0]})
                </label>
                <input
                  type="number"
                  step="any"
                  value={orderQty}
                  onChange={(e) => setOrderQty(e.target.value)}
                  required
                  className="w-full bg-[#0A1320] border border-[#233857] rounded px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#C9A961]"
                />
              </div>

              {/* Quick % buttons */}
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                {['25%', '50%', '75%', '100%'].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      const mult = parseInt(pct) / 100;
                      setOrderQty((50000 * mult).toString());
                    }}
                    className="py-1 text-[10px] font-mono bg-[#112035] hover:bg-[#192F4D] text-slate-300 rounded border border-[#1E3352]"
                  >
                    {pct}
                  </button>
                ))}
              </div>

              {/* Order calculation summary */}
              <div className="p-2.5 bg-[#09121E] rounded border border-[#162337] text-xs font-mono space-y-1">
                <div className="flex justify-between text-slate-400">
                  <span>Order Total:</span>
                  <span className="text-white font-semibold tabular-nums">
                    {calculateTotal()} {selectedPair.split('/')[1]}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span>Member Fee (0.10% Taker):</span>
                  <span className="tabular-nums">
                    {(parseFloat(calculateTotal()) * 0.001).toFixed(4)} {selectedPair.split('/')[1]}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className={`w-full py-2.5 text-xs font-bold rounded uppercase tracking-wider font-mono transition-colors disabled:opacity-50 ${
                  orderSide === 'buy'
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-red-600 hover:bg-red-500 text-white'
                }`}
              >
                {isSubmitting
                  ? 'Matching in CLOB...'
                  : `Submit ${orderSide.toUpperCase()} ${orderType.toUpperCase()} Order`}
              </button>
            </form>
          </div>

          {/* Feedback messages with matched trades report */}
          {feedback && (
            <div
              className={`mt-3 p-2.5 rounded text-xs space-y-1.5 ${
                feedback.type === 'success'
                  ? 'bg-emerald-950/70 border border-emerald-800 text-emerald-200'
                  : 'bg-red-950/70 border border-red-800 text-red-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {feedback.type === 'success' ? (
                  <CheckCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                )}
                <span className="font-mono font-semibold">{feedback.message}</span>
              </div>

              {feedback.trades && feedback.trades.length > 0 && (
                <div className="pt-1 border-t border-emerald-800/60 font-mono text-[11px] text-emerald-300">
                  <span className="block font-bold">Executed Matches:</span>
                  {feedback.trades.map((t, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span>Matched {t.quantity} @ {t.price}</span>
                      <span>Trade ID: {t.id.slice(-8)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Col 3: Trade History Tape (3 Cols) */}
        <div className="lg:col-span-3 p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-[#1C2C45] mb-3">
            <h2 className="text-sm font-semibold text-white tracking-tight uppercase font-mono">
              Market Trade History
            </h2>
            <span className="text-[11px] text-slate-400 font-mono">Real-Time</span>
          </div>

          <div className="grid grid-cols-3 text-[11px] font-mono text-slate-400 pb-1.5 border-b border-[#162338]">
            <span>Price</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Time</span>
          </div>

          <div className="space-y-1 py-1 font-mono text-xs overflow-y-auto max-h-[380px]">
            {trades.map((t) => (
              <div
                key={t.id}
                className="grid grid-cols-3 py-1 px-1 rounded hover:bg-[#142339] text-left transition-colors"
              >
                <span className={t.takerSide === 'buy' ? 'text-emerald-400 font-medium' : 'text-red-400 font-medium'}>
                  {t.price.toLocaleString()}
                </span>
                <span className="text-right text-slate-300 tabular-nums">
                  {t.quantity.toLocaleString()}
                </span>
                <span className="text-right text-slate-500 text-[11px]">
                  {new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Active Orders & Trade History Management */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white tracking-tight">
            Open Orders in CLOB Queue
          </h2>
          <span className="text-xs text-slate-400 font-mono">
            {orders.length} Orders Stored
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#1C2F49] text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="pb-2">Time</th>
                <th className="pb-2">Pair</th>
                <th className="pb-2">Side</th>
                <th className="pb-2">Type</th>
                <th className="pb-2 text-right">Price</th>
                <th className="pb-2 text-right">Quantity</th>
                <th className="pb-2 text-right">Filled</th>
                <th className="pb-2 text-center">Status</th>
                <th className="pb-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#15243B]">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-[#122238] transition-colors">
                  <td className="py-2.5 text-slate-400">
                    {new Date(o.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="py-2.5 font-bold text-white">{o.pair}</td>
                  <td className="py-2.5">
                    <span className={o.side === 'buy' ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>
                      {o.side.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-300 capitalize">{o.type}</td>
                  <td className="py-2.5 text-right text-white tabular-nums">
                    {o.price ? o.price.toLocaleString() : 'MKT'}
                  </td>
                  <td className="py-2.5 text-right text-slate-200 tabular-nums">{o.quantity.toLocaleString()}</td>
                  <td className="py-2.5 text-right text-slate-400 tabular-nums">
                    {o.filled} ({((o.filled / o.quantity) * 100).toFixed(0)}%)
                  </td>
                  <td className="py-2.5 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] uppercase font-semibold ${
                        o.status === 'filled'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : o.status === 'partial'
                          ? 'bg-blue-950 text-blue-300 border border-blue-800'
                          : o.status === 'cancelled'
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-amber-950 text-amber-300 border border-amber-800'
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    {(o.status === 'open' || o.status === 'partial') && (
                      <button
                        onClick={() => handleCancelOrder(o.id)}
                        className="px-2 py-1 text-[10px] text-red-300 hover:text-white bg-red-950/40 hover:bg-red-900 border border-red-800/60 rounded transition-colors"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
