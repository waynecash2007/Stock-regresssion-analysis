import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';

interface PredictionChartProps {
  history: { date: string; close: number }[];
  predictions: { date: string; [key: string]: number | string }[];
  models: string[];
}

export const PredictionChart: React.FC<PredictionChartProps> = ({ history, predictions, models }) => {
  // Combine history (last 30 days) and predictions
  const last30Days = history.slice(-30).map(h => ({
    date: format(new Date(h.date), 'MM-dd'),
    Actual: h.close,
    isPrediction: false
  }));

  const futureData = predictions.map(p => ({
    ...p,
    isPrediction: true
  }));

  const data = [...last30Days, ...futureData];

  const colors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6'];

  return (
    <div className="w-full h-[400px] bg-white p-4 rounded-xl shadow-sm border border-gray-100">
      <h3 className="text-lg font-semibold mb-4">Price Forecast (Next 5 Days)</h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
          <XAxis dataKey="date" fontSize={12} tickMargin={10} />
          <YAxis domain={['auto', 'auto']} fontSize={12} />
          <Tooltip 
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
          />
          <Legend />
          <Line 
            type="monotone" 
            dataKey="Actual" 
            stroke="#1f2937" 
            strokeWidth={2} 
            dot={false} 
            connectNulls
          />
          {models.map((model, index) => (
            <Line
              key={model}
              type="monotone"
              dataKey={model}
              stroke={colors[index % colors.length]}
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
