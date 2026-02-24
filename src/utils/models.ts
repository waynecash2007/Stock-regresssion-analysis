import * as tf from '@tensorflow/tfjs';
import * as ss from 'simple-statistics';

export interface PredictionResult {
  modelName: string;
  predictions: number[]; // Next 5 days
  accuracy: number; // 0-100%
  mape: number;
}

export interface ModelInput {
  close: number;
  high: number;
  low: number;
}

// Helper: Mean Absolute Percentage Error
const calculateMAPE = (actual: number[], predicted: number[]) => {
  const n = actual.length;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (actual[i] !== 0) {
      sum += Math.abs((actual[i] - predicted[i]) / actual[i]);
    }
  }
  return (sum / n) * 100;
};

// Helper: Calculate Typical Price
const getTypicalPrice = (data: ModelInput[]) => {
  return data.map(d => (d.high + d.low + d.close) / 3);
};

// Helper: Prepare data for TFJS (Windowing) - Multivariate
// Features: [Close, High, Low] -> Target: [Close]
const createDatasetMultivariate = (data: number[][], targets: number[], windowSize: number) => {
  const X: number[][][] = [];
  const y: number[] = [];
  for (let i = 0; i < data.length - windowSize; i++) {
    X.push(data.slice(i, i + windowSize));
    y.push(targets[i + windowSize]);
  }
  return { X: tf.tensor3d(X), y: tf.tensor2d(y, [y.length, 1]) };
};

// 1. Linear Regression (Uses Typical Price)
export const trainLinearRegression = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const n = prices.length;
  const trainSize = Math.floor(n * 0.8);
  const trainData = prices.slice(0, trainSize);
  const testData = data.slice(trainSize).map(d => d.close); // Compare against actual Close

  const dataPoints = trainData.map((y, x) => [x, y]);
  const { m, b } = ss.linearRegression(dataPoints);
  const predict = (x: number) => m * x + b;

  const testPreds = testData.map((_, i) => predict(trainSize + i));
  const mape = calculateMAPE(testData, testPreds);

  const fullPoints = prices.map((y, x) => [x, y]);
  const fullModel = ss.linearRegression(fullPoints);
  const finalPredict = (x: number) => fullModel.m * x + fullModel.b;

  const future = [];
  for (let i = 1; i <= 5; i++) {
    future.push(finalPredict(n + i));
  }

  return { modelName: 'Linear Regression', predictions: future, accuracy: 100 - mape, mape };
};

// 2. Polynomial Regression (Degree 2) (Uses Typical Price)
const solvePoly = (x: number[], y: number[], degree: number) => {
  let a = 0, b = 0, c = 0, d = 0; // up to degree 3
  const learningRate = 0.000001;
  const epochs = 5000;
  const n = x.length;

  const maxX = Math.max(...x);
  const normX = x.map(v => v / maxX);

  for (let i = 0; i < epochs; i++) {
    let da = 0, db = 0, dc = 0, dd = 0;
    for (let j = 0; j < n; j++) {
      const pred = a + b * normX[j] + c * Math.pow(normX[j], 2) + (degree > 2 ? d * Math.pow(normX[j], 3) : 0);
      const error = pred - y[j];
      da += error;
      db += error * normX[j];
      dc += error * Math.pow(normX[j], 2);
      if (degree > 2) dd += error * Math.pow(normX[j], 3);
    }
    a -= (learningRate * da) / n;
    b -= (learningRate * db) / n;
    c -= (learningRate * dc) / n;
    if (degree > 2) d -= (learningRate * dd) / n;
  }
  
  return { predict: (val: number) => {
    const nx = val / maxX;
    return a + b * nx + c * Math.pow(nx, 2) + (degree > 2 ? d * Math.pow(nx, 3) : 0);
  }};
};

export const trainPolyRegression2 = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const trainY = prices.slice(0, split);
  const trainX = Array.from({ length: split }, (_, i) => i);
  const testY = data.slice(split).map(d => d.close);

  const model = solvePoly(trainX, trainY, 2);
  const testPreds = testY.map((_, i) => model.predict(split + i));
  const mape = calculateMAPE(testY, testPreds);

  const fullModel = solvePoly(Array.from({ length: n }, (_, i) => i), prices, 2);
  const future = [];
  for (let i = 1; i <= 5; i++) {
    future.push(fullModel.predict(n + i));
  }

  return { modelName: 'Polynomial Reg (Deg 2)', predictions: future, accuracy: 100 - mape, mape };
};

// 3. Polynomial Regression (Degree 3) (Uses Typical Price)
export const trainPolyRegression3 = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const trainY = prices.slice(0, split);
  const trainX = Array.from({ length: split }, (_, i) => i);
  const testY = data.slice(split).map(d => d.close);

  const model = solvePoly(trainX, trainY, 3);
  const testPreds = testY.map((_, i) => model.predict(split + i));
  const mape = calculateMAPE(testY, testPreds);

  const fullModel = solvePoly(Array.from({ length: n }, (_, i) => i), prices, 3);
  const future = [];
  for (let i = 1; i <= 5; i++) {
    future.push(fullModel.predict(n + i));
  }

  return { modelName: 'Polynomial Reg (Deg 3)', predictions: future, accuracy: 100 - mape, mape };
};

// 4. Simple Moving Average (SMA) - Window 5 (Uses Typical Price)
export const trainSMA = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const window = 5;
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const testY = data.slice(split).map(d => d.close);
  
  const predict = (d: number[], idx: number) => {
    if (idx < window) return d[idx];
    const subset = d.slice(idx - window, idx);
    return ss.mean(subset);
  };

  const testPreds = [];
  const fullDataForTest = prices.slice(0, split).concat(prices.slice(split)); // Full typical prices
  for (let i = 0; i < testY.length; i++) {
    testPreds.push(predict(fullDataForTest, split + i));
  }

  const mape = calculateMAPE(testY, testPreds);

  const future = [];
  let currentData = [...prices];
  for (let i = 0; i < 5; i++) {
    const pred = ss.mean(currentData.slice(-window));
    future.push(pred);
    currentData.push(pred);
  }

  return { modelName: 'Simple Moving Average (5)', predictions: future, accuracy: 100 - mape, mape };
};

// 5. Exponential Moving Average (EMA) (Uses Typical Price)
export const trainEMA = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const alpha = 0.2;
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const testY = data.slice(split).map(d => d.close);

  const calculateEMA = (d: number[]) => {
    const ema = [d[0]];
    for (let i = 1; i < d.length; i++) {
      ema.push(alpha * d[i] + (1 - alpha) * ema[i - 1]);
    }
    return ema;
  };

  const fullEMA = calculateEMA(prices);
  const testPredsShifted = fullEMA.slice(split - 1, split + testY.length - 1);
  const mape = calculateMAPE(testY, testPredsShifted);

  const lastVal = fullEMA[fullEMA.length - 1];
  const future = Array(5).fill(lastVal);

  return { modelName: 'Exponential Moving Average', predictions: future, accuracy: 100 - mape, mape };
};

// 6. KNN Regression (k=5) (Uses Typical Price)
export const trainKNN = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const k = 5;
  const window = 5;
  const n = prices.length;
  
  const X = [];
  const y = [];
  for (let i = 0; i < n - window; i++) {
    X.push(prices.slice(i, i + window));
    y.push(prices[i + window]);
  }

  const split = Math.floor(X.length * 0.8);
  const trainX = X.slice(0, split);
  const trainY = y.slice(0, split);
  const testX = X.slice(split);
  const testY = data.slice(split + window).map(d => d.close); // Align with X split

  const predict = (input: number[]) => {
    const distances = trainX.map((x, i) => {
      const dist = Math.sqrt(x.reduce((sum, val, j) => sum + Math.pow(val - input[j], 2), 0));
      return { dist, val: trainY[i] };
    });
    distances.sort((a, b) => a.dist - b.dist);
    const neighbors = distances.slice(0, k);
    return neighbors.reduce((sum, n) => sum + n.val, 0) / k;
  };

  const testPreds = testX.map(x => predict(x));
  // Adjust testY length if needed, X starts at index 0 (day 0-4), y is day 5.
  // split index in X corresponds to split+window index in original data
  const mape = calculateMAPE(testY.slice(0, testPreds.length), testPreds);

  const future = [];
  let currentInput = prices.slice(-window);
  const allX = X;
  const allY = y;
  
  const predictFull = (input: number[]) => {
     const distances = allX.map((x, i) => {
      const dist = Math.sqrt(x.reduce((sum, val, j) => sum + Math.pow(val - input[j], 2), 0));
      return { dist, val: allY[i] };
    });
    distances.sort((a, b) => a.dist - b.dist);
    const neighbors = distances.slice(0, k);
    return neighbors.reduce((sum, n) => sum + n.val, 0) / k;
  };

  for (let i = 0; i < 5; i++) {
    const pred = predictFull(currentInput);
    future.push(pred);
    currentInput = [...currentInput.slice(1), pred];
  }

  return { modelName: 'KNN Regression (k=5)', predictions: future, accuracy: 100 - mape, mape };
};

// 7. LSTM (TFJS) - Multivariate [Close, High, Low]
export const trainLSTM = async (data: ModelInput[]): Promise<PredictionResult> => {
  // Normalize all features globally
  const allValues = data.flatMap(d => [d.close, d.high, d.low]);
  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  
  const normalized = data.map(d => [
    (d.close - min) / (max - min),
    (d.high - min) / (max - min),
    (d.low - min) / (max - min)
  ]);
  const targetClose = data.map(d => (d.close - min) / (max - min));

  const window = 10;
  const { X, y } = createDatasetMultivariate(normalized, targetClose, window);
  
  const model = tf.sequential();
  model.add(tf.layers.lstm({ units: 32, inputShape: [window, 3], returnSequences: false }));
  model.add(tf.layers.dense({ units: 1 }));
  model.compile({ optimizer: 'adam', loss: 'meanSquaredError' });

  await model.fit(X, y, { epochs: 25, batchSize: 32, verbose: 0 } as tf.ModelFitArgs);

  // Evaluate
  const split = Math.floor(data.length * 0.8);
  const testData = normalized.slice(split - window);
  const testTargets = targetClose.slice(split - window);
  const { X: testX } = createDatasetMultivariate(testData, testTargets, window);
  
  const predsTensor = model.predict(testX) as tf.Tensor;
  const preds = Array.from(predsTensor.dataSync());
  
  const denormPreds = preds.map(p => p * (max - min) + min);
  const actuals = data.slice(split).map(d => d.close);
  
  const mape = calculateMAPE(actuals, denormPreds);

  // Future
  const future = [];
  let currentInput = normalized.slice(-window); // [window, 3]
  
  for (let i = 0; i < 5; i++) {
    const inputTensor = tf.tensor3d([currentInput], [1, window, 3]);
    const predTensor = model.predict(inputTensor) as tf.Tensor;
    const predClose = predTensor.dataSync()[0];
    
    // For next step input, we need High/Low. 
    // Simple assumption: High/Low relative to Close stays similar to last day, or just use Close for all 3 (flattened variance)
    // Better: Use the predicted Close, and assume High=Close*1.01, Low=Close*0.99 (naive) or just repeat last known High/Low ratios.
    // Let's use the last known High/Low deviation ratio.
    const lastDay = currentInput[currentInput.length - 1];
    const lastClose = lastDay[0];
    const lastHighRatio = lastDay[1] / lastClose;
    const lastLowRatio = lastDay[2] / lastClose;
    
    const nextHigh = predClose * (isNaN(lastHighRatio) ? 1.01 : lastHighRatio);
    const nextLow = predClose * (isNaN(lastLowRatio) ? 0.99 : lastLowRatio);

    future.push(predClose * (max - min) + min);
    
    currentInput = [...currentInput.slice(1), [predClose, nextHigh, nextLow]];
    
    inputTensor.dispose();
    predTensor.dispose();
  }

  model.dispose();
  X.dispose();
  y.dispose();
  testX.dispose();

  return { modelName: 'LSTM (Multivariate)', predictions: future, accuracy: 100 - mape, mape };
};

// 8. Simple RNN (TFJS) - Multivariate
export const trainRNN = async (data: ModelInput[]): Promise<PredictionResult> => {
  const allValues = data.flatMap(d => [d.close, d.high, d.low]);
  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  
  const normalized = data.map(d => [
    (d.close - min) / (max - min),
    (d.high - min) / (max - min),
    (d.low - min) / (max - min)
  ]);
  const targetClose = data.map(d => (d.close - min) / (max - min));

  const window = 10;
  const { X, y } = createDatasetMultivariate(normalized, targetClose, window);

  const model = tf.sequential();
  model.add(tf.layers.simpleRNN({ units: 32, inputShape: [window, 3], returnSequences: false }));
  model.add(tf.layers.dense({ units: 1 }));
  model.compile({ optimizer: 'adam', loss: 'meanSquaredError' });

  await model.fit(X, y, { epochs: 25, batchSize: 32, verbose: 0 } as tf.ModelFitArgs);

  const split = Math.floor(data.length * 0.8);
  const testData = normalized.slice(split - window);
  const testTargets = targetClose.slice(split - window);
  const { X: testX } = createDatasetMultivariate(testData, testTargets, window);
  
  const predsTensor = model.predict(testX) as tf.Tensor;
  const preds = Array.from(predsTensor.dataSync());
  
  const denormPreds = preds.map(p => p * (max - min) + min);
  const actuals = data.slice(split).map(d => d.close);
  
  const mape = calculateMAPE(actuals, denormPreds);

  const future = [];
  let currentInput = normalized.slice(-window);
  
  for (let i = 0; i < 5; i++) {
    const inputTensor = tf.tensor3d([currentInput], [1, window, 3]);
    const predTensor = model.predict(inputTensor) as tf.Tensor;
    const predClose = predTensor.dataSync()[0];
    
    const lastDay = currentInput[currentInput.length - 1];
    const lastClose = lastDay[0];
    const lastHighRatio = lastDay[1] / lastClose;
    const lastLowRatio = lastDay[2] / lastClose;
    
    const nextHigh = predClose * (isNaN(lastHighRatio) ? 1.01 : lastHighRatio);
    const nextLow = predClose * (isNaN(lastLowRatio) ? 0.99 : lastLowRatio);

    future.push(predClose * (max - min) + min);
    currentInput = [...currentInput.slice(1), [predClose, nextHigh, nextLow]];
    
    inputTensor.dispose();
    predTensor.dispose();
  }

  model.dispose();
  X.dispose();
  y.dispose();
  testX.dispose();

  return { modelName: 'Simple RNN (Multivariate)', predictions: future, accuracy: 100 - mape, mape };
};

// 9. Dense Neural Network (MLP) - Multivariate Flattened
export const trainMLP = async (data: ModelInput[]): Promise<PredictionResult> => {
  const allValues = data.flatMap(d => [d.close, d.high, d.low]);
  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  
  // Flatten features: [Close, High, Low] -> just 3 numbers per step
  const normalized = data.map(d => [
    (d.close - min) / (max - min),
    (d.high - min) / (max - min),
    (d.low - min) / (max - min)
  ]);
  const targetClose = data.map(d => (d.close - min) / (max - min));

  const window = 10;
  // MLP needs 2D input [samples, features]. Features = window * 3
  const X_arr: number[][] = [];
  const y_arr: number[] = [];
  
  for (let i = 0; i < normalized.length - window; i++) {
    // Flatten the window
    const flatWindow = normalized.slice(i, i + window).flat();
    X_arr.push(flatWindow);
    y_arr.push(targetClose[i + window]);
  }
  
  const X = tf.tensor2d(X_arr);
  const y = tf.tensor2d(y_arr, [y_arr.length, 1]);
  
  const model = tf.sequential();
  model.add(tf.layers.dense({ units: 64, activation: 'relu', inputShape: [window * 3] }));
  model.add(tf.layers.dense({ units: 32, activation: 'relu' }));
  model.add(tf.layers.dense({ units: 1 }));
  model.compile({ optimizer: 'adam', loss: 'meanSquaredError' });

  await model.fit(X, y, { epochs: 30, batchSize: 32, verbose: 0 } as tf.ModelFitArgs);

  // Evaluate
  const split = Math.floor(data.length * 0.8);
  const testData = normalized.slice(split - window);
  const testX_arr: number[][] = [];
  for (let i = 0; i < testData.length - window; i++) { // Fix loop limit
     const flatWindow = testData.slice(i, i + window).flat();
     testX_arr.push(flatWindow);
  }
  // If testX_arr is empty (rare), handle it?
  let mape = 0;
  let future: number[] = [];

  if (testX_arr.length > 0) {
    const testX = tf.tensor2d(testX_arr);
    const predsTensor = model.predict(testX) as tf.Tensor;
    const preds = Array.from(predsTensor.dataSync());
    
    const denormPreds = preds.map(p => p * (max - min) + min);
    // Align actuals
    const actuals = data.slice(split).map(d => d.close).slice(0, denormPreds.length);
    
    mape = calculateMAPE(actuals, denormPreds);
    testX.dispose();
  }

  // Future
  let currentInput = normalized.slice(-window);
  for (let i = 0; i < 5; i++) {
    const flatInput = currentInput.flat();
    const inputTensor = tf.tensor2d([flatInput], [1, window * 3]);
    const predTensor = model.predict(inputTensor) as tf.Tensor;
    const predClose = predTensor.dataSync()[0];
    
    const lastDay = currentInput[currentInput.length - 1];
    const lastClose = lastDay[0];
    const lastHighRatio = lastDay[1] / lastClose;
    const lastLowRatio = lastDay[2] / lastClose;
    
    const nextHigh = predClose * (isNaN(lastHighRatio) ? 1.01 : lastHighRatio);
    const nextLow = predClose * (isNaN(lastLowRatio) ? 0.99 : lastLowRatio);

    future.push(predClose * (max - min) + min);
    currentInput = [...currentInput.slice(1), [predClose, nextHigh, nextLow]];
    
    inputTensor.dispose();
    predTensor.dispose();
  }

  model.dispose();
  X.dispose();
  y.dispose();

  return { modelName: 'Dense Neural Network (MLP)', predictions: future, accuracy: 100 - mape, mape };
};

// 10. Random Walk (Drift) (Uses Typical Price)
export const trainRandomWalk = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const returns = [];
  for (let i = 1; i < prices.length; i++) {
    returns.push(prices[i] - prices[i - 1]);
  }
  const drift = ss.mean(returns);
  
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const testY = data.slice(split).map(d => d.close);
  
  const testPreds = [];
  let lastVal = prices[split - 1];
  for (let i = 0; i < testY.length; i++) {
    const pred = lastVal + drift;
    testPreds.push(pred);
    lastVal = prices[split + i]; // Use typical price for next step base in test
  }
  
  const mape = calculateMAPE(testY, testPreds);

  const future = [];
  let current = prices[n - 1];
  for (let i = 0; i < 5; i++) {
    current += drift;
    future.push(current);
  }

  return { modelName: 'Random Walk (Drift)', predictions: future, accuracy: 100 - mape, mape };
};

// 11. Polynomial Regression (Degree 4)
export const trainPolyRegression4 = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const trainY = prices.slice(0, split);
  const trainX = Array.from({ length: split }, (_, i) => i);
  const testY = data.slice(split).map(d => d.close);

  const model = solvePoly(trainX, trainY, 4);
  const testPreds = testY.map((_, i) => model.predict(split + i));
  const mape = calculateMAPE(testY, testPreds);

  const fullModel = solvePoly(Array.from({ length: n }, (_, i) => i), prices, 4);
  const future = [];
  for (let i = 1; i <= 5; i++) {
    future.push(fullModel.predict(n + i));
  }

  return { modelName: 'Polynomial Reg (Deg 4)', predictions: future, accuracy: 100 - mape, mape };
};

// 12. Simple Moving Average (SMA) - Window 10
export const trainSMA10 = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const window = 10;
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const testY = data.slice(split).map(d => d.close);
  
  const predict = (d: number[], idx: number) => {
    if (idx < window) return d[idx];
    const subset = d.slice(idx - window, idx);
    return ss.mean(subset);
  };

  const testPreds = [];
  const fullDataForTest = prices.slice(0, split).concat(prices.slice(split)); 
  for (let i = 0; i < testY.length; i++) {
    testPreds.push(predict(fullDataForTest, split + i));
  }

  const mape = calculateMAPE(testY, testPreds);

  const future = [];
  let currentData = [...prices];
  for (let i = 0; i < 5; i++) {
    const pred = ss.mean(currentData.slice(-window));
    future.push(pred);
    currentData.push(pred);
  }

  return { modelName: 'Simple Moving Average (10)', predictions: future, accuracy: 100 - mape, mape };
};

// 13. Exponential Moving Average (EMA) - Window 10 (Alpha ~0.18)
export const trainEMA10 = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const alpha = 0.18;
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const testY = data.slice(split).map(d => d.close);

  const calculateEMA = (d: number[]) => {
    const ema = [d[0]];
    for (let i = 1; i < d.length; i++) {
      ema.push(alpha * d[i] + (1 - alpha) * ema[i - 1]);
    }
    return ema;
  };

  const fullEMA = calculateEMA(prices);
  const testPredsShifted = fullEMA.slice(split - 1, split + testY.length - 1);
  const mape = calculateMAPE(testY, testPredsShifted);

  const lastVal = fullEMA[fullEMA.length - 1];
  const future = Array(5).fill(lastVal);

  return { modelName: 'Exponential Moving Average (10)', predictions: future, accuracy: 100 - mape, mape };
};

// 14. Weighted Moving Average (WMA) - Window 5
export const trainWMA = (data: ModelInput[]): PredictionResult => {
  const prices = getTypicalPrice(data);
  const window = 5;
  const n = prices.length;
  const split = Math.floor(n * 0.8);
  const testY = data.slice(split).map(d => d.close);
  
  // Weights: 1, 2, 3, 4, 5 (Sum = 15)
  const weights = [1, 2, 3, 4, 5];
  const weightSum = 15;

  const predict = (d: number[], idx: number) => {
    if (idx < window) return d[idx];
    const subset = d.slice(idx - window, idx);
    let sum = 0;
    for(let i=0; i<window; i++) {
      sum += subset[i] * weights[i];
    }
    return sum / weightSum;
  };

  const testPreds = [];
  const fullDataForTest = prices.slice(0, split).concat(prices.slice(split));
  for (let i = 0; i < testY.length; i++) {
    testPreds.push(predict(fullDataForTest, split + i));
  }

  const mape = calculateMAPE(testY, testPreds);

  const future = [];
  let currentData = [...prices];
  for (let i = 0; i < 5; i++) {
    const subset = currentData.slice(-window);
    let sum = 0;
    for(let j=0; j<window; j++) {
      sum += subset[j] * weights[j];
    }
    const pred = sum / weightSum;
    future.push(pred);
    currentData.push(pred);
  }

  return { modelName: 'Weighted Moving Average (5)', predictions: future, accuracy: 100 - mape, mape };
};
