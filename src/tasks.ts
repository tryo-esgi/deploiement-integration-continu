// Logique de la liste de tâches : fonctions pures, testables sans navigateur.

export interface Task {
  id: number
  title: string
  done: boolean
}

// L'id est calculé à partir de la liste (pas de crypto.randomUUID : cette API n'existe
// qu'en contexte sécurisé, HTTPS ou localhost, et casserait l'app servie en http://<ip>).
export function addTask(list: Task[], title: string): Task[] {
  const t = title.trim()
  if (!t) return list
  const id = list.reduce((max, task) => Math.max(max, task.id), 0) + 1
  return [...list, { id, title: t, done: false }]
}

export const toggleTask = (list: Task[], id: number): Task[] =>
  list.map((t) => (t.id === id ? { ...t, done: !t.done } : t))

export const remaining = (list: Task[]): number => list.filter((t) => !t.done).length
