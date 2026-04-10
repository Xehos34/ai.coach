import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

export default function PersonalHistorySparklineInner({
  data,
}: {
  data: Array<{ date: string; e1rm_kg: number }>;
}) {
  return (
    <ResponsiveContainer width="100%" height={96}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <XAxis dataKey="date" hide />
        <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
        <Tooltip
          formatter={(v: number) => `${v}kg`}
          labelFormatter={(d: string) => new Date(d).toLocaleDateString()}
        />
        <Line
          type="monotone"
          dataKey="e1rm_kg"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
