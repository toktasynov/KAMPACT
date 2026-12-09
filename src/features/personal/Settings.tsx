import {t as tr} from '../../language'
import { Monitor, Moon, Sun, Bell } from 'lucide-react'
import type { PersonalData, PersonalEdit } from './personalData'
import { setTheme, useTheme } from '../../theme'
export function SettingsPage({
  data,
  edit,
}: {
  data: PersonalData
  edit: (edit: PersonalEdit) => Promise<boolean>
}) {
  const theme=useTheme()
  return (
    <div className="personal-stack">
      <section className="panel">
        <h2>{tr("Оформление")}</h2>
        <p>{tr("Системная тема следует настройке устройства.")}</p>
        <div className="theme-options">
          {(
            [
              ['light', 'Светлая', Sun],
              ['dark', 'Тёмная', Moon],
              ['system', 'Системная', Monitor],
            ] as const
          ).map(([value, label, Icon]) => (
            <button
              key={value}
              aria-pressed={theme === value}
              className="secondary-button"
              onClick={() => setTheme(value)}
            >
              <Icon size={18} />
              {tr(label)}
            </button>
          ))}
        </div>
      </section>
      <section className="panel">
        <h2>
          <Bell size={20} />{tr(" Уведомления ")}</h2>
        <label className="join-checkbox">
          <input
            type="checkbox"
            checked={data.showCount}
            onChange={(e) => {
              const checked = e.target.checked
              void edit((d) => ({ ...d, showCount: checked }))
            }}
          />{tr(" Показывать счётчик непрочитанных в меню ")}</label>
      </section>
    </div>
  )
}
