<script setup>
defineProps({
  title: { type: String, required: true },
  items: { type: Array, default: () => [] },
  valueKey: { type: String, default: "count" },
  labelKey: { type: String, default: "label" },
});

const formatValue = (value) => {
  if (value === null || value === undefined) return "0";
  return typeof value === "number" ? value.toLocaleString("ru-RU") : String(value);
};
</script>

<template>
  <v-card class="pa-4 h-100">
    <div class="text-subtitle-2 font-weight-medium mb-3">{{ title }}</div>
    <v-list class="py-0" density="compact">
      <v-list-item
        v-for="item in items"
        :key="item[labelKey]"
        class="px-0"
      >
        <template #title>
          <div class="d-flex align-center justify-space-between">
            <span class="text-body-2">{{ item[labelKey] }}</span>
            <v-chip size="small" color="primary" variant="tonal">
              {{ formatValue(item[valueKey]) }}
            </v-chip>
          </div>
        </template>
      </v-list-item>
      <v-list-item v-if="!items.length">
        <template #title>
          <span class="text-caption text-medium-emphasis">No data yet</span>
        </template>
      </v-list-item>
    </v-list>
  </v-card>
</template>
