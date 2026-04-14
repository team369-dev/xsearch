<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import MainLayout from "../layouts/MainLayout.vue";
import { api } from "../services/api";

const loading = ref(false);
const error = ref(null);
const logs = ref([]);
const total = ref(0);

const page = ref(1);
const pageSize = ref(20);
const taskId = ref("");

const headers = [
  { title: "Time", key: "created_at" },
  { title: "Level", key: "level" },
  { title: "Message", key: "message" },
];

const hasFilters = computed(() => taskId.value.length > 0);

const timer = ref(null);

const loadLogs = async () => {
  loading.value = true;
  error.value = null;
  try {
    const response = await api.getLogs({
      page: page.value,
      page_size: pageSize.value,
      task_id: taskId.value || undefined,
    });
    logs.value = response.items || response.data || [];
    total.value = response.total || response.total_items || 0;
  } catch (err) {
    error.value = err.message || "Failed to load logs";
  } finally {
    loading.value = false;
  }
};

const startPolling = () => {
  stopPolling();
  timer.value = setInterval(loadLogs, 5000);
};

const stopPolling = () => {
  if (timer.value) {
    clearInterval(timer.value);
    timer.value = null;
  }
};

const resetFilters = () => {
  taskId.value = "";
  loadLogs();
};

const formatDate = (value) => (value ? new Date(value).toLocaleString("ru-RU") : "—");

onMounted(() => {
  loadLogs();
  startPolling();
});

onBeforeUnmount(stopPolling);
</script>

<template>
  <MainLayout>
    <div class="d-flex align-center justify-space-between mb-6">
      <div>
        <div class="text-h5 font-weight-semibold">Logs</div>
        <div class="text-caption text-medium-emphasis">Recent worker activity</div>
      </div>
      <v-btn variant="text" prepend-icon="mdi-refresh" @click="loadLogs">Refresh</v-btn>
    </div>

    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      density="compact"
      class="mb-6"
    >
      {{ error }}
    </v-alert>

    <v-card class="pa-4 mb-6">
      <div class="d-flex flex-wrap align-center ga-4">
        <v-text-field v-model="taskId" label="Task ID" hide-details />
        <v-btn color="accent" @click="loadLogs" :loading="loading">Apply</v-btn>
        <v-btn variant="text" @click="resetFilters" :disabled="!hasFilters">Reset</v-btn>
      </div>
    </v-card>

    <v-data-table-server
      :headers="headers"
      :items="logs"
      :items-length="total"
      v-model:page="page"
      v-model:items-per-page="pageSize"
      :loading="loading"
      class="elevation-0"
    >
      <template #item.level="{ item }">
        <v-chip size="small" :color="item.level === 'error' ? 'error' : 'primary'" variant="tonal">
          {{ item.level }}
        </v-chip>
      </template>
      <template #item.created_at="{ item }">
        {{ formatDate(item.created_at) }}
      </template>
    </v-data-table-server>
  </MainLayout>
</template>
