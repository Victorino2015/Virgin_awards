import {
  Bar,
  BarChart,
  LabelList,
  Rectangle,
  ResponsiveContainer,
  XAxis,
  YAxis,
  type BarShapeProps,
} from 'recharts'
import { formatPercent } from '@/shared/lib/format'
import type { CategoryResult } from './lib/results'

export function ResultChart({ result }: { result: CategoryResult }) {
  const winners = new Set(result.winners.map((w) => w.id))
  const data = result.entries.map((entry) => ({
    id: entry.nominee.id,
    name:
      entry.nominee.name.length > 28 ? `${entry.nominee.name.slice(0, 27)}…` : entry.nominee.name,
    votes: entry.votes,
    label: `${entry.votes} · ${formatPercent(entry.share)}`,
    winner: winners.has(entry.nominee.id),
  }))

  return (
    <div style={{ height: data.length * 44 + 16 }} aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 72, bottom: 4, left: 4 }}>
          <XAxis type="number" hide allowDecimals={false} domain={[0, 'dataMax']} />
          <YAxis
            type="category"
            dataKey="name"
            width={130}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#d6d3d1', fontSize: 13 }}
          />
          <Bar
            dataKey="votes"
            radius={[0, 6, 6, 0]}
            barSize={26}
            isAnimationActive={false}
            shape={(props: BarShapeProps) => (
              <Rectangle
                {...props}
                fill={
                  (props.payload as { winner?: boolean } | undefined)?.winner
                    ? '#e9c45a'
                    : '#57534e'
                }
              />
            )}
          >
            <LabelList dataKey="label" position="right" fill="#a8a29e" fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
