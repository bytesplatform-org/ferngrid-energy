"use client";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { EnquiryRecord } from "@/lib/enquiries/types";
import { cn } from "@/lib/admin/utils";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { enquirySeries, type TrendRange } from "./metrics";

const RANGES: TrendRange[] = ["7D", "30D", "90D", "1Y"];
const LINE = "#4a6438";
const FILL = "#87a96b";

const fmtDate = (t: number, withYear = false) =>
  new Date(t).toLocaleDateString("en-US", withYear ? { month: "short", day: "numeric", year: "numeric" } : { month: "short", day: "numeric" });

function TrendTip({ active, payload, bucket }: { active?: boolean; payload?: { payload: { date: number; value: number } }[]; bucket: number }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-xl bg-dark px-3.5 py-2.5 text-white shadow-lg">
      <div className="text-[12px] text-zinc-400">{bucket > 1 ? `Week of ${fmtDate(p.date, true)}` : fmtDate(p.date, true)}</div>
      <div className="mt-1 flex items-center gap-2 text-[15px] font-semibold tabular">
        <span className="size-2 rounded-full bg-brand" />
        {p.value} {p.value === 1 ? "enquiry" : "enquiries"}
      </div>
    </div>
  );
}

export function EnquiryTrend({ enquiries }: { enquiries: EnquiryRecord[] }) {
  const [range, setRange] = useState<TrendRange>("90D");
  const { points, bucket } = useMemo(() => enquirySeries(enquiries, range), [enquiries, range]);
  const total = points.reduce((s, p) => s + p.value, 0);

  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader className="items-center">
        <div>
          <CardTitle>Enquiries Trend</CardTitle>
          <CardDescription>
            {total} from the contact form · per {bucket > 1 ? "week" : "day"}
          </CardDescription>
        </div>
      </CardHeader>
      <div className="min-h-[250px] flex-1 px-3">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="enquiryFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={FILL} stopOpacity={0.45} />
                <stop offset="100%" stopColor={FILL} stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#eef0ea" />
            <XAxis
              dataKey="date"
              type="number"
              scale="time"
              domain={["dataMin", "dataMax"]}
              tickFormatter={(t: number) => fmtDate(t)}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 12, fill: "#6b7064" }}
              tickMargin={10}
              minTickGap={28}
            />
            <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#6b7064" }} width={32} allowDecimals={false} />
            <Tooltip content={<TrendTip bucket={bucket} />} cursor={{ stroke: "#a3a89b", strokeDasharray: "3 3" }} />
            <Area
              type="monotone"
              dataKey="value"
              stroke={LINE}
              strokeWidth={2}
              fill="url(#enquiryFill)"
              activeDot={{ r: 6, fill: FILL, stroke: LINE, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="flex justify-center px-5 pb-5 pt-3">
        <div role="group" aria-label="Time range" className="inline-flex gap-0.5 rounded-xl border border-border p-1">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={cn("h-7 rounded-lg px-3.5 text-[12px] font-medium transition-colors", range === r ? "bg-dark text-white" : "text-zinc-600 hover:bg-zinc-100")}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}
