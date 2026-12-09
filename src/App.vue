<script setup lang="ts">
import { ref } from 'vue'
import { addTask, toggleTask, remaining, type Task } from './tasks'

// Figée au build (VITE_APP_VERSION) : sert à prouver chaque déploiement et chaque retour arrière.
const version = import.meta.env.VITE_APP_VERSION ?? 'dev'

const tasks = ref<Task[]>([])
const title = ref('')

function add() {
  tasks.value = addTask(tasks.value, title.value)
  title.value = ''
}

function toggle(id: number) {
  tasks.value = toggleTask(tasks.value, id)
}
</script>

<template>
  <main>
    <h1>Mini tâches</h1>
    <p class="version" data-test="version">Version {{ version }}</p>

    <form @submit.prevent="add">
      <input v-model="title" aria-label="Nouvelle tâche" placeholder="Nouvelle tâche" />
      <button>Ajouter</button>
    </form>

    <ul>
      <li v-for="t in tasks" :key="t.id" :class="{ done: t.done }">
        <label>
          <input type="checkbox" :checked="t.done" @change="toggle(t.id)" />
          {{ t.title }}
        </label>
      </li>
    </ul>

    <p data-test="remaining">{{ remaining(tasks) }} restante(s)</p>
  </main>
</template>

<style scoped>
main {
  max-width: 32rem;
  margin: 2rem auto;
  padding: 0 1rem;
  font-family: system-ui, sans-serif;
}

.version {
  display: inline-block;
  padding: 0.25rem 0.75rem;
  border-radius: 999px;
  background: #1e3a8a;
  color: #fff;
  font-family: ui-monospace, monospace;
  font-weight: bold;
}

form {
  display: flex;
  gap: 0.5rem;
}

input:not([type='checkbox']) {
  flex: 1;
}

ul {
  padding-left: 0;
  list-style: none;
}

.done {
  text-decoration: line-through;
  opacity: 0.6;
}
</style>
