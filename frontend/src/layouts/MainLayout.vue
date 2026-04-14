<script setup>
import AppHeader from "../components/AppHeader.vue";
</script>

<template>
  <v-app>
    <AppHeader />
    <v-main class="app-main">
      <v-container class="py-6">
        <slot />
      </v-container>
    </v-main>
  </v-app>
</template>

<style scoped>
.app-main {
  min-height: calc(100vh - 64px);
}
</style>
