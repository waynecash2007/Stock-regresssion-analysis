import express from "express";
import { createServer as createViteServer } from "vite";
import _yahooFinance from 'yahoo-finance2';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse JSON
  app.use(express.json());

  // Initialize Yahoo Finance Client
  // The library exports a class in some environments, or an instance in others.
  // We need to ensure we have an instance.
  let yfClient: any = _yahooFinance;
  
  // Check if it's the module object with a default property
  if ((_yahooFinance as any).default) {
    yfClient = (_yahooFinance as any).default;
  }

  // If it's a class (function), instantiate it
  // The error "Call const yahooFinance = new YahooFinance() first" confirms we have the class.
  try {
    if (typeof yfClient === 'function') {
      console.log('Instantiating YahooFinance class...');
      yfClient = new yfClient();
    }
    
    // Quick sanity check
    if (!yfClient.historical) {
        console.warn('Warning: yfClient.historical is missing. Import might be incorrect.');
    }
  } catch (err) {
    console.error('Error instantiating YahooFinance:', err);
  }

  // API Routes
  app.get("/api/stock/:symbol", async (req, res) => {
    try {
      const { symbol } = req.params;
      
      // Yahoo Finance V8 Chart API
      // This is more reliable than CSV downloads and supports CORS/JSON natively
      // Format: https://query1.finance.yahoo.com/v8/finance/chart/AAPL?range=2y&interval=1d
      
      let yahooSymbol = symbol.toUpperCase();
      // Handle HK stocks (e.g., 0700 -> 0700.HK)
      if (/^\d+$/.test(yahooSymbol)) {
        yahooSymbol = `${yahooSymbol}.HK`;
      }

      // Helper for delay
      const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

      // Retry logic with exponential backoff and jitter
      const fetchWithRetry = async (url: string, retries = 3): Promise<Response> => {
        for (let i = 0; i < retries; i++) {
          try {
            // Alternate between query1 and query2 to spread load
            const currentUrl = i % 2 === 0 ? url : url.replace('query2', 'query1');
            
            console.log(`Attempt ${i + 1}/${retries} fetching ${currentUrl}...`);
            const res = await fetch(currentUrl, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                }
            });

            if (res.status === 429) {
                console.warn(`Rate limited (429). Retrying...`);
                // Exponential backoff + random jitter: 1s, 2s, 4s + random(0-1s)
                const waitTime = 1000 * Math.pow(2, i) + Math.random() * 1000;
                await delay(waitTime);
                continue;
            }

            if (!res.ok) {
                throw new Error(`HTTP ${res.status} ${res.statusText}`);
            }

            return res;
          } catch (err) {
            console.error(`Attempt ${i + 1} failed:`, err);
            if (i === retries - 1) throw err;
            // Wait before retry on network error
            await delay(1000 + Math.random() * 500);
          }
        }
        throw new Error('Max retries reached');
      };

      let result: any[] = [];
      let meta: any = {};
      let isSynthetic = false;

      try {
        console.log(`Fetching Chart API data for ${yahooSymbol}...`);
        
        // Initial URL (will be toggled in retry loop)
        // Increased to 6mo to ensure we get at least 90 trading days
        const chartUrl = `https://query2.finance.yahoo.com/v8/finance/chart/${yahooSymbol}?range=6mo&interval=1d&includePrePost=false`;
        
        const response = await fetchWithRetry(chartUrl);
        const data = await response.json();
        const chartResult = data.chart.result?.[0];

        if (!chartResult) {
          throw new Error('No data found for symbol');
        }

        const metaData = chartResult.meta;
        const timestamps = chartResult.timestamp || [];
        const quote = chartResult.indicators.quote[0];
        const adjClose = chartResult.indicators.adjclose?.[0]?.adjclose || quote.close;

        // If we have prices but no timestamps, generate them
        const prices = quote.close || [];
        const hasTimestamps = timestamps.length === prices.length;
        const now = new Date();
        
        for (let i = 0; i < prices.length; i++) {
          if (prices[i] === null || prices[i] === undefined) continue;

          let dateStr: string;
          if (hasTimestamps && timestamps[i]) {
              dateStr = new Date(timestamps[i] * 1000).toISOString().split('T')[0];
          } else {
              const d = new Date(now);
              d.setDate(d.getDate() - (prices.length - 1 - i));
              dateStr = d.toISOString().split('T')[0];
          }
          
          result.push({
            date: dateStr,
            open: quote.open?.[i] || prices[i],
            high: quote.high?.[i] || prices[i],
            low: quote.low?.[i] || prices[i],
            close: prices[i],
            adjClose: adjClose?.[i] || prices[i],
            volume: quote.volume?.[i] || 0
          });
        }

        meta = {
          symbol: metaData.symbol,
          name: metaData.longName || metaData.shortName || metaData.symbol,
          currency: metaData.currency,
          regularMarketPrice: metaData.regularMarketPrice,
          regularMarketTime: new Date(metaData.regularMarketTime * 1000).toISOString()
        };

      } catch (apiError: any) {
        console.error(`Yahoo API failed:`, apiError);
        throw new Error(`Failed to fetch real market data: ${apiError.message}`);
      }

      res.json({
        history: result,
        meta: meta,
        isSynthetic: false
      });
    } catch (error: any) {
      console.error("Error fetching stock data:", error);
      res.status(500).json({ error: "Failed to fetch stock data", details: error.message });
    }
  });

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
