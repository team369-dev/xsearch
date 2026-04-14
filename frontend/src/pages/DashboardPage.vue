<script setup>
import { computed, onMounted, ref } from "vue";
import MainLayout from "../layouts/MainLayout.vue";
import StatCard from "../components/StatCard.vue";
import ChartList from "../components/ChartList.vue";
import { api } from "../services/api";

const loading = ref(false);
const status = ref(null);
const summary = ref(null);
const cmsStats = ref([]);
const langStats = ref([]);
const forumStats = ref([]);
const httpStats = ref([]);
const error = ref(null);

const normalizeSummary = (raw) => {
  if (!raw) return null;
  if (
    raw.total_domains !== undefined ||
    raw.checked_domains !== undefined ||
    raw.detected_domains !== undefined
  ) {
    return raw;
  }
  return {
    total_domains: raw.total ?? raw.total_domains ?? 0,
    checked_domains: raw.checked ?? raw.checked_domains ?? 0,
    detected_domains: raw.success ?? raw.detected_domains ?? 0,
    success_rate: raw.success_rate ?? raw.successRate ?? 0,
  };
};

const taskState = computed(() => status.value?.status || "idle");
const progressPercent = computed(() => {
  const total = Number(status.value?.total || 0);
  const processed = Number(status.value?.processed || 0);
  if (!total) return 0;
  return Math.min(100, Math.round((processed / total) * 100));
});

const controlLoading = ref(false);

const formatNumber = (value) => {
  if (value === null || value === undefined) return "0";
  return typeof value === "number" ? value.toLocaleString("ru-RU") : String(value);
};

const loadDashboard = async () => {
  loading.value = true;
  error.value = null;
  try {
    const [taskStatus, summaryStats, cms, lang, forum, http] = await Promise.all([
      api.getTaskStatus(),
      api.getSummaryStats(),
      api.getCmsStats(),
      api.getLangStats(),
      api.getForumStats(),
      api.getHttpStatusStats(),
    ]);

    status.value = taskStatus?.task || null;
    summary.value = normalizeSummary(summaryStats);
    cmsStats.value = (cms?.items || cms || []).slice(0, 6).map((item) => ({
      label: item.cms || "Unknown",
      count: item.count || 0,
    }));
    langStats.value = (lang?.items || lang || []).slice(0, 6).map((item) => ({
      label: item.lang || "Unknown",
      count: item.count || 0,
    }));
    forumStats.value = (forum?.items || forum || []).map((item) => ({
      label: item.is_forum ? "Forum" : "Not forum",
      count: item.count || 0,
    }));
    httpStats.value = (http?.items || http || []).slice(0, 6).map((item) => ({
      label: String(item.http_status || "n/a"),
      count: item.count || 0,
    }));
  } catch (err) {
    error.value = err.message || "Failed to load dashboard";
  } finally {
    loading.value = false;
  }
};

const controlTask = async (action) => {
  controlLoading.value = true;
  error.value = null;
  try {
    if (action === "start") await api.startTask();
    if (action === "pause") await api.pauseTask();
    if (action === "resume") await api.resumeTask();
    if (action === "stop") await api.stopTask();
    await loadDashboard();
  } catch (err) {
    error.value = err.message || "Action failed";
  } finally {
    controlLoading.value = false;
  }
};

onMounted(loadDashboard);
</script>

<template>
  <MainLayout>
    <div class="d-flex align-center justify-space-between mb-6">
      <div>
        <div class="text-h5 font-weight-semibold">Dashboard</div>
        <div class="text-caption text-medium-emphasis">Task control and overview</div>
      </div>
      <v-btn variant="text" @click="loadDashboard" :loading="loading" prepend-icon="mdi-refresh">
        Refresh
      </v-btn>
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

    <v-card class="pa-5 mb-6">
      <div class="d-flex flex-wrap align-center justify-space-between ga-4">
        <div>
          <div class="text-subtitle-1 font-weight-medium">Current task</div>
          <div class="text-caption text-medium-emphasis">Status: {{ taskState }}</div>
        </div>
        <div class="d-flex flex-wrap ga-2">
          <v-btn color="accent" @click="controlTask('start')" :loading="controlLoading">
            Start
          </v-btn>
          <v-btn color="primary" variant="outlined" @click="controlTask('pause')" :loading="controlLoading">
            Pause
          </v-btn>
          <v-btn color="primary" variant="outlined" @click="controlTask('resume')" :loading="controlLoading">
            Resume
          </v-btn>
          <v-btn color="error" variant="tonal" @click="controlTask('stop')" :loading="controlLoading">
            Stop
          </v-btn>
        </div>
      </div>
      <div class="mt-4">
        <v-progress-linear :model-value="progressPercent" height="8" color="accent" rounded />
        <div class="d-flex justify-space-between text-caption text-medium-emphasis mt-2">
          <span>{{ formatNumber(status?.processed || 0) }} processed</span>
          <span>{{ formatNumber(status?.total || 0) }} total</span>
        </div>
      </div>
    </v-card>

    <v-row class="mb-6" dense>
      <v-col cols="12" md="3">
        <StatCard
          title="Domains in DB"
          :value="formatNumber(summary?.total_domains || 0)"
          subtitle="All loaded"
          icon="mdi-database"
        />
      </v-col>
      <v-col cols="12" md="3">
        <StatCard
          title="Checked"
          :value="formatNumber(summary?.checked_domains || 0)"
          subtitle="Processed by worker"
          icon="mdi-check-circle-outline"
        />
      </v-col>
      <v-col cols="12" md="3">
        <StatCard
          title="Detected"
          :value="formatNumber(summary?.detected_domains || 0)"
          subtitle="CMS identified"
          icon="mdi-magnify"
        />
      </v-col>
      <v-col cols="12" md="3">
        <StatCard
          title="Success rate"
          :value="`${formatNumber(summary?.success_rate || 0)}%`"
          subtitle="Detected / Checked"
          icon="mdi-chart-arc"
        />
      </v-col>
    </v-row>

    <v-row dense>
      <v-col cols="12" md="6">
        <ChartList title="Top CMS" :items="cmsStats" />
      </v-col>
      <v-col cols="12" md="6">
        <ChartList title="Top Languages" :items="langStats" />
      </v-col>
      <v-col cols="12" md="6">
        <ChartList title="Forum vs non-forum" :items="forumStats" />
      </v-col>
      <v-col cols="12" md="6">
        <ChartList title="HTTP status" :items="httpStats" />
      </v-col>
    </v-row>
  </MainLayout>
</template>
