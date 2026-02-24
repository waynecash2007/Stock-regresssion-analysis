import React, { useState } from 'react';
import { Search, Loader2 } from 'lucide-react';

interface StockInputProps {
  onSearch: (symbol: string) => void;
  isLoading: boolean;
}

export const StockInput: React.FC<StockInputProps> = ({ onSearch, isLoading }) => {
  const [symbol, setSymbol] = useState('');
  const [market, setMarket] = useState('US');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!symbol) return;
    
    let finalSymbol = symbol.toUpperCase();
    if (market === 'HK' && !finalSymbol.includes('.')) {
      // Auto-append .HK if numeric
      if (/^\d+$/.test(finalSymbol)) {
        // Pad with zeros to 4 digits if needed? Yahoo usually takes 4 digits + .HK
        finalSymbol = finalSymbol.padStart(4, '0') + '.HK';
      }
    }
    
    onSearch(finalSymbol);
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-md mx-auto space-y-4">
      <div className="flex gap-2">
        <select 
          value={market} 
          onChange={(e) => setMarket(e.target.value)}
          className="p-2 border rounded-lg bg-white shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
        >
          <option value="US">US Market</option>
          <option value="HK">HK Market</option>
        </select>
        <div className="relative flex-1">
          <input
            type="text"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value)}
            placeholder={market === 'HK' ? "e.g., 0005" : "e.g., AAPL"}
            className="w-full p-2 pl-10 border rounded-lg shadow-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <Search className="absolute left-3 top-2.5 h-5 w-5 text-gray-400" />
        </div>
        <button 
          type="submit" 
          disabled={isLoading}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 transition-colors"
        >
          {isLoading ? <Loader2 className="animate-spin h-5 w-5" /> : 'Analyze'}
        </button>
      </div>
      <p className="text-xs text-gray-500 text-center">
        {market === 'HK' ? 'Enter stock code (e.g., 0700 for Tencent)' : 'Enter ticker symbol (e.g., TSLA for Tesla)'}
      </p>
    </form>
  );
};
