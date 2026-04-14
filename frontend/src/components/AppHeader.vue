<script setup>
import { useRoute } from "vue-router";

const route = useRoute();

const links = [
  { title: "Dashboard", to: "/dashboard" },
  { title: "Domains", to: "/domains" },
  { title: "Logs", to: "/logs" },
];

const isActive = (target) => route.path === target;
</script>

<template>
  <v-app-bar elevation="0" color="surface" height="64">
    <v-container class="d-flex align-center justify-space-between">
      <div class="d-flex align-center ga-4">
        <v-icon icon="mdi-radar" size="22" />
        <div>
          <div class="text-subtitle-1 font-weight-semibold">CMS Detection</div>
          <div class="text-caption text-medium-emphasis">Minimal panel</div>
        </div>
      </div>
      <div class="d-flex align-center ga-2">
        <v-btn
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          variant="text"
          :color="isActive(link.to) ? 'accent' : 'primary'"
        >
          {{ link.title }}
        </v-btn>
      </div>
    </v-container>
  </v-app-bar>
</template>
