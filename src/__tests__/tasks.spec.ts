import { describe, it, expect } from 'vitest'
import { addTask, toggleTask, remaining } from '../tasks'

describe('addTask', () => {
  it('ajoute une tâche au titre nettoyé, non faite', () => {
    const list = addTask([], ' Lire ')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ title: 'Lire', done: false })
  })

  it('ignore un titre vide ou fait d’espaces', () => {
    expect(addTask([], '')).toEqual([])
    expect(addTask([], '   ')).toEqual([])
  })

  it('donne des ids distincts et ne modifie pas la liste reçue', () => {
    const first = addTask([], 'a')
    const second = addTask(first, 'b')
    expect(first).toHaveLength(1)
    expect(new Set(second.map((t) => t.id)).size).toBe(2)
  })
})

describe('toggleTask', () => {
  it('coche puis décoche la tâche visée', () => {
    const list = addTask([], 'a')
    const id = list[0]!.id
    expect(toggleTask(list, id)[0]!.done).toBe(true)
    expect(toggleTask(toggleTask(list, id), id)[0]!.done).toBe(false)
  })

  it('laisse la liste intacte pour un id inconnu', () => {
    const list = addTask([], 'a')
    expect(toggleTask(list, 999)).toEqual(list)
  })
})

describe('remaining', () => {
  it('compte les tâches restantes', () => {
    const list = addTask(addTask([], 'a'), 'b')
    expect(remaining(toggleTask(list, list[0]!.id))).toBe(1)
  })

  it('vaut 0 pour une liste vide', () => {
    expect(remaining([])).toBe(0)
  })
})
