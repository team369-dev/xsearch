import { createRouter, createWebHistory } from "vue-router";
import DashboardPage from "../pages/DashboardPage.vue";
import DomainsPage from "../pages/DomainsPage.vue";
import LogsPage from "../pages/LogsPage.vue";

const routes = [
  { path: "/", redirect: "/dashboard" },
  { path: "/dashboard", component: DashboardPage },
  { path: "/domains", component: DomainsPage },
  { path: "/logs", component: LogsPage },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});
