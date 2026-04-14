<script setup>
import { computed, onMounted, ref, watch } from "vue";
import MainLayout from "../layouts/MainLayout.vue";
import { api } from "../services/api";

const loading = ref(false);
const error = ref(null);
const items = ref([]);
const total = ref(0);

const page = ref(1);
const pageSize = ref(20);
const sortBy = ref("checked_at");
const sortOrder = ref("desc");

const defaultFilters = {
  cms: "",
  cms_status: "",
  http_status: "",
  lang: "",
  is_forum: "",
};

const filters = ref({ ...defaultFilters });
const hasFilters = computed(() =>
  Object.values(filters.value).some((value) => String(value).length)
);

const cmsOptions = ref([{ title: "All", value: "" }]);
const cmsStatusOptions = [
  { title: "All", value: "" },
  { title: "Defined", value: "defined" },
  { title: "Undefined", value: "undefined" },
];

const headers = [
  { title: "Domain", key: "domain", sortable: true },
  { title: "Status", key: "http_status", sortable: true },
  { title: "Lang", key: "lang", sortable: true },
  { title: "CMS", key: "cms", sortable: true },
  { title: "Forum", key: "is_forum", sortable: true },
  { title: "Checked", key: "checked_at", sortable: true },
];

const loadDomains = async () => {
  loading.value = true;
  error.value = null;
  try {
    const response = await api.getDomains({
      page: page.value,
      page_size: pageSize.value,
      sort_by: sortBy.value,
      sort_order: sortOrder.value,
      ...filters.value,
    });
    items.value = response.items || response.data || [];
    total.value = response.total || response.total_items || 0;
  } catch (err) {
    error.value = err.message || "Failed to load domains";
  } finally {
    loading.value = false;
  }
};

const loadCmsOptions = async () => {
  try {
    const response = await api.getCmsOptions();
    const items = response?.items || response?.data || [];
    cmsOptions.value = [
      { title: "All", value: "" },
      ...items.map((cms) => ({ title: cms, value: cms })),
    ];
  } catch (err) {
    cmsOptions.value = [{ title: "All", value: "" }];
  }
};

const exportCsv = () => {
  const url = api.exportDomains({
    ...filters.value,
    sort_by: sortBy.value,
    sort_order: sortOrder.value,
  });
  window.open(url, "_blank");
};

const forumOptions = [
  { title: "All", value: "" },
  { title: "Forum only", value: "true" },
  { title: "Not forum", value: "false" },
];

const resetFilters = () => {
  filters.value = { ...defaultFilters };
  loadDomains();
};

const formatForum = (value) => (value ? "Yes" : "No");
const formatDate = (value) =>
  value ? new Date(value).toLocaleString("ru-RU") : "—";

watch([page, pageSize, sortBy, sortOrder], loadDomains);

onMounted(() => {
  loadCmsOptions();
  loadDomains();
});
</script>

<template>
  <MainLayout>
    <div class="d-flex align-center justify-space-between mb-6">
      <div>
        <div class="text-h5 font-weight-semibold">Domains</div>
        <div class="text-caption text-medium-emphasis">
          Server-side filters and export
        </div>
      </div>
      <v-btn variant="text" prepend-icon="mdi-download" @click="exportCsv"
        >Export CSV</v-btn
      >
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
      <div class="d-flex flex-wrap ga-4">
        <v-select
          v-model="filters.cms"
          :items="cmsOptions"
          item-title="title"
          item-value="value"
          label="CMS"
          hide-details
        />
        <v-select
          v-model="filters.cms_status"
          :items="cmsStatusOptions"
          item-title="title"
          item-value="value"
          label="CMS status"
          hide-details
        />
        <v-text-field v-model="filters.lang" label="Lang" hide-details />
        <v-text-field
          v-model="filters.http_status"
          label="HTTP status"
          hide-details
        />
        <v-select
          v-model="filters.is_forum"
          :items="forumOptions"
          item-title="title"
          item-value="value"
          label="Forum"
          hide-details
        />
        <v-btn color="accent" @click="loadDomains" :loading="loading"
          >Apply</v-btn
        >
        <v-btn variant="text" @click="resetFilters" :disabled="!hasFilters"
          >Reset</v-btn
        >
      </div>
    </v-card>

    <v-data-table-server
      :headers="headers"
      :items="items"
      :items-length="total"
      :loading="loading"
      v-model:page="page"
      v-model:items-per-page="pageSize"
      @update:sort-by="(val) => (sortBy = val?.[0]?.key || 'checked_at')"
      @update:sort-desc="(val) => (sortOrder = val?.[0] ? 'desc' : 'asc')"
      class="elevation-0"
    >
      <template #item.is_forum="{ item }">
        <v-chip
          size="small"
          :color="item.is_forum ? 'accent' : 'secondary'"
          variant="tonal"
        >
          {{ formatForum(item.is_forum) }}
        </v-chip>
      </template>
      <template #item.checked_at="{ item }">
        {{ formatDate(item.checked_at) }}
      </template>
      <template #item.cms="{ item }">
        {{ item.cms || "—" }}
      </template>
      <template #item.lang="{ item }">
        {{ item.lang || "—" }}
      </template>
    </v-data-table-server>
  </MainLayout>
</template>
