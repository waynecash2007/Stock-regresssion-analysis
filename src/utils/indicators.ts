import { BollingerBands, RSI, MACD, SMA } from 'technicalindicators';

export const calculateBollingerBands = (closes: number[]) => {
  const input = {
    period: 20, 
    values: closes,
    stdDev: 2
  };
  return BollingerBands.calculate(input);
};

export const calculateRSI = (closes: number[]) => {
  const input = {
    values: closes,
    period: 14
  };
  return RSI.calculate(input);
};

export const calculateMACD = (closes: number[]) => {
  const input = {
    values: closes,
    fastPeriod: 12,
    slowPeriod: 26,
    signalPeriod: 9,
    SimpleMAOscillator: false,
    SimpleMASignal: false
  };
  return MACD.calculate(input);
};

export const calculateSMA = (closes: number[], period: number) => {
  const input = {
    period: period,
    values: closes
  };
  return SMA.calculate(input);
};
