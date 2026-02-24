import React, { useEffect, useState } from 'react';
import { ArrowLeft, BrainCircuit, Loader2 } from 'lucide-react';
import { PredictionResult } from '../utils/models';
import { StockResponse } from '../services/api';
import { PredictionChart } from './PredictionChart';
import { getModelAnalysisComment } from '../services/aiService';
import { format, addDays } from 'date-fns';
import ReactMarkdown from 'react-markdown';

interface ModelDetailProps {
  model: PredictionResult;
  stockData: StockResponse;
  onBack: () => void;
}

export const ModelDetail: React.FC<ModelDetailProps> = ({ model, stockData, onBack }) => {
  const [aiComment, setAiComment] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(true);

  useEffect(() => {
    const fetchComment = async () => {
      setLoadingAi(true);
      const comment = await getModelAnalysisComment(
        stockData.meta.symbol,
        model.modelName,
        model.accuracy,
        model.predictions,
        stockData.history
      );
      setAiComment(comment);
      setLoadingAi(false);
    };
    fetchComment();
  }, [model, stockData]);

  // Prepare chart data for single model
  const chartPredictions = Array.from({ length: 5 }, (_, i) => {
    const date = addDays(new Date(), i + 1);
    const dateStr = format(date, 'MM-dd');
    return {
      date: dateStr,
      [model.modelName]: model.predictions[i]
    };
  });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <button 
        onClick={onBack}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors font-medium"
      >
        <ArrowLeft size={20} />
        Back to Dashboard
      </button>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{model.modelName} Analysis</h2>
            <p className="text-gray-500">Detailed breakdown and AI commentary</p>
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-500">Accuracy Score</div>
            <div className="text-3xl font-bold text-blue-600">{model.accuracy.toFixed(1)}%</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <PredictionChart 
              history={stockData.history} 
              predictions={chartPredictions} 
              models={[model.modelName]} 
            />
          </div>
          
          <div className="space-y-6">
            <div className="bg-blue-50 p-5 rounded-xl border border-blue-100">
              <div className="flex items-center gap-2 mb-3 text-blue-700 font-semibold">
                <BrainCircuit size={20} />
                <h3>AI Analyst Insight</h3>
              </div>
              {loadingAi ? (
                <div className="flex items-center gap-2 text-blue-600/70 text-sm animate-pulse">
                  <Loader2 size={16} className="animate-spin" />
                  Generating analysis...
                </div>
              ) : (
                <div className="prose prose-sm prose-blue text-gray-700">
                  <ReactMarkdown>{aiComment}</ReactMarkdown>
                </div>
              )}
            </div>

            <div className="bg-gray-50 p-5 rounded-xl border border-gray-100">
              <h3 className="font-semibold text-gray-900 mb-3">Model Performance Metrics</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">MAPE (Error Rate)</span>
                  <span className="font-medium">{model.mape.toFixed(2)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Training Data</span>
                  <span className="font-medium">{stockData.history.length} Days</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Prediction Horizon</span>
                  <span className="font-medium">5 Days</span>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 p-5 rounded-xl border border-gray-100">
              <h3 className="font-semibold text-gray-900 mb-3">Forecast Values</h3>
              <div className="space-y-2">
                {model.predictions.map((price, i) => (
                  <div key={i} className="flex justify-between text-sm">
                    <span className="text-gray-500">Day {i + 1}</span>
                    <span className="font-medium">${price.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
