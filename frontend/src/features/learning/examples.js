// Loads the real .py files from the repository's examples/ folder.
const files = import.meta.glob('../../../../examples/**/*.py', { query: '?raw', import: 'default', eager: true })

const ORDER = ['Beginner', 'Intermediate', 'Advanced']

export const examples = Object.entries(files).map(([path, code]) => {
  const [level, file] = path.split('/').slice(-2)
  const title = file.replace('.py', '').replace(/^\d+_/, '').replaceAll('_', ' ')
  return { level: level[0].toUpperCase() + level.slice(1), title: title[0].toUpperCase() + title.slice(1), code }
}).sort((a, b) => ORDER.indexOf(a.level) - ORDER.indexOf(b.level))
