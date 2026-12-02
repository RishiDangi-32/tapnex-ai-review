import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ExternalLink, Plus, RefreshCw } from 'lucide-react';
import type { AdminOverviewData } from '../../shared/constants';
import { api, ApiError } from '../lib/api';
import { navigate } from '../lib/router';

interface AdminOverviewProps {
  refreshTrigger: number;
  onAddBusiness: () => void;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function AdminOverview({ refreshTrigger, onAddBusiness }: AdminOverviewProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [refreshTrigger]);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-xl p-5 h-28 animate-pulse" />
          ))}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 h-72 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 space-y-3">
        <p className="text-sm font-medium text-red-700">{error}</p>
        <button
          type="button"
          onClick={loadOverview}
          className="px-4 py-2 rounded-lg bg-[#101827] text-white text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { totals, dailyStats, recentActivity } = data;
  const hasChartData = dailyStats.some((d) => d.pageVisits > 0 || d.generationCount > 0);
  const chartRows = dailyStats.map((d) => ({
    ...d,
    label: formatShortDate(d.date),
  }));

  const statsCards = [
    {
      label: 'Total Businesses',
      value: totals.totalBusinesses,
      sub: 'Configured profiles',
    },
    {
      label: 'Active Businesses',
      value: totals.activeBusinesses,
      sub: 'Live NFC & QR links',
      accent: 'text-emerald-700',
    },
    {
      label: 'Inactive Businesses',
      value: totals.inactiveBusinesses,
      sub: 'Paused links',
      accent: totals.inactiveBusinesses > 0 ? 'text-amber-700' : 'text-[#101827]',
    },
    {
      label: 'Customer Page Visits',
      value: totals.totalPageVisits,
      sub: 'Anonymous aggregate',
    },
    {
      label: 'AI Review Generations',
      value: totals.totalGenerations,
      sub: 'Drafts assisted by AI',
      accent: 'text-[#0E8A9B]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#101827] tracking-tight">
            Platform Overview
          </h1>
          <p className="text-sm text-[#4C586B] mt-1">
            Real-time aggregate metrics across all TAPNEXX NFC and QR business links.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="self-start sm:self-auto min-h-[40px] px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-medium text-[#101827] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#4C586B] ${loading ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* KPI Metric Strip */}
      <section aria-label="Key platform metrics" className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {statsCards.map((card) => (
          <div
            key={card.label}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
          >
            <p className="text-xs font-medium text-[#4C586B]">{card.label}</p>
            <p
              className={`text-3xl font-bold tabular-nums tracking-tight mt-3 ${
                card.accent || 'text-[#101827]'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {card.value.toLocaleString()}
            </p>
            <p className="text-xs text-[#8793A5] mt-1.5">{card.sub}</p>
          </div>
        ))}
      </section>

      {/* 14-Day Activity Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#101827]">
              14-Day Customer Activity
            </h2>
            <p className="text-xs text-[#4C586B] mt-0.5">
              Daily anonymous page visits and AI review draft generations across all businesses.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#4C586B]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#101827]" />
              Page Visits
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#35C6D9]" />
              AI Generations
            </span>
          </div>
        </div>

        {hasChartData ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartRows} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="visitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#101827" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#101827" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="genGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#35C6D9" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#35C6D9" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#4C586B' }}
                  tickLine={false}
                  axisLine={{ stroke: '#E2E8F0' }}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#4C586B' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101827',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#F5F7FA',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: '#F5F7FA' }}
                  labelStyle={{ color: '#35C6D9', marginBottom: '4px', fontWeight: 600 }}
                />
                <Area
                  type="monotone"
                  dataKey="pageVisits"
                  name="Page Visits"
                  stroke="#101827"
                  strokeWidth={2}
                  fill="url(#visitGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="generationCount"
                  name="AI Generations"
                  stroke="#35C6D9"
                  strokeWidth={2}
                  fill="url(#genGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-52 rounded-lg bg-[#F5F7FA] flex flex-col items-center justify-center text-center px-6">
            <p className="text-sm font-medium text-[#101827]">No customer activity recorded yet</p>
            <p className="text-xs text-[#4C586B] mt-1 max-w-md">
              Visits and AI review generation counts will appear here automatically as soon as
              customers open a business QR or NFC link.
            </p>
          </div>
        )}
      </section>

      {/* Recent Business Activity */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#101827]">Recent Business Activity</h2>
            <p className="text-xs text-[#4C586B] mt-0.5">
              Latest added and updated business profiles on the platform.
            </p>
          </div>
          {recentActivity.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('/admin/businesses')}
              className="text-xs font-semibold text-[#0E8A9B] hover:text-[#101827] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              View All
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {recentActivity.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-base font-semibold text-[#101827]">Add your first business</p>
            <p className="text-sm text-[#4C586B] max-w-md mx-auto">
              Create a business profile to automatically generate its permanent public customer URL,
              scannable QR code, and NFC programming link.
            </p>
            <button
              type="button"
              onClick={onAddBusiness}
              className="mt-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#101827] hover:bg-[#1A253A] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#35C6D9]" />
              Add First Business
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-[#4C586B]">
                  <th className="py-3 px-6">Business</th>
                  <th className="py-3 px-4">Permanent Slug</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Visits</th>
                  <th className="py-3 px-4 text-right">AI Drafts</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentActivity.map((biz) => (
                  <tr
                    key={biz.id}
                    className="hover:bg-[#F5F7FA]/80 transition-colors"
                  >
                    <td className="py-3.5 px-6">
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/businesses/${biz.id}`)}
                        className="text-left group cursor-pointer"
                      >
                        <p className="font-semibold text-[#101827] group-hover:text-[#0E8A9B] transition-colors">
                          {biz.name}
                        </p>
                        <p className="text-xs text-[#4C586B] mt-0.5">{biz.category}</p>
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#4C586B]">
                      /r/{biz.slug}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-medium">
                      <span className={biz.active ? 'text-emerald-700' : 'text-amber-700'}>
                        {biz.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#101827]">
                      {biz.totalVisits.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[#101827]">
                      {biz.totalGenerations.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#4C586B] whitespace-nowrap">
                      {formatTimestamp(biz.updatedAt)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/r/${biz.slug}?preview=1`)}
                          className="text-xs font-medium text-[#4C586B] hover:text-[#101827] inline-flex items-center gap-1 cursor-pointer"
                        >
                          Preview
                          <ExternalLink className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/businesses/${biz.id}`)}
                          className="text-xs font-semibold text-[#0E8A9B] hover:text-[#101827] cursor-pointer"
                        >
                          Manage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
