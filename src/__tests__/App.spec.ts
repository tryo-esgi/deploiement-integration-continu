import { describe, it, expect, vi, afterEach } from 'vitest'

import { mount } from '@vue/test-utils'
import App from '../App.vue'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('App', () => {
  it('affiche « dev » quand aucune version n’est fournie', () => {
    vi.stubEnv('VITE_APP_VERSION', undefined)
    expect(mount(App).get('[data-test="version"]').text()).toBe('Version dev')
  })

  it('affiche la version passée au build', () => {
    vi.stubEnv('VITE_APP_VERSION', '1.4.0')
    expect(mount(App).get('[data-test="version"]').text()).toBe('Version 1.4.0')
  })

  it('ajoute une tâche et met à jour le compteur', async () => {
    const wrapper = mount(App)
    const remainingText = () => wrapper.get('[data-test="remaining"]').text()
    expect(remainingText()).toBe('0 restante(s)')

    await wrapper.get('input[aria-label="Nouvelle tâche"]').setValue('Lire')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.findAll('li')).toHaveLength(1)
    expect(remainingText()).toBe('1 restante(s)')

    await wrapper.get('li input[type="checkbox"]').setValue(true)
    expect(remainingText()).toBe('0 restante(s)')
  })
})
