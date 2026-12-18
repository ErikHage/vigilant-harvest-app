<template>
  <fr-page>
    <fr-stack align="center" class="login">
      <fr-text variant="h1" align="center">Vigilant Harvest</fr-text>
      <fr-text variant="h3" align="center">An Online Garden Tracker</fr-text>
      <fr-image :src="getAssetPath('ai-owl.jpg')" alt="Logo" :width="500" class="logo"/>

      <fr-card title="Authenticate with Identity Provider" :heading-level="2" class="sso-card" wrap-title>
        <fr-btn @click="goToAuthentication">SSO</fr-btn>
      </fr-card>
    </fr-stack>
  </fr-page>
</template>

<script>
import {
  FrBtn, FrCard, FrImage, FrPage, FrStack, FrText,
} from "@feral-auth/vue-components";
import { mapActions, mapState } from "pinia";

import { useAuthenticationStore } from "@/store";
import { views } from "@/utils/constants";
import { getAssetPath } from "@/utils/assets";

export default {
  name: 'LoginPage',

  components: { FrBtn, FrCard, FrImage, FrPage, FrStack, FrText },

  computed: {
    ...mapState(useAuthenticationStore, {
      isAuthenticated: 'isAuthenticated',
    }),
  },

  methods: {
    getAssetPath,
    ...mapActions(useAuthenticationStore, [
      'startSignOn',
      'clearToken',
      'tokenPresent',
      'verifyToken',
    ]),

    goToAuthentication() {
      this.startSignOn();
    },

    redirectToDashboard() {
      console.log('redirecting to dashboard');
      this.$router.push(views.dashboard.path);
    },
  },

  async mounted() {
    console.log('Login mounted');
    const isTokenPresent = await this.tokenPresent();

    if (isTokenPresent) {
      try {
        // forgets a rejected token itself
        await this.verifyToken();
        if (this.isAuthenticated) {
          this.redirectToDashboard();
        }
      } catch {
        await this.clearToken();
      }
    }
  }
}
</script>

<style scoped>
/* as wide as half a large screen, as the old column was */
.login {
  max-width: 720px;
  margin: 0 auto;
}

/* in a centred column an image has no width of its own: give it the column's */
.logo {
  width: 100%;
}

.sso-card {
  align-self: stretch;
}

/* the title and the button centred, as the old card had them */
.sso-card {
  text-align: center;
}
</style>
