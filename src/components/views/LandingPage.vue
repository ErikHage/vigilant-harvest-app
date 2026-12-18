<template>
</template>

<script>
import { mapActions, mapState } from "pinia";

import { useAuthenticationStore } from "@/store";
import { views } from "@/utils/constants";
import { takeDestination } from "@/utils/sign-on-destination";

/**
 * Where the app's URL leads, from the portal's applications page, and where
 * the router guard sends a visit that isn't signed on. Someone signed on goes
 * on. Anyone else signs on with PKCE straight away, with no click: while their
 * feral-authentication session is open, that comes straight back. A sign-on
 * that fails stops on the callback page, never here, so this can't loop.
 *
 * Anything in the query is ignored, an old single sign-on ?sso= with the rest.
 */
export default {
  name: 'LandingPage',

  computed: {
    ...mapState(useAuthenticationStore, {
      isAuthenticated: 'isAuthenticated',
    }),
  },

  methods: {
    ...mapActions(useAuthenticationStore, [
      'startSignOn',
      'tokenPresent',
      'verifyToken',
    ]),
  },

  async mounted() {
    if (await this.tokenPresent()) {
      // forgets a rejected token itself
      await this.verifyToken();
      if (this.isAuthenticated) {
        // where the guard found them going, if anywhere
        await this.$router.push(takeDestination() ?? views.dashboard.path);
        return;
      }
    }

    await this.startSignOn();
  }
}
</script>
