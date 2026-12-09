import {
  BookOpen,
  Building2,
  Cpu,
  Dumbbell,
  GraduationCap,
  Layers,
  Leaf,
  Lightbulb,
  MapPin,
  Palette,
  Users,
  type LucideIcon,
} from 'lucide-react'

const icons: Record<string, LucideIcon> = {
  'Студенческая жизнь': GraduationCap,
  Образование: BookOpen,
  Предпринимательство: Lightbulb,
  Культура: Palette,
  Технологии: Cpu,
  Экология: Leaf,
  Пространства: MapPin,
  Спорт: Dumbbell,
  Сообщество: Users,
  Инфраструктура: Building2,
}
export function CategoryIcon({ category, size = 18 }: { category: string; size?: number }) {
  const Icon = icons[category] || Layers
  return <Icon size={size} aria-hidden="true" />
}
