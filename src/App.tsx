import React, { useState } from 'react';
import { Search, Loader2 } from 'lucide-react';
import { StockInput } from './components/StockInput';
import { PredictionChart } from './components/PredictionChart';
import { ModelCard } from './components/ModelCard';
import { fetchStockData, StockResponse } from './services/api';
import { 
  trainLinearRegression, 
  trainPolyRegression2, 
  trainPolyRegression3,
  trainPolyRegression4,
  trainSMA,
  trainSMA10,
  trainEMA,
  trainEMA10,
  trainWMA,
  trainKNN,
  trainLSTM,
  trainRNN,
  trainMLP,
  trainRandomWalk,
  PredictionResult 
} from './utils/models';
import { selectBestModels } from './services/modelSelectionService';
import { format, addDays } from 'date-fns';
import { motion } from 'motion/react';

import { ModelDetail } from './components/ModelDetail';
import { TechnicalAnalysis } from './components/TechnicalAnalysis';
import { BackgroundReview } from './components/BackgroundReview';
import { BarChart2, FileSearch } from 'lucide-react';

function App() {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stockData, setStockData] = useState<StockResponse | null>(null);
  const [results, setResults] = useState<PredictionResult[]>([]);
  const [error, setError] = useState('');
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  
  // Navigation State
  const [view, setView] = useState<'dashboard' | 'model-detail' | 'technical' | 'background'>('dashboard');
  const [selectedModel, setSelectedModel] = useState<PredictionResult | null>(null);

  const handleSearch = async (symbol: string) => {
    setLoading(true);
    setProgress(10);
    setError('');
    setResults([]);
    setStockData(null);
    setSelectedModels([]);
    setView('dashboard'); // Reset view on new search

    try {
      // ... (rest of the function is same) ...
      // 1. Fetch Data
      const progressInterval = setInterval(() => {
        setProgress(prev => (prev < 30 ? prev + 5 : prev));
      }, 200);

      const data = await fetchStockData(symbol);
      clearInterval(progressInterval);
      setProgress(40);

      if (!data.history || data.history.length < 30) {
        throw new Error("Insufficient data. Need at least 30 days of history.");
      }
      setStockData(data);

      // 2. Prepare Data
      const validData = data.history
        .filter(h => 
          h.close !== null && h.close !== undefined && !isNaN(h.close) &&
          h.high !== null && h.high !== undefined && !isNaN(h.high) &&
          h.low !== null && h.low !== undefined && !isNaN(h.low)
        )
        .map(h => ({
          close: h.close,
          high: h.high,
          low: h.low
        }));

      setProgress(50);

      // 3. Select Models (AI Stage 1)
      console.log("Selecting models...");
      const modelKeys = await selectBestModels(symbol, validData);
      setSelectedModels(modelKeys);
      console.log("Selected models:", modelKeys);
      
      setProgress(60);

      // 4. Train Selected Models
      const promises: Promise<PredictionResult>[] = [];

      if (modelKeys.includes("Poly2")) promises.push(Promise.resolve(trainPolyRegression2(validData)));
      if (modelKeys.includes("Poly3")) promises.push(Promise.resolve(trainPolyRegression3(validData)));
      if (modelKeys.includes("Poly4")) promises.push(Promise.resolve(trainPolyRegression4(validData)));
      if (modelKeys.includes("SMA")) promises.push(Promise.resolve(trainSMA(validData)));
      if (modelKeys.includes("SMA10")) promises.push(Promise.resolve(trainSMA10(validData)));
      if (modelKeys.includes("EMA")) promises.push(Promise.resolve(trainEMA(validData)));
      if (modelKeys.includes("EMA10")) promises.push(Promise.resolve(trainEMA10(validData)));
      if (modelKeys.includes("WMA")) promises.push(Promise.resolve(trainWMA(validData)));
      if (modelKeys.includes("KNN")) promises.push(Promise.resolve(trainKNN(validData)));
      if (modelKeys.includes("RandomWalk")) promises.push(Promise.resolve(trainRandomWalk(validData)));
      
      // Async models
      if (modelKeys.includes("LSTM")) promises.push(trainLSTM(validData));
      if (modelKeys.includes("RNN")) promises.push(trainRNN(validData));
      if (modelKeys.includes("MLP")) promises.push(trainMLP(validData));

      // Simulate training progress
      const trainingInterval = setInterval(() => {
        setProgress(prev => (prev < 90 ? prev + 2 : prev));
      }, 100);

      const modelResults = await Promise.all(promises);
      clearInterval(trainingInterval);
      setProgress(95);

      // 5. Sort by Accuracy (Higher is better)
      // Accuracy = 100 - MAPE. So sort by MAPE ascending.
      const sorted = modelResults.sort((a, b) => a.mape - b.mape);
      
      // Take top 5
      setResults(sorted.slice(0, 5));
      setProgress(100);

    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to analyze stock.");
    } finally {
      setLoading(false);
    }
  };

  // Prepare chart data
  const chartPredictions = results.length > 0 && stockData ? Array.from({ length: 5 }, (_, i) => {
    const date = addDays(new Date(), i + 1); // Next 5 days starting tomorrow
    const dateStr = format(date, 'MM-dd');
    const obj: any = { date: dateStr };
    results.forEach(r => {
      obj[r.modelName] = r.predictions[i];
    });
    return obj;
  }) : [];

  const handleModelClick = (model: PredictionResult) => {
    setSelectedModel(model);
    setView('model-detail');
  };

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-900">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setView('dashboard')}>
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold">
              SR
            </div>
            <h1 className="text-xl font-bold tracking-tight">Stock Regression Predictor</h1>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {view === 'dashboard' && (
          <>
            <section className="text-center space-y-4">
              <h2 className="text-3xl font-bold text-gray-900">AI-Powered Stock Forecasting</h2>
              <p className="text-gray-500 max-w-2xl mx-auto">
                Analyze HK & US stocks using 10 advanced algorithms including Neural Networks, LSTM, and Regression models.
              </p>
              <StockInput onSearch={handleSearch} isLoading={loading} />
              {error && (
                <div className="p-4 bg-red-50 text-red-700 rounded-lg max-w-md mx-auto text-sm">
                  {error}
                </div>
              )}
            </section>

            {loading && (
              <div className="flex flex-col items-center justify-center py-12 space-y-4">
                <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
                <p className="text-gray-500 animate-pulse font-medium">
                  {progress < 40 ? 'Downloading Market Data...' : 'Training AI Models...'}
                </p>
                {/* Progress Bar */}
                <div className="w-64 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-blue-600 transition-all duration-300 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-gray-400">{progress}% Complete</p>
              </div>
            )}

            {!loading && stockData && results.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-8"
              >
                <div className="flex items-center justify-between bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                  <div>
                    <div className="flex items-center gap-3">
                      <h2 className="text-2xl font-bold text-gray-900">{stockData.meta.name}</h2>
                      <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-sm font-medium">
                        {stockData.meta.symbol}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-blue-600">
                        {stockData.meta.currency === 'HKD' ? 'HK$' : stockData.meta.currency} {stockData.meta.regularMarketPrice?.toFixed(2)}
                      </span>
                      <span className="text-sm text-gray-500">Current Price</span>
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end gap-2">
                    <p className="text-sm text-gray-500 mt-1">Analysis based on {stockData.history.length} days</p>
                  </div>
                </div>

                <div className="flex justify-center gap-4">
                  <button 
                    onClick={() => setView('background')}
                    className="flex items-center gap-2 px-6 py-3 bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 transition-all text-base font-medium shadow-sm hover:shadow-md hover:-translate-y-0.5"
                  >
                    <FileSearch size={20} className="text-blue-600" />
                    Background Review
                  </button>
                  <button 
                    onClick={() => setView('technical')}
                    className="flex items-center gap-2 px-6 py-3 bg-gray-900 text-white rounded-xl hover:bg-gray-800 transition-all text-base font-medium shadow-sm hover:shadow-md hover:-translate-y-0.5"
                  >
                    <BarChart2 size={20} />
                    Technical Analysis
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2">
                    <PredictionChart 
                      history={stockData.history} 
                      predictions={chartPredictions} 
                      models={results.map(r => r.modelName)} 
                    />
                  </div>
                  <div className="space-y-4">
                    <h3 className="font-semibold text-gray-900">Top 5 Performing Models</h3>
                    <p className="text-xs text-gray-500">Click on a model for detailed analysis</p>
                    <div className="space-y-3">
                      {results.map((result, idx) => (
                        <ModelCard 
                          key={result.modelName}
                          rank={idx + 1}
                          name={result.modelName}
                          accuracy={result.accuracy}
                          mape={result.mape}
                          prediction={result.predictions}
                          onClick={() => handleModelClick(result)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </>
        )}

        {view === 'model-detail' && selectedModel && stockData && (
          <ModelDetail 
            model={selectedModel} 
            stockData={stockData} 
            onBack={() => setView('dashboard')} 
          />
        )}

        {view === 'technical' && stockData && (
          <TechnicalAnalysis 
            stockData={stockData} 
            onBack={() => setView('dashboard')} 
          />
        )}

        {view === 'background' && stockData && (
          <BackgroundReview 
            stockData={stockData} 
            onBack={() => setView('dashboard')} 
          />
        )}
      </main>
    </div>
  );
}

export default App;
