<template>
</template>

<script>
import { mapActions, mapState } from "pinia";

import { useAuthenticationStore } from "@/store";
import { views } from "@/utils/constants";
import { sentByPortal } from "@/utils/sign-on";
import { takeDestination } from "@/utils/sign-on-destination";

/**
 * Where the app's URL leads, from the portal's applications page, and where
 * the router guard sends a visit that isn't signed on. Someone signed on goes
 * on. Anyone else signs on with PKCE straight away, with no click: while their
 * feral-authentication session is open, that comes straight back. A sign-on
 * that fails stops on the callback page, never here, so this can't loop.
 *
 * Opened from the portal, whose links name it as iss, it signs out first and
 * signs on again, even when signed on: the portal sent someone, who may not
 * be whoever the kept sign-in is for. Two people on one browser would
 * otherwise get each other's sign-in.
 *
 * Anything else in the query is ignored, an old single sign-on ?sso= with the
 * rest.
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
      'logout',
      'startSignOn',
      'tokenPresent',
      'verifyToken',
    ]),
  },

  async mounted() {
    if (sentByPortal(window.location.search)) {
      // Forgets and revokes whatever sign-in is kept, whoever it was for
      await this.logout();
      await this.startSignOn();
      return;
    }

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
