import type { Bundle } from './types.ts';

const UI: Record<string, Record<string, string>> = {
  ru: { start: 'Начать', resume: 'Продолжить', chapters: 'Главы', endings: 'Концовки', settings: 'Настройки', credits: 'Авторы', saves: 'Сохранения', log: 'Журнал', title: 'На титул', back: 'Назад', menu: 'Меню', pass: 'Пропустить', again: 'Ещё раз', failed: 'Не вышло', other: 'Выбрать иначе', load: 'Вернуться сюда', over: 'Сохранить поверх', here: 'Сохранить сюда', empty: 'Пусто', auto: 'Авточтение', slot: 'Место', autosave: 'Автосохранение', language: 'Язык', music: 'Музыка', sfx: 'Звуки', captions: 'Подписи к звукам', size: 'Размер текста', 'size.0': 'Обычный', 'size.1': 'Крупнее', 'size.2': 'Крупный', 'size.3': 'Огромный', 'turn.tap': 'Нажми, чтобы читать дальше', 'turn.touch': 'Листай пальцем', 'turn.mouse': 'Листай колесом или стрелками', still: 'Меньше движения', full: 'На весь экран', sound: 'Звук', on: 'Да', off: 'Нет', bad: 'Плохая концовка', good: 'Хорошая концовка', end: 'Конец', undo: 'Вернуться к выбору', unknown: 'Ещё не найдена', changed: 'История изменилась, продолжаем с ближайшего места', lost: 'Начать заново? Автосохранение сотрётся', yes: 'Да, заново', no: 'Нет', sources: 'Источники', voice: 'Голос', skip: 'Пропустить прочитанное', loud: 'Со звуком', mute: 'Без звука', cover: 'К обложке', leave: 'Закрыть историю' },
  en: { start: 'Start', resume: 'Continue', chapters: 'Chapters', endings: 'Endings', settings: 'Settings', credits: 'Credits', saves: 'Saves', log: 'Log', title: 'Title screen', back: 'Back', menu: 'Menu', pass: 'Skip', again: 'Try again', failed: 'Not this time', other: 'Choose differently', load: 'Return here', over: 'Save over it', here: 'Save here', empty: 'Empty', auto: 'Auto-read', slot: 'Slot', autosave: 'Autosave', language: 'Language', music: 'Music', sfx: 'Sounds', captions: 'Sound captions', size: 'Text size', 'size.0': 'Normal', 'size.1': 'Larger', 'size.2': 'Large', 'size.3': 'Huge', 'turn.tap': 'Press to read on', 'turn.touch': 'Swipe to turn', 'turn.mouse': 'Turn with the wheel or the arrow keys', still: 'Less motion', full: 'Full screen', sound: 'Sound', on: 'On', off: 'Off', bad: 'Bad ending', good: 'Good ending', end: 'The end', undo: 'Back to the choice', unknown: 'Not found yet', changed: 'The story has changed, continuing from the nearest place', lost: 'Start over? The autosave will be erased', yes: 'Yes, start over', no: 'No', sources: 'Sources', voice: 'Voice', skip: 'Skip what I have read', loud: 'With sound', mute: 'Without sound', cover: 'Back to the cover', leave: 'Close the story' },
};
export const NAMES: Record<string, string> = { ru: 'Русский', en: 'English', be: 'Беларуская', de: 'Deutsch', pl: 'Polski', uk: 'Українська' };

export function i18n(bundle: Bundle, start: string) {
  let lang = bundle.languages.includes(start) ? start : bundle.language;
  const find = (key: string): string | undefined => bundle.strings[lang]?.[key] ?? UI[lang]?.[key] ?? bundle.strings[bundle.language]?.[key] ?? UI[bundle.language]?.[key] ?? UI['en']?.[key];
  return {
    get lang() { return lang },
    set(v: string): void { if (bundle.languages.includes(v)) lang = v },
    t: (key: string): string => find(key) ?? key,
    has: (key: string): boolean => find(key) !== undefined,
    line: (id: string, text: string): string => bundle.lines[lang]?.[id] ?? text,
  };
}
export type I18n = ReturnType<typeof i18n>;
