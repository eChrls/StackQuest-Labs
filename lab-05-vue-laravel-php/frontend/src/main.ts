import {computed, createApp, ref, shallowRef} from 'vue';
import axios from 'axios';
import './style.css';

type Task = {id: number; title: string; status: string; note: string | null};

const App = {
  setup() {
    const tasks = shallowRef<Task[]>([]), title = ref(''), error = ref('');
    const open = computed(() => tasks.value.filter((t) => t.status !== 'DONE'));

    async function load() {
      try {
        tasks.value = (await axios.get('/api/tasks?customer=1')).data;
      } catch (e) {
        error.value = 'Unable to load tasks';
      }
    }

    async function add() {
      error.value = '';
      try {
        await axios.post('/api/tasks?customer=1', {title: title.value});
        title.value = '';
        await load();
      } catch (e) {
        error.value = 'Unable to add task';
      }
    }

    async function complete(id: number) {
      error.value = '';
      try {
        await axios.post('/api/tasks/' + id + '/complete?customer=1');
        const task = tasks.value.find((t) => t.id === id);
        if (task) task.status = 'DONE';
      } catch (e) {
        error.value = 'Unable to complete task';
      }
    }

    load();
    return {open, title, error, add, complete};
  },
  template: `<main>
    <h1>Task desk</h1>
    <form @submit.prevent="add" novalidate>
      <input v-model="title" required placeholder="New task">
      <button :disabled="!title">Add</button>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
    <ul>
      <li v-for="task in open" :key="task.id">{{ task.title }} <button @click="complete(task.id)">Complete</button></li>
    </ul>
  </main>`,
};

createApp(App).mount('#app');
