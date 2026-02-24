import React, { useEffect, useState, useMemo } from 'react';
import { ArrowLeft, BrainCircuit, Loader2 } from 'lucide-react';
import { StockResponse } from '../services/api';
import { calculateBollingerBands, calculateRSI, calculateMACD, calculateSMA } from '../utils/indicators';
import { getTechnicalAnalysisComment } from '../services/aiService';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, ComposedChart } from 'recharts';
import ReactMarkdown from 'react-markdown';

interface TechnicalAnalysisProps {
  stockData: StockResponse;
  onBack: () => void;
}

type IndicatorType = 'BB' | 'RSI' | 'MACD' | 'MA';

export const TechnicalAnalysis: React.FC<TechnicalAnalysisProps> = ({ stockData, onBack }) => {
  const [selectedIndicator, setSelectedIndicator] = useState<IndicatorType>('MA');
  const [aiComment, setAiComment] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);

  const closes = useMemo(() => stockData.history.map(h => h.close), [stockData]);
  const dates = useMemo(() => stockData.history.map(h => h.date), [stockData]);

  // Calculate indicators
  const indicators = useMemo(() => {
    return {
      bb: calculateBollingerBands(closes),
      rsi: calculateRSI(closes),
      macd: calculateMACD(closes),
      sma10: calculateSMA(closes, 10),
      sma20: calculateSMA(closes, 20),
      sma50: calculateSMA(closes, 50)
    };
  }, [closes]);

  // Prepare chart data based on selected indicator
  const chartData = useMemo(() => {
    const data = stockData.history.map((h, i) => ({
      date: h.date,
      close: h.close,
      // Add indicator values if they exist for this index
      // Note: Indicators start later than price data due to period calculation
      bbUpper: indicators.bb[i - (closes.length - indicators.bb.length)]?.upper,
      bbLower: indicators.bb[i - (closes.length - indicators.bb.length)]?.lower,
      bbMiddle: indicators.bb[i - (closes.length - indicators.bb.length)]?.middle,
      rsi: indicators.rsi[i - (closes.length - indicators.rsi.length)],
      macd: indicators.macd[i - (closes.length - indicators.macd.length)]?.MACD,
      signal: indicators.macd[i - (closes.length - indicators.macd.length)]?.signal,
      histogram: indicators.macd[i - (closes.length - indicators.macd.length)]?.histogram,
      sma10: indicators.sma10[i - (closes.length - indicators.sma10.length)],
      sma20: indicators.sma20[i - (closes.length - indicators.sma20.length)],
      sma50: indicators.sma50[i - (closes.length - indicators.sma50.length)],
    }));
    return data.slice(-60); // Show last 60 days for better visibility
  }, [stockData, indicators, closes.length]);

  useEffect(() => {
    const fetchComment = async () => {
      setLoadingAi(true);
      let indicatorValue: any = {};
      const lastIdx = chartData.length - 1;
      
      switch (selectedIndicator) {
        case 'BB':
          indicatorValue = { 
            upper: chartData[lastIdx].bbUpper, 
            lower: chartData[lastIdx].bbLower, 
            middle: chartData[lastIdx].bbMiddle 
          };
          break;
        case 'RSI':
          indicatorValue = { rsi: chartData[lastIdx].rsi };
          break;
        case 'MACD':
          indicatorValue = { 
            macd: chartData[lastIdx].macd, 
            signal: chartData[lastIdx].signal, 
            histogram: chartData[lastIdx].histogram 
          };
          break;
        case 'MA':
          indicatorValue = { 
            sma10: chartData[lastIdx].sma10, 
            sma20: chartData[lastIdx].sma20, 
            sma50: chartData[lastIdx].sma50 
          };
          break;
      }

      const comment = await getTechnicalAnalysisComment(
        stockData.meta.symbol,
        selectedIndicator,
        indicatorValue,
        stockData.history[stockData.history.length - 1].close
      );
      setAiComment(comment);
      setLoadingAi(false);
    };
    fetchComment();
  }, [selectedIndicator, stockData, chartData]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors font-medium"
        >
          <ArrowLeft size={20} />
          Back to Dashboard
        </button>
        <h2 className="text-2xl font-bold text-gray-900">Technical Analysis</h2>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2">
        {(['MA', 'BB', 'RSI', 'MACD'] as IndicatorType[]).map((ind) => (
          <button
            key={ind}
            onClick={() => setSelectedIndicator(ind)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              selectedIndicator === ind 
                ? 'bg-blue-600 text-white shadow-md' 
                : 'bg-white text-gray-600 hover:bg-gray-50 border border-gray-200'
            }`}
          >
            {ind === 'MA' ? 'Moving Averages (10/20/50)' : 
             ind === 'BB' ? 'Bollinger Bands' : 
             ind === 'RSI' ? 'RSI (14)' : 'MACD (12,26,9)'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-4 rounded-xl shadow-sm border border-gray-100 h-[500px]">
          <ResponsiveContainer width="100%" height="100%">
            {selectedIndicator === 'RSI' ? (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" fontSize={12} tickMargin={10} />
                <YAxis domain={[0, 100]} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="rsi" stroke="#8884d8" strokeWidth={2} dot={false} name="RSI" />
                <Line type="monotone" dataKey={() => 70} stroke="#ef4444" strokeDasharray="3 3" dot={false} name="Overbought (70)" />
                <Line type="monotone" dataKey={() => 30} stroke="#10b981" strokeDasharray="3 3" dot={false} name="Oversold (30)" />
              </LineChart>
            ) : selectedIndicator === 'MACD' ? (
              <ComposedChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" fontSize={12} tickMargin={10} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="macd" stroke="#3b82f6" dot={false} name="MACD Line" />
                <Line type="monotone" dataKey="signal" stroke="#f59e0b" dot={false} name="Signal Line" />
                <Area type="monotone" dataKey="histogram" fill="#94a3b8" stroke="#94a3b8" opacity={0.3} name="Histogram" />
              </ComposedChart>
            ) : (
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="date" fontSize={12} tickMargin={10} />
                <YAxis domain={['auto', 'auto']} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="close" stroke="#1f2937" strokeWidth={2} dot={false} name="Price" />
                
                {selectedIndicator === 'MA' && (
                  <>
                    <Line type="monotone" dataKey="sma10" stroke="#f59e0b" dot={false} name="SMA 10" strokeWidth={1.5} />
                    <Line type="monotone" dataKey="sma20" stroke="#10b981" dot={false} name="SMA 20" strokeWidth={1.5} />
                    <Line type="monotone" dataKey="sma50" stroke="#3b82f6" dot={false} name="SMA 50" strokeWidth={1.5} />
                  </>
                )}

                {selectedIndicator === 'BB' && (
                  <>
                    <Line type="monotone" dataKey="bbUpper" stroke="#8b5cf6" strokeDasharray="3 3" dot={false} name="Upper Band" />
                    <Line type="monotone" dataKey="bbMiddle" stroke="#8b5cf6" dot={false} name="Middle Band" />
                    <Line type="monotone" dataKey="bbLower" stroke="#8b5cf6" strokeDasharray="3 3" dot={false} name="Lower Band" />
                  </>
                )}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>

        <div className="space-y-6">
          <div className="bg-blue-50 p-5 rounded-xl border border-blue-100">
            <div className="flex items-center gap-2 mb-3 text-blue-700 font-semibold">
              <BrainCircuit size={20} />
              <h3>AI Technical Analyst</h3>
            </div>
            {loadingAi ? (
              <div className="flex items-center gap-2 text-blue-600/70 text-sm animate-pulse">
                <Loader2 size={16} className="animate-spin" />
                Analyzing indicators...
              </div>
            ) : (
              <div className="prose prose-sm prose-blue text-gray-700">
                <ReactMarkdown>{aiComment}</ReactMarkdown>
              </div>
            )}
          </div>

          <div className="bg-gray-50 p-5 rounded-xl border border-gray-100">
            <h3 className="font-semibold text-gray-900 mb-3">Indicator Values</h3>
            <div className="space-y-2 text-sm">
              {selectedIndicator === 'MA' && (
                <>
                  <div className="flex justify-between"><span className="text-gray-500">SMA 10</span><span className="font-medium">{chartData[chartData.length-1]?.sma10?.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">SMA 20</span><span className="font-medium">{chartData[chartData.length-1]?.sma20?.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">SMA 50</span><span className="font-medium">{chartData[chartData.length-1]?.sma50?.toFixed(2)}</span></div>
                </>
              )}
              {selectedIndicator === 'BB' && (
                <>
                  <div className="flex justify-between"><span className="text-gray-500">Upper</span><span className="font-medium">{chartData[chartData.length-1]?.bbUpper?.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Middle</span><span className="font-medium">{chartData[chartData.length-1]?.bbMiddle?.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Lower</span><span className="font-medium">{chartData[chartData.length-1]?.bbLower?.toFixed(2)}</span></div>
                </>
              )}
              {selectedIndicator === 'RSI' && (
                <div className="flex justify-between"><span className="text-gray-500">RSI (14)</span><span className="font-medium">{chartData[chartData.length-1]?.rsi?.toFixed(2)}</span></div>
              )}
              {selectedIndicator === 'MACD' && (
                <>
                  <div className="flex justify-between"><span className="text-gray-500">MACD</span><span className="font-medium">{chartData[chartData.length-1]?.macd?.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Signal</span><span className="font-medium">{chartData[chartData.length-1]?.signal?.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-500">Hist</span><span className="font-medium">{chartData[chartData.length-1]?.histogram?.toFixed(2)}</span></div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
