import axios from 'axios';

export interface StockData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  adjClose: number;
}

export interface StockResponse {
  history: StockData[];
  meta: {
    symbol: string;
    name: string;
    currency: string;
    regularMarketPrice: number;
    regularMarketTime: string;
  };
}

const CACHE_PREFIX = 'stock_cache_';

// Helper to manage local storage cache
const getCache = (symbol: string): StockResponse | null => {
  try {
    const item = localStorage.getItem(CACHE_PREFIX + symbol);
    return item ? JSON.parse(item) : null;
  } catch (e) {
    return null;
  }
};

const setCache = (symbol: string, data: StockResponse) => {
  try {
    localStorage.setItem(CACHE_PREFIX + symbol, JSON.stringify(data));
  } catch (e) {
    console.error('Cache save failed', e);
  }
};

export const fetchStockData = async (symbol: string): Promise<StockResponse> => {
  let yahooSymbol = symbol.toUpperCase();
  if (/^\d+$/.test(yahooSymbol)) {
    yahooSymbol = `${yahooSymbol}.HK`;
  }

  const cachedData = getCache(yahooSymbol);
  let targetUrl = '';
  let isIncremental = false;
  const now = Math.floor(Date.now() / 1000);

  if (cachedData && cachedData.history.length > 0) {
    // Incremental fetch
    const lastDateStr = cachedData.history[cachedData.history.length - 1].date;
    // Start from the last known date (to update it if it was partial) or the next day
    // Using the last date ensures we get the latest close if it changed
    const lastDateTs = Math.floor(new Date(lastDateStr).getTime() / 1000);
    
    // If the cache is very fresh (e.g. less than 1 hour), we might skip fetch? 
    // But user requested "only fetch missing", implying we should check for new data.
    
    targetUrl = `https://query2.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?period1=${lastDateTs}&period2=${now}&interval=1d&includePrePost=false`;
    isIncremental = true;
    console.log(`Fetching incremental data for ${yahooSymbol} from ${lastDateStr}...`);
  } else {
    // Full fetch (ensure at least 90 days)
    targetUrl = `https://query2.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?range=6mo&interval=1d&includePrePost=false`;
    console.log(`Fetching full data for ${yahooSymbol}...`);
  }
  
  // List of proxies to try in order
  const proxies = [
    (url: string) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    (url: string) => `https://corsproxy.io/?${encodeURIComponent(url)}`,
    // Fallback to server-side proxy
    () => `/api/stock/${symbol}` 
  ];

  let lastError;
  let newHistory: StockData[] = [];
  let newMeta: any = null;
  let fetchSuccess = false;

  for (const proxy of proxies) {
    try {
      // If incremental and using server fallback, we can't easily pass period params to the current simple endpoint
      // So for server fallback, we might just re-fetch full data (simplification)
      let fetchUrl = proxy(targetUrl);
      if (fetchUrl.startsWith('/api/')) {
         // Revert to full fetch for server endpoint as it doesn't support query params passthrough in our current server.ts
         fetchUrl = `/api/stock/${symbol}`; 
      }

      console.log(`Trying proxy: ${fetchUrl}`);
      
      const response = await axios.get(fetchUrl);
      let data = response.data;
      
      if (fetchUrl.startsWith('/api/')) {
        // Server returns formatted data directly
        newHistory = data.history;
        newMeta = data.meta;
        fetchSuccess = true;
        break;
      }

      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch (e) { throw new Error('Invalid JSON response'); }
      }

      const result = data.chart?.result?.[0];
      if (!result) {
        // If incremental fetch returns no data (e.g. up to date), that's fine
        if (isIncremental) {
            fetchSuccess = true;
            break;
        }
        throw new Error('No data found for symbol');
      }

      newMeta = {
        symbol: result.meta.symbol,
        name: result.meta.longName || result.meta.shortName || result.meta.symbol,
        currency: result.meta.currency,
        regularMarketPrice: result.meta.regularMarketPrice,
        regularMarketTime: new Date(result.meta.regularMarketTime * 1000).toISOString()
      };

      const timestamps = result.timestamp || [];
      const quote = result.indicators.quote[0];
      const adjClose = result.indicators.adjclose?.[0]?.adjclose || quote.close;

      for (let i = 0; i < timestamps.length; i++) {
        if (quote.close[i] === null || quote.close[i] === undefined) continue;
        const date = new Date(timestamps[i] * 1000).toISOString().split('T')[0];
        newHistory.push({
          date,
          open: quote.open[i] || quote.close[i],
          high: quote.high[i] || quote.close[i],
          low: quote.low[i] || quote.close[i],
          close: quote.close[i],
          adjClose: adjClose[i] || quote.close[i],
          volume: quote.volume[i] || 0
        });
      }
      
      fetchSuccess = true;
      break;

    } catch (error: any) {
      console.warn(`Proxy failed:`, error.message);
      lastError = error;
    }
  }

  if (!fetchSuccess && !cachedData) {
    throw new Error(lastError?.message || "Failed to fetch stock data");
  }

  // Merge logic
  let finalHistory: StockData[] = [];
  let finalMeta = newMeta;

  if (cachedData) {
    // Create a map of existing data
    const historyMap = new Map<string, StockData>();
    cachedData.history.forEach(h => historyMap.set(h.date, h));
    
    // Merge new data (overwriting old if date matches)
    newHistory.forEach(h => historyMap.set(h.date, h));
    
    // Convert back to array
    finalHistory = Array.from(historyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    
    // If fetch failed
    if (!fetchSuccess) {
        // Check if cache is fresh (within last 24 hours)
        const lastUpdate = cachedData.meta.regularMarketTime;
        const lastUpdateTs = new Date(lastUpdate).getTime();
        const oneDayMs = 24 * 60 * 60 * 1000;
        
        if (Date.now() - lastUpdateTs < oneDayMs) {
             console.warn("Fetch failed, but cache is fresh (<24h). Using cached data.");
             finalHistory = cachedData.history;
             finalMeta = cachedData.meta;
        } else {
             throw new Error("Failed to fetch new data and cached data is too old for accurate prediction.");
        }
    } else if (!newMeta) {
        // If incremental fetch returned empty (no new data), keep old meta but maybe update time?
        finalMeta = cachedData.meta;
    }
  } else {
    finalHistory = newHistory;
  }

  // Filter: Keep only last 90 days
  // Calculate date 90 days ago
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 90);
  const cutoffStr = cutoffDate.toISOString().split('T')[0];
  
  finalHistory = finalHistory.filter(h => h.date >= cutoffStr);

  const response: StockResponse = {
    history: finalHistory,
    meta: finalMeta || { symbol: yahooSymbol, name: yahooSymbol, currency: 'USD', regularMarketPrice: 0, regularMarketTime: new Date().toISOString() }
  };

  // Save to cache
  setCache(yahooSymbol, response);

  return response;
};
