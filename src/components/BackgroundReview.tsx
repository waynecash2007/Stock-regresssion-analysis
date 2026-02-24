import React, { useEffect, useState } from 'react';
import { ArrowLeft, Building2, TrendingUp, FileText, Loader2, AlertTriangle } from 'lucide-react';
import { StockResponse } from '../services/api';
import { getCompanyBackgroundAnalysis } from '../services/aiService';
import ReactMarkdown from 'react-markdown';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { UserCheck, ShieldAlert } from 'lucide-react';

interface BackgroundReviewProps {
  stockData: StockResponse;
  onBack: () => void;
}

export const BackgroundReview: React.FC<BackgroundReviewProps> = ({ stockData, onBack }) => {
  const [analysis, setAnalysis] = useState<{
    management: string;
    sector: string;
    financials: string;
    directors: string;
    financialMetrics: any[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalysis = async () => {
      setLoading(true);
      const result = await getCompanyBackgroundAnalysis(
        stockData.meta.symbol,
        stockData.meta.name,
        stockData.meta.regularMarketPrice
      );
      setAnalysis(result);
      setLoading(false);
    };
    fetchAnalysis();
  }, [stockData]);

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
        <h2 className="text-2xl font-bold text-gray-900">Company Due Diligence</h2>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gray-100">
          <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 font-bold text-xl">
            {stockData.meta.symbol.substring(0, 2)}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{stockData.meta.name}</h1>
            <p className="text-gray-500">Fundamental Analysis & Financial Health Check</p>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-4">
            <Loader2 className="w-12 h-12 text-blue-600 animate-spin" />
            <p className="text-gray-500 animate-pulse font-medium">
              Conducting professional audit & background check...
            </p>
          </div>
        ) : analysis ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Management Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-gray-900 font-semibold text-lg border-b border-gray-100 pb-2">
                <Building2 className="text-blue-600" />
                <h3>Management & Governance</h3>
              </div>
              <div className="prose prose-sm prose-blue text-gray-700 bg-gray-50 p-4 rounded-lg border border-gray-100">
                <ReactMarkdown>{analysis.management}</ReactMarkdown>
              </div>
            </div>

            {/* Directors Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-gray-900 font-semibold text-lg border-b border-gray-100 pb-2">
                <UserCheck className="text-purple-600" />
                <h3>Directors Background Check</h3>
              </div>
              <div className="prose prose-sm prose-purple text-gray-700 bg-purple-50 p-4 rounded-lg border border-purple-100">
                <div className="flex items-start gap-3 mb-4 text-purple-800 bg-purple-100/50 p-3 rounded-md">
                  <ShieldAlert size={20} className="shrink-0 mt-0.5" />
                  <p className="text-xs font-medium m-0">
                    AI Background Check: Searching for professional history, performance, and any controversies or "black history".
                  </p>
                </div>
                <ReactMarkdown>{analysis.directors}</ReactMarkdown>
              </div>
            </div>

            {/* Sector Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-gray-900 font-semibold text-lg border-b border-gray-100 pb-2">
                <TrendingUp className="text-green-600" />
                <h3>Sector Performance</h3>
              </div>
              <div className="prose prose-sm prose-green text-gray-700 bg-green-50 p-4 rounded-lg border border-green-100">
                <ReactMarkdown>{analysis.sector}</ReactMarkdown>
              </div>
            </div>

            {/* Financials Section - Full Width */}
            <div className="lg:col-span-2 space-y-6">
              <div className="flex items-center gap-2 text-gray-900 font-semibold text-lg border-b border-gray-100 pb-2">
                <FileText className="text-orange-600" />
                <h3>Financial Health Audit (3-Year Review)</h3>
              </div>

              {/* Financial Charts */}
              {analysis.financialMetrics && analysis.financialMetrics.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm h-[300px]">
                    <h4 className="text-sm font-semibold text-gray-700 mb-4">Revenue & Net Income (Millions)</h4>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analysis.financialMetrics}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="year" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="revenue" fill="#3b82f6" name="Revenue" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="netIncome" fill="#10b981" name="Net Income" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm h-[300px]">
                    <h4 className="text-sm font-semibold text-gray-700 mb-4">Cash Flow & Debt/Equity</h4>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analysis.financialMetrics}>
                        <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                        <XAxis dataKey="year" fontSize={12} />
                        <YAxis yAxisId="left" fontSize={12} />
                        <YAxis yAxisId="right" orientation="right" fontSize={12} />
                        <Tooltip />
                        <Legend />
                        <Line yAxisId="left" type="monotone" dataKey="cashFlow" stroke="#f59e0b" name="Cash Flow" strokeWidth={2} />
                        <Line yAxisId="right" type="monotone" dataKey="debtToEquity" stroke="#ef4444" name="D/E Ratio" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Financial Table */}
              {analysis.financialMetrics && analysis.financialMetrics.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-gray-100 shadow-sm">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Year</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Revenue (M)</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Net Income (M)</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cash Flow (M)</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">D/E Ratio</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {analysis.financialMetrics.map((m, i) => (
                        <tr key={i} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{m.year}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${m.revenue}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${m.netIncome}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${m.cashFlow}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{m.debtToEquity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="prose prose-sm prose-orange text-gray-700 bg-orange-50 p-6 rounded-lg border border-orange-100">
                <div className="flex items-start gap-3 mb-4 text-orange-800 bg-orange-100/50 p-3 rounded-md">
                  <AlertTriangle size={20} className="shrink-0 mt-0.5" />
                  <p className="text-xs font-medium m-0">
                    AI Auditor Note: This analysis is based on available public data and historical reports. 
                    Always verify with official SEC/HKEX filings.
                  </p>
                </div>
                <ReactMarkdown>{analysis.financials}</ReactMarkdown>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-12 text-gray-500">
            Analysis unavailable. Please try again later.
          </div>
        )}
      </div>
    </div>
  );
};
