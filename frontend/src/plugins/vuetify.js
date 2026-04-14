import "@mdi/font/css/materialdesignicons.css";
import "vuetify/styles";
import { createVuetify } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";

export const vuetify = createVuetify({
  components,
  directives,
  theme: {
    defaultTheme: "light",
    themes: {
      light: {
        colors: {
          background: "#f6f7f9",
          surface: "#ffffff",
          primary: "#1e1f23",
          secondary: "#4a5568",
          accent: "#2563eb",
          error: "#dc2626",
          success: "#16a34a",
          warning: "#d97706",
        },
      },
    },
  },
  defaults: {
    VBtn: { variant: "flat", rounded: "lg", height: 40 },
    VCard: { rounded: "xl" },
    VTextField: { density: "compact", variant: "outlined" },
    VSelect: { density: "compact", variant: "outlined" },
    VChip: { rounded: "lg" },
    VDataTable: { density: "compact" },
  },
});
