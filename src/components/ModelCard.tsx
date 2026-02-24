import React from 'react';
import { TrendingUp, TrendingDown, Activity } from 'lucide-react';
import { clsx } from 'clsx';

interface ModelCardProps {
  name: string;
  accuracy: number;
  mape: number;
  prediction: number[];
  rank: number;
  onClick: () => void;
}

export const ModelCard: React.FC<ModelCardProps> = ({ name, accuracy, mape, prediction, rank, onClick }) => {
  const nextPrice = prediction[0];
  const lastPrice = prediction[prediction.length - 1]; // 5th day
  const trend = lastPrice > nextPrice ? 'up' : 'down';
  
  return (
    <div 
      onClick={onClick}
      className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-all cursor-pointer hover:border-blue-200"
    >
      <div className="flex justify-between items-start mb-2">
        <div className="flex items-center gap-2">
          <span className={clsx(
            "flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold",
            rank === 1 ? "bg-yellow-100 text-yellow-700" : 
            rank === 2 ? "bg-gray-100 text-gray-700" : 
            rank === 3 ? "bg-orange-100 text-orange-700" : "bg-blue-50 text-blue-700"
          )}>
            {rank}
          </span>
          <h4 className="font-medium text-gray-900 text-sm truncate max-w-[140px]" title={name}>{name}</h4>
        </div>
        <div className={clsx(
          "flex items-center text-xs font-medium px-2 py-1 rounded-full",
          accuracy > 90 ? "bg-green-100 text-green-700" : 
          accuracy > 80 ? "bg-blue-100 text-blue-700" : "bg-yellow-100 text-yellow-700"
        )}>
          {accuracy.toFixed(1)}% Acc
        </div>
      </div>
      
      <div className="mt-4">
        <p className="text-xs text-gray-500 mb-2 font-medium">5-Day Forecast</p>
        <div className="grid grid-cols-5 gap-1 text-center">
          {prediction.map((p, i) => (
            <div key={i} className="bg-gray-50 rounded p-1">
              <div className="text-[10px] text-gray-400">D{i + 1}</div>
              <div className="text-xs font-semibold text-gray-900">${p.toFixed(1)}</div>
            </div>
          ))}
        </div>
      </div>
      
      <div className="mt-3 pt-3 border-t border-gray-50">
        <div className="flex justify-between text-xs text-gray-400">
          <span>MAPE: {mape.toFixed(2)}%</span>
          <span>Model Rank #{rank}</span>
        </div>
      </div>
    </div>
  );
};
