<script setup>
defineProps({
  title: { type: String, required: true },
  value: { type: [String, Number], required: true },
  subtitle: { type: String, default: "" },
  icon: { type: String, default: "mdi-chart-line" },
});
</script>

<template>
  <v-card class="pa-4 h-100">
    <div class="d-flex align-center justify-space-between">
      <div>
        <div class="text-caption text-medium-emphasis">{{ title }}</div>
        <div class="text-h5 font-weight-semibold mt-1">{{ value }}</div>
        <div v-if="subtitle" class="text-caption text-medium-emphasis mt-1">
          {{ subtitle }}
        </div>
      </div>
      <v-icon :icon="icon" size="28" />
    </div>
  </v-card>
</template>
