import { Dumbbell, Rocket, Star, TrendingUp } from 'lucide-react'
import { scoreColor } from '../_lib/report'

export function ScoreTierIcon({ score }: { score: number }) {
  const color = scoreColor(score)
  if (score < 40) return <Dumbbell size={28} color={color} />
  if (score < 60) return <TrendingUp size={28} color={color} />
  if (score < 80) return <Star size={28} color={color} />
  return <Rocket size={28} color={color} />
}
